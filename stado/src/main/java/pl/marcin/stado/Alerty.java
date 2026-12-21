package pl.marcin.stado;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/** Planowanie i wyświetlanie przypomnień (wycielenia, zasuszenia, karencje…). */
public class Alerty extends BroadcastReceiver {

    static final String AKCJA = "pl.marcin.stado.ALERT";
    static final String KANAL = "stado_alerty";

    /** Zapisuje listę z JS i planuje alarmy (stare są anulowane). */
    static void zaplanuj(Context c, String json) {
        SharedPreferences sp = c.getSharedPreferences("alerty", Context.MODE_PRIVATE);
        int stare = sp.getInt("n", 0);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        for (int i = 0; i < stare; i++) am.cancel(pi(c, i, null, null, null));
        int n = 0;
        try {
            JSONArray a = new JSONArray(json);
            long teraz = System.currentTimeMillis();
            for (int i = 0; i < a.length(); i++) {
                JSONObject o = a.getJSONObject(i);
                long at = o.getLong("at");
                if (at < teraz) continue;
                PendingIntent p = pi(c, n, o.optString("title"), o.optString("text"), o.optString("cow"));
                if (Build.VERSION.SDK_INT >= 23) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
                else am.setExact(AlarmManager.RTC_WAKEUP, at, p);
                n++;
            }
        } catch (Exception e) { /* zła lista – nic nie planujemy */ }
        sp.edit().putInt("n", n).putString("json", json).apply();
    }

    private static PendingIntent pi(Context c, int i, String title, String text, String cow) {
        Intent it = new Intent(c, Alerty.class);
        it.setAction(AKCJA);
        it.setData(Uri.parse("stado://alert/" + i));
        if (title != null) { it.putExtra("title", title); it.putExtra("text", text); it.putExtra("cow", cow); }
        return PendingIntent.getBroadcast(c, i, it, PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    public void onReceive(Context c, Intent it) {
        String a = it.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || "android.intent.action.QUICKBOOT_POWERON".equals(a)) {
            String json = c.getSharedPreferences("alerty", Context.MODE_PRIVATE).getString("json", "[]");
            zaplanuj(c, json);
            return;
        }
        if (!AKCJA.equals(a)) return;
        pokaz(c, it.getStringExtra("title"), it.getStringExtra("text"), it.getStringExtra("cow"));
    }

    /** Kanał tworzony od razu przy starcie aplikacji – wtedy Android 13+ zapyta o zgodę na powiadomienia. */
    static void kanal(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            NotificationChannel ch = new NotificationChannel(KANAL, "Przypomnienia o stadzie", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Wycielenia, zasuszenia, badania, karencje, racice");
            nm.createNotificationChannel(ch);
        }
    }

    static void pokaz(Context c, String title, String text, String cow) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(KANAL, "Przypomnienia o stadzie", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Wycielenia, zasuszenia, badania, karencje");
            nm.createNotificationChannel(ch);
            b = new Notification.Builder(c, KANAL);
        } else {
            b = new Notification.Builder(c);
            b.setPriority(Notification.PRIORITY_HIGH);
            b.setDefaults(Notification.DEFAULT_ALL);
        }
        Intent open = new Intent(c, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (cow != null && cow.length() > 0) open.putExtra("cow", cow);
        PendingIntent pOpen = PendingIntent.getActivity(c, (int) (System.currentTimeMillis() & 0xffff), open, PendingIntent.FLAG_UPDATE_CURRENT);
        b.setSmallIcon(R.drawable.ic_notif)
         .setContentTitle(title)
         .setContentText(text)
         .setStyle(new Notification.BigTextStyle().bigText(text))
         .setAutoCancel(true)
         .setContentIntent(pOpen);
        nm.notify((int) (System.currentTimeMillis() & 0x7fffffff), b.build());
    }
}
