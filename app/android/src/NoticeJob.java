package mx.malla.prueba;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Pregunta cada rato si hay avisos nuevos. El servidor ya los manda redactados y juntos; aquí solo
 * se muestran. No usa los servicios de Google: Android decide el momento exacto para cuidar batería.
 */
public class NoticeJob extends JobService {
    private static final int JOB = 1;
    private static final long EVERY_MS = 15 * 60_000L;
    private static final String CHANNEL = "actividad";
    private static final String GROUP = "malla";

    /** Con la app a la vista no hace falta notificar: el aviso ya se ve adentro. */
    static volatile boolean appVisible;

    private volatile Thread worker;

    static SharedPreferences saved(Context context) {
        return context.getSharedPreferences("avisos", MODE_PRIVATE);
    }

    static boolean isOn(Context context) {
        return saved(context).contains("device");
    }

    static void start(Context context, String server, String key, String device) {
        saved(context).edit()
                .putString("server", server).putString("key", key).putString("device", device).apply();
        createChannel(context);
        schedule(context);
    }

    /** Forzar el cierre de la app borra la tarea: al volver a abrirla se programa otra vez. */
    static void keepGoing(Context context) {
        if (isOn(context)
                && context.getSystemService(JobScheduler.class).getPendingJob(JOB) == null) {
            schedule(context);
        }
    }

    private static void schedule(Context context) {
        context.getSystemService(JobScheduler.class).schedule(
                new JobInfo.Builder(JOB, new ComponentName(context, NoticeJob.class))
                        .setPeriodic(EVERY_MS)
                        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                        .setPersisted(true)
                        .build());
    }

    static void stop(Context context) {
        context.getSystemService(JobScheduler.class).cancel(JOB);
        saved(context).edit().clear().apply();
        clear(context);
    }

    static void clear(Context context) {
        context.getSystemService(NotificationManager.class).cancelAll();
    }

    static boolean isAllowed(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                        != PackageManager.PERMISSION_GRANTED) return false;
        return context.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    private static void createChannel(Context context) {
        NotificationChannel channel = new NotificationChannel(
                CHANNEL, "Actividad", NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("Seguidores, comentarios y me gusta");
        context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        // Lo que no se pueda mostrar no se pide: así el servidor no lo da por avisado.
        if (appVisible || !isOn(this) || !isAllowed(this)) return false;
        worker = new Thread(() -> {
            try {
                show(ask());
            } catch (Exception offline) {
                // Se vuelve a preguntar en la siguiente vuelta.
            }
            jobFinished(params, false);
        });
        worker.start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        if (worker != null) worker.interrupt();
        return false;
    }

    private JSONArray ask() throws Exception {
        SharedPreferences saved = saved(this);
        URL url = new URL(saved.getString("server", "") + "/rest/v1/rpc/device_notices");
        HttpURLConnection connection = (HttpURLConnection) url.openConnection();
        try {
            connection.setConnectTimeout(15_000);
            connection.setReadTimeout(15_000);
            connection.setRequestMethod("POST");
            connection.setDoOutput(true);
            connection.setRequestProperty("apikey", saved.getString("key", ""));
            connection.setRequestProperty("Content-Type", "application/json");
            byte[] body = new JSONObject().put("device", saved.getString("device", ""))
                    .toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream out = connection.getOutputStream()) {
                out.write(body);
            }
            if (connection.getResponseCode() != 200) return new JSONArray();
            ByteArrayOutputStream text = new ByteArrayOutputStream();
            try (InputStream in = connection.getInputStream()) {
                byte[] part = new byte[4096];
                for (int size; (size = in.read(part)) > 0; ) text.write(part, 0, size);
            }
            return new JSONArray(text.toString("UTF-8"));
        } finally {
            connection.disconnect();
        }
    }

    private void show(JSONArray notices) throws Exception {
        NotificationManager manager = getSystemService(NotificationManager.class);
        createChannel(this);
        for (int i = 0; i < notices.length(); i++) {
            // Pudo cerrar sesión mientras se preguntaba.
            if (!isOn(this)) return;
            JSONObject notice = notices.getJSONObject(i);
            String tag = notice.getString("tag");
            Intent open = new Intent(this, MainActivity.class)
                    .putExtra(MainActivity.ROUTE, notice.getString("route"))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent tap = PendingIntent.getActivity(this, tag.hashCode(), open,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            String body = notice.getString("body");
            manager.notify(tag, 1, new Notification.Builder(this, CHANNEL)
                    .setSmallIcon(noticeIcon(this))
                    .setColor(0xFFD9481C)
                    .setContentTitle(notice.getString("title"))
                    .setContentText(body)
                    .setStyle(new Notification.BigTextStyle().bigText(body))
                    .setVisibility(Notification.VISIBILITY_PRIVATE)
                    .setGroup(GROUP)
                    // Suena una vez aunque lleguen varios juntos.
                    .setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY)
                    .setContentIntent(tap)
                    .setAutoCancel(true)
                    .build());
        }
        if (notices.length() == 0) return;
        PendingIntent all = PendingIntent.getActivity(this, 0,
                new Intent(this, MainActivity.class)
                        .putExtra(MainActivity.ROUTE, "#/avisos")
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        manager.notify(GROUP, 0, new Notification.Builder(this, CHANNEL)
                .setSmallIcon(noticeIcon(this))
                .setColor(0xFFD9481C)
                .setContentTitle("Malla")
                .setContentText("Tienes avisos nuevos")
                .setGroup(GROUP)
                .setGroupSummary(true)
                .setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY)
                .setContentIntent(all)
                .setAutoCancel(true)
                .build());
    }

    /** El APK se arma sin Gradle y no genera la clase R: el dibujo se busca por nombre. */
    private static int noticeIcon(Context context) {
        return context.getResources().getIdentifier("ic_notice", "drawable", context.getPackageName());
    }
}
