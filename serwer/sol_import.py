# -*- coding: utf-8 -*-
"""
Import danych z SOL (Stado OnLine, PFHBiPM / Zeto) do bazy aplikacji Stado.
Tylko biblioteka standardowa Pythona (działa w StadoSerwer.exe).

Obsługiwane pliki (rozpoznawane po nagłówkach kolumn, nazwa pliku dowolna):
  * lista zwierząt (.xlsx)        – kolumny: Kolczyk, Nr oborowy, Rodzaj zwierzęcia, Status reprodukcyjny …
  * ostatnie zdarzenia (.xlsx)    – kolumny: Data zdarzenia, Zwierzę, Rodzaj zdarzenia, Opis …
  * ostatni próbny dój (.xlsx)    – kolumny: Kolczyk, Data ost. próbnego doju, Kg mleka, LKS, Mocznik …
  * historia z kart krów (.json)  – plik przygotowany z wydruku „karta krowy” (PDF)

Zasady: nic nie jest kasowane ani nadpisywane. Zwierzę rozpoznaję po kolczyku (albo po
numerze z obory, gdy w aplikacji kolczyka nie ma). Uzupełniam tylko puste pola.
Zdarzenie dodaję, jeśli tego samego dnia nie ma już takiego samego wpisu.
"""
import json, os, re, time, zipfile, datetime, shutil
import xml.etree.ElementTree as ET

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships"}

# ------------------------------------------------------------------ XLSX
def _col(ref):
    n = 0
    for ch in ref:
        if ch.isalpha(): n = n * 26 + (ord(ch.upper()) - 64)
        else: break
    return n - 1

def read_xlsx(path):
    """Zwraca listę wierszy (listy wartości) z pierwszego arkusza."""
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        shared = []
        if "xl/sharedStrings.xml" in names:
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", NS):
                shared.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))
        sheet = "xl/worksheets/sheet1.xml"
        if sheet not in names:
            sheet = sorted(n for n in names if n.startswith("xl/worksheets/sheet"))[0]
        root = ET.fromstring(z.read(sheet))
    rows = []
    for row in root.iter("{%s}row" % NS["m"]):
        vals = {}
        for c in row.findall("m:c", NS):
            t = c.get("t"); v = c.find("m:v", NS); x = None
            if t == "s" and v is not None: x = shared[int(v.text)]
            elif t == "inlineStr":
                x = "".join(tt.text or "" for tt in c.iter("{%s}t" % NS["m"]))
            elif v is not None:
                x = v.text
                if t not in ("str", "b", "e"):
                    try:
                        f = float(x); x = int(f) if f.is_integer() else f
                    except ValueError: pass
            vals[_col(c.get("r"))] = x
        if vals:
            rows.append([vals.get(i) for i in range(max(vals) + 1)])
    return rows

def table(rows):
    """Pierwszy wiersz z co najmniej 3 tekstami = nagłówek. Zwraca listę słowników."""
    for hi, r in enumerate(rows[:10]):
        if sum(1 for x in r if isinstance(x, str) and x.strip()) >= 3:
            head = [(str(x).strip() if x is not None else "") for x in r]
            out = []
            for r2 in rows[hi + 1:]:
                d = {head[i]: r2[i] for i in range(min(len(head), len(r2))) if head[i]}
                if any(v not in (None, "") for v in d.values()): out.append(d)
            return head, out
    return [], []

def kind_of(head):
    h = set(head)
    if "Rodzaj zdarzenia" in h: return "zdarzenia"
    if "LKS" in h or "Kg mleka" in h: return "probny"
    if "Status reprodukcyjny" in h or "Rodzaj zwierzęcia" in h: return "zwierzeta"
    return None

# ------------------------------------------------------------------ pomocnicze
def ymd(v):
    if v is None or v == "": return None
    if isinstance(v, (int, float)):
        if 20000 < v < 80000:
            return (datetime.date(1899, 12, 30) + datetime.timedelta(days=int(v))).isoformat()
        return None
    s = str(v).strip()
    m = re.match(r"(\d{4})-(\d\d)-(\d\d)", s)
    if m: return m.group(0)
    m = re.match(r"(\d\d)\.(\d\d)\.(\d{4})", s)
    if m: return "%s-%s-%s" % (m.group(3), m.group(2), m.group(1))
    return None

def ear_n(s): return re.sub(r"\s", "", str(s or "")).upper()

def nr_s(v):
    if v is None or v == "": return ""
    if isinstance(v, float) and v.is_integer(): v = int(v)
    return str(v).strip()

