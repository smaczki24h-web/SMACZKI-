package pl.smaczki24h.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

public final class PublicationNotifications {
    public static final String CHANNEL_ID = "smaczki_publications";
    public static final int NOTIFICATION_ID = 2401;
    public static final int ALARM_REQUEST = 2402;
    private static final String PREFS = "smaczki_publication_notifications";
    private static final String KEY_PUBLISH_AT = "next_gallery_publish_at";
    private static final String KEY_REMINDER_AT = "next_four_hour_reminder_at";
    private static final long REMINDER_INTERVAL_MS = 4L * 60L * 60L * 1000L;

    private PublicationNotifications() {}

    public static void createChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Nowe Smaczki", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Przypomnienia co 4 godziny o terminie publikacji nowego Smaczka w galerii.");
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
        }
    }

    // Called after reading gallery.json. The alarm is kept at its original 4-hour
    // cadence; the 15-minute background sync must not postpone it.
    public static void schedule(Context context, long publishAtMillis) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putLong(KEY_PUBLISH_AT, publishAtMillis).apply();
        long reminderAt = prefs.getLong(KEY_REMINDER_AT, 0L);
        if (reminderAt <= System.currentTimeMillis()) {
            reminderAt = System.currentTimeMillis() + REMINDER_INTERVAL_MS;
            prefs.edit().putLong(KEY_REMINDER_AT, reminderAt).apply();
        }
        setAlarm(context, reminderAt);
    }

    public static void scheduleNextReminder(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long publishAt = prefs.getLong(KEY_PUBLISH_AT, 0L);
        if (publishAt <= 0L) return;
        long reminderAt = System.currentTimeMillis() + REMINDER_INTERVAL_MS;
        prefs.edit().putLong(KEY_REMINDER_AT, reminderAt).apply();
        setAlarm(context, reminderAt);
    }

    private static void setAlarm(Context context, long triggerAtMillis) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        Intent intent = new Intent(context, PublicationAlarmReceiver.class);
        PendingIntent pending = PendingIntent.getBroadcast(context, ALARM_REQUEST, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pending);
    }

    public static void cancel(Context context) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager != null) {
            Intent intent = new Intent(context, PublicationAlarmReceiver.class);
            PendingIntent pending = PendingIntent.getBroadcast(context, ALARM_REQUEST, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            manager.cancel(pending);
            pending.cancel();
        }
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
                .remove(KEY_PUBLISH_AT).remove(KEY_REMINDER_AT).apply();
    }

    public static void show(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long publishAt = prefs.getLong(KEY_PUBLISH_AT, 0L);
        if (publishAt <= 0L) return;

        createChannel(context);
        SimpleDateFormat formatter = new SimpleDateFormat("dd.MM.yyyy 'o godz.' HH:mm", new Locale("pl", "PL"));
        formatter.setTimeZone(TimeZone.getDefault());
        String dateAndTime = formatter.format(new Date(publishAt));
        String message = "Planowana publikacja nowego SMACZKA: " + dateAndTime + ".";
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent content = PendingIntent.getActivity(context, NOTIFICATION_ID, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        android.app.Notification notification = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(context.getApplicationInfo().icon)
                .setContentTitle("Przypomnienie o nowym SMACZKU")
                .setContentText(message)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(message + " Powiadomienia dotyczą wyłącznie głównej galerii, nie archiwum."))
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(content)
                .build();
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification);
    }
}
