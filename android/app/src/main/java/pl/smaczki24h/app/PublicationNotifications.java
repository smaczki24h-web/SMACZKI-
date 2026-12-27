package pl.smaczki24h.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

public final class PublicationNotifications {
    public static final String CHANNEL_ID = "smaczki_publications";
    public static final int NOTIFICATION_ID = 2401;
    public static final int ALARM_REQUEST = 2402;

    private PublicationNotifications() {}

    public static void createChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Nowe Smaczki", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Przypomnienia 60 minut przed publikacją nowego obrazka.");
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
        }
    }

    public static void schedule(Context context, long publishAtMillis) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        Intent intent = new Intent(context, PublicationAlarmReceiver.class);
        PendingIntent pending = PendingIntent.getBroadcast(context, ALARM_REQUEST, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        manager.cancel(pending);
        long remindAt = publishAtMillis - 60L * 60L * 1000L;
        if (remindAt <= System.currentTimeMillis()) remindAt = System.currentTimeMillis() + 5000L;
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, remindAt, pending);
    }

    public static void cancel(Context context) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        Intent intent = new Intent(context, PublicationAlarmReceiver.class);
        PendingIntent pending = PendingIntent.getBroadcast(context, ALARM_REQUEST, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        manager.cancel(pending);
    }

    public static void show(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        createChannel(context);
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent content = PendingIntent.getActivity(context, NOTIFICATION_ID, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        android.app.Notification notification = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(context.getApplicationInfo().icon)
                .setContentTitle("Smaczki24h")
                .setContentText("Już za godzinę ukaże się nowy obrazek!")
                .setStyle(new NotificationCompat.BigTextStyle().bigText("Już za godzinę ukaże się kolejny Smaczek. Otwórz aplikację i nie przegap publikacji!"))
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(content)
                .build();
        NotificationManagerCompat.from(context).notify(NOTIFICATION_ID, notification);
    }
}
