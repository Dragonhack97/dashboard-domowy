/* Moduły tematyczne dashboardu. Każdy moduł: paleta, sezony (lista), warunki na dziś, scena.
   Daty w formacie MM-DD. Składnia celowo stara (ES5) – działa na WebView z Androida 5–8.
   Okresy i wymiary ochronne ryb: rozporządzenie MRiRW z 12.07.2023 (Dz.U. 2023 poz. 1373). */
window.makeModules = function(U){
"use strict";
var deg=U.deg, pad=U.pad;
function pl(v,n){ return v.toFixed(n===undefined?1:n).replace(".",","); }
function it(n,c,r,rows,w){ return {n:n,c:c,r:r,rows:rows,w:w}; }
function has(v){ return v!==null&&v!==undefined&&!isNaN(v); }

/* ---------- pomocnicze: pogoda ---------- */
function sum(a,f,t){ var s=0; for(var i=Math.max(0,f);i<=t&&i<a.length;i++) s+=a[i]||0; return s; }
function dayHours(x,d){ var r=[], k=x.D.time[d]; for(var i=0;i<x.H.time.length;i++) if(x.H.time[i].slice(0,10)===k) r.push(i); return r; }
function longest(list){ var b=[],c=[]; for(var i=0;i<list.length;i++){ if(c.length&&list[i]===c[c.length-1]+1) c.push(list[i]); else c=[list[i]]; if(c.length>b.length) b=c.slice(); } return b; }
function span(x,l){ return l.length?+x.H.time[l[0]].slice(11,13)+"–"+(+x.H.time[l[l.length-1]].slice(11,13)+1):"–"; }
function rows(x,n,fn){ var r=[]; for(var d=x.di;d<x.di+n&&d<x.D.time.length;d++) r.push([x.dn(d)].concat(fn(d))); return r; }
function ok(b){ return b?'<span style="color:#3f9a4a">✓</span>':'<span style="opacity:.45">–</span>'; }
function rain14(x,n){ var p=x.P; if(!p||!p.daily) return null; var t=p.daily.time.indexOf(x.today); if(t<0) return null; return sum(p.daily.precipitation_sum,t-n,t-1); }
function mean(x,n){ var p=x.P; if(!p||!p.daily) return null; var t=p.daily.time.indexOf(x.today); if(t<0) return null; var s=0,c=0; for(var i=Math.max(0,t-n);i<t;i++){ var a=p.daily.temperature_2m_min[i],b=p.daily.temperature_2m_max[i]; if(has(a)&&has(b)){ s+=(a+b)/2; c++; } } return c?s/c:null; }
function press(x){ var p=x.P; if(!p||!p.hourly) return null; var i=p.hourly.time.indexOf(x.H.time[x.s]); if(i<24) return null; var a=p.hourly.pressure_msl; return has(a[i])&&has(a[i-24])?{v:a[i],d:a[i]-a[i-24]}:null; }
function mm(v){ return v===null?"–":pl(v,v<10?1:0)+" mm"; }
var G="#3f8a3a", Y="#c98a1e", R="#b5432e", N="#7d8f86";

/* ---------- pomocnicze: rysowanie ---------- */
function ci(x,y,r,f,e){ return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'"'+(e||"")+'/>'; }
function re(x,y,w,h,f,e){ return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'"'+(e||"")+'/>'; }
function pa(d,f,e){ return '<path d="'+d+'" fill="'+f+'"'+(e||"")+'/>'; }
function li(d,c,w,e){ return '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"'+(e||"")+'/>'; }
function an(cls,x,y,s){ return '<g class="'+cls+'" style="transform-origin:'+x+'px '+y+'px">'+s+'</g>'; }
function at(x,y,k,s){ return '<g transform="translate('+x+' '+y+') scale('+k+')">'+s+'</g>'; }
function flower(x,y,c,h){ return li("M"+x+" "+y+"v-"+h,"#5f8f4a",1.6)+ci(x-2.4,y-h,2.2,c)+ci(x+2.4,y-h,2.2,c)+ci(x,y-h-2.4,2.2,c)+ci(x,y-h+2.4,2.2,c)+ci(x,y-h,1.7,"#ffd84d"); }
function lav(x,y,h){ var s=li("M"+x+" "+y+"v-"+h,"#6f9a62",1.4); for(var i=0;i<4;i++) s+=ci(x+(i%2?1.2:-1.2),y-h+i*2.6,1.9,"#8d6cc4"); return s; }
function shroom(cap){ return pa("M-6 0q-3-13 0-20h12q3 7 0 20q-6 3-12 0z","#f3e6cf")+pa("M-17-18q1-17 17-17t17 17q-17 5-34 0z",cap)+pa("M-10-27q4-5 9-5","none",' stroke="#fff" stroke-opacity=".35" stroke-width="2.500" stroke-linecap="round"'); }
function spruce(o,x,y,k){ return at(x,y,k,re(-4,-8,8,12,"#6b4329")+pa("M0 -78 L18 -50 H10 L26 -28 H15 L32 -6 H-32 L-15 -28 H-26 L-10 -50 H-18Z",o.dark?"#1f4537":"#35694a")+(o.snowy?pa("M0 -78 L18 -50 Q8 -57 0 -51 Q-8 -57 -18 -50Z M-26 -28 L-12 -47 Q0 -38 12 -47 L26 -28 Q10 -36 0 -29 Q-10 -36 -26 -28Z","#fff"):"")); }
function leafy(o,x,y,k){ var m=o.mon, c=o.snowy||m===11||m<3?null:(m===9||m===10?"#d08a35":(o.dark?"#2f5a3a":"#6da34f")); return at(x,y,k,li("M0 0V-34M0-22l-12-14M0-26l12-13","#6b4329",6)+(c?ci(-13,-42,16,c)+ci(13,-43,16,c)+ci(0,-56,18,c)+ci(0,-38,14,c):li("M-12-36l-8-10M-12-36l1-13M12-39l9-9M12-39l-1-13M0-34v-20","#6b4329",3))); }
function person(o,shirt,hat,x,y,k,extra){ return at(x,y,k,re(-8,-22,6,22,"#4a5568",' rx="2"')+re(2,-22,6,22,"#4a5568",' rx="2"')+pa("M-11-22v-18q0-9 11-9t11 9v18z",shirt)+ci(0,-57,8.5,"#f0c39a")+hat+(extra||"")); }

/* ================================================= DANE ================================================= */
var MEDW="Opis tradycyjnego użycia, nie porada medyczna. Przy lekach, w ciąży, przy karmieniu i dla dzieci pytaj lekarza lub farmaceutę.";

var HERB=[
 it("Pokrzywa","lisc",[["04-15","06-30"]],[["Co zbierać","młode liście i szczyty pędów, przed kwitnieniem lub na jego początku"],["Gdzie","żyzne zarośla, brzegi łąk; z dala od dróg i pól po oprysku"],["Co zrobić","susz na herbatę, zupa z młodych liści, pesto, płukanka do włosów"]],"Zbieraj w rękawicach. Może wpływać na działanie leków moczopędnych i przeciwzakrzepowych."),
 it("Mniszek – kwiaty","kwiat",[["04-20","05-20"]],[["Co zbierać","w pełni otwarte kwiaty w słoneczne południe"],["Gdzie","łąki bez nawozu i oprysków; zostaw część pszczołom"],["Syrop „miodek”","Ok. 400 kwiatów i 2 cytryny gotuj 15–20 min w 1 l wody, odstaw na noc, przecedź. Dodaj 1 kg cukru i gotuj na małym ogniu, aż zgęstnieje. Gorący do słoików."]],"Nie dla uczulonych na rośliny astrowate."),
 it("Czarny bez – kwiaty","kwiat",[["05-20","06-20"]],[["Co zbierać","całe baldachy, świeżo rozwinięte, kremowe, w suchy dzień; odetnij grube łodyżki"],["Gdzie","zarośla, brzegi lasów, z dala od szos"],["Syrop z kwiatów","Zagotuj 2 l wody z 2 kg cukru. Zalej ok. 40 baldachów i 3 pokrojone cytryny, odstaw na 24 h. Przecedź, zagotuj i gorący wlej do butelek."]],"Surowe kwiaty, owoce, liście i łodygi szkodzą (sambunigryna) – zawsze gotuj lub susz. Nie pomyl z trującym bzem hebd: to niska roślina zielna, nie krzew."),
 it("Czarny bez – owoce","owoc",[["08-20","10-10"]],[["Co zbierać","całe baldachy, gdy wszystkie owoce są czarne; zielone odrzuć"],["Gdzie","zarośla, miedze, brzegi lasów"],["Syrop z owoców","1 kg obranych owoców i 0,5 l wody gotuj co najmniej 20–30 min, przetrzyj. Dodaj 0,5 kg cukru i sok z cytryny, gotuj jeszcze 10 min. Gorący do butelek i zapasteryzuj."]],"Nigdy na surowo – surowe i niedojrzałe owoce wywołują wymioty i biegunkę."),
 it("Młode pędy sosny","kwiat",[["05-01","05-31"]],[["Co zbierać","jasne, miękkie przyrosty do ok. 10 cm, po kilka z drzewa, nigdy ze szczytu"],["Gdzie","tylko własna działka lub za zgodą właściciela albo leśniczego"],["Syrop sosnowy","Pokrojone pędy zasypuj warstwami cukrem (1:1) w słoju. Trzymaj 2–4 tygodnie w cieple i wstrząsaj, potem zlej, zagotuj i rozlej."]],"W lasach państwowych obrywanie pędów jest zabronione."),
 it("Akacja (robinia) – kwiaty","kwiat",[["05-20","06-10"]],[["Co zbierać","białe grona tuż po rozwinięciu"],["Co zrobić","kwiaty w cieście naleśnikowym, syrop jak z kwiatów bzu"]],"Jadalne są tylko kwiaty. Kora, liście i strąki są trujące."),
 it("Głóg – kwiat z liściem","kwiat",[["05-05","06-05"]],[["Co zbierać","kwitnące końcówki gałązek z młodymi liśćmi, na początku kwitnienia"],["Co zrobić","susz na herbatę"]],"Działa na serce i ciśnienie – przy lekach kardiologicznych tylko po rozmowie z lekarzem."),
 it("Rumianek","kwiat",[["05-20","07-31"]],[["Co zbierać","koszyczki, gdy białe płatki stoją poziomo; w środku koszyczek jest pusty i pachnie"],["Gdzie","miedze i pola bez oprysków"],["Co zrobić","susz w cieniu na herbatę i okłady"]],"Uczula osoby wrażliwe na astrowate."),
 it("Babka lancetowata","lisc",[["05-10","09-15"]],[["Co zbierać","zdrowe liście w czasie kwitnienia; susz szybko, ściemniałe wyrzuć"],["Syrop z babki","Liście umyj, osusz, posiekaj i przesyp cukrem 1:1 w słoju. Po 2 tygodniach w cieple odcedź, zagotuj i rozlej."]],"Przy lekach przeciwzakrzepowych zapytaj lekarza."),
 it("Lipa – kwiat","kwiat",[["06-10","07-15"]],[["Co zbierać","kwiatostany z jasną podsadką, na początku kwitnienia, w słoneczny dzień"],["Gdzie","parki i aleje z dala od ruchu"],["Co zrobić","susz w przewiewie na herbatę na zimę; syrop: zalej wrzącym syropem cukrowym z cytryną, odstaw na 24 h, zagotuj"]]),
 it("Krwawnik","ziele",[["06-10","09-15"]],[["Co zbierać","górne kwitnące części pędów, na początku kwitnienia, przed południem"],["Gdzie","suche łąki i miedze"],["Co zrobić","susz na herbatę i do kąpieli"]],"Uczula wrażliwych na astrowate. Nie w ciąży. Nie pomyl z trującymi baldaszkowatymi."),
 it("Dziurawiec","ziele",[["06-20","08-15"]],[["Co zbierać","kwitnące szczyty pędów; roztarty pąk barwi palce na czerwono"],["Gdzie","suche łąki, nasypy z dala od torów i dróg"],["Olej dziurawcowy","Świeże, podsuszone kwiaty zalej olejem, trzymaj ok. 3 tygodnie w jasnym miejscu, przecedź. Do skóry, wieczorem."]],"Osłabia działanie wielu leków, m.in. antykoncepcji, leków na serce i przeciwdepresyjnych. Uczula skórę na słońce."),
 it("Macierzanka","ziele",[["06-15","08-31"]],[["Co zbierać","kwitnące pędy bez zdrewniałych części, przed południem"],["Gdzie","piaszczyste, suche murawy i skraje borów"],["Co zrobić","susz na herbatę, przyprawa do mięs, dodatek do syropu z sosny"]]),
 it("Skrzyp polny","ziele",[["06-01","08-31"]],[["Co zbierać","zielone, płonne pędy letnie"],["Co zrobić","susz; wywar do płukania włosów i do oprysku roślin w ogrodzie"]],"Bierz tylko skrzyp polny – skrzyp błotny jest trujący i łatwo je pomylić."),
 it("Mięta","ziele",[["06-15","08-31"]],[["Co zbierać","ziele tuż przed kwitnieniem, w suchy ranek po rosie"],["Syrop miętowy","Zagotuj 1 l wody z 1 kg cukru, wrzuć 2 duże pęczki mięty i sok z 2 cytryn, odstaw na noc, przecedź, zagotuj."]]),
 it("Nagietek","kwiat",[["06-15","09-30"]],[["Co zbierać","rozwinięte kwiaty w słoneczne południe"],["Maceraty","Wysuszone płatki zalej olejem na 3–4 tygodnie, przecedź – baza do maści."]],"Uczula wrażliwych na astrowate."),
 it("Lawenda","kwiat",[["06-20","08-15"]],[["Co zbierać","kłosy, gdy rozwija się 1/3 kwiatów, w suchy ranek"],["Co zrobić","bukiety i saszetki do szafy, cukier lawendowy, syrop do lemoniady"]]),
 it("Piołun","ziele",[["07-01","08-31"]],[["Co zbierać","liście i górne kwitnące pędy, gdy rozwijają się pierwsze żółte koszyczki"],["Gdzie","suche miedze, przydroża z dala od ruchu, nieużytki"],["Co zrobić","susz w pęczkach w cieniu. Bardzo gorzki: tradycyjnie słaby napar przed jedzeniem i nalewki. Na słodki syrop się nie nadaje. Pęczki w szafie odstraszają mole."]],"Zawiera tujon: tylko krótko i w małych ilościach, według ulotki zielarskiej. Nie w ciąży, przy karmieniu, padaczce, wrzodach ani dla dzieci."),
 it("Malina – owoce i liście","owoc",[["06-20","08-31"]],[["Co zbierać","dojrzałe owoce; liście od maja do lipca"],["Sok malinowy","1 kg malin zasyp 0,7 kg cukru, odstaw na dobę, odcedź, podgrzej i zapasteryzuj."]]),
 it("Dzika róża","owoc",[["08-25","11-15"]],[["Co zbierać","czerwone, jeszcze twarde owoce; po przymrozku są słodsze"],["Syrop z róży","1 kg owoców oczyść z pestek i włosków, zalej 1 l wrzątku, zmiel, krótko podgrzej, przecedź przez gęste płótno. Dodaj 0,5 kg cukru, zagotuj i rozlej."]],"Dokładnie usuń włoski ze środka – drażnią gardło i jelita."),
 it("Aronia","owoc",[["08-15","09-30"]],[["Co zbierać","czarne, dojrzałe owoce"],["Syrop z aronii","Przemroź owoce 2 dni (mniej cierpkie). 1 kg gotuj 20 min w 1 l wody z liśćmi wiśni, przecedź, dodaj 0,7 kg cukru i cytrynę, zagotuj."]],"Może obniżać ciśnienie."),
 it("Jarzębina","owoc",[["09-10","10-31"]],[["Co zbierać","dojrzałe grona, najlepiej po pierwszym przymrozku"],["Co zrobić","przemroź i zagotuj: dżem z jabłkami, nalewka, dodatek do mięs"]],"Nie jedz surowej – szkodzi na żołądek. Po ugotowaniu jest bezpieczna."),
 it("Głóg – owoce","owoc",[["09-01","10-31"]],[["Co zbierać","czerwone, jędrne owoce"],["Co zrobić","susz na herbatę, konfitura, nalewka"]],"Działa na serce i ciśnienie – przy lekach kardiologicznych zapytaj lekarza."),
 it("Tarnina","owoc",[["10-01","11-20"]],[["Co zbierać","granatowe owoce po przymrozku (albo przemroź w domu)"],["Syrop z tarniny","1 kg owoców zalej 1 l wrzątku na dobę, przecedź, dodaj 0,7 kg cukru, gotuj 10 min."]],"Pestek nie rozgniataj i nie jedz."),
 it("Korzeń mniszka","korzen",[["03-10","04-10"],["09-15","10-31"]],[["Co zbierać","korzenie roślin starszych niż rok; umyj i od razu susz"],["Co zrobić","herbata, po uprażeniu „kawa” z mniszka"]],"Nie przy kamicy i niedrożności dróg żółciowych.")
];

var FOREST=[
 it("Czarna jagoda (borówka)","jagoda",[["06-25","08-31"]],[["Gdzie","bory sosnowe i świerkowe, kwaśna gleba"],["Najlepiej","lipiec"],["Pomysł","pierogi, jagodzianki, mrożenie na zimę"]],"Przed jedzeniem umyj. Nie pomyl z trującą wilczą jagodą (pojedyncze, błyszczące, duże owoce)."),
 it("Poziomka","owoc",[["06-01","07-15"]],[["Gdzie","nasłonecznione skraje, zręby, polany"],["Pomysł","na surowo, z twarogiem, dżem"]]),
 it("Malina leśna","owoc",[["06-25","08-25"]],[["Gdzie","zręby, skraje, przecinki"],["Pomysł","sok na zimę"]]),
 it("Jeżyna","owoc",[["08-01","10-10"]],[["Gdzie","skraje lasów, miedze, zręby"],["Pomysł","dżem, ciasto, nalewka"]]),
 it("Borówka brusznica","owoc",[["08-15","10-15"]],[["Gdzie","suche bory sosnowe"],["Pomysł","konfitura z gruszką do mięs"]]),
 it("Żurawina","owoc",[["09-10","11-15"]],[["Gdzie","torfowiska i mokradła – uważaj na grząski teren"],["Pomysł","po przymrozku słodsza; sos, sok, suszenie"]],"Nie zbieraj w rezerwatach i parkach narodowych."),
 it("Kurka","grzyb",[["06-01","10-20"]],[["Gdzie","mech, bory i dąbrowy, często w grupach"],["Po czym poznać","żółta, listewki zbiegają na trzon, pachnie owocowo"],["Pomysł","na maśle, z jajecznicą; do suszenia słaba"]],"Podobna lisówka pomarańczowa ma gęste, cienkie, pomarańczowe blaszki."),
 it("Borowik szlachetny","grzyb",[["06-15","10-31"]],[["Gdzie","świerki, sosny, dęby, buki; skraje i drogi leśne"],["Najlepiej","sierpień i wrzesień, 7–10 dni po solidnym deszczu"],["Pomysł","suszenie, sosy, zupa"]],"Goryczak żółciowy ma różowiejące rurki i gorzki miąższ."),
 it("Koźlarz","grzyb",[["06-15","10-31"]],[["Gdzie","babka pod brzozą, czerwony pod osiką"],["Po czym poznać","trzon z ciemnymi łuskami"],["Pomysł","sos, suszenie; po ugotowaniu ciemnieje"]],"Zawsze dobrze ugotuj – niedogotowany szkodzi."),
 it("Maślak","grzyb",[["06-20","10-31"]],[["Gdzie","pod sosną i modrzewiem, młodniki, trawiaste drogi"],["Pomysł","marynata, sos; zdejmij śliską skórkę"]]),
 it("Podgrzybek brunatny","grzyb",[["07-15","11-15"]],[["Gdzie","bory sosnowe i świerkowe, w mchu"],["Po czym poznać","rurki sinieją po naciśnięciu"],["Najlepiej","wrzesień i październik"],["Pomysł","suszenie, marynata"]]),
 it("Rydz","grzyb",[["08-15","10-31"]],[["Gdzie","młodniki sosnowe, trawa"],["Po czym poznać","pomarańczowe mleczko, plamy zielenieją"],["Pomysł","smażony na maśle, kiszony"]],"Mleczaj wełnianka ma włochaty brzeg i białe, piekące mleczko."),
 it("Czubajka kania","grzyb",[["07-15","10-31"]],[["Gdzie","skraje, polany, łąki, świetliste lasy"],["Po czym poznać","duża, ruchomy pierścień, wzorek na trzonie"],["Pomysł","kapelusz panierowany jak kotlet"]],"Śmiertelnie groźna pomyłka: muchomor sromotnikowy (biała pochwa u podstawy, pierścień nieruchomy). Nie masz pewności – zostaw."),
 it("Opieńka","grzyb",[["09-10","11-20"]],[["Gdzie","kępami na pniakach i u podstawy drzew"],["Pomysł","marynata, sos"]],"Obgotuj co najmniej 15–20 min i wylej wodę. Trująca maślanka wiązkowa ma zielonkawe blaszki."),
 it("Boczniak","grzyb",[["10-15","03-15"]],[["Gdzie","pnie drzew liściastych, dachówkowato"],["Kiedy","po pierwszych chłodach i w odwilże"],["Pomysł","jak kotlet, flaczki"]]),
 it("Zimówka (płomiennica)","grzyb",[["11-15","03-15"]],[["Gdzie","kępami na pniach wierzb, topól, buków"],["Po czym poznać","miodowy, śliski kapelusz, trzon ciemny i aksamitny"]],"Podobna hełmówka jadowita jest śmiertelna – ma pierścień i gładki trzon. Tylko dla wprawnych.")
];

function fish(n,c,wat,lo,hi,r,ban,wym,rowsX,w){ var f=it(n,c,r,rowsX,w); f.wat=wat; f.lo=lo; f.hi=hi; f.ban=ban; f.wym=wym; return f; }
var FISH=[
 fish("Szczupak","drap","JR",4,19,[["05-01","06-30"],["09-01","12-15"]],["01-01","04-30"],"45 cm",[["Gdzie","trzcinowiska, spady, zatopione drzewa"],["Przynęta","wobler, guma, obrotówka, wahadłówka"],["Pogoda","pochmurno, lekki wiatr, spadek ciśnienia"]]),
 fish("Sandacz","drap","JR",6,22,[["06-01","07-15"],["09-01","11-30"]],["03-01","05-31"],"45 cm",[["Gdzie","twarde dno, górki, główki, nurt"],["Przynęta","guma z opadu, żywiec"],["Pora","zmierzch, noc, świt"]]),
 fish("Okoń","drap","JR",5,22,[["05-01","11-15"]],null,"brak w przepisach krajowych",[["Gdzie","górki, pomosty, skraj roślinności"],["Przynęta","małe gumy, obrotówki, robak"],["Pogoda","stabilna, lekki wiatr"]]),
 fish("Sum","drap","R",17,32,[["06-01","09-20"]],["01-01","05-31"],"70 cm",[["Gdzie","głębokie doły i rynny dużych rzek"],["Przynęta","pęk rosówek, żywiec, duże gumy"],["Pogoda","ciepłe, parne noce, przed burzą"]],"Burza: zejdź z wody i odłóż wędkę z węgla – przewodzi prąd."),
 fish("Boleń","drap","R",10,26,[["05-01","10-15"]],null,"40 cm",[["Gdzie","przelewy, główki, warkocze nurtu"],["Przynęta","szybko prowadzone woblery i cykady"]]),
 fish("Pstrąg potokowy","drap","R",3,18,[["03-01","08-31"]],["09-01","12-31"],"30 cm (górna Wisła, San i górna Odra 25 cm)",[["Gdzie","chłodne rzeki i potoki, podmyte brzegi"],["Przynęta","mucha, małe woblery i obrotówki"]],"W górnej Wiśle z Sanem i w górnej Odrze okres ochronny trwa do 31 stycznia."),
 fish("Lipień","drap","R",2,15,[["09-01","11-30"]],["03-01","05-31"],"30 cm",[["Gdzie","równy nurt, żwirowe dno"],["Przynęta","mucha sucha i nimfa"]]),
 fish("Węgorz","drap","JR",14,28,[["05-01","09-30"]],["12-01","03-31"],"50 cm",[["Gdzie","muliste dno, zatopione korzenie"],["Pora","ciepłe, ciemne noce, po deszczu"],["Przynęta","rosówka, martwa rybka"]]),
 fish("Miętus","drap","R",-10,7,[["10-15","11-30"],["03-01","03-20"]],["12-01","02-29"],"25 cm (dolna Odra 30 cm)",[["Gdzie","kamieniste dno, główki"],["Pora","zimne, deszczowe noce"],["Przynęta","rosówka, kawałek rybki"]]),
 fish("Karp","spok","J",14,30,[["05-01","10-15"]],null,"wg regulaminu łowiska",[["Gdzie","blaty, spady, okolice trzcin"],["Przynęta","kulki, pellet, kukurydza"],["Pogoda","ciepło, wiatr spychający pokarm do brzegu"]]),
 fish("Leszcz","spok","JR",10,27,[["05-15","10-15"]],null,"wg regulaminu łowiska",[["Gdzie","głębsze blaty, spokojny nurt"],["Przynęta","robaki, kukurydza, obfita zanęta"]]),
 fish("Lin","spok","J",15,30,[["05-15","09-15"]],null,"25 cm",[["Gdzie","zarośnięte, muliste zatoki"],["Pora","świt i zmierzch"],["Przynęta","czerwony robak, kukurydza"]]),
 fish("Karaś","spok","J",15,30,[["05-15","09-15"]],null,"wg regulaminu łowiska",[["Gdzie","małe, zarośnięte wody"],["Przynęta","ciasto, kukurydza, biały robak"]]),
 fish("Płoć","spok","JR",4,22,[["03-15","05-15"],["09-01","11-15"]],null,"wg regulaminu łowiska",[["Gdzie","skraj roślin, spokojna woda"],["Przynęta","biały robak, ochotka, pinka"]]),
 fish("Kleń","spok","R",6,26,[["04-15","10-31"]],null,"25 cm",[["Gdzie","nawisy drzew, bystrza"],["Przynęta","woblerki, owoce, chleb"]]),
 fish("Jaź","spok","R",6,24,[["04-15","06-15"],["08-15","10-31"]],null,"25 cm",[["Gdzie","spokojny nurt, opaski"],["Przynęta","groch, chleb, małe woblery"]]),
 fish("Brzana","spok","R",13,28,[["07-01","10-10"]],["01-01","06-30"],"40 cm",[["Gdzie","szybki nurt, żwir i kamienie"],["Przynęta","ser, robaki, pellet"]])
];

var GARDEN=[
 it("Papryka i pomidor – rozsada","siew",[["02-20","03-31"]],[["Jak","siej w domu, 20–25°C, jasny parapet"],["Dalej","pikuj po 2 liściach, na grządkę po 15 maja"]]),
 it("Rzodkiewka, szpinak, sałata","siew",[["03-20","05-10"],["08-10","09-10"]],[["Gleba","od ok. 5°C"],["Zbiór","rzodkiewka po 4–5 tygodniach"]]),
 it("Marchew, pietruszka, groszek","siew",[["03-20","05-05"]],[["Gleba","od ok. 5–6°C"],["Wskazówka","dosiej rzodkiewkę jako znacznik rzędów"]]),
 it("Czosnek zimowy","siew",[["10-01","11-05"]],[["Jak","ząbki co 10–12 cm, głębokość 5–6 cm"],["Zbiór","lipiec"]]),
 it("Ziemniaki","siew",[["04-15","05-10"]],[["Gleba","od ok. 7–8°C"],["Wskazówka","podkiełkuj sadzeniaki 4–5 tygodni wcześniej"]]),
 it("Buraki ćwikłowe","siew",[["04-20","06-10"]],[["Gleba","od ok. 8°C"],["Wskazówka","przerwij, gdy mają 2–3 liście"]]),
 it("Fasola, ogórek, cukinia, dynia","siew",[["05-10","06-10"]],[["Gleba","fasola od ok. 10°C, ogórek od ok. 12–14°C"],["Uwaga","nie znoszą przymrozków"]]),
 it("Pomidory i papryka na grządkę","siew",[["05-15","06-10"]],[["Kiedy","po zimnych ogrodnikach (12–15 maja)"],["Jak","hartuj tydzień, sadź pochmurnym popołudniem"]]),
 it("Truskawki – sadzenie","siew",[["08-01","09-10"]],[["Jak","młode rozłogi co 30 cm, obficie podlewaj"]]),
 it("Drzewa i krzewy – sadzenie","siew",[["03-15","04-20"],["10-10","11-25"]],[["Kiedy","z gołym korzeniem poza wegetacją, bez mrozu w ziemi"]]),
 it("Cebule tulipanów i narcyzów","siew",[["09-15","10-31"]],[["Jak","na głębokość 2–3 wysokości cebuli"]]),
 it("Cięcie jabłoni i grusz","praca",[["02-15","03-31"]],[["Kiedy","suchy dzień bez silnego mrozu"],["Uwaga","rany zabezpiecz, narzędzia odkażaj"]]),
 it("Cięcie wiśni i czereśni","praca",[["07-10","08-31"]],[["Kiedy","po zbiorze, w suchy dzień – mniejsze ryzyko chorób"]]),
 it("Cięcie róż","praca",[["03-25","04-20"]],[["Kiedy","gdy kwitnie forsycja"]]),
 it("Pierwsze koszenie i wertykulacja","praca",[["04-01","05-05"]],[["Jak","trawa sucha, noże ostre, nie niżej niż 4 cm"]]),
 it("Kompost i liście","praca",[["10-10","11-30"]],[["Jak","mieszaj liście z trawą i ziemią; chore rośliny usuń"]]),
 it("Okrywanie roślin","praca",[["11-15","12-15"]],[["Kiedy","gdy ziemia lekko zmarznie: róże, hortensje, figi"]]),
 it("Truskawki – zbiór","zbior",[["05-25","07-05"]],[["Wskazówka","zbieraj rano, z szypułką"]]),
 it("Czereśnie i wiśnie – zbiór","zbior",[["06-10","07-31"]],[["Wskazówka","przed deszczem – pękają"]]),
 it("Ogórki – zbiór","zbior",[["07-01","09-10"]],[["Wskazówka","co 1–2 dni, na kiszenie 8–10 cm"]]),
 it("Pomidory – zbiór","zbior",[["07-15","09-30"]],[["Wskazówka","zielone dojrzeją w domu, zbierz przed przymrozkiem"]]),
 it("Jabłka i gruszki – zbiór","zbior",[["08-15","10-20"]],[["Wskazówka","na przechowanie zdrowe, z ogonkiem, w chłodzie"]]),
 it("Dynie – zbiór","zbior",[["09-10","10-20"]],[["Wskazówka","z ogonkiem, przed przymrozkiem, dosusz 2 tygodnie"]])
];

var BEE=[
 it("Leszczyna i olsza","pozytek",[["02-10","03-25"]],[["Daje","pierwszy pyłek"],["W pasiece","sprawdź zapasy i osyp po pierwszym oblocie"]]),
 it("Wierzba iwa","pozytek",[["03-15","04-20"]],[["Daje","pyłek i nektar na start rodzin"]]),
 it("Mniszek i sady","pozytek",[["04-15","05-15"]],[["Daje","nektar i dużo pyłku; miód wiosenny"],["W pasiece","poszerzaj gniazda, dodawaj węzę"]]),
 it("Rzepak ozimy","pozytek",[["04-25","05-25"]],[["Daje","jasny miód, szybko krystalizuje"],["W pasiece","odwiruj od razu po przekwitnięciu"]],"Uzgodnij z rolnikami opryski – tylko po oblocie pszczół."),
 it("Robinia (akacja)","pozytek",[["05-20","06-12"]],[["Daje","jasny, długo płynny miód"],["Uwaga","krótki pożytek, wrażliwy na chłód i deszcz"]]),
 it("Malina i chaber","pozytek",[["05-25","07-10"]],[["Daje","miód wielokwiatowy"]]),
 it("Lipa","pozytek",[["06-10","07-20"]],[["Daje","aromatyczny miód lipowy"],["Pogoda","nektaruje w ciepłe, wilgotne dni"]]),
 it("Facelia i gryka","pozytek",[["06-20","08-15"]],[["Daje","gryka – ciemny, wyrazisty miód"],["Pora","gryka nektaruje głównie przed południem"]]),
 it("Spadź","pozytek",[["06-15","09-15"]],[["Gdzie","jodły, świerki, lipy, dęby"],["Uwaga","nieregularna; nie zostawiaj na zimowlę"]]),
 it("Wrzos","pozytek",[["08-10","09-20"]],[["Daje","gęsty, żelowaty miód wrzosowy"],["W pasiece","wywóz tylko silnych rodzin"]]),
 it("Nawłoć","pozytek",[["08-05","10-05"]],[["Daje","późny pożytek przed zimą"]]),
 it("Przegląd wiosenny","praca",[["03-20","04-25"]],[["Kiedy","min. 14–15°C, bez wiatru"],["Co","matka, czerw, zapasy, wymiana dennic"]]),
 it("Nastrój rojowy","praca",[["05-01","06-30"]],[["Co","kontrola mateczników co 7–9 dni, odkłady, miejsce w ulu"]]),
 it("Miodobranie","praca",[["05-20","08-05"]],[["Kiedy","gdy ok. 2/3 plastra jest zasklepione"],["Pora","rano, zanim naniosą świeży nektar"]]),
 it("Walka z warrozą","praca",[["07-25","09-10"],["11-20","12-31"]],[["Co","po miodobraniu i w okresie bezczerwiowym, zarejestrowanymi środkami"]],"Dawkowanie i terminy według ulotki leku i lekarza weterynarii."),
 it("Karmienie na zimę","praca",[["08-01","09-15"]],[["Co","syrop lub inwert, zakończ do połowy września"]]),
 it("Zimowla","praca",[["11-01","02-28"]],[["Co","spokój, drożne wylotki, ochrona przed myszami i dzięciołami"]])
];

var BUILD=[
 it("Roboty ziemne i fundamenty","stan",[["03-20","11-10"]],[["Warunek","ziemia bez mrozu, suchy wykop"],["Uwaga","zabezpiecz skarpy, wypompuj wodę po deszczu"]]),
 it("Betonowanie bez osłon zimowych","stan",[["04-10","10-31"]],[["Warunek","powyżej 5°C przez kolejne dni"],["Latem","polewaj i osłaniaj przez co najmniej 7 dni"]]),
 it("Murowanie","stan",[["04-01","11-10"]],[["Warunek","powyżej 5°C, bez mrozu w nocy"],["Uwaga","przykrywaj mury przed deszczem"]]),
 it("Więźba i pokrycie dachu","stan",[["04-01","11-15"]],[["Warunek","suche drewno, bez deszczu, wiatr poniżej 10 m/s"]]),
 it("Elewacja i ocieplenie","wyk",[["04-15","10-15"]],[["Warunek","5–25°C, bez deszczu i pełnego słońca na ścianie"],["Uwaga","siatka chroni przed słońcem, wiatrem i deszczem"]]),
 it("Tynki i wylewki w środku","wyk",[["03-15","11-30"]],[["Warunek","powyżej 5°C w budynku, brak przeciągu"],["Wskazówka","potem regularnie wietrz"]]),
 it("Malowanie na zewnątrz","wyk",[["05-01","09-30"]],[["Warunek","10–25°C, sucho także dzień później"]]),
 it("Kostka i ogrodzenie","wyk",[["04-01","11-10"]],[["Warunek","grunt niezmarznięty i nierozmokły"]]),
 it("Prace wykończeniowe","zima",[["11-01","03-31"]],[["Co","płyty g-k, płytki, malowanie, instalacje przy ogrzewaniu"]]),
 it("Beton zimą","zima",[["11-01","04-09"]],[["Co","domieszki, ciepła mieszanka, maty; konsultuj z kierownikiem budowy"]],"Świeżego betonu nie można dopuścić do zamarznięcia."),
 it("Śnieg na dachu","zima",[["12-01","03-15"]],[["Co","sprawdzaj grubość i sople, usuwaj z asekuracją"]])
];

var NIGHT=[
 it("Kwadrantydy","rój",[["12-28","01-12"]],[["Maksimum","noc 3/4 stycznia"],["Patrz","po północy, wysoko na północnym wschodzie"]]),
 it("Lirydy","rój",[["04-14","04-30"]],[["Maksimum","ok. 22 kwietnia"],["Patrz","po północy"]]),
 it("Eta Akwarydy","rój",[["04-19","05-28"]],[["Maksimum","ok. 6 maja"],["Patrz","tuż przed świtem, nisko na wschodzie"]]),
 it("Perseidy","rój",[["07-17","08-24"]],[["Maksimum","noc 12/13 sierpnia"],["Patrz","po 23:00, leżak i całe niebo"],["Zdjęcia","szeroki kąt, 10–20 s, ISO 1600–3200, seria"]]),
 it("Orionidy","rój",[["10-02","11-07"]],[["Maksimum","ok. 21 października"],["Patrz","po północy"]]),
 it("Leonidy","rój",[["11-06","11-30"]],[["Maksimum","ok. 17 listopada"],["Patrz","nad ranem"]]),
 it("Geminidy","rój",[["12-04","12-17"]],[["Maksimum","noc 13/14 grudnia"],["Patrz","od wieczora, najobfitszy rój roku"]]),
 it("Centrum Drogi Mlecznej","niebo",[["04-15","09-20"]],[["Kiedy","bezksiężycowe noce, najlepiej maj oraz sierpień"],["Patrz","nisko na południu"],["Zdjęcia","szeroki, jasny obiektyw, 10–20 s, ISO 3200"]]),
 it("Obłoki srebrzyste","niebo",[["06-01","07-31"]],[["Patrz","północ, 1–2 h po zachodzie lub przed wschodem słońca"]]),
 it("Orion i zimowe niebo","niebo",[["11-15","03-10"]],[["Patrz","południe, wieczorem; Wielka Mgławica widoczna w lornetce"]]),
 it("Krokusy","plener",[["03-15","04-20"]],[["Gdzie","Tatry i Podhale, parki"],["Światło","poranek, niska perspektywa"]],"Nie schodź ze szlaku."),
 it("Kwitnący rzepak","plener",[["04-28","05-22"]],[["Światło","zachód słońca, dron lub wzniesienie"]],"Nie wchodź w uprawę."),
 it("Maki i chabry","plener",[["05-28","06-30"]],[["Światło","złota godzina pod słońce"]]),
 it("Słoneczniki i lawenda","plener",[["06-25","08-10"]],[["Światło","rano, z rosą"]]),
 it("Wrzosowiska","plener",[["08-15","09-20"]],[["Światło","świt z mgłą"]]),
 it("Rykowisko jeleni","plener",[["09-10","10-05"]],[["Pora","świt i zmierzch, długi obiektyw, duży dystans"]]),
 it("Jesienne kolory","plener",[["10-01","11-05"]],[["Gdzie","buczyny, Bieszczady, parki"],["Światło","pochmurny dzień też jest dobry"]]),
 it("Mgły o świcie","plener",[["09-01","11-15"]],[["Kiedy","bezchmurna, bezwietrzna noc po wilgotnym dniu"]]),
 it("Szron i szadź","plener",[["12-01","02-28"]],[["Kiedy","mroźny poranek po mglistej nocy"]])
];

var COOK=[
 it("Szparagi","warz",[["04-25","06-24"]],[["Pomysł","z masłem i bułką, risotto, jajko sadzone"],["Zapas","blanszuj i zamroź"]]),
 it("Botwina i młode buraki","warz",[["05-10","07-10"]],[["Pomysł","chłodnik, botwinka z jajkiem"]]),
 it("Rabarbar","owoc",[["04-25","06-20"]],[["Pomysł","kompot, drożdżowe z kruszonką"]],"Liści nie jemy – są trujące."),
 it("Truskawki","owoc",[["05-25","07-05"]],[["Pomysł","knedle, koktajl, makaron z truskawkami"],["Zapas","dżem, mrożenie"]]),
 it("Młode ziemniaki i kapusta","warz",[["06-01","07-31"]],[["Pomysł","z koperkiem i kefirem, młoda kapusta zasmażana"]]),
 it("Bób i fasolka szparagowa","warz",[["06-15","09-10"]],[["Pomysł","bób z czosnkiem, fasolka z bułką tartą"]]),
 it("Czereśnie i wiśnie","owoc",[["06-10","07-31"]],[["Pomysł","pierogi z wiśniami, clafoutis"],["Zapas","kompoty, wiśnie w syropie"]]),
 it("Ogórki – kiszenie","zapas",[["07-01","09-05"]],[["Zalewa","1 płaska łyżka soli kamiennej na 1 l wody"],["Do słoja","koper, czosnek, chrzan, liść dębu lub wiśni"],["Małosolne","gotowe po 2–3 dniach"]]),
 it("Jagody i maliny","owoc",[["06-25","08-31"]],[["Pomysł","jagodzianki, pierogi, sok malinowy"]]),
 it("Pomidory","warz",[["07-15","09-30"]],[["Pomysł","zupa ze świeżych pomidorów, leczo"],["Zapas","passata – pasteryzuj 20–30 min"]]),
 it("Kukurydza i papryka","warz",[["08-01","09-30"]],[["Pomysł","kolby z masłem, faszerowana papryka, leczo"]]),
 it("Śliwki – powidła","zapas",[["08-25","10-05"]],[["Powidła","węgierki smaż bez cukru 2–3 dni po kilka godzin, aż spadają z łyżki"],["Pomysł","knedle, ciasto ze śliwkami"]]),
 it("Grzyby","warz",[["08-15","11-10"]],[["Pomysł","sos kurkowy, zupa, susz na Wigilię"]],"Tylko grzyby znane na pewno."),
 it("Jabłka i gruszki","owoc",[["08-20","11-15"]],[["Pomysł","szarlotka, racuchy"],["Zapas","mus do słoików, suszenie"]]),
 it("Dynia","warz",[["09-10","12-15"]],[["Pomysł","zupa krem z imbirem, placki, pieczona"]]),
 it("Kapusta kiszona – kiszenie","zapas",[["10-01","11-20"]],[["Proporcje","ok. 20 g soli na 1 kg kapusty"],["Jak","ubij, dociśnij, codziennie przebijaj, po ok. 1–2 tygodniach w chłód"]]),
 it("Gęsina i dania długo pieczone","dania",[["11-01","02-28"]],[["Pomysł","gęsina na 11 listopada, żeberka, gulasz"]]),
 it("Piernik i pierniczki","dania",[["11-15","12-24"]],[["Terminy","ciasto dojrzewające ok. 4–6 tygodni wcześniej, zwykłe pierniczki 2 tygodnie"]]),
 it("Potrawy wigilijne","dania",[["12-15","12-26"]],[["Tydzień wcześniej","zakwas na barszcz, uszka i pierogi do zamrażarki"],["Dzień przed","kompot z suszu, śledzie, kutia, bigos"]]),
 it("Buraki, jarmuż, por, seler","warz",[["11-01","03-31"]],[["Pomysł","barszcz, chipsy z jarmużu, zupa porowa, sałatka z selera"]]),
 it("Cytrusy i kiszonki","warz",[["12-01","03-31"]],[["Pomysł","sałatki, surówki, zakwas buraczany"]]),
 it("Faworki i pączki","dania",[["01-15","03-01"]],[["Kiedy","karnawał aż do ostatków"]]),
 it("Rzeżucha, żurek, mazurki","dania",[["03-10","04-20"]],[["Terminy","rzeżucha 7–10 dni przed świętami, zakwas na żurek 5 dni"]])
];

/* ================================================= WARUNKI ================================================= */
function condHerb(x){
  var H=x.H,s=x.s;
  function dry(q){ return H.is_day[q]&&(H.precipitation[q]||0)<0.05&&sum(H.precipitation,q-5,q-1)<0.3&&H.temperature_2m[q]>=8&&(!H.relative_humidity_2m||H.relative_humidity_2m[q]<78); }
  function win(d){ return longest(dayHours(x,d).filter(function(q){ return q>=s&&dry(q); })); }
  var l=win(x.di), t=l.length<2&&x.di+1<x.D.time.length?win(x.di+1):[], a=x.active(), off=!a.length;
  var b= off?["Czas suszu",N,"w polu mało surowca – pora na zapasy i mieszanki"]:(l.length>=2?["Idź na zbiór",G,"dziś w godz. "+span(x,l)]:(t.length>=2?["Zbiór jutro",Y,"najlepiej "+span(x,t)]:["Za mokro",R,"mokre zioła pleśnieją – poczekaj na suchy dzień"]));
  var rh=H.relative_humidity_2m?H.relative_humidity_2m[s]:null;
  return {t:"Warunki na zbiór",b:b,chips:[["Wilgotność",has(rh)?Math.round(rh)+"%":"–"],["Deszcz 12 h wstecz",mm(sum(H.precipitation,s-12,s-1))],["Temperatura",deg(H.temperature_2m[s])+"°C"],["Suszenie na strychu",has(rh)?(rh<60?"dobre":(rh<75?"wolne":"słabe")):"–"]],
    head:["Dzień","Sucho w godz.","Max","Opad"],rows:rows(x,6,function(d){ var w=longest(dayHours(x,d).filter(dry)); return [w.length>=2?span(x,w):"–",deg(x.D.temperature_2m_max[d])+"°",pl(x.D.precipitation_sum[d])+" mm"]; }),
    line:a.length?"Teraz zbieraj: "+a.slice(0,5).map(function(i){return i.n;}).join(", ")+(a.length>5?" i inne":""):"",
    note:"Zioła zbieraj w suchy dzień po obeschnięciu rosy, aromatyczne przed południem. Zostaw co najmniej połowę roślin. Nie zbieraj gatunków chronionych."};
}
function condForest(x){
  var H=x.H, r=rain14(x,14), m=mean(x,7), mon=x.now.getMonth(), a=x.active().filter(function(i){return i.c==="grzyb";}), b, sc=0;
  if(r!==null) sc+=r>=35?3:(r>=20?2:(r>=10?1:0)); if(m!==null) sc+=m>=9&&m<=19?2:(m>=5&&m<=23?1:0);
  if(mon<5||mon>10) b=["Poza sezonem",N,mon<3||mon>10?"zostają zimówki i boczniaki":"pierwsze grzyby zwykle w czerwcu"];
  else if(r===null||m===null) b=["Brak danych",N,"czekam na historię opadów"];
  else b=sc>=5?["Wysyp możliwy",G,"wilgotno i ciepło – ruszaj z koszykiem"]:(sc>=4?["Powinny być",G,"warto sprawdzić swoje miejsca"]:(sc>=2?["Pojedyncze",Y,r<20?"mało deszczu w ostatnich 2 tygodniach":"temperatura nie sprzyja"]:["Słabo",R,"za sucho lub za zimno"]));
  var wind=0; for(var i=x.s;i<x.s+12&&i<H.time.length;i++) wind=Math.max(wind,H.wind_speed_10m[i]);
  return {t:"Warunki w lesie",b:b,chips:[["Deszcz, 14 dni",mm(r)],["Średnia, 7 dni",m===null?"–":deg(m)+"°C"],["Wiatr do wieczora",Math.round(wind)+" km/h"],["Las",wind>45?"unikaj drzew!":(sum(H.precipitation,x.s,x.s+6)>1?"weź kalosze":"można iść")]],
    head:["Dzień","Min","Max","Opad","Spacer"],rows:rows(x,6,function(d){ return [deg(x.D.temperature_2m_min[d])+"°",deg(x.D.temperature_2m_max[d])+"°",pl(x.D.precipitation_sum[d])+" mm",ok(x.D.precipitation_sum[d]<2&&x.D.wind_speed_10m_max[d]<40)]; }),
    line:a.length?"Szukaj teraz: "+a.map(function(i){return i.n;}).join(", "):"",
    note:"Ocena z opadów i temperatur, bez gwarancji. Zbieraj tylko grzyby, które znasz na pewno; wątpliwe za darmo sprawdzi sanepid. Po lesie obejrzyj skórę – kleszcze."};
}
function fishScore(f,x,m,p){
  var H=x.H,s=x.s, v=0, w=H.wind_speed_10m[s], cl=H.cloud_cover[s], T=m===null?H.temperature_2m[s]:m;
  if(T>=f.lo&&T<=f.hi){ v+=2; if(Math.abs(T-(f.lo+f.hi)/2)<=(f.hi-f.lo)*0.28) v+=1; } else if(T>=f.lo-4&&T<=f.hi+3) v+=1;
  if(p){ if(Math.abs(p.d)<=4) v+=1; else if(p.d<0&&p.d>-12&&f.c==="drap") v+=1; }
  if(w>=4&&w<=22) v+=1; else if(w>35) v-=1;
  if(f.c==="drap"?cl>50:(H.precipitation[s]||0)<0.5) v+=1;
  if(x.inS(f,x.md)) v+=1; return v;
}
function condFish(x){
  var m=mean(x,5), p=press(x), river=x.cfg.fishW==="R", L=[], D=x.D, H=x.H;
  FISH.forEach(function(f){ if(f.wat.indexOf(river?"R":"J")<0) return; var ban=f.ban&&x.inR(x.md,f.ban[0],f.ban[1]); L.push({f:f,ban:ban,v:ban?-9:fishScore(f,x,m,p)}); });
  L.sort(function(a,b){ return b.v-a.v; });
  var top=L[0]&&!L[0].ban?L[0]:null, v=top?top.v:0;
  function lab(o){ return o.ban?'<span style="color:#c0392b">ochrona do '+x.dm(o.f.ban[1])+'</span>':(o.v>=7?'<span style="color:#2f8f4a">bardzo dobrze</span>':(o.v>=5?'<span style="color:#4f9a4a">dobrze</span>':(o.v>=3?"średnio":'<span style="opacity:.6">słabo</span>'))); }
  function hhmm(t,d){ var q=+t.slice(11,13)*60 + +t.slice(14,16)+d; return pad(Math.floor(q/60)%24)+":"+pad(q%60); }
  return {t:"Brania dziś",b:v>=7?["Ruszaj na ryby",G,"najlepiej: "+top.f.n]:(v>=5?["Dobre warunki",G,"najlepiej: "+top.f.n]:(v>=3?["Średnio",Y,"spróbuj: "+top.f.n]:["Słabe brania",R,"może lepiej przejrzeć sprzęt"])),
    toggle:['Jezioro / staw','Rzeka',river],
    chips:[["Ciśnienie",p?Math.round(p.v)+" hPa":"–"],["Zmiana 24 h",p?(p.d>=0?"+":"−")+pl(Math.abs(p.d))+" hPa":"–"],["Świt",hhmm(D.sunrise[x.di],-45)+"–"+hhmm(D.sunrise[x.di],75)],["Zmierzch",hhmm(D.sunset[x.di],-75)+"–"+hhmm(D.sunset[x.di],45)],["Wiatr",Math.round(H.wind_speed_10m[x.s])+" km/h "+x.windDir(x.cur&&has(x.cur.wind_direction_10m)?x.cur.wind_direction_10m:0)],["Księżyc",Math.round(x.moon.ill*100)+"%"]],
    head:["Gatunek","Szanse"],rows:L.slice(0,m!==null&&m<2?6:7).map(function(o){ return [o.f.n,lab(o)]; }),
    line:m!==null&&m<2?"Lód: nigdy nie zakładaj, że jest bezpieczny.":"",
    note:"Szacunek z pogody dla Twojej miejscowości. Okresy ochronne z przepisów krajowych; okręg PZW lub łowisko może mieć ostrzejsze."};
}
function condGarden(x){
  var H=x.H,D=x.D,s=x.s,tm=99,i; for(i=s;i<s+24&&i<H.time.length;i++) tm=Math.min(tm,H.temperature_2m[i]);
  var past=rain14(x,3), next=sum(H.precipitation,s,s+30), hot=D.temperature_2m_max[x.di], mon=x.now.getMonth(), g=H.soil_temperature_6cm?H.soil_temperature_6cm[s]:null, grow=mon>=3&&mon<=9;
  var b= grow&&tm<=2?["Przymrozek!",R,"okryj rośliny na noc, będzie "+deg(tm)+"°C"]:(!grow?["Ogród odpoczywa",N,"czas na plany, narzędzia i nasiona"]:(past!==null&&past+next<5&&hot>=20?["Podlej ogród",Y,"rano lub wieczorem, rzadko a obficie"]:(next>=3?["Nie podlewaj",G,"nadchodzi "+mm(next)+" deszczu"]:["Dobry dzień na prace",G,"warunki w normie"])));
  var can=has(g)?(g>=13?"także ogórek i dynię":(g>=10?"fasolę, buraki, kukurydzę":(g>=8?"buraki, ziemniaki":(g>=5?"marchew, groszek, rzodkiewkę":"jeszcze nic")))):"–";
  return {t:"Warunki w ogrodzie",b:b,chips:[["Najniższa, 24 h",deg(tm)+"°C"],["Gleba 6 cm",has(g)?deg(g)+"°C":"–"],["Deszcz, 3 dni",mm(past)],["Deszcz, do jutra",mm(next)]],
    head:["Dzień","Min","Max","Opad","Podlać"],rows:rows(x,6,function(d){ return [deg(D.temperature_2m_min[d])+"°",deg(D.temperature_2m_max[d])+"°",pl(D.precipitation_sum[d])+" mm",ok(grow&&D.precipitation_sum[d]<1.5&&D.temperature_2m_max[d]>=20)]; }),
    line:mon>=2&&mon<=7?"Do gruntu można siać: "+can+".":"",note:"Przymrozek przy gruncie bywa o 2–4°C niższy niż w prognozie. Terminy przesuwaj według swojego regionu."};
}
function condBee(x){
  var H=x.H,D=x.D,s=x.s;
  function fly(q){ return H.is_day[q]&&H.temperature_2m[q]>=12&&(H.precipitation[q]||0)<0.1&&H.wind_speed_10m[q]<25; }
  function n(d){ return dayHours(x,d).filter(fly).length; }
  var t=n(x.di), now=H.temperature_2m[s], insp=dayHours(x,x.di).filter(function(q){ return q>=s&&fly(q)&&H.temperature_2m[q]>=15&&H.wind_speed_10m[q]<18; }), w=longest(insp);
  var b=t>=6?["Mocny oblot",G,t+" godzin lotnych dziś"]:(t>=2?["Krótki oblot",Y,t+" godz. lotnych dziś"]:(now<8?["Kłąb zimowy",N,"nie zaglądaj do uli"]:["Pszczoły w ulu",R,"za zimno, mokro lub wieje"]));
  return {t:"Warunki w pasiece",b:b,chips:[["Teraz",deg(now)+"°C"],["Wiatr",Math.round(H.wind_speed_10m[s])+" km/h"],["Przegląd uli",w.length>=2?span(x,w):"nie dziś"],["Deszcz, 24 h",mm(sum(H.precipitation,s,s+24))]],
    head:["Dzień","Loty","Max","Opad","Przegląd"],rows:rows(x,6,function(d){ var c=n(d); return [c?c+" h":"–",deg(D.temperature_2m_max[d])+"°",pl(D.precipitation_sum[d])+" mm",ok(D.temperature_2m_max[d]>=16&&c>=4)]; }),
    line:(function(){ var a=x.active().filter(function(i){return i.c==="pozytek";}); return a.length?"Pożytki teraz: "+a.map(function(i){return i.n;}).join(", "):""; })(),
    note:"Godziny lotne: dzień, od 12°C, bez deszczu, wiatr poniżej 25 km/h. Przegląd od 15°C przy słabym wietrze."};
}
function condBuild(x){
  var H=x.H,D=x.D,s=x.s,i,w=0,tm=99; for(i=s;i<s+12&&i<H.time.length;i++) w=Math.max(w,H.wind_speed_10m[i]); for(i=s;i<s+48&&i<H.time.length;i++) tm=Math.min(tm,H.temperature_2m[i]);
  function nxt(d){ return d+1<D.time.length?D.temperature_2m_min[d+1]:D.temperature_2m_min[d]; }
  function bet(d){ return D.temperature_2m_min[d]>=5&&nxt(d)>=5&&D.temperature_2m_max[d]<=30&&D.precipitation_sum[d]<5; }
  function ele(d){ return D.temperature_2m_min[d]>=5&&D.temperature_2m_max[d]<=25&&D.precipitation_sum[d]<0.5&&(d+1>=D.time.length||D.precipitation_sum[d+1]<1)&&D.wind_speed_10m_max[d]<30; }
  function wys(d){ return D.wind_speed_10m_max[d]<=36&&D.precipitation_sum[d]<0.5&&D.temperature_2m_min[d]>-5; }
  var d=x.di, k=(bet(d)?1:0)+(ele(d)?1:0)+(wys(d)?1:0);
  var b=w>36?["Stop na wysokości",R,"wiatr powyżej 10 m/s"]:(k===3?["Pełna robota",G,"beton, elewacja i dach"]:(k>0?["Część robót",Y,[bet(d)?"beton":"",ele(d)?"elewacja":"",wys(d)?"dach":""].filter(Boolean).join(", ")]:["Roboty w środku",R,tm<5?"za zimno na mokre prace":"za mokro na zewnątrz"]));
  return {t:"Warunki na budowie",b:b,chips:[["Wiatr, 12 h",pl(w/3.6)+" m/s"],["Najniższa, 48 h",deg(tm)+"°C"],["Deszcz, 12 h",mm(sum(H.precipitation,s,s+12))],["Wilgotność",H.relative_humidity_2m?Math.round(H.relative_humidity_2m[s])+"%":"–"]],
    head:["Dzień","Beton","Elewacja","Dach","Wiatr"],rows:rows(x,6,function(q){ return [ok(bet(q)),ok(ele(q)),ok(wys(q)),pl(D.wind_speed_10m_max[q]/3.6,0)+" m/s"]; }),
    note:"Rusztowania: zakaz pracy przy wietrze powyżej 10 m/s, w deszczu, śniegu, burzy i gęstej mgle. Porywy bywają silniejsze. O betonie i chemii decyduje karta produktu i kierownik budowy."};
}
function sunAlt(t,lat,lon){ var r=Math.PI/180, d=t/86400000+2440587.5-2451545, g=(357.529+0.98560028*d)*r, q=280.459+0.98564736*d, L=(q+1.915*Math.sin(g)+0.02*Math.sin(2*g))*r, e=(23.439-0.00000036*d)*r, ra=Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)), dc=Math.asin(Math.sin(e)*Math.sin(L)), st=(280.46061837+360.98564736629*d+lon)*r, h=st-ra; return Math.asin(Math.sin(lat*r)*Math.sin(dc)+Math.cos(lat*r)*Math.cos(dc)*Math.cos(h))/r; }
function crossings(day,lat,lon,alt){ var t0=new Date(day.getFullYear(),day.getMonth(),day.getDate()).getTime(), up=null, dn=null, p=sunAlt(t0,lat,lon); for(var m=2;m<=1440;m+=2){ var a=sunAlt(t0+m*60000,lat,lon); if(p<alt&&a>=alt) up=new Date(t0+m*60000); if(p>=alt&&a<alt) dn=new Date(t0+m*60000); p=a; } return [up,dn]; }
function condNight(x){
  var H=x.H, h=function(d){ return d?pad(d.getHours())+":"+pad(d.getMinutes()):"–"; }, la=x.cfg.lat, lo=x.cfg.lon, g=crossings(x.now,la,lo,6), z=crossings(x.now,la,lo,-0.83), bl=crossings(x.now,la,lo,-6), as=crossings(x.now,la,lo,-18);
  function cl(d){ var a=[],k=x.D.time[d]; for(var i=0;i<H.time.length;i++) if(H.time[i].slice(0,10)===k&&+H.time[i].slice(11,13)>=20) a.push(i,i+4); var s=0,c=0; a.forEach(function(q){ if(has(H.cloud_cover[q])){ s+=H.cloud_cover[q]; c++; } }); return c?s/c:null; }
  var c=cl(x.di), ill=x.moon.ill;
  var b=c===null?["Brak danych",N,""]:(c<30?["Czyste niebo",G,ill<0.4?"świetna noc na gwiazdy":"jasny Księżyc – dobry na krajobrazy"]:(c<65?["Dziury w chmurach",Y,"może się udać"]:["Pochmurno",R,"na gwiazdy nie dziś"]));
  return {t:"Światło i niebo",b:b,chips:[["Złota godzina rano",h(z[0])+"–"+h(g[0])],["Złota godz. wieczór",h(g[1])+"–"+h(z[1])],["Niebieska godzina",h(z[1])+"–"+h(bl[1])],["Pełna ciemność od",as[1]?h(as[1]):"brak"],["Chmury w nocy",c===null?"–":Math.round(c)+"%"],["Księżyc",Math.round(ill*100)+"%"]],
    head:["Noc","Chmury","Min","Wiatr","Gwiazdy"],rows:rows(x,6,function(d){ var q=cl(d); return [q===null?"–":Math.round(q)+"%",deg(x.D.temperature_2m_min[Math.min(d+1,x.D.time.length-1)])+"°",Math.round(x.D.wind_speed_10m_max[d])+" km/h",ok(q!==null&&q<35)]; }),
    line:(function(){ var a=x.active(); return a.length?"Teraz: "+a.slice(0,4).map(function(i){return i.n;}).join(", "):""; })(),note:"Godziny liczone dla Twojej miejscowości. Nigdy nie kieruj lornetki ani teleskopu na Słońce."};
}
var DISH=[["Rosół z makaronem","Barszcz czerwony z uszkami","Gulasz z kaszą","Zapiekanka ziemniaczana","Zupa krem z dyni","Bigos","Pieczony kurczak z warzywami","Grochówka"],["Zupa ogórkowa","Placki ziemniaczane","Kopytka z sosem","Ryba pieczona z cytryną","Leniwe z masłem","Makaron ze szpinakiem","Kotleciki z kaszą","Risotto z grzybami"],["Chłodnik litewski","Sałatka z grillowanym kurczakiem","Młode ziemniaki z kefirem","Makaron z pomidorami i bazylią","Leczo","Naleśniki z owocami","Fasolka z jajkiem sadzonym","Tortilla z warzywami"]];
function condCook(x){
  var D=x.D,H=x.H,t=D.temperature_2m_max[x.di], L=DISH[t<8?0:(t<21?1:2)], n=Math.floor(x.now.getTime()/86400000);
  function gr(q){ return H.temperature_2m[q]>=14&&(H.precipitation[q]||0)<0.1&&H.wind_speed_10m[q]<22; }
  function gw(d){ return longest(dayHours(x,d).filter(function(q){ var h=+H.time[q].slice(11,13); return h>=13&&h<=21&&gr(q); })); }
  var g=gw(x.di);
  return {t:"Co dziś w kuchni",b:g.length>=2?["Pogoda na grilla",G,"w godz. "+span(x,g)]:(t<8?["Dzień na zupę",Y,"na dworze "+deg(t)+"°C, przyda się coś ciepłego"]:["Gotujemy w domu",G,"spokojny dzień na obiad"]),
    chips:[["Propozycja 1",L[n%8]],["Propozycja 2",L[(n+3)%8]]],
    head:["Dzień","Pomysł na obiad","Grill"],rows:rows(x,6,function(d){ var q=DISH[D.temperature_2m_max[d]<8?0:(D.temperature_2m_max[d]<21?1:2)]; return ['<span style="white-space:normal">'+q[(n+d-x.di+5)%8]+'</span>',ok(gw(d).length>=2)]; }),
    line:(function(){ var a=x.active(); return a.length?"W sezonie: "+a.slice(0,5).map(function(i){return i.n;}).join(", "):""; })(),note:"Pomysły dobierane do temperatury i pory roku. Przepisy na przetwory są na ekranie „Spiżarnia”."};
}

