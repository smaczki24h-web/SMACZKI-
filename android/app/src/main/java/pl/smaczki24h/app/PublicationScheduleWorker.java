package pl.smaczki24h.app;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.time.Instant;

public class PublicationScheduleWorker extends Worker {
    private static final String GALLERY_URL = "https://smaczki24h-web.github.io/SMACZKI-/gallery.json";

    public PublicationScheduleWorker(@NonNull Context context, @NonNull WorkerParameters params) { super(context, params); }

    @NonNull @Override public Result doWork() {
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(GALLERY_URL + "?notification_check=" + System.currentTimeMillis()).openConnection();
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(12000);
            connection.setRequestProperty("Cache-Control", "no-cache");
            connection.setRequestProperty("Accept", "application/json");
            if (connection.getResponseCode() != 200) return Result.retry();
            try (InputStream input = connection.getInputStream(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                byte[] buffer = new byte[8192]; int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                JSONObject root = new JSONObject(output.toString("UTF-8"));
                JSONArray artworks = root.optJSONArray("artworks");
                long now = System.currentTimeMillis(), next = Long.MAX_VALUE;
                if (artworks != null) {
                    for (int i = 0; i < artworks.length(); i++) {
                        JSONObject artwork = artworks.optJSONObject(i);
                        if (artwork == null) continue;
                        String value = artwork.optString("publish_at", "");
                        if (value.isEmpty()) continue;
                        long time = Instant.parse(value).toEpochMilli();
                        if (time > now && time < next) next = time;
                    }
                }
                if (next == Long.MAX_VALUE) PublicationNotifications.cancel(getApplicationContext());
                else PublicationNotifications.schedule(getApplicationContext(), next);
            }
            return Result.success();
        } catch (Exception error) {
            return Result.retry();
        } finally {
            if (connection != null) connection.disconnect();
        }
    }
}
