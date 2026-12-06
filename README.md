# SMACZKI — prywatna galeria

SMACZKI jest statyczną aplikacją GitHub Pages z logowaniem przez Supabase Auth. Dostęp do kolekcji otrzymują wyłącznie zatwierdzeni użytkownicy; obrazy docelowo są przechowywane w prywatnym buckecie Supabase Storage i udostępniane przez krótkotrwałe signed URLs.

## Adresy

- Strona i logowanie: https://smaczki24h-web.github.io/SMACZKI-/
- Prywatna galeria: https://smaczki24h-web.github.io/SMACZKI-/private-preview.html
- Panel administratora: https://smaczki24h-web.github.io/SMACZKI-/admin.html (przekierowuje do logowania)

## Logowanie i role

- Użytkownik loguje się jednorazowym linkiem e-mail (Supabase Auth).
- Nowi użytkownicy nie mogą samodzielnie zakładać kont przez formularz.
- Administrator zatwierdza dostęp i wysyła zaproszenia z panelu.
- Dostęp do rekordów galerii kontrolują polityki RLS.
- Pliki w buckecie `private-gallery` są prywatne. Funkcja `smaczki-image` sprawdza zatwierdzenie użytkownika i generuje signed URL ważny 90 sekund.
- Klucze publishable mogą być używane w kodzie przeglądarkowym; klucze secret/service-role nigdy nie mogą trafić do repozytorium ani frontendu.

## Panel administratora

Po zalogowaniu jako administrator można:
- dodawać obrazy i ustawiać datę publikacji,
- usuwać publikacje,
- dodawać wiele adresów e-mail jednocześnie (jeden w wierszu lub rozdzielone przecinkami/średnikami), wysyłać zaproszenia i usuwać dostęp poszczególnym osobom; podgląd galerii nie jest wyświetlany w panelu administratora,
- uruchomić migrację starszej galerii do prywatnego Storage.

## Ważne: migracja starych plików

Starsza wersja strony przechowywała `gallery.json` i obrazy w katalogu `gallery/` w repozytorium GitHub. Te pliki pozostają publicznie dostępne, dopóki nie zostaną przeniesione i usunięte z publicznego repozytorium. Sam ekran logowania nie zabezpiecza bezpośrednich adresów do starych plików.

**Nie usuwaj `gallery.json` ani katalogu `gallery/` przed zakończeniem migracji i sprawdzeniem, że wszystkie rekordy oraz pliki są obecne w prywatnym Supabase Storage.** Po weryfikacji należy usunąć publiczne kopie z repozytorium. Jeżeli repozytorium pozostaje publiczne, wcześniejsze wersje plików mogą nadal być dostępne w historii Git; pełne usunięcie wymaga osobnego oczyszczenia historii i rozważenia zmiany widoczności repozytorium.

Workflow GitHub Pages pomija już `gallery.json` i `gallery/` w opublikowanym artefakcie, ale nie usuwa ich z publicznego repozytorium GitHub.

## Publikowanie

Workflow `.github/workflows/pages.yml` publikuje stronę po pushu do `main`. Zmiany wprowadzone w gałęzi naprawczej nie trafiają na stronę produkcyjną, dopóki nie zostaną scalone.

## Bezpieczeństwo i utrzymanie

- Nie umieszczaj tokenów GitHub ani kluczy Supabase secret/service-role w plikach frontendu.
- W Supabase włącz ochronę przed wyciekłymi hasłami.
- Przed zmianami polityk RLS lub funkcji `SECURITY DEFINER` sprawdź ich wpływ na administratora i zatwierdzonych gości.
- Po migracji sprawdź liczbę rekordów `public.artworks`, liczbę obiektów w `private-gallery` oraz działanie logowania i signed URLs.
