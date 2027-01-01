package pl.smaczki24h.app;

import android.app.Activity;
import android.app.AlertDialog;
import org.json.JSONObject;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import android.view.WindowManager;
import android.os.Build;
import android.Manifest;
import android.content.pm.PackageManager;
import androidx.core.app.ActivityCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import java.util.concurrent.TimeUnit;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.graphics.Color;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

public class MainActivity extends Activity {
    private static final String HOME = "https://smaczki24h-web.github.io/SMACZKI-/";
    private static final String SITE_HOST = "smaczki24h-web.github.io";
    private static final String UPDATE_CONFIG = "https://raw.githubusercontent.com/smaczki24h-web/SMACZKI-/main/android-update.json";
    private static final String UPDATE_PAGE = "https://github.com/smaczki24h-web/SMACZKI-/releases/latest";
    private WebView webView;
    private ValueCallback<Uri[]> fileChooserCallback;
    private static final int FILE_CHOOSER_REQUEST = 4102;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        PublicationNotifications.createChannel(this);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 7101);
        }
        schedulePublicationSync();
        // Nie rysuj WebView pod paskiem stanu ani paskiem nawigacji.
        // Dzięki temu nagłówek strony nie jest obcinany na telefonach i tabletach.
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        getWindow().setStatusBarColor(Color.BLACK);
        getWindow().setNavigationBarColor(Color.BLACK);
        webView = new WebView(this);
        webView.setBackgroundColor(Color.BLACK);
        webView.setLongClickable(false);
        webView.setOnLongClickListener(v -> true);
        setContentView(webView);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        // Dopasuj stronę do szerokości urządzenia; bez stałego skalowania 92%.
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setSupportMultipleWindows(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return routeUrl(request.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return routeUrl(Uri.parse(url));
            }
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                // Dopasuj ekran zapowiedzi do rzeczywistej wysokości urządzenia.
                // Skalowanie obejmuje cały panel, zachowuje proporcje i centruje go.
                view.evaluateJavascript("document.documentElement.style.userSelect='none';document.documentElement.style.webkitUserSelect='none';document.addEventListener('contextmenu',function(e){e.preventDefault();},true);['copy','cut','paste','selectstart'].forEach(function(n){document.addEventListener(n,function(e){e.preventDefault();},true);});", null);
                String fitScript = "(function(){"
                    + "if(window.__smaczkiFitInstalled)return;window.__smaczkiFitInstalled=true;"
                    + "function fit(){var el=document.querySelector('.next-publication');if(!el)return;"
                    + "el.style.transform='none';el.style.transformOrigin='top center';"
                    + "el.style.marginBottom='0px';el.style.minHeight='0';"
                    + "var h=Math.max(el.scrollHeight,el.getBoundingClientRect().height);"
                    + "var vh=document.documentElement.clientHeight||window.innerHeight;"
                    + "if(!h||!vh)return;var scale=Math.min(1,(vh-8)/h);"
                    + "el.style.transform='translateY(26px) scale('+scale+')';"
                    + "el.style.marginBottom=(-h*(1-scale)+26)+'px';"
                    + "el.style.width='100%';el.style.position='relative';"
                    + "}"
                    + "fit();window.addEventListener('resize',fit);"
                    + "if(window.ResizeObserver){var ro=new ResizeObserver(fit);"
                    + "var target=document.querySelector('.next-publication');if(target)ro.observe(target);}"
                    + "if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);"
                    + "setTimeout(fit,500);setTimeout(fit,1500);"
                    + "})();";
                view.evaluateJavascript(fitScript, null);
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
                fileChooserCallback = callback;
                Intent intent = params.createIntent();
                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST);
                    return true;
                } catch (ActivityNotFoundException e) {
                    fileChooserCallback = null;
                    Toast.makeText(MainActivity.this, "Brak aplikacji do wyboru pliku.", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });

        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, contentLength) -> {
            try {
                DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                request.setMimeType(mimeType);
                request.addRequestHeader("User-Agent", userAgent);
                String cookies = CookieManager.getInstance().getCookie(url);
                if (cookies != null) request.addRequestHeader("Cookie", cookies);
                request.setTitle("Smaczki24h");
                request.setDescription("Pobieranie pliku");
                request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS,
                        "Smaczki24h-" + System.currentTimeMillis());
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(request);
                Toast.makeText(this, "Rozpoczęto pobieranie.", Toast.LENGTH_SHORT).show();
            } catch (Exception e) {
                Toast.makeText(this, "Nie udało się pobrać pliku.", Toast.LENGTH_SHORT).show();
            }
        });

        if (savedInstanceState != null) webView.restoreState(savedInstanceState);
        else webView.loadUrl(HOME);
        checkForMandatoryUpdate();
    }


    private void checkForMandatoryUpdate() {
        new Thread(() -> {
            Exception lastError = null;
            JSONObject config = null;
            String[] configUrls = new String[] {
                UPDATE_CONFIG,
                "https://github.com/smaczki24h-web/SMACZKI-/raw/refs/heads/main/android-update.json"
            };
            for (String configUrl : configUrls) {
                HttpURLConnection connection = null;
                try {
                    connection = (HttpURLConnection) new URL(configUrl).openConnection();
                    connection.setConnectTimeout(15000);
                    connection.setReadTimeout(15000);
                    connection.setUseCaches(false);
                    connection.setInstanceFollowRedirects(true);
                    connection.setRequestProperty("User-Agent", "Smaczki24h-Android");
                    connection.setRequestProperty("Accept", "application/json");
                    int status = connection.getResponseCode();
                    if (status != HttpURLConnection.HTTP_OK) {
                        throw new java.io.IOException("HTTP " + status);
                    }
                    StringBuilder data = new StringBuilder();
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream(), "UTF-8"))) {
                        String line;
                        while ((line = reader.readLine()) != null) data.append(line);
                    }
                    config = new JSONObject(data.toString());
                    if (!config.has("minimumVersionCode")) throw new java.io.IOException("Brak minimumVersionCode");
                    break;
                } catch (Exception e) {
                    lastError = e;
                } finally {
                    if (connection != null) connection.disconnect();
                }
            }

            if (config == null) {
                runOnUiThread(() -> showUpdateCheckError());
                return;
            }

            final int required = config.optInt("minimumVersionCode", Integer.MAX_VALUE);
            final int installed;
            try {
                installed = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            } catch (Exception e) {
                runOnUiThread(() -> showUpdateCheckError());
                return;
            }
            final String downloadUrl = config.optString("downloadUrl", UPDATE_PAGE);
            if (installed < required) runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                new AlertDialog.Builder(this)
                    .setTitle("Wymagana aktualizacja Smaczki24h")
                    .setMessage("Dostępna jest nowsza wersja aplikacji. Zainstaluj aktualizację, aby dalej korzystać ze Smaczków.")
                    .setCancelable(false)
                    .setPositiveButton("POBIERZ AKTUALIZACJĘ", (dialog, which) -> {
                        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(downloadUrl))); }
                        catch (ActivityNotFoundException ignored) { }
                        finish();
                    }).show();
            });
        }).start();
    }

    private void showUpdateCheckError() {
        if (isFinishing() || isDestroyed()) return;
        new AlertDialog.Builder(this)
            .setTitle("NIE MOŻNA SPRAWDZIĆ AKTUALIZACJI")
            .setMessage("Nie udało się połączyć z serwerem aktualizacji. Sprawdź połączenie z internetem i spróbuj ponownie. Dostęp do aplikacji pozostaje zablokowany do czasu pomyślnego sprawdzenia.")
            .setCancelable(false)
            .setPositiveButton("PONÓW SPRAWDZANIE", (dialog, which) -> checkForMandatoryUpdate())
            .setNegativeButton("ZAMKNIJ APLIKACJĘ", (dialog, which) -> finish())
            .show();
    }

    private void schedulePublicationSync() {
        Constraints constraints = new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        OneTimeWorkRequest firstSync = new OneTimeWorkRequest.Builder(PublicationScheduleWorker.class).setConstraints(constraints).build();
        WorkManager.getInstance(this).enqueueUniqueWork("smaczki-publication-first-sync", ExistingWorkPolicy.REPLACE, firstSync);
        PeriodicWorkRequest periodic = new PeriodicWorkRequest.Builder(PublicationScheduleWorker.class, 15, TimeUnit.MINUTES)
                .setConstraints(constraints).build();
        WorkManager.getInstance(this).enqueueUniquePeriodicWork("smaczki-publication-sync", ExistingPeriodicWorkPolicy.UPDATE, periodic);
    }

    private boolean routeUrl(Uri uri) {
        String scheme = uri.getScheme() == null ? "" : uri.getScheme();
        String host = uri.getHost() == null ? "" : uri.getHost();
        if ((scheme.equals("https") || scheme.equals("http")) && host.equalsIgnoreCase(SITE_HOST)) {
            return false;
        }
        if (scheme.equals("http") || scheme.equals("https") || scheme.equals("mailto")
                || scheme.equals("tel") || scheme.equals("sms")) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
            catch (ActivityNotFoundException ignored) { }
            return true;
        }
        return true;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST && fileChooserCallback != null) {
            Uri[] result = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            fileChooserCallback.onReceiveValue(result);
            fileChooserCallback = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (fileChooserCallback != null) fileChooserCallback.onReceiveValue(null);
        if (webView != null) { webView.stopLoading(); webView.destroy(); }
        super.onDestroy();
    }
}
