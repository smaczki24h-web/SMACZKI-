# SMACZEK — galeria obrazów

Strona główna odwzorowuje układ referencyjny: logo oka SMACZKI, hasło „OBRAZY KTÓRE ZOSTAJĄ W PAMIĘCI”, zapowiedź następnej publikacji i galerię z datą, godziną oraz liczbą wyświetleń.

## Publikacja na GitHub Pages
1. Repozytorium: https://github.com/smaczki24h-web/SMACZKI-
2. GitHub → Settings → Pages → Build and deployment → Deploy from a branch.
3. Wybierz branch `main`, folder `/(root)`, zapisz.
4. Adres strony: https://smaczki24h-web.github.io/SMACZKI-/

## Uruchomienie galerii i panelu administratora
1. Utwórz projekt w https://supabase.com/.
2. W SQL Editor uruchom cały plik `supabase.sql`.
3. W Authentication → Users utwórz konto administratora z własnym hasłem.
4. W Project Settings → API skopiuj Project URL i klucz anon/public.
5. Wpisz je do `config.js` jako `SUPABASE_URL` oraz `SUPABASE_ANON_KEY`.
6. Zapisz zmiany i włącz GitHub Pages według instrukcji powyżej.
7. Panel administratora: https://smaczki24h-web.github.io/SMACZKI-/admin.html

Panel umożliwia dodawanie obrazów, ustawianie daty i godziny publikacji oraz usuwanie prac. Zaplanowane obrazy pojawią się w galerii automatycznie po nadejściu terminu. Licznik odsłon jest aktualizowany przez funkcję SQL. Nie umieszczaj klucza `service_role` w plikach strony. Hasło administratora tworzysz wyłącznie w Supabase — nie jest zapisywane w repozytorium.

**Ważne:** strona jest statycznym frontendem. Do logowania, wspólnej galerii, planowania i bezpiecznego zarządzania zdjęciami konieczne jest skonfigurowanie Supabase.
