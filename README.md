# Dashboard Domowy

Aplikacja na tablet Lenovo TB-X104L (Android 8.1): pełnoekranowy domowy dashboard
(4 ekrany: Start, Pogoda z wykresem i warunkami lotowymi, Kalendarz, Dom z listą zakupów, notatkami i radiem; 12 motywów: Comfy, IT, Szybowce, Gospodarstwo oraz moduły Leśny dom, Zielarka, Ogrodnik, Pszczelarz, Wędkarz, Kuchnia, Budowlaniec, Fotograf i niebo) z przyciskami
**Soundbar** (łączenie Bluetooth jednym dotknięciem) i **YouTube**.
Na Starcie jest też minutnik i żywy domek, który zmienia się z pogodą, porą dnia i świętami.

## Pobranie
Najnowszy plik APK: zakładka **Releases** → `DashboardDomowy.apk`.

## Zmiany w dashboardzie
Moduły (terminy, przepisy, sceny) są w `app/src/main/assets/moduly.js`, reszta w `dashboard.html`.
Edytuj `app/src/main/assets/dashboard.html` – po każdym wypchnięciu zmian GitHub sam zbuduje nowe APK.
Nowa wersja instaluje się „na wierzch”, ustawienia zostają.

# Stado
Prosta ewidencja stada bydła mlecznego po polsku: ekran „Dziś” (karencje, zasuszenia, wycielenia, ruje,
badania cielności, zgłoszenia IRZplus), lista stada z filtrem A2A2, rozród, karta krowy z historią,
import CSV (zwierzęta, dane z hali udojowej) i eksport.

- `stado/` – aplikacja Android (telefon, tablet w oborze)
- `serwer/` – StadoSerwer.exe na mini PC: wspólne dane dla wszystkich urządzeń w Wi-Fi + codzienne kopie
