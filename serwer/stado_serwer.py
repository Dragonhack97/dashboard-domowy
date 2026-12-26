# -*- coding: utf-8 -*-
"""
Stado Serwer – wspólne dane aplikacji „Stado” dla telefonu i tabletu.
Uruchom na mini PC; telefon i tablet w tym samym Wi-Fi łączą się z adresem, który pokaże okno.
Dane: folder „StadoDane” obok programu (stado.json + codzienne kopie w „kopie”).
"""
import json, os, sys, socket, threading, shutil, time, datetime, uuid
import sol_import
for _s in (sys.stdout, sys.stderr):
    try: _s.reconfigure(errors="replace")
    except Exception: pass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8765
NAZWA = "Stado Serwer"

def folder_programu():
    if getattr(sys, "frozen", False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))

BAZA = os.path.join(folder_programu(), "StadoDane")
PLIK = os.path.join(BAZA, "stado.json")
KOPIE = os.path.join(BAZA, "kopie")
IMPORT = os.path.join(BAZA, "import")
os.makedirs(KOPIE, exist_ok=True)
os.makedirs(IMPORT, exist_ok=True)

lock = threading.Lock()

def wczytaj():
    if os.path.exists(PLIK):
        try:
            with open(PLIK, "r", encoding="utf-8") as f:
                d = json.load(f)
                d.setdefault("rev", 0); d.setdefault("a", {}); d.setdefault("e", {}); d.setdefault("m", {}); d.setdefault("f", {})
                d.setdefault("dbId", uuid.uuid4().hex[:12])
                return d
        except Exception as ex:
            print("!! Nie mogę odczytać bazy:", ex)
            shutil.copy(PLIK, PLIK + ".uszkodzony-" + str(int(time.time())))
    return {"rev": 0, "a": {}, "e": {}, "m": {}, "f": {}, "dbId": uuid.uuid4().hex[:12]}

dane = wczytaj()

def zapisz():
    tmp = PLIK + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(dane, f, ensure_ascii=False)
    os.replace(tmp, PLIK)
    # kopia dzienna (trzymamy 90 ostatnich)
    dzis = datetime.date.today().isoformat()
    kop = os.path.join(KOPIE, "stado-" + dzis + ".json")
    if not os.path.exists(kop):
        shutil.copy(PLIK, kop)
        stare = sorted(x for x in os.listdir(KOPIE) if x.startswith("stado-"))
        for x in stare[:-90]:
            try: os.remove(os.path.join(KOPIE, x))
            except OSError: pass

def strona_html():
    for p in (os.path.join(folder_programu(), "stado.html"),
              os.path.join(getattr(sys, "_MEIPASS", ""), "stado.html")):
        if p and os.path.exists(p):
            with open(p, "rb") as f:
                return f.read()
    return "<h1>Brak pliku stado.html</h1>".encode("utf-8")

class H(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def do_GET(self):
        if self.path.startswith("/api/ping"):
            with lock:
                self._json({"ok": True, "name": NAZWA, "rev": dane["rev"], "dbId": dane["dbId"], "now": int(time.time()*1000), "zwierzat": sum(1 for x in dane["a"].values() if not x.get("deleted"))})
        elif self.path in ("/", "/index.html", "/stado.html"):
            b = strona_html()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers(); self.wfile.write(b)
        else:
            self._json({"error": "nie ma"}, 404)

    def do_POST(self):
        if not self.path.startswith("/api/sync"):
            self._json({"error": "nie ma"}, 404); return
        try:
            n = int(self.headers.get("Content-Length", "0"))
            req = json.loads(self.rfile.read(n).decode("utf-8") or "{}")
        except Exception:
            self._json({"error": "zle dane"}, 400); return
        since = int(req.get("since") or 0)
        with lock:
            zmienione = 0
            for ch in req.get("changes", []):
                k, r = ch.get("k"), ch.get("r")
                if k not in ("a", "e", "m", "f") or not isinstance(r, dict) or "id" not in r:
                    continue
                ist = dane[k].get(r["id"])
                if ist is None or (r.get("updated") or 0) >= (ist.get("updated") or 0):
                    dane["rev"] += 1
                    r["_rev"] = dane["rev"]
                    dane[k][r["id"]] = r
                    zmienione += 1
            if zmienione:
                zapisz()
                print(time.strftime("%H:%M:%S"), "zapisano zmian:", zmienione, "od", self.client_address[0])
            out = []
            for k in ("a", "e", "m", "f"):
                for r in dane.get(k, {}).values():
                    if (r.get("_rev") or 0) > since:
                        out.append({"k": k, "r": r})
            self._json({"rev": dane["rev"], "dbId": dane["dbId"], "now": int(time.time()*1000), "changes": out})

def pilnuj_importu():
    """Co 20 s sprawdza folder StadoDane\\import – pliki z SOL wczytuje do bazy."""
    while True:
        try:
            pliki = [f for f in os.listdir(IMPORT) if f.lower().endswith((".xlsx", ".json")) and not f.startswith("~$")]
            if pliki:
                time.sleep(3)  # poczekaj, aż plik skończy się kopiować
                print(time.strftime("%H:%M:%S"), "Import z SOL:")
                with lock:
                    n = sol_import.import_folder(dane, IMPORT)
                    if n: zapisz()
                print("  Gotowe – zmienionych wpisów:", n, "(telefon i tablet pobiorą je przy synchronizacji)")
        except Exception as ex:
            print("!! Błąd importu:", ex)
        time.sleep(20)

def adresy_ip():
    ips = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80)); ips.add(s.getsockname()[0]); s.close()
    except OSError:
        pass
    try:
        for i in socket.gethostbyname_ex(socket.gethostname())[2]:
            if not i.startswith("127."): ips.add(i)
    except OSError:
        pass
    return sorted(ips)

if __name__ == "__main__":
    if not os.path.exists(PLIK):
        zapisz()
    threading.Thread(target=pilnuj_importu, daemon=True).start()
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), H)
    print("=" * 56)
    print("  STADO SERWER – działa. Nie zamykaj tego okna.")
    print("=" * 56)
    print("  W aplikacji Stado (Więcej → Adres serwera) wpisz:")
    for ip in adresy_ip():
        print("     ", ip + ":" + str(PORT))
    print("  Na tym komputerze w przeglądarce:  http://localhost:%d" % PORT)
    print("  Dane i kopie zapasowe:", BAZA)
    print("  Zwierząt w bazie:", sum(1 for x in dane["a"].values() if not x.get("deleted")))
    print("=" * 56)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
