package pl.smaczki24h.app

import android.Manifest
import android.app.Activity
import android.app.AlertDialog
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

class MainActivity : Activity() {
    private lateinit var webView: WebView
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private val fileChooserRequest = 4102
    private val notificationPermissionRequest = 4103
    private val homeUrl = "https://smaczki24h-web.github.io/SMACZKI-/"
    private val latestReleaseApi = "https://api.github.com/repos/smaczki24h-web/SMACZKI-/releases/latest"
    private val channelId = "smaczki_updates"
    private val artworkChannelId = "smaczki_new_artwork"
    private var startupCheckInProgress = false
    private var homeContentLoaded = false
    private var requiredUpdateDialog: AlertDialog? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = android.graphics.Color.BLACK
        window.navigationBarColor = android.graphics.Color.BLACK

        createNotificationChannel()
        scheduleBackgroundUpdateChecks()
        requestNotificationPermissionIfNeeded()

        webView = WebView(this)
        setContentView(webView)

        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)

        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.databaseEnabled = true
        webView.settings.allowFileAccess = false
        webView.settings.allowContentAccess = true
        webView.settings.javaScriptCanOpenWindowsAutomatically = true
        webView.settings.setSupportMultipleWindows(false)
        webView.settings.userAgentString =
            webView.settings.userAgentString + " SMACZKI-Android"

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val uri = request.url
                val host = uri.host ?: return true
                if (host == "smaczki24h-web.github.io" || host.endsWith(".github.io")) return false
                return openExternal(uri)
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView,
                filePathCallback: ValueCallback<Array<Uri>>,
                fileChooserParams: FileChooserParams
            ): Boolean {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = filePathCallback
                val intent = fileChooserParams.createIntent()
                return try {
                    startActivityForResult(intent, fileChooserRequest)
                    true
                } catch (_: ActivityNotFoundException) {
                    fileChooserCallback = null
                    false
                }
            }
        }

        // Najpierw sprawdź wersję. Treść aplikacji nie zostanie uruchomiona,
        // dopóki dostępna aktualizacja nie zostanie zainstalowana.
        checkForMandatoryUpdateBeforeLaunch(savedInstanceState)
    }

    private fun scheduleBackgroundUpdateChecks() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        // WorkManager wymaga minimum 15 minut dla cyklicznego zadania.
        // Zadanie sprawdza wyłącznie gallery.json, nigdy indeks archiwum.
        val request = PeriodicWorkRequestBuilder<UpdateCheckWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "smaczki_update_check",
            ExistingPeriodicWorkPolicy.REPLACE,
            request
        )
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33 &&
            checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), notificationPermissionRequest)
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java)
            val updateChannel = NotificationChannel(
                channelId,
                "Aktualizacje SMACZKÓW",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = "Informacje o nowych wersjach aplikacji SMACZKI"
            }
            val artworkChannel = NotificationChannel(
                artworkChannelId,
                "Nowe SMACZKI",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Powiadomienia o opublikowaniu nowego obrazu w galerii SMACZKI"
            }
            manager.createNotificationChannel(updateChannel)
            manager.createNotificationChannel(artworkChannel)
        }
    }

    private fun checkForMandatoryUpdateBeforeLaunch(savedInstanceState: Bundle?) {
        if (startupCheckInProgress || homeContentLoaded) return
        startupCheckInProgress = true
        thread(name = "smaczki-startup-update-check") {
            // GitHub Releases API bywa niedostępne na części sieci/telefonów (limit API lub filtr operatora).
            // Wtedy użyj prostego manifestu z repozytorium jako zapasowego źródła kontroli wersji.
            val release = fetchLatestRelease() ?: fetchUpdateManifest()
            val installed = packageManager.getPackageInfo(packageName, 0).versionName ?: "1.0.0-debug"
            runOnUiThread {
                startupCheckInProgress = false
                if (isFinishing || isDestroyed) return@runOnUiThread

                when {
                    release == null -> showUpdateCheckErrorDialog(savedInstanceState)
                    release.buildNumber > installedBuildNumber(installed) -> showMandatoryUpdateDialog(release)
                    else -> checkForAdminUpdateNotice(savedInstanceState)
                }
            }
        }
    }

    private fun showUpdateCheckErrorDialog(savedInstanceState: Bundle?) {
        if (isFinishing || isDestroyed) return
        if (requiredUpdateDialog?.isShowing == true) return

        requiredUpdateDialog = AlertDialog.Builder(this)
            .setTitle("NIE MOŻNA SPRAWDZIĆ AKTUALIZACJI")
            .setMessage("Aby uruchomić SMACZKI, aplikacja musi najpierw połączyć się z serwerem i potwierdzić aktualną wersję. Sprawdź połączenie z internetem i spróbuj ponownie. Dostęp do aplikacji pozostaje zablokowany do czasu pomyślnego sprawdzenia.")
            .setCancelable(false)
            .setPositiveButton("PONÓW SPRAWDZANIE") { _, _ ->
                checkForMandatoryUpdateBeforeLaunch(savedInstanceState)
            }
            .setNegativeButton("ZAMKNIJ APLIKACJĘ") { _, _ ->
                finish()
            }
            .create()
        requiredUpdateDialog?.setCanceledOnTouchOutside(false)
        requiredUpdateDialog?.show()
        requiredUpdateDialog?.setCanceledOnTouchOutside(false)
    }

    private fun showMandatoryUpdateDialog(release: ReleaseInfo) {
        if (isFinishing || isDestroyed) return
        if (requiredUpdateDialog?.isShowing == true) return

        requiredUpdateDialog = AlertDialog.Builder(this)
            .setTitle("WYMAGANA AKTUALIZACJA SMACZKÓW")
            .setMessage("Ta wersja aplikacji jest nieaktualna. Aby korzystać ze SMACZKÓW, zainstaluj wersję ${release.version}. Po pobraniu APK uruchom instalator. W przypadku komunikatu o niezgodnym podpisie może być konieczne odinstalowanie poprzedniej wersji testowej. Do czasu aktualizacji aplikacja pozostanie zablokowana.")
            .setCancelable(false)
            .setPositiveButton("POBIERZ I ZAKTUALIZUJ") { _, _ ->
                openExternal(Uri.parse(release.apkUrl))
            }
            .create()
        requiredUpdateDialog?.setCanceledOnTouchOutside(false)
        requiredUpdateDialog?.show()
        requiredUpdateDialog?.setCanceledOnTouchOutside(false)
    }

    private fun checkForAdminUpdateNotice(savedInstanceState: Bundle?) {
        thread(name = "smaczki-admin-update-notice") {
            val enabled = try {
                val connection = (URL("https://raw.githubusercontent.com/smaczki24h-web/SMACZKI-/main/app-control.json").openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 8000
                    setRequestProperty("Cache-Control", "no-cache")
                    setRequestProperty("User-Agent", "SMACZKI-Android")
                }
                try {
                    if (connection.responseCode == HttpURLConnection.HTTP_OK) {
                        JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
                            .optBoolean("showUpdateNotice", false)
                    } else false
                } finally { connection.disconnect() }
            } catch (_: Exception) { false }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                if (enabled) showAdminUpdateNotice(savedInstanceState)
                else loadHomeContent(savedInstanceState)
            }
        }
    }

    private fun showAdminUpdateNotice(savedInstanceState: Bundle?) {
        if (isFinishing || isDestroyed) return
        val downloadUrl = "https://github.com/smaczki24h-web/SMACZKI-/releases/latest"
        requiredUpdateDialog = AlertDialog.Builder(this)
            .setTitle("WYMAGANA AKTUALIZACJA APLIKACJI")
            .setMessage("Administrator wymaga pobrania aktualizacji aplikacji SMACZKI. Otwórz stronę pobierania najnowszej wersji, zainstaluj ją, a następnie uruchom aplikację ponownie.")
            .setCancelable(true)
            .setPositiveButton("POBIERZ AKTUALIZACJĘ") { _, _ ->
                // Keep the app gate pending. When the user returns after installing
                // the APK, onResume checks the installed version and admin switch again.
                openExternal(Uri.parse(downloadUrl))
            }
            .setNegativeButton("KONTYNUUJ") { _, _ ->
                loadHomeContent(savedInstanceState)
            }
            .create()
        requiredUpdateDialog?.show()
    }

    private fun loadHomeContent(savedInstanceState: Bundle?) {
        if (homeContentLoaded || isFinishing || isDestroyed) return
        homeContentLoaded = true
        if (savedInstanceState == null) {
            webView.loadUrl(homeUrl)
        } else {
            webView.restoreState(savedInstanceState)
            if (webView.url.isNullOrBlank()) webView.loadUrl(homeUrl)
        }
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized && !homeContentLoaded && !startupCheckInProgress) {
            checkForMandatoryUpdateBeforeLaunch(null)
        }
    }

    private fun fetchLatestRelease(): ReleaseInfo? {
        var connection: HttpURLConnection? = null
        return try {
            connection = (URL(latestReleaseApi).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 8000
                readTimeout = 8000
                setRequestProperty("Accept", "application/vnd.github+json")
                setRequestProperty("User-Agent", "SMACZKI-Android")
            }
            if (connection.responseCode != HttpURLConnection.HTTP_OK) return null
            val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            val tag = json.optString("tag_name")
            val buildNumber = Regex("^android-debug-v(?:1\\.)?(\\d+)$").matchEntire(tag)
                ?.groupValues?.get(1)?.toIntOrNull() ?: return null
            val assets = json.optJSONArray("assets") ?: return null
            var apkUrl: String? = null
            for (i in 0 until assets.length()) {
                val asset = assets.getJSONObject(i)
                if (asset.optString("name") == "SMACZKI-debug.apk") {
                    apkUrl = asset.optString("browser_download_url")
                    break
                }
            }
            val url = apkUrl?.takeIf { it.startsWith("https://") } ?: return null
            ReleaseInfo(tag, "1.0.${buildNumber}-debug", buildNumber, url)
        } catch (_: Exception) {
            null
        } finally {
            connection?.disconnect()
        }
    }

    private fun fetchUpdateManifest(): ReleaseInfo? {
        var connection: HttpURLConnection? = null
        return try {
            connection = (URL("https://smaczki24h-web.github.io/SMACZKI-/android-update.json").openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10000
                readTimeout = 10000
                setRequestProperty("Cache-Control", "no-cache")
                setRequestProperty("User-Agent", "SMACZKI-Android")
            }
            if (connection.responseCode != HttpURLConnection.HTTP_OK) return null
            val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            val minimumVersionCode = json.optInt("minimumVersionCode", -1)
            val apkUrl = json.optString("downloadUrl")
            if (minimumVersionCode < 1 || !apkUrl.startsWith("https://")) return null
            ReleaseInfo("manifest-minimum-v$minimumVersionCode", "1.0.$minimumVersionCode", minimumVersionCode, apkUrl)
        } catch (_: Exception) {
            null
        } finally {
            connection?.disconnect()
        }
    }

    private fun installedBuildNumber(version: String): Int {
        val match = Regex("^\\d+\\.\\d+\\.(\\d+)(?:-debug)?$").matchEntire(version)
        return match?.groupValues?.get(1)?.toIntOrNull() ?: 0
    }

    private fun openExternal(uri: Uri): Boolean {
        return when (uri.scheme) {
            "https", "http", "mailto", "tel" -> {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                } catch (_: ActivityNotFoundException) {
                }
                true
            }
            else -> true
        }
    }

    @Deprecated("Deprecated in Android, retained for WebView file chooser compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == fileChooserRequest) {
            val result = if (resultCode == RESULT_OK) WebChromeClient.FileChooserParams.parseResult(resultCode, data) else null
            fileChooserCallback?.onReceiveValue(result)
            fileChooserCallback = null
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Android, use OnBackPressedDispatcher")
    override fun onBackPressed() {
        if (::webView.isInitialized && webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        fileChooserCallback?.onReceiveValue(null)
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }

    data class ReleaseInfo(val tag: String, val version: String, val buildNumber: Int, val apkUrl: String)
}
