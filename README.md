# SMACZEK — galeria obrazów

Strona SMACZEK jest statyczną galerią hostowaną na GitHub Pages. Obrazy i harmonogram są przechowywane w tym repozytorium — bez zewnętrznej bazy danych.

## Strona
https://smaczki24h-web.github.io/SMACZKI-/

## Panel administratora
https://smaczki24h-web.github.io/SMACZKI-/admin.html

## Uruchomienie
Workflow GitHub Actions w `.github/workflows/pages.yml` automatycznie publikuje stronę po każdym pushu do `main`. W ustawieniach repozytorium włącz Actions, a w Settings → Pages wybierz źródło GitHub Actions, jeśli GitHub o to poprosi.

## Logowanie i uprawnienia
Panel loguje administratora przez GitHub Fine-grained Personal Access Token. Utwórz token dla konta `smaczki24h-web`:
- Repository access: Only select repositories → `SMACZKI-`
- Repository permissions → Contents: Read and write
- Nie przyznawaj dodatkowych uprawnień.
Token wkleja się w panelu. Jest przechowywany wyłącznie w pamięci otwartej karty i znika po odświeżeniu/wylogowaniu. Nie wpisuj tokenu do plików repozytorium i nie udostępniaj go nikomu.

## Dodawanie i planowanie
W panelu podaj tytuł, wybierz plik (JPG/PNG/WebP/GIF do 8 MB), ustaw datę i godzinę oraz kliknij „Dodaj / zaplanuj publikację”. Plik i wpis harmonogramu zostaną zapisane w repozytorium. Obraz pojawi się publicznie automatycznie po nadejściu terminu. Usuwanie usuwa również plik z repozytorium.

## Ważne ograniczenie licznika wyświetleń
Ponieważ jest to statyczna strona bez serwera, ikona oka pokazuje lokalne odsłony w danej przeglądarce/na danym urządzeniu, a nie wspólny licznik wszystkich odwiedzających. Globalny licznik wymaga zewnętrznej usługi z bazą danych lub funkcji serwerowej.
