# Smaczki24h – aplikacja Android

Aplikacja Android otwierająca oryginalną stronę Smaczki24h w pełnoekranowym WebView. Dzięki temu strona, jej układ, treści, publikacje, archiwum i funkcje pozostają obsługiwane przez ten sam serwis i backend. Aplikacja nie modyfikuje plików witryny.

## Budowanie APK

Wymagania: JDK 17 i Gradle 8.9.

```bash
cd android
gradle assembleDebug
```

APK debug: `app/build/outputs/apk/debug/app-debug.apk`.

Aplikacja wymaga połączenia z internetem. Aktualizacje treści i funkcji po stronie witryny są widoczne w aplikacji bez ponownego wydawania APK.