/* ================================================= SCENY ================================================= */
function scHerb(o){
  var s=leafy(o,60,204,.95), th=o.snowy?"#fff":(o.dark?"#7d6a45":"#c9a45c");
  s+=re(206,150,92,62,o.wall)+pa("M192 156 Q210 104 252 102 Q294 104 312 156 Q302 162 296 154 H208 Q200 162 192 156Z",th)+re(238,170,22,42,"#6d8a5a",' rx="11"')+ci(255,193,1.6,"#ffd36b")+o.wd(212)+o.wd(268);
  var c=["#8d6cc4","#a4b86f","#d9a03c","#b56d86"]; for(var i=0;i<4;i++) s+=li("M"+(214+i*7)+" 160v7","#7a6a4a",1.2)+pa("M"+(211+i*7)+" 176q3-12 6 0z",c[i]);
  return s;
}
function frHerb(o){
  var s="", i, bloom=!o.snowy&&o.mon>=3&&o.mon<=9;
  if(bloom){ var C=["#fff","#f2c230","#d9698a","#7ea6e0"]; for(i=0;i<22;i++) s+=(i%3===0?lav(36+i*13.6,252-(i*7)%16,18):flower(36+i*13.6,254-(i*5)%18,C[i%4],12+(i*3)%7)); }
  s+='<g id="mascot">'+person(o,"#7d6ab0",pa("M-16-60q16-9 32 0q-16 5-32 0z","#e2c078")+pa("M-9-61q1-10 9-10t9 10z","#e2c078"),128,248,1.05,pa("M-13-22q13 8 26 0l4 14q-17 7-34 0z","#7d6ab0")+an("sway",11,-38,li("M10-38l12 14","#f0c39a",4.5)+pa("M12-24h22l-4 15h-14z","#b98a4a")+li("M14-24q9-14 18 0","#8d6433",2.2)+ci(18,-26,3.4,"#8fb35f")+ci(25,-27,3.6,"#d9698a")+ci(30,-25,3,"#fff")))+'</g>';
  return s;
}
function scForest(o){ return spruce(o,40,212,1.05)+spruce(o,74,206,.8)+spruce(o,322,210,1.1)+spruce(o,290,202,.7); }
function frForest(o){
  var s="", m=o.mon;
  if(!o.snowy&&m>=5&&m<=9){ s+=pa("M262 250q-4-22 14-24q8-10 20-2q18-2 18 26z",o.dark?"#2b5038":"#5b9150"); [[272,238],[284,232],[296,240],[304,234],[279,246],[291,246]].forEach(function(p){ s+=ci(p[0],p[1],3.4,"#4b3f8f")+ci(p[0]-1,p[1]-1,1,"#a9a2dd"); }); }
  if(!o.snowy&&m>=5&&m<=10) s+=at(228,252,1,shroom("#8a5226"))+at(246,254,.62,shroom("#a5642e"))+at(118,253,.55,shroom("#6e3f1f"));
  s+='<g id="mascot">'+an("bob",72,250,pa("M36 250q-2-30 28-34q30 0 36 30q0 4-4 4z",o.dark?"#4c3a2c":"#7a5a40")+li("M50 226l-7-6M58 219l-4-8M68 217v-9M78 220l5-8M87 227l8-5M93 236l9-3","#5b4230",3)+pa("M40 250q-14-2-18-8q8-14 22-12z","#e3c39c")+ci(22,242,2.8,"#2b2320")+ci(34,238,1.9,"#2b2320")+(m>=8&&m<=10?at(72,218,.42,shroom("#a5642e")):""))+'</g>';
  return s;
}
function scFish(o){
  var w1=o.dark?"#1f3a5a":(o.dusk?"#8a7fa6":"#5fa3c4"), w2=o.dark?"#142a45":"#2f7599", s="";
  [38,70,98,260,290,322].forEach(function(x,i){ s+=spruce(o,x,190-(i%2)*4,.42+(i%3)*.08); });
  s+=pa("M-200 190H560V262H-200Z",w1)+pa("M-200 214q30-5 60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0t60 0V262H-200Z",w2);
  for(var i=0;i<7;i++) s+=li("M"+(48+i*42)+" "+(200+(i%3)*6)+"h14","#fff",1.6,' stroke-opacity=".35"');
  s+=re(296,204,60,6,"#8a6239")+re(304,208,5,22,"#6d4b2a")+re(330,208,5,26,"#6d4b2a");
  s+=li("M44 262V214M50 262V206M56 262V216M34 262V222","#5f8a4a",3)+re(48,200,5,13,"#7a4a2f",' rx="2.500"')+re(54,212,5,12,"#7a4a2f",' rx="2.500"');
  return s;
}
function frFish(o){
  return '<g id="mascot">'+an("bob",170,232,li("M206 176L262 156","#6b4a2c",2)+li("M262 156V218","#fff",.8)+person(o,"#c98a2e",pa("M-10-59q1-10 10-10t10 10z","#4f6b3a")+pa("M-10-60h22q3 0 3 3h-25z","#4f6b3a"),176,222,.95,pa("M5-38l28-6 2 5-28 9z","#c98a2e")+ci(34,-41,3.2,"#f0c39a"))+pa("M112 214h112q-8 26-28 26h-56q-20 0-28-26z","#a5522f")+re(110,210,116,6,"#7c3c22",' rx="3"'))+'</g>'+an("bob",262,222,ci(262,222,4,"#e4412f")+re(260.6,212,2.8,8,"#fff"))+
    an("jump",92,250,pa("M74 238q14-13 32-2l10-8-1 18-9-6q-18 11-32-2z",o.dark?"#8fa9ba":"#c4d6de")+ci(82,236,1.8,"#22313a"));
}
function scGarden(o){
  var gl=o.dark?"#ffe3a0":"#cfe9ee", s=leafy(o,58,204,1);
  s+=pa("M204 206V152Q204 118 254 116Q304 118 304 152V206Z",gl,' opacity="'+(o.dark?".75":".85")+'"')+li("M204 206V152Q204 118 254 116Q304 118 304 152V206ZM204 156H304M204 182H304M237 206V118M271 206V118","#f7fbf8",3)+pa("M240 206v-34h28v34z","#8fc0b0",' opacity=".6"');
  if(o.snowy) s+=li("M206 146Q210 119 254 116Q298 119 302 146","#fff",6);
  for(var r=0;r<3;r++) s+=pa("M"+(-60)+" "+(216+r*15)+"H420v8H-60z",o.snowy?"#dfe6ee":(o.dark?"#4a3626":"#8a6240"));
  return s;
}
function frGarden(o){
  var s="",i, g=!o.snowy&&o.mon>=3&&o.mon<=9;
  if(g) for(i=0;i<10;i++){ var x=176+i*16; s+=pa("M"+x+" 219q-7-8 0-9q0-7 3 0q8 0 0 9z","#6aa84a")+(i%2?pa("M"+(x-3)+" 233h7l-3.500 9z","#ec7f2c")+li("M"+x+" 233l-4-8M"+x+" 233v-9M"+x+" 233l4-8","#5a9a3e",1.8):ci(x,247,5.5,"#7db454")+ci(x-2,245,3,"#a3d07a")); }
  s+='<g id="mascot">'+an("sway",112,250,re(109,186,6,64,"#7a5a38")+re(82,196,60,5,"#7a5a38",' rx="2"')+pa("M94 194h36l4 34h-44z","#4f83b5")+pa("M78 193h18v12h-18zM128 193h18v12h-18z","#4f83b5")+re(98,212,9,9,"#e0a53a")+li("M76 199l-8 4M76 199l-9-2M148 199l8 4M148 199l9-2","#e2c078",2)+ci(112,180,12,"#efcf8f")+ci(108,178,1.8,"#3b2c20")+ci(116,178,1.8,"#3b2c20")+li("M107 184q5 4 10 0","#3b2c20",1.6)+pa("M94 171q18-7 36 0l-2 3q-16-6-32 0z","#a8743a")+pa("M102 170l3-15h14l3 15z","#a8743a"))+'</g>';
  if(o.mon>=6&&o.mon<=8&&!o.snowy) s+=li("M44 254V196","#5a8f3e",4)+pa("M44 226q-16-2-18-14q16 0 18 14zM44 236q14-3 16-13q-14 1-16 13z","#6aa84a")+ci(44,190,17,"#f2b92c")+ci(44,190,9,"#6d4522");
  return s;
}
function hive(x,y,c,o){ return re(x,y,40,26,c,' rx="2"')+re(x,y+27,40,16,c,' rx="2"')+re(x-4,y-7,48,8,o.snowy?"#fff":"#7d8a90",' rx="2"')+re(x+10,y+35,20,4,"#3b2c20",' rx="2"')+re(x-2,y+42,44,4,"#7a5a38")+re(x+3,y+46,5,9,"#7a5a38")+re(x+32,y+46,5,9,"#7a5a38"); }
function scBee(o){ var s=leafy(o,312,206,1.1)+spruce(o,50,200,.6); s+=hive(150,158,"#e3b23c",o)+hive(204,164,"#6fa3c0",o)+hive(256,160,"#e8e2d0",o); return s; }
function bee(x,y,k){ return at(x,y,k,'<ellipse cx="-3" cy="-9" rx="6" ry="9" fill="#fff" opacity=".75" transform="rotate(-20)"/><ellipse cx="6" cy="-9" rx="5" ry="8" fill="#fff" opacity=".75" transform="rotate(18)"/><ellipse cx="0" cy="0" rx="13" ry="9" fill="#f4b926"/>'+pa("M-5-8.300v16.600h4.500V-8.800zM4-8.500v17h4v-14z","#33261a")+ci(12,-1,5.500,"#33261a")+ci(14,-2.5,1.4,"#fff")+pa("M-13 0l-5-2v4z","#33261a")); }
function frBee(o){
  var s="",i,C=["#f2c230","#8d6cc4","#fff","#e0719a"]; if(!o.snowy&&o.mon>=3&&o.mon<=9) for(i=0;i<21;i++) s+=flower(36+i*14,256-(i*5)%20,C[i%4],11+(i*3)%7);
  if(o.day&&o.temp>=10&&!o.rain) s+=an("fly1",150,150,bee(150,140,.55))+an("fly2",240,130,bee(240,132,.5))+an("fly3",200,190,bee(196,186,.45))+'<g id="mascot">'+an("bob",92,190,bee(92,190,2.1))+'</g>';
  else s+='<g id="mascot">'+an("bob",92,214,bee(92,216,1.9))+'<text x="118" y="188" font-size="17" font-weight="700" fill="#fff">z z</text></g>';
  return s;
}
function scBuild(o){
  var b=o.dark?"#7e4a38":"#c06a4a", s="", r,c;
  s+=re(196,132,96,78,b); for(r=0;r<8;r++) s+=li("M196 "+(141+r*9)+"H292","#000",.8,' stroke-opacity=".18"'); for(r=0;r<8;r++) for(c=0;c<6;c++) s+=li("M"+(204+c*16+(r%2)*8)+" "+(132+r*9)+"v9","#000",.8,' stroke-opacity=".14"');
  s+=re(210,150,20,20,o.dark?"#ffd36b":"#5d7383")+re(258,150,20,20,o.dark?"#ffd36b":"#5d7383")+re(234,178,20,32,"#4a3a30")+re(196,120,30,12,b)+re(262,112,30,20,b)+li("M190 132H298","#d9d4c8",5);
  s+=li("M186 210V120M176 210V120M186 150H176M186 180H176M186 120H176M176 150l10 30M176 120l10 30M176 180l10 30","#c9a23a",2.4);
  s+=li("M72 214V72M86 214V72","#e6b01e",3.4); for(r=0;r<9;r++) s+=li("M72 "+(214-r*16)+"L86 "+(198-r*16)+"M86 "+(214-r*16)+"L72 "+(198-r*16),"#e6b01e",1.6);
  s+=li("M44 72H226M44 64H226M79 40L226 64M79 40L44 64M79 40V72","#e6b01e",3)+re(40,70,20,16,"#6b7278")+re(84,72,14,16,"#dfe7ea",' stroke="#e6b01e" stroke-width="2"')+pa("M60 214h38v8H60z","#6b7278");
  return s;
}
function frBuild(o){
  return an("sway",156,68,li("M156 68V104","#44494d",1.6)+li("M156 104l-14 10M156 104l14 10","#44494d",1.6)+re(138,114,36,7,"#b9713f")+re(141,107,30,7,"#c98a55"))+
    '<g id="mascot">'+person(o,"#ef7d22",pa("M-10-59q0-11 10-11t10 11z","#ffd21f")+re(-12,-60.5,26,3.4,"#ffd21f",' rx="1.700"'),128,250,1.1,li("M-7-48v26M7-48v26M-10-32h20","#fdf6c4",2.6)+an("wave",11,-42,li("M10-42l12-14","#ef7d22",5)+ci(23,-58,3.6,"#f0c39a")))+'</g>'+
    at(236,250,1,li("M-22 0l8-22M22 0l-8-22","#55606a",4)+an("spin2",0,-30,pa("M-20-34h26l14 10v12l-14 10h-26l-8-10v-12z","#e8862e")+li("M-12-34v32M2-34v32","#b9641b",2.4))+ci(-20,0,6,"#2b2e31")+ci(20,0,6,"#2b2e31"));
}
function scNight(o){
  var c=o.snowy?(o.dark?"#8797bb":"#e9eff5"):(o.dark?"#1d2b3f":"#6f9a68"), s=pa("M20 262Q120 158 214 190Q290 210 380 262Z",c);
  s+=spruce(o,300,214,.8)+spruce(o,326,220,1)+spruce(o,270,206,.55);
  return s;
}
function frNight(o){
  var s=""; if(o.dark&&!o.grey) s+='<g class="star">'+li("M300 60l-46 22","#fff",2.2)+ci(254,82,2.6,"#fff")+'</g>';
  s+=li("M196 200l-16 40M196 200l16 40M196 200v40","#3b4148",4)+'<g transform="rotate(-34 196 196)">'+re(168,186,58,18,"#e9edf1",' rx="4"')+re(222,183,12,24,"#4c7bd0",' rx="3"')+re(158,190,12,10,"#3b4148",' rx="2"')+'</g>';
  s+='<g id="mascot">'+person(o,"#3f5f9e",pa("M-9-58q0-11 9-11t9 11z","#c94f4f")+ci(0,-70,3,"#fff"),150,244,1.05,li("M8-38l16-4","#3f5f9e",5))+'</g>';
  s+=at(92,250,1,pa("M-14 0q-2-22 12-26q12 4 12 26z","#e07b35")+pa("M10-4q18 2 18-14q-14 0-18 8z","#e07b35")+pa("M22-14q6 0 6-5q-6-1-8 3z","#fff")+pa("M-14-24l-3-14 8 6h7l8-6-3 14-8 8z","#e07b35")+pa("M-8-21l4 6 4-6z","#fff")+ci(-9,-27,1.500,"#2b2320")+ci(0,-27,1.500,"#2b2320"));
  return s;
}
function frCook(o){
  // kuchnia: ściana z oknem, za którym widać prawdziwą pogodę
  var w=o.dark?"#8a5a48":"#e7b98f", s=pa("M-200 0H560V262H-200Z M96 46V150H226V46Z",w,' fill-rule="evenodd"');
  for(var i=0;i<11;i++) s+=re(-60+i*48,162,46,22,o.dark?"#a87a66":"#f6e3cb",' rx="2"');
  s+='<rect x="96" y="46" width="130" height="104" fill="none" stroke="#fffaf0" stroke-width="7"/>'+li("M161 46V150M96 98H226","#fffaf0",4)+re(86,150,150,7,"#fffaf0",' rx="2"')+pa("M90 40h142v12q-12 10-24 0t-24 0t-24 0t-24 0t-24 0t-22 0z","#c0392b");
  s+=li("M246 62H330","#6d4b2a",4)+li("M258 62v16M282 62v12M306 62v16","#55606a",2.4)+pa("M249 78h18v10a9 9 0 01-18 0z","#7a848c")+ci(282,84,11,"#4a5258")+pa("M300 78h12v26h-12z","#b98a4a");
  s+=re(-60,184,480,10,"#8a5a36")+re(-60,194,480,70,o.dark?"#6d4632":"#a86f45")+re(218,200,88,62,"#e9ecee",' rx="3"')+re(228,216,68,32,"#3a4248",' rx="3"')+ci(232,207,3,"#55606a")+ci(246,207,3,"#55606a")+ci(278,207,3,"#55606a")+ci(292,207,3,"#55606a");
  s+='<g class="stm1">'+ci(252,132,7,"#fff",' opacity=".6"')+'</g><g class="stm2">'+ci(268,136,8,"#fff",' opacity=".6"')+'</g>'+re(236,154,48,30,"#c0392b",' rx="5"')+re(228,160,8,6,"#8f2a20",' rx="2"')+re(284,160,8,6,"#8f2a20",' rx="2"')+an("lid",260,152,re(233,147,54,7,"#d9574a",' rx="3"')+ci(260,144,4,"#2b2e31"));
  var m=o.mon; if(m>=8&&m<=10) s+=at(66,184,1,pa("M-24-12q0-16 24-16t24 16t-24 14t-24-14z","#e8862e")+li("M-8-27q-8 14 0 28M8-27q8 14 0 28","#c5661a",2)+re(-3,-36,6,10,"#5f8a3a",' rx="2"')); else if(m>=4&&m<=7) s+=at(64,184,1,pa("M-26-14h52q-3 14-14 14h-24q-11 0-14-14z","#5c93b8")+ci(-13,-18,8,"#d8322f")+ci(3,-20,9,"#d8322f")+ci(16,-17,7,"#d8322f")+li("M-13-26v-4M3-29v-4M16-24v-4","#4f9a3e",3)); else s+=at(64,184,1,pa("M-26-14h52q-3 14-14 14h-24q-11 0-14-14z","#5c93b8")+ci(-13,-18,8,"#f08a24")+ci(3,-20,9,"#f08a24")+ci(16,-17,7,"#c0392b")+pa("M3-29q8-7 11 0q-6 4-11 0z","#4f9a3e"));
  s+='<g id="mascot">'+at(136,150,1,an("ctail2",22,-4,li("M20-6q18 2 14-16","#5b6068",6))+pa("M-22 0q-3-30 20-32q26 2 26 32z","#6b7078")+ci(-14,-32,14,"#6b7078")+pa("M-26-38l-1-14 11 7zM-4-40l3-13-12 6z","#6b7078")+(o.late?li("M-22-32h6M-12-32h6","#22262a",1.8):ci(-19,-33,2.300,"#d8e07a")+ci(-9,-33,2.300,"#d8e07a")+ci(-19,-33,1,"#22262a")+ci(-9,-33,1,"#22262a"))+pa("M-16-28h4l-2 2.500z","#e9a0a0"))+'</g>';
  return s;
}