def num(v):
    if v in (None, ""): return None
    try: return float(str(v).replace(",", "."))
    except ValueError: return None

def add_days(d, n):
    return (datetime.date.fromisoformat(d) + datetime.timedelta(days=n)).isoformat()

CALF = {"J": "F", "B": "M"}

def calf_code(s):
    """'1JŻ' / '1JŻ+1BM' / '2NM' -> (płeć pierwszego żywego cielęcia lub 'X', kod, bliźnięta)"""
    codes = re.findall(r"(\d)([JBN])([ŻM])", s or "")
    if not codes: return None, None
    n = sum(int(c[0]) for c in codes)
    live = [c for c in codes if c[2] == "Ż"]
    sex = (CALF.get(live[0][1]) or "U") if live else "X"
    return sex, "+".join("".join(c) for c in codes) + (" (bliźnięta)" if n > 1 else "")

# ------------------------------------------------------------------ łączenie z bazą
class Merge:
    def __init__(self, dane, now_ms=None):
        self.d = dane
        self.now = now_ms or int(time.time() * 1000)
        self.today = datetime.date.today().isoformat()
        self.cnt = {}
        self._status = []
        self.notes = []
        self._index()

    def _index(self):
        self.by_ear = {}; self.by_nr = {}; self.ev_key = set(); self.ev_by_aid = {}
        for a in self.d["a"].values():
            if a.get("deleted"): continue
            if a.get("ear"): self.by_ear[ear_n(a["ear"])] = a
            if a.get("nr") and not a.get("nrTmp") and not a.get("out"): self.by_nr[str(a["nr"])] = a
        for e in self.d["e"].values():
            if e.get("deleted"): continue
            self.ev_key.add((e.get("aid"), e.get("type"), e.get("date")))
            self.ev_by_aid.setdefault(e.get("aid"), []).append(e)

    def c(self, k, n=1): self.cnt[k] = self.cnt.get(k, 0) + n

    def put(self, kind, rec):
        old = self.d[kind].get(rec["id"])
        rec["updated"] = max(self.now, ((old or {}).get("updated") or 0) + 1)
        self.d["rev"] += 1
        rec["_rev"] = self.d["rev"]
        self.d[kind][rec["id"]] = rec

    # ---- zwierzęta
    def animal(self, ear, nr="", name="", born=None, sex=None, create=True):
        e = ear_n(ear)
        a = self.by_ear.get(e) if e else None
        if not a and nr and nr in self.by_nr and not self.by_nr[nr].get("ear"):
            a = self.by_nr[nr]
        if a: return a, False
        if not create or not e: return None, False
        a = {"id": "sol" + e, "ear": e, "nr": "", "nrTmp": False, "name": "", "born": "", "sex": sex or "F",
             "a2": "", "breed": "", "mother": "", "father": "", "notes": "", "src": "SOL"}
        self.by_ear[e] = a
        return a, True

    def fill(self, a, created, **kw):
        ch = created
        for k, v in kw.items():
            if v in (None, "", [], {}): continue
            if k == "nr":
                if a.get("nr") and not a.get("nrTmp"): continue
                other = self.by_nr.get(v)
                if other is not None and other is not a:
                    self.notes.append("Numer %s: w aplikacji ma go %s, w SOL – %s. Nie zmieniłem, sprawdź." % (v, other.get("name") or other.get("ear") or "inne zwierzę", a.get("name") or a.get("ear")))
                    continue
                a["nr"] = v; a["nrTmp"] = False; self.by_nr[v] = a; ch = True
            elif k in ("lact", "defects", "solStatus", "solTest"):
                if a.get(k) != v: a[k] = v; ch = True
            elif k == "born":
                if not a.get("born") or (len(a["born"]) < 10 and len(v) == 10): a["born"] = v; ch = True
            elif k == "adult":
                if v and not a.get("adult"): a["adult"] = True; ch = True
            elif not a.get(k):
                a[k] = v; ch = True
        if ch:
            self.put("a", a); self.c("zwierzęta nowe" if created else "zwierzęta uzupełnione")
        return a

    # ---- zdarzenia
    def has_ev(self, aid, typ, date, tol=0):
        if tol == 0: return (aid, typ, date) in self.ev_key
        for e in self.ev_by_aid.get(aid, []):
            if e.get("type") == typ and abs((datetime.date.fromisoformat(e["date"]) - datetime.date.fromisoformat(date)).days) <= tol:
                return True
        return False

    def event(self, a, typ, date, tol=0, **f):
        if not date or not a: return None
        if self.has_ev(a["id"], typ, date, tol): return None
        eid = "s_%s_%s_%s" % (a["id"], typ, date)
        if eid in self.d["e"]: return None      # był kiedyś (może usunięty przez użytkownika) – nie wskrzeszam
        e = {"id": eid, "aid": a["id"], "type": typ, "date": date, "src": "SOL"}
        e.update({k: v for k, v in f.items() if v not in (None, "")})
        self.put("e", e)
        self.ev_key.add((a["id"], typ, date)); self.ev_by_aid.setdefault(a["id"], []).append(e)
        self.c({"calving": "wycielenia", "insem": "inseminacje", "preg": "badania cielności", "dry": "zasuszenia",
                "test": "próbne udoje", "note": "notatki", "abort": "ronienia"}.get(typ, typ))
        return e

    # ================================================================ źródła
    def karty(self, cards, only=None):
        """Historia z wydruku kart krów (lista słowników z parse PDF)."""
        for k in cards:
            ear = ear_n(k["tag"])
            if only is not None and ear not in only: continue
            a, cr = self.animal(ear, nr_s(k.get("nr")), create=True)
            sire = k.get("sire"); dam = k.get("dam")
            lact = [x for x in k.get("lact", []) if x.get("lak") != "życ."]
            # 100-dniowa linia pierwszej laktacji – pomiń, gdy jest 305-dniowa
            l2 = []
            for x in lact:
                if x["dni"] == 100 and any(y["lak"] == x["lak"] and y is not x for y in lact): continue
                l2.append({"lak": int(x["lak"]), "dni": x["dni"], "kg": x["kg"], "tl": x["tl"], "bi": x["bi"]})
            beta = k.get("beta") if k.get("beta") in ("A2A2", "A1A2", "A1A1") else ""
            df = k.get("defects") or ""
            df = "" if df in ("Brak danych",) else df
            self.fill(a, cr, nr=nr_s(k.get("nr")), name=(k.get("name") or "").title(), born=k.get("born"),
                      a2=beta, breed=k.get("breed") or "", father=("%s (%s)" % (sire[1], sire[0])) if sire else "",
                      mother=ear_n(dam[0]) if dam else "", lact=l2, defects=df,
                      adult=bool(k.get("calvings")))
            for c in k.get("calvings", []):
                abort = (c.get("type") or "").lower().startswith("poronien")
                sex, code = calf_code(c.get("calves") or "")
                ce = ear_n(c.get("calf"))
                if ce and ce in self.by_ear and not self.by_ear[ce].get("mother"):
                    self.fill(self.by_ear[ce], False, mother=ear)
                fm = bool(code and "J" in code and "B" in code)
                self.event(a, "calving", c["d"], tol=20, calfSex=sex or ("X" if abort else "U"), calfEar=ear_n(c.get("calf")),
                           hard=(c.get("type") == "trudny") or None, irz=True, twins=("bliźnięta" in (code or "")) or None,
                           text=("Poronienie" if abort else "Poród " + (c.get("type") or "")) + (" · " + code if code else "") + " (SOL)"
                                + (" · bliźnięta różnopłciowe: jałówka może być frymartynką (bezpłodna) – zbadaj" if fm else ""))
            for i in k.get("ins", []):
                self.event(a, "insem", i["d"], bull="%s (%s)" % (i["bname"], i["bull"]), semen="konw",
                           text=("krycie naturalne · " if "nsemin" not in i.get("kind", "") else "") + "SOL" + (" · " + i["st"] if i.get("st") and i["st"] != "brak badania" else ""))
            for t in k.get("tests", []):
                self.event(a, "test", t["d"], kg=t.get("kg"), fat=t.get("tl"), prot=t.get("bi"), scc=t.get("lks"), urea=t.get("mocz"))

    def zwierzeta(self, rows):
        seen = set()
        for r in rows:
            ear = ear_n(r.get("Kolczyk"))
            if not ear: continue
            seen.add(ear)
            rodz = (r.get("Rodzaj zwierzęcia") or "").strip()
            sex = "M" if rodz in ("Buhajek", "Buhaj", "Byk", "Wolec") else "F"
            a, cr = self.animal(ear, nr_s(r.get("Nr oborowy")), sex=sex)
            st = (r.get("Status reprodukcyjny") or "").strip()
            self.fill(a, cr, nr=nr_s(r.get("Nr oborowy")), name=(r.get("Nazwa") or "").title(), born=ymd(r.get("Data urodzenia")),
                      sex=sex, adult=(rodz == "Krowa"),
                      solStatus=st + (" · ost. pokrycie " + ".".join(reversed(ymd(r.get("Data zacielenia / ost. pokrycia")).split("-"))) if ymd(r.get("Data zacielenia / ost. pokrycia")) else ""))
            born = ymd(r.get("Data urodzenia"))
            if cr:
                age = (datetime.date.today() - datetime.date.fromisoformat(born)).days / 30.44 if born else None
                if (sex == "M" and age is not None and age >= 12) or (rodz == "Jałówka" and not born):
                    a["out"] = "prawdopodobnie już nie ma w stadzie – w SOL brak ubycia (sprawdź)"; a["outDate"] = self.today
                    self.put("a", a); self.c("stare wpisy oznaczone jako nieobecne")
            self._status.append((a, st, ymd(r.get("Data zacielenia / ost. pokrycia"))))
        return seen

    def finish(self):
        """Status rozrodu z listy zwierząt – po wczytaniu zdarzeń, żeby nie dublować badań."""
        for a, st, d in self._status:
            if d and st in ("Cielna", "Pokryta", "Do kontr. ciel.", "Do badania", "Cielna - do potwierdz."):
                self.event(a, "insem", d, tol=2, semen="konw", text="wg SOL (data ost. pokrycia)")
            if d and st == "Cielna":
                later = [e for e in self.ev_by_aid.get(a["id"], []) if e.get("type") == "preg" and e["date"] >= d]
                if not later:
                    self.event(a, "preg", min(add_days(d, 35), self.today), result="+", text="wg SOL: status cielna (data badania nieznana)")
        self._status = []

    def zdarzenia(self, rows):
        rows = sorted(rows, key=lambda r: 1 if (r.get("Rodzaj zdarzenia") or "").strip() == "Ubycie" else 0)
        for r in rows:
            date = ymd(r.get("Data zdarzenia")); ear = ear_n(r.get("Zwierzę")); typ = (r.get("Rodzaj zdarzenia") or "").strip()
            opis = str(r.get("Opis") or ""); who = r.get("Wykonał") or ""
            if not date or not ear or not typ: continue
            if typ == "Ubycie":
                a, _ = self.animal(ear, create=False)
                if a and not a.get("out"):
                    parts = [p.strip() for p in opis.split(";")]
                    reason = ", ".join(p for p in parts[1:3] if p) or "ubycie"
                    a["out"] = reason; a["outDate"] = date
                    if a.get("nr") and self.by_nr.get(str(a["nr"])) is a: del self.by_nr[str(a["nr"])]
                    self.put("a", a); self.c("wycofane (ubycie)")
                continue
            if typ in ("Przemieszczenie w gospodarstwie",): continue
            if typ == "Przybycie":
                m = re.search(r"Urodzenie:\s*(\w+)", opis)
                sex = "M" if m and m.group(1).lower().startswith(("by", "buh")) else "F"
                a, cr = self.animal(ear, sex=sex)
                self.fill(a, cr, name=(r.get("Nazwa") or "").title(), born=date if "Urodzenie" in opis else None, sex=sex)
                continue
            a, cr = self.animal(ear, nr_s(r.get("Numer oborowy")))
            if cr: self.fill(a, cr, nr=nr_s(r.get("Numer oborowy")), name=(r.get("Nazwa") or "").title())
            if typ == "Pokrycie":
                m = re.search(r"([A-Z]{2}\d{6,12})\s+(.+)$", opis)
                bull = ("%s (%s)" % (m.group(2).strip(), m.group(1))) if m else opis
                self.event(a, "insem", date, tol=2, bull=bull, semen="konw", who=who if who else None,
                           text=None if "Insemin" in opis else opis)
            elif typ == "Badanie cielności":
                res = "-" if re.search(r"niecielna|jałowa", opis, re.I) else "+"
                m = re.search(r"Badanie:\s*([^;]+)", opis)
                self.event(a, "preg", date, result=res, who=who if who and "admin" not in who.lower() else None,
                           text=(m.group(1).strip() if m else None))
            elif typ == "Wycielenie":
                sex, code = calf_code(opis)
                extra = [p.strip() for p in opis.split(";")[1:] if p.strip() and not re.match(r"\d[JBN][ŻM]", p.strip())]
                self.event(a, "calving", date, tol=20, calfSex=sex or "U", irz=True, hard=("trudny" in opis.lower()) or None,
                           text="SOL" + (" · " + code if code else "") + (" · " + "; ".join(extra) if extra else ""))
                self.fill(a, False, adult=True)
            elif typ == "Zasuszenie":
                self.event(a, "dry", date, tol=3)
            elif typ == "Diagnoza":
                self.event(a, "note", date, text="Diagnoza (SOL): " + opis)
            else:
                self.event(a, "note", date, text="%s (SOL): %s" % (typ, opis))

    def probny(self, rows):
        for r in rows:
            ear = ear_n(r.get("Kolczyk")); d = ymd(r.get("Data ost. próbnego doju"))
            if not ear: continue
            a, cr = self.animal(ear, nr_s(r.get("Nr oborowy")))
            if cr: self.fill(a, cr, nr=nr_s(r.get("Nr oborowy")), name=(r.get("Nazwa") or "").title())
            lc = ymd(r.get("Data ost. wycielenia"))
            if lc: self.event(a, "calving", lc, tol=20, calfSex="U", irz=True, text="wg SOL (data ost. wycielenia)")
            if not d or num(r.get("Kg mleka")) is None: continue
            self.event(a, "test", d, kg=num(r.get("Kg mleka")), fat=num(r.get("% tłuszczu")), prot=num(r.get("% białka")),
                       scc=num(r.get("LKS")), urea=num(r.get("Mocznik")), lac=num(r.get("% laktozy")))

    def summary(self):
        s = ", ".join("%s: %d" % (k, v) for k, v in sorted(self.cnt.items())) or "nic nowego"
        return s

