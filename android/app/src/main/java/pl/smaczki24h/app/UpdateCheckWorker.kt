package pl.smaczki24h.app

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.work.Worker
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.concurrent.TimeUnit

class UpdateCheckWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val galleryChecked = checkForNewArtwork()
        if (galleryChecked) checkForUpcomingArtworkReminder()
        checkForAppUpdate()
        checkForAdminUpdateNotice()
        return if (galleryChecked) Result.success() else Result.retry()
    }

    /**
     * Odczytuje przełącznik administratora i wysyła powiadomienie systemowe w tle.
     * Dotknięcie powiadomienia otwiera stronę SMACZKI24h z aktualnym instalatorem APK.
     */
    private fun checkForAdminUpdateNotice() {
        var connection: HttpURLConnection? = null
        try {
            connection = (URL(ADMIN_CONTROL_URL + "?ts=" + System.currentTimeMillis()).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10000
                readTimeout = 10000
                setRequestProperty("Cache-Control", "no-cache")
                setRequestProperty("User-Agent", "SMACZKI-Android")
            }
            if (connection.responseCode != HttpURLConnection.HTTP_OK) return
            val config = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            val enabled = config.optBoolean("showUpdateNotice", false)
            val noticeId = config.optString("noticeId", "")
            val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            if (!enabled || noticeId.isBlank()) {
                NotificationManagerCompat.from(applicationContext).cancel(ADMIN_NOTICE_NOTIFICATION_ID)
                prefs.edit().remove(KEY_ADMIN_NOTICE_ID).apply()
                return
            }
            if (prefs.getString(KEY_ADMIN_NOTICE_ID, "") == noticeId) return
            if (Build.VERSION.SDK_INT >= 33 &&
                applicationContext.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
            ) return

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val channel = NotificationChannel(
                    ADMIN_NOTICE_CHANNEL_ID,
                    "Komunikaty administratora SMACZKI",
                    NotificationManager.IMPORTANCE_DEFAULT
                ).apply {
                    description = "Powiadomienia o konieczności aktualizacji aplikacji SMACZKI"
                }
                applicationContext.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
            }

            // Powiadomienie prowadzi bezpośrednio do aktualnego instalatora APK,
            // a nie do ekranu startowego aplikacji ani strony głównej.
            val latest = fetchLatestRelease() ?: return
            val launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse(latest.apkUrl)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            val pendingIntent = PendingIntent.getActivity(
                applicationContext, ADMIN_NOTICE_NOTIFICATION_ID, launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0
            )
            val notification = NotificationCompat.Builder(applicationContext, ADMIN_NOTICE_CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("AKTUALIZACJA APLIKACJI SMACZKI")
                .setContentText("Dostępna jest aktualizacja. Dotknij, aby otworzyć stronę pobierania.")
                .setStyle(NotificationCompat.BigTextStyle().bigText(
                    "Administrator udostępnił informację o konieczności aktualizacji aplikacji SMACZKI. Dotknij powiadomienia, aby pobrać aktualny plik instalacyjny APK."
                ))
                .setContentIntent(pendingIntent)
                .setAutoCancel(true)
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .build()
            NotificationManagerCompat.from(applicationContext).notify(ADMIN_NOTICE_NOTIFICATION_ID, notification)
            prefs.edit().putString(KEY_ADMIN_NOTICE_ID, noticeId).apply()
        } catch (_: Exception) {
            // Błąd sieci nie przerywa pozostałych kontroli harmonogramu.
        } finally {
            connection?.disconnect()
        }
    }

    /**
     * Sprawdza wyłącznie gallery.json. Nie odczytuje archive/index.json,
     * dlatego dodanie lub przeglądanie archiwum nie może wysłać powiadomienia.
     */
    private fun checkForNewArtwork(): Boolean {
        var connection: HttpURLConnection? = null
        return try {
            connection = (URL(GALLERY_URL).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10000
                readTimeout = 10000
                setRequestProperty("Cache-Control", "no-cache")
                setRequestProperty("User-Agent", "SMACZKI-Android")
            }
            if (connection.responseCode != HttpURLConnection.HTTP_OK) return false
            val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            val artworks = json.optJSONArray("artworks") ?: return true
            val now = System.currentTimeMillis()
            var latestId: String? = null
            var latestTitle = "NOWY SMACZEK!"
            var latestPublishAt = Long.MIN_VALUE

            for (i in 0 until artworks.length()) {
                val artwork = artworks.optJSONObject(i) ?: continue
                val id = artwork.optString("id").takeIf { it.isNotBlank() } ?: continue
                val publishAt = parsePublishDate(artwork.optString("publish_at"))
                if (publishAt <= now && publishAt > latestPublishAt) {
                    latestPublishAt = publishAt
                    latestId = id
                    latestTitle = artwork.optString("title").ifBlank { "NOWY SMACZEK!" }
                }
            }

            val id = latestId ?: return true
            val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val previousId = prefs.getString(KEY_LAST_ARTWORK_ID, null)
            val previousPublishAt = prefs.getLong(KEY_LAST_ARTWORK_PUBLISH_AT, Long.MIN_VALUE)

            // Pierwsze uruchomienie zapisuje bieżący obraz jako punkt odniesienia,
            // aby nie wysyłać fałszywego powiadomienia o starej publikacji.
            if (previousId == null) {
                prefs.edit()
                    .putString(KEY_LAST_ARTWORK_ID, id)
                    .putLong(KEY_LAST_ARTWORK_PUBLISH_AT, latestPublishAt)
                    .apply()
                return true
            }

            if (id != previousId && latestPublishAt > previousPublishAt) {
                showNewArtworkNotification(latestTitle, id)
            }

            if (id != previousId || latestPublishAt != previousPublishAt) {
                prefs.edit()
                    .putString(KEY_LAST_ARTWORK_ID, id)
                    .putLong(KEY_LAST_ARTWORK_PUBLISH_AT, latestPublishAt)
                    .apply()
            }
            true
        } catch (_: Exception) {
            false
        } finally {
            connection?.disconnect()
        }
    }

    /** Przypomina co około 4 godziny o najbliższym zaplanowanym SMACZKU. */
    private fun checkForUpcomingArtworkReminder() {
        var connection: HttpURLConnection? = null
        try {
            connection = (URL(GALLERY_URL).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10000
                readTimeout = 10000
                setRequestProperty("Cache-Control", "no-cache")
                setRequestProperty("User-Agent", "SMACZKI-Android")
            }
            if (connection.responseCode != HttpURLConnection.HTTP_OK) return
            val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            val artworks = json.optJSONArray("artworks") ?: return
            val now = System.currentTimeMillis()
            var nextId: String? = null
            var nextTitle = "NOWY SMACZEK"
            var nextPublishAt = Long.MAX_VALUE
            for (i in 0 until artworks.length()) {
                val artwork = artworks.optJSONObject(i) ?: continue
                val id = artwork.optString("id").takeIf { it.isNotBlank() } ?: continue
                val publishAt = parsePublishDate(artwork.optString("publish_at"))
                if (publishAt > now && publishAt < nextPublishAt) {
                    nextId = id
                    nextTitle = artwork.optString("title").ifBlank { "NOWY SMACZEK" }
                    nextPublishAt = publishAt
                }
            }
            val id = nextId ?: return
            val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val previousId = prefs.getString(KEY_REMINDER_ARTWORK_ID, null)
            val lastReminderAt = prefs.getLong(KEY_REMINDER_SENT_AT, 0L)
            if (id != previousId || now - lastReminderAt >= TimeUnit.HOURS.toMillis(4)) {
                val localDateTime = Instant.ofEpochMilli(nextPublishAt).atZone(ZoneId.systemDefault())
                    .format(DateTimeFormatter.ofPattern("dd.MM.yyyy 'o' HH:mm", Locale("pl", "PL")))
                showUpcomingArtworkReminder(nextTitle, localDateTime)
                prefs.edit().putString(KEY_REMINDER_ARTWORK_ID, id).putLong(KEY_REMINDER_SENT_AT, now).apply()
            }
        } catch (_: Exception) {
            // Błąd sieci nie powinien zatrzymywać pozostałych kontroli.
        } finally {
            connection?.disconnect()
        }
    }

    private fun showUpcomingArtworkReminder(title: String, publishDate: String) {
        if (Build.VERSION.SDK_INT >= 33 && applicationContext.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(ARTWORK_CHANNEL_ID, "Nowe SMACZKI", NotificationManager.IMPORTANCE_HIGH)
            applicationContext.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
        val launchIntent = Intent(applicationContext, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        }
        val pendingIntent = PendingIntent.getActivity(applicationContext, UPCOMING_REMINDER_NOTIFICATION_ID, launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0)
        val message = "$title pojawi się: $publishDate."
        val notification = NotificationCompat.Builder(applicationContext, ARTWORK_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher).setContentTitle("NADCHODZĄCY SMACZEK")
            .setContentText(message)
            .setStyle(NotificationCompat.BigTextStyle().bigText("$message Aplikacja będzie przypominać co 4 godziny aż do publikacji."))
            .setContentIntent(pendingIntent).setAutoCancel(true).setPriority(NotificationCompat.PRIORITY_HIGH).build()
        NotificationManagerCompat.from(applicationContext).notify(UPCOMING_REMINDER_NOTIFICATION_ID, notification)
    }
    private fun parsePublishDate(value: String): Long {
        val formats = listOf("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", "yyyy-MM-dd'T'HH:mm:ss'Z'")
        for (format in formats) {
            try {
                val parser = SimpleDateFormat(format, Locale.US).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                    isLenient = false
                }
                val parsed = parser.parse(value)
                if (parsed != null) return parsed.time
            } catch (_: Exception) {
            }
        }
        return Long.MIN_VALUE
    }

    private fun showNewArtworkNotification(title: String, artworkId: String) {
        if (Build.VERSION.SDK_INT >= 33 &&
            applicationContext.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                ARTWORK_CHANNEL_ID,
                "Nowe SMACZKI",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Powiadomienia o opublikowaniu nowego obrazu w galerii SMACZKI"
            }
            applicationContext.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }

        val launchIntent = Intent(applicationContext, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("published_artwork_id", artworkId)
        }
        val pendingIntent = PendingIntent.getActivity(
            applicationContext, 7202, launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0
        )
        val notification = NotificationCompat.Builder(applicationContext, ARTWORK_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("NOWY SMACZEK!")
            .setContentText("Nowy obraz został opublikowany w galerii. Dotknij, aby go zobaczyć.")
            .setStyle(NotificationCompat.BigTextStyle().bigText("Opublikowano: $title. Nowy obraz jest już dostępny w galerii SMACZKÓW."))
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .build()
        NotificationManagerCompat.from(applicationContext).notify(ARTWORK_NOTIFICATION_ID, notification)
    }

    private fun checkForAppUpdate() {
        val latest = fetchLatestRelease() ?: return
        val installed = applicationContext.packageManager
            .getPackageInfo(applicationContext.packageName, 0).versionName ?: "1.0.0-debug"
        if (latest.buildNumber <= installedBuildNumber(installed)) return

        val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (prefs.getString(KEY_NOTIFIED_VERSION, "") == latest.tag) return
        if (Build.VERSION.SDK_INT >= 33 &&
            applicationContext.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(UPDATE_CHANNEL_ID, "Aktualizacje SMACZKÓW", NotificationManager.IMPORTANCE_DEFAULT)
            applicationContext.getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }

        // Powiadomienie działa w tle; dotknięcie otwiera bezpośredni adres
        // pobrania aktualnego instalatora APK z najnowszego wydania.
        val launchIntent = Intent(Intent.ACTION_VIEW, Uri.parse(latest.apkUrl)).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val pendingIntent = PendingIntent.getActivity(
            applicationContext, 7201, launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE else 0
        )
        val notification = NotificationCompat.Builder(applicationContext, UPDATE_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle("Nowa wersja SMACZKÓW")
            .setContentText("Dostępna jest aktualizacja aplikacji. Dotknij, aby ją pobrać.")
            .setStyle(NotificationCompat.BigTextStyle().bigText("Dostępna jest wersja ${latest.version} aplikacji SMACZKI. Dotknij powiadomienia, aby pobrać aktualny plik instalacyjny APK."))
            .setContentIntent(pendingIntent)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .build()
        NotificationManagerCompat.from(applicationContext).notify(UPDATE_NOTIFICATION_ID, notification)
        prefs.edit().putString(KEY_NOTIFIED_VERSION, latest.tag).apply()
    }

    private fun fetchLatestRelease(): ReleaseInfo? {
        var connection: HttpURLConnection? = null
        return try {
            connection = (URL(RELEASE_API).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 10000
                readTimeout = 10000
                setRequestProperty("Accept", "application/vnd.github+json")
                setRequestProperty("User-Agent", "SMACZKI-Android")
            }
            if (connection.responseCode != HttpURLConnection.HTTP_OK) return null
            val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            val tag = json.optString("tag_name")
            val buildNumber = Regex("^android-debug-v(?:1\\.)?(\\d+)$").matchEntire(tag)
                ?.groupValues?.get(1)?.toIntOrNull() ?: return null
            val assets = json.optJSONArray("assets") ?: return null
            for (i in 0 until assets.length()) {
                val asset = assets.getJSONObject(i)
                if (asset.optString("name") == "SMACZKI-debug.apk") {
                    val apkUrl = asset.optString("browser_download_url")
                    if (apkUrl.startsWith("https://")) return ReleaseInfo(tag, "1.0.${buildNumber}-debug", buildNumber, apkUrl)
                }
            }
            null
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

    data class ReleaseInfo(val tag: String, val version: String, val buildNumber: Int, val apkUrl: String)

    companion object {
        private const val GALLERY_URL = "https://raw.githubusercontent.com/smaczki24h-web/SMACZKI-/main/gallery.json"
        private const val ADMIN_CONTROL_URL = "https://raw.githubusercontent.com/smaczki24h-web/SMACZKI-/main/app-control.json"
        private const val RELEASE_API = "https://api.github.com/repos/smaczki24h-web/SMACZKI-/releases/latest"
        private const val HOME_URL = "https://smaczki24h-web.github.io/SMACZKI-/"
        private const val PREFS_NAME = "smaczki_updates"
        private const val KEY_LAST_ARTWORK_ID = "last_seen_gallery_artwork_id"
        private const val KEY_LAST_ARTWORK_PUBLISH_AT = "last_seen_gallery_artwork_publish_at"
        private const val KEY_NOTIFIED_VERSION = "notified_version"
        private const val KEY_ADMIN_NOTICE_ID = "admin_update_notice_id"
        private const val KEY_REMINDER_ARTWORK_ID = "upcoming_reminder_artwork_id"
        private const val KEY_REMINDER_SENT_AT = "upcoming_reminder_sent_at"
        private const val UPDATE_CHANNEL_ID = "smaczki_updates"
        private const val ADMIN_NOTICE_CHANNEL_ID = "smaczki_admin_update_notice"
        private const val ARTWORK_CHANNEL_ID = "smaczki_new_artwork"
        private const val UPDATE_NOTIFICATION_ID = 7201
        private const val ADMIN_NOTICE_NOTIFICATION_ID = 7204
        private const val ARTWORK_NOTIFICATION_ID = 7202
        private const val UPCOMING_REMINDER_NOTIFICATION_ID = 7203
    }
}
