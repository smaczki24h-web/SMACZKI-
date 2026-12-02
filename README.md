# SMACZEK — galeria obrazów

## Publikacja na GitHub Pages
1. Repozytorium: https://github.com/smaczki24h-web/SMACZKI-
2. GitHub → Settings → Pages → Build and deployment → Deploy from a branch.
3. Wybierz branch `main`, folder `/(root)`, zapisz. Po wdrożeniu strona będzie pod adresem https://smaczki24h-web.github.io/SMACZKI-/

## Uruchomienie galerii i panelu administratora
Frontend jest gotowy, ale wspólna baza i logowanie wymagają własnego projektu Supabase:
1. Utwórz projekt w https://supabase.com/.
2. Otwórz SQL Editor i uruchom zawartość pliku `supabase.sql`.
3. W Authentication → Users utwórz konto administratora (adres e-mail i własne hasło).
4. W Project Settings → API skopiuj Project URL i klucz anon/public.
5. Wpisz je do `config.js` jako `SUPABASE_URL` oraz `SUPABASE_ANON_KEY` i zatwierdź zmianę.
6. Włącz GitHub Pages według instrukcji powyżej.
7. Panel: https://smaczki24h-web.github.io/SMACZKI-/admin.html

Panel pozwala dodawać obrazy, planować datę i godzinę publikacji, usuwać prace i wyświetlać liczbę odsłon. Nie wpisuj klucza service_role do plików strony. Konto administratora utwórz samodzielnie w Supabase — hasła nie są przechowywane w repozytorium.