/* ================================================= MODUŁY ================================================= */
var NU='"Nunito","Segoe UI",Roboto,Arial,sans-serif', LO='"Lora",Georgia,serif', BA='"Barlow Condensed","Roboto Condensed","Arial Narrow",Arial,sans-serif';
function P(bg,bg2,card,card2,line,txt,mut,acc,acc2,fn,rad,grad,at2){ return {"bg":bg,"bg2":bg2,"card":card,"card2":card2,"line":line,"txt":txt,"mut":mut,"acc":acc,"acc2":acc2,"accTxt":at2||"#fff","blue":"#3f78a6","red":"#b8402f","sun":"#f0a92e","cloud":"#c6c9c4","cloud2":"#989f9c","rain":"#3f78a6","snow":"#9fb6cc","radius":rad+"px","rsmall":Math.round(rad*.66)+"px","shadow":"0 2px 12px rgba(40,40,30,.13)","font":fn,"fontNum":fn,"clockW":fn===NU?"300":"400","hPrefix":'""',grad:grad}; }
var M={
 herb:{n:"Zielarka",sub:"co zbierać, syropy, łąka",tab:"Zielnik",ti:"Kalendarz zielarki",pal:P("#e6e3ee","#dcd8e8","#fdfbf7","#f0edf5","#e0dbe8","#38323f","#7c7488","#7558a6","#6f9a62",LO,20,"linear-gradient(180deg,#dcd6ea 0%,#eef0e2 60%,#d8e3c4 100%)"),
   cats:[["kwiat","Kwiaty","#a06cc4"],["lisc","Liście","#5f9a4a"],["ziele","Ziele","#2f8f7a"],["owoc","Owoce","#c2453f"],["korzen","Korzenie","#8a6239"]],items:HERB,cond:condHerb,scene:scHerb,front:frHerb,foot:MEDW,
   say:["Idę na łąkę! 🌿","Najpierw rosa musi obeschnąć.","Zostaw trochę kwiatów pszczołom.","Syrop z bzu najlepszy własnej roboty!"]},
 forest:{n:"Leśny dom",sub:"jagody i grzyby w kalendarzu",tab:"Las",ti:"Kalendarz lasu",pal:P("#dfe3d3","#d2d8c2","#fbf9f1","#edeadb","#ddd8c4","#2f3326","#75755f","#8a5226","#4f7a43",NU,20,"linear-gradient(180deg,#d3dccb 0%,#e6e3cf 60%,#c5cfae 100%)"),
   cats:[["jagoda","Jagody","#7b4fb5"],["owoc","Inne owoce leśne","#cf4b62"],["grzyb","Grzyby","#8a5a2b"]],items:FOREST,cond:condForest,back:scForest,front:frForest,foot:"Terminy orientacyjne – zależą od pogody i regionu. Jedz tylko gatunki rozpoznane na pewno.",
   say:["Tup, tup, tup… 🦔","Prawdziwek! Nikomu nie mów gdzie.","Po deszczu odczekaj tydzień i ruszaj.","Jeże jedzą chrząszcze, nie jabłka!"]},
 fish:{n:"Wędkarz",sub:"brania i okresy ochronne",tab:"Ryby",ti:"Kalendarz wędkarza",pal:P("#cfe0e6","#bfd4dc","#f8fbfb","#e5eff1","#cfdfe4","#17323c","#5d7a85","#1f6f86","#4f8a5a",NU,16,"linear-gradient(180deg,#cfe3ea 0%,#a9ccd8 60%,#6fa7ba 100%)"),
   cats:[["drap","Drapieżne – dobry sezon","#2f8f6a"],["spok","Spokojny żer – dobry sezon","#d39a2a"],["ban","Okres ochronny","#c0392b"]],items:FISH,cond:condFish,scene:scFish,front:frFish,foot:"Okresy i wymiary: rozporządzenie MRiRW z 12.07.2023. Sprawdź też regulamin PZW i łowiska – bywa ostrzejszy.",
   say:["Ciii… bierze! 🎣","Taaaka była!","Jeszcze jeden rzut i wracamy.","Małe wracają do wody."]},
 garden:{n:"Ogrodnik",sub:"siew, cięcie, zbiory, przymrozki",tab:"Ogród",ti:"Kalendarz ogrodnika",pal:P("#e3ecd2","#d5e2be","#fdfdf6","#eff4e2","#dbe5c8","#2b3a24","#6f8063","#3f8a4a","#d9772b",NU,22,"linear-gradient(180deg,#d7ecee 0%,#e9f1d6 60%,#cfe0ae 100%)"),
   cats:[["siew","Siew i sadzenie","#4f9a4a"],["praca","Prace i cięcie","#4a86b5"],["zbior","Zbiory","#dd7a2a"]],items:GARDEN,cond:condGarden,scene:scGarden,front:frGarden,foot:"Terminy dla środkowej Polski. Na wschodzie i w górach przesuń wiosnę o 1–2 tygodnie.",
   say:["Sio, szpaki! 🐦","Podlewaj rano albo wieczorem.","Pilnuję marchewek!","Zimna Zośka jeszcze wróci…"]},
 bee:{n:"Pszczelarz",sub:"pożytki, obloty, przeglądy",tab:"Pasieka",ti:"Kalendarz pasieki",pal:P("#f6e6bd","#efd99f","#fffaf0","#fbefd3","#efdfb8","#3b2c17","#8b7446","#b56a0c","#6f8f3a",NU,18,"linear-gradient(180deg,#fbeecb 0%,#f7dc96 65%,#efc766 100%)"),
   cats:[["pozytek","Pożytki – kwitnie","#e0a11b"],["praca","Prace w pasiece","#6b4a9a"]],items:BEE,cond:condBee,scene:scBee,front:frBee,foot:"Terminy kwitnienia zależą od regionu i wiosny. Leki dla pszczół tylko według ulotki.",
   say:["Bzzz! 🐝","Lipa pachnie aż stąd!","Nie machaj rękami, spokojnie.","Miodek? Najpierw robota."]},
 build:{n:"Budowlaniec",sub:"beton, elewacja, dach, wiatr",tab:"Budowa",ti:"Kalendarz budowy",pal:P("#d9dcdf","#c9cdd1","#fafafa","#eceef0","#d8dce0","#23282d","#68727b","#c25a0a","#4a6f8f",BA,8,"linear-gradient(180deg,#d5dce2 0%,#e6e3da 70%,#d9c9a0 100%)"),
   cats:[["stan","Stan surowy","#c0603a"],["wyk","Elewacja i otoczenie","#3f86b5"],["zima","Zima na budowie","#7a6fb0"]],items:BUILD,cond:condBuild,scene:scBuild,front:frBuild,foot:"Wartości orientacyjne. Decyduje projekt, karta techniczna produktu i kierownik budowy.",
   say:["Kask na głowę! 👷","Beton jedzie!","Dwa razy mierz, raz tnij.","Fajrant o piętnastej!"]},
 night:{n:"Fotograf i niebo",sub:"złota godzina, gwiazdy, plener",tab:"Plener",ti:"Kalendarz nieba i pleneru",pal:(function(){ var p=P("#0e1428","#131b35","#18213d","#212c4e","#2d3a61","#e8ecfa","#93a0c6","#f2b45a","#7fa8ff",NU,18,"linear-gradient(180deg,#0b1022 0%,#1c2750 60%,#4a3a66 100%)","#1b1408"); p.cloud="#8593b8"; p.cloud2="#5f6d94"; p.blue="#8fb4ff"; p.rain="#8fb4ff"; p.red="#e8705f"; p.sun="#ffc65c"; return p; })(),
   cats:[["rój","Spadające gwiazdy","#7fa8ff"],["niebo","Niebo","#b48cf0"],["plener","Plener","#e8955a"]],items:NIGHT,cond:condNight,scene:scNight,front:frNight,foot:"Maksima rojów mogą przesuwać się o dzień. Nigdy nie patrz przez optykę na Słońce.",
   say:["Pomyśl życzenie! 🌠","Statyw, wężyk, cierpliwość.","Oczy przyzwyczajają się 20 minut.","Widzę Oriona!"]},
 cook:{n:"Kuchnia",sub:"sezon, przetwory, pomysł na obiad",tab:"Spiżarnia",ti:"Kalendarz spiżarni",pal:P("#f3dfd0","#ecd0bb","#fffbf5","#f9ece0","#efdccb","#40291f","#927261","#b83a2b","#5f8a3a",LO,20,"linear-gradient(180deg,#f7e8da 0%,#f0d3bd 100%)"),
   cats:[["warz","Warzywa","#5f9a3f"],["owoc","Owoce","#d0454f"],["zapas","Kiszonki i przetwory","#8a5fb0"],["dania","Dania sezonowe","#d38a2a"]],items:COOK,cond:condCook,front:frCook,inside:true,foot:"Przetwory pasteryzuj, a słoików z wybrzuszonym wieczkiem nie otwieraj do jedzenia.",
   say:["Miau! Kiedy obiad? 🐱","Szczypta soli i będzie dobrze.","Zupa pyrka…","Kto zjadł pierniczki?"]}
};
return M;
};
