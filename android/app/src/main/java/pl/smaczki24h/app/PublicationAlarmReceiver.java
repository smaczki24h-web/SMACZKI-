package pl.smaczki24h.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class PublicationAlarmReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        PublicationNotifications.show(context);
        PublicationNotifications.scheduleNextReminder(context);
    }
}
