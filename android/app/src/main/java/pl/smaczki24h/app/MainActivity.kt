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
import android.os.Handler
import android.os.Looper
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
    private val channelId = "smaczki_updates"
    private val artworkChannelId = "smaczki_new_artwork"
    private var homeContentLoaded = false
    private var adminNotice: Pair<Boolean, String> = Pair(false, "")
    private var adminNoticeChecked = false
    private var adminNoticeShown = false
    private val mainHandler = Handler(Looper.getMainLooper())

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

            override fun onPageFinished(view: WebView, url: String) {
                super.onPageFinished(view, url)
                if (adminNoticeChecked && adminNotice.first && !adminNoticeShown) {
                    adminNoticeShown = true
                    mainHandler.postDelayed({ showAdminUpdateNotice() }, 4500)
                }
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

        // Komunikat jest pokazywany tylko raz dla każdego nowego ogłoszenia
        // administratora. Po instalacji tej samej wersji nie wraca ponownie.
        loadHomeContent(savedInstanceState)
        checkForAdminUpdateNotice()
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

    private fun checkForAdminUpdateNotice() {
        thread(name = "smaczki-admin-update-notice") {
            val notice = try {
                val connection = (URL("https://raw.githubusercontent.com/smaczki24h-web/SMACZKI-/main/app-control.json?ts=" + System.currentTimeMillis()).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 8000
                    readTimeout = 8000
                    setRequestProperty("Cache-Control", "no-cache")
                    setRequestProperty("User-Agent", "SMACZKI-Android")
                }
                try {
                    if (connection.responseCode == HttpURLConnection.HTTP_OK) {
                        val config = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
                        Pair(config.optBoolean("showUpdateNotice", false), config.optString("noticeId", ""))
                    } else Pair(false, "")
                } finally { connection.disconnect() }
            } catch (_: Exception) { Pair(false, "") }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                adminNotice = notice
                adminNoticeChecked = true
                if (notice.first && notice.second.isNotBlank()) {
                    val prefs = getSharedPreferences("smaczki_update_notice", MODE_PRIVATE)
                    val alreadySeen = prefs.getString("last_notice_id", "") == notice.second
                    if (!alreadySeen && webView.progress >= 100 && !adminNoticeShown) {
                        adminNoticeShown = true
                        mainHandler.postDelayed({ showAdminUpdateNotice() }, 4500)
                    }
                }
            }
        }
    }

    private fun showAdminUpdateNotice() {
        if (isFinishing || isDestroyed || !adminNotice.first || adminNotice.second.isBlank()) return
        val prefs = getSharedPreferences("smaczki_update_notice", MODE_PRIVATE)
        if (prefs.getString("last_notice_id", "") == adminNotice.second) return
        prefs.edit().putString("last_notice_id", adminNotice.second).apply()
        val downloadUrl = "https://github.com/smaczki24h-web/SMACZKI-/releases/latest/download/SMACZKI-debug.apk"
        AlertDialog.Builder(this)
            .setTitle("AKTUALIZACJA APLIKACJI SMACZKI")
            .setMessage("Administrator informuje o dostępnej nowej aktualizacji aplikacji SMACZKI. Możesz pobrać ją teraz lub zamknąć komunikat i korzystać dalej z aplikacji.")
            .setCancelable(true)
            .setPositiveButton("POBIERZ AKTUALIZACJĘ") { _, _ ->
                openExternal(Uri.parse(downloadUrl))
            }
            .setNegativeButton("PÓŹNIEJ", null)
            .show()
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

}