# ------------------------------------------------------------------ folder importu
def import_folder(dane, folder, log=print):
    """Wczytuje wszystkie pliki z folderu „import”, przenosi je do „import/wczytane”.
    Zwraca liczbę zmienionych rekordów (0 = nic)."""
    if not os.path.isdir(folder): return 0
    files = [f for f in os.listdir(folder) if f.lower().endswith((".xlsx", ".json")) and not f.startswith("~$")]
    if not files: return 0
    rev0 = dane["rev"]
    mg = Merge(dane)
    parsed = []
    for f in files:
        p = os.path.join(folder, f)
        try:
            if f.lower().endswith(".json"):
                with open(p, encoding="utf-8") as fh: js = json.load(fh)
                parsed.append((1, f, "karty", js.get("karty", js) if isinstance(js, dict) else js))
            else:
                head, rows = table(read_xlsx(p)); k = kind_of(head)
                if not k: log("  ? %s – nie rozpoznaję tego pliku, pomijam" % f); continue
                parsed.append(({"zwierzeta": 0, "karty": 1, "zdarzenia": 2, "probny": 3}[k], f, k, rows))
        except Exception as ex:
            log("  ! %s – błąd odczytu: %s" % (f, ex))
    parsed.sort(key=lambda x: x[0])
    names = {"karty": "historia z kart krów", "zwierzeta": "lista zwierząt", "zdarzenia": "zdarzenia", "probny": "próbny udój"}
    for _, f, k, data in parsed + [(9, "", "finish", None)]:
        before = dict(mg.cnt)
        if k == "finish":
            mg.finish()
            diff = {x: mg.cnt[x] - before.get(x, 0) for x in mg.cnt if mg.cnt[x] - before.get(x, 0)}
            if diff: log("  ✓ status rozrodu z listy zwierząt: " + ", ".join("%s %d" % (a, b) for a, b in diff.items()))
            continue
        getattr(mg, k)(data)
        diff = {x: mg.cnt[x] - before.get(x, 0) for x in mg.cnt if mg.cnt[x] - before.get(x, 0)}
        log("  ✓ %s (%s): %s" % (f, names[k], ", ".join("%s %d" % (a, b) for a, b in diff.items()) or "nic nowego"))
    for n in mg.notes: log("  ! " + n)
    done = os.path.join(folder, "wczytane"); os.makedirs(done, exist_ok=True)
    stamp = time.strftime("%Y-%m-%d_%H%M")
    for _, f, _, _ in parsed:
        if not f: continue
        try: shutil.move(os.path.join(folder, f), os.path.join(done, stamp + "_" + f))
        except OSError: pass
    try:
        with open(os.path.join(folder, "raport.txt"), "a", encoding="utf-8") as fh:
            fh.write("%s  %s\n" % (time.strftime("%Y-%m-%d %H:%M"), mg.summary()))
            for n in mg.notes: fh.write("   ! %s\n" % n)
    except OSError: pass
    return dane["rev"] - rev0
