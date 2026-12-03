# Page Blocker

[English](README.en.md)

Page Blocker to rozszerzenie Chrome pomagające ograniczyć korzystanie z wybranych stron i obserwować własne nawyki. Dane są przechowywane lokalnie w przeglądarce.

## Instalacja

1. Pobierz lub sklonuj repozytorium na komputer.
2. Otwórz `chrome://extensions` i włącz **Tryb dewelopera**.
3. Wybierz **Załaduj rozpakowane** i wskaż katalog projektu zawierający `manifest.json`.
4. Po zmianach w plikach kliknij przycisk odświeżenia rozszerzenia; otwarte strony serwisów również należy przeładować.

## Funkcje

- Blokowanie Facebooka, Instagrama, YouTube i X oraz własnych domen; poszczególne pozycje można włączać i wyłączać w ustawieniach.
- Dzienne liczniki blokad i niezablokowanych wejść oraz przybliżony czas na śledzonych stronach. Popup pokazuje sumy dla bieżącego dnia, a dashboard zawiera historię z 7 lub 30 dni.
- Liczenie wykrytych YouTube Shorts, rolek Facebooka i Instagrama oraz filmów w postach na X po co najmniej 3 sekundach odtwarzania w widocznej karcie. Rozpoznawanie materiałów jest przybliżone i zależy od interfejsów serwisów.
- Przypomnienie o przerwie po około 10 minutach ciągłego oglądania wykrytych materiałów; przycisk zamknięcia jest dostępny po 5 sekundach.
- Opcjonalne hasło wymagane do wyłączenia blokady oraz pięć jasnych palet kolorów.

Dashboard otwiera się z popupu, a ustawienia z dashboardu. Domyślne serwisy pozostają na liście; własne domeny można dodawać i usuwać. Blokada domeny obejmuje jej subdomeny.

## Dane i ograniczenia

Czas jest przybliżony: dotyczy aktywnej karty w aktywnym oknie i uwzględnia bezczynność. Historia nie odtwarza danych sprzed włączenia danej funkcji. Hasło jest przechowywane jako wynik PBKDF2-SHA-256 z losową solą; można je zmienić lub wyłączyć w ustawieniach bez podawania starego hasła. Rozszerzenie można też wyłączyć lub usunąć w Chrome, dlatego jest to narzędzie wspierające samokontrolę, a nie zabezpieczenie przed administratorem przeglądarki. Usunięcie rozszerzenia usuwa jego lokalne dane.

Rozszerzenie używa uprawnień do kart, pamięci lokalnej, wykrywania bezczynności i alarmów oraz dostępu do stron potrzebnego do blokowania i pomiarów. Kod działa w Chrome jako rozszerzenie Manifest V3.
