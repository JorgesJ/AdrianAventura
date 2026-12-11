package com.familia.adrianaventura;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

// Actualizaciones del juego: dice qué versión es, descarga el APK nuevo y lo instala
// - install: con la pantalla de Android "¿Actualizar?" (botón Actualizar de Configuración)
// - download + arm: actualización SILENCIOSA (Android 12 o más): se instala sola al salir del juego, sin pantallas
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {
    private boolean armed = false;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("updater", Context.MODE_PRIVATE); }
    private File apkFile() { File dir = new File(getContext().getCacheDir(), "upd"); dir.mkdirs(); return new File(dir, "AdrianAventura.apk"); }

    // descarga la versión nueva (sin instalarla todavía)
    @PluginMethod
    public void download(PluginCall call) {
        final String url = call.getString("url");
        if (url == null) { call.reject("sin url"); return; }
        new Thread(() -> {
            try { download(url, apkFile()); call.resolve(); } catch (Exception e) { call.reject(e.getMessage()); }
        }).start();
    }

    // deja preparada la instalación silenciosa: se hace al salir del juego (cuando la app deja de verse)
    @PluginMethod
    public void arm(PluginCall call) {
        armed = Build.VERSION.SDK_INT >= 31 && apkFile().exists();
        JSObject r = new JSObject(); r.put("armed", armed); call.resolve(r);
    }

    @Override
    protected void handleOnStop() {
        super.handleOnStop();
        if (armed) { armed = false; sessionInstall(true); }
    }

    // para probar: instala lo que ya hay descargado (manual = con la pantalla de Android)
    @PluginMethod
    public void installCached(PluginCall call) { sessionInstall(!Boolean.TRUE.equals(call.getBoolean("manual", false))); call.resolve(); }

    // silent = sin pantallas (si Android pide confirmar, se cancela y queda para Configuración)
    private void sessionInstall(final boolean silent) {
        final Context ctx = getContext().getApplicationContext();
        final File f = apkFile();
        new Thread(() -> {
            try {
                PackageInstaller pi = ctx.getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(ctx.getPackageName());
                if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(silent ? PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED : PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
                int id = pi.createSession(p);
                try (PackageInstaller.Session s = pi.openSession(id)) {
                    try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("base.apk", 0, f.length())) {
                        byte[] b = new byte[65536]; int k;
                        while ((k = in.read(b)) > 0) out.write(b, 0, k);
                        s.fsync(out);
                    }
                    Intent i = new Intent(ctx, UpdateReceiver.class).putExtra("silent", silent);
                    int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    s.commit(PendingIntent.getBroadcast(ctx, id, i, fl).getIntentSender());
                }
                if (silent) prefs(ctx).edit().putString("silent", "sent").apply();
            } catch (Exception e) {
                prefs(ctx).edit().putString("silent", "error: " + e.getMessage()).apply();
            }
        }).start();
    }

    @PluginMethod
    public void info(PluginCall call) {
        try {
            PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            long code = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
            JSObject r = new JSObject();
            r.put("code", code);
            r.put("name", pi.versionName);
            r.put("silent", prefs(getContext()).getString("silent", "")); // qué pasó la última vez con la actualización silenciosa
            r.put("canSilent", Build.VERSION.SDK_INT >= 31);
            r.put("sdk", Build.VERSION.SDK_INT);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url");
        if (url == null) { call.reject("sin url"); return; }
        new Thread(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "upd");
                dir.mkdirs();
                File f = new File(dir, "AdrianAventura.apk");
                download(url, f);
                getActivity().runOnUiThread(() -> {
                    try {
                        JSObject r = new JSObject();
                        if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
                            // la primera vez Android pide permiso para instalar desde el juego
                            Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
                            getActivity().startActivity(s);
                            r.put("needPermission", true);
                            call.resolve(r);
                            return;
                        }
                        sessionInstall(false); // Android enseña "¿Actualizar?" una vez; después el juego queda como instalador de sí mismo
                        r.put("ok", true);
                        call.resolve(r);
                    } catch (Exception e) {
                        call.reject(e.getMessage());
                    }
                });
            } catch (Exception e) {
                call.reject(e.getMessage());
            }
        }).start();
    }

    // descarga siguiendo las redirecciones de GitHub
    private void download(String url, File out) throws Exception {
        String u = url;
        for (int n = 0; n < 6; n++) {
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20000);
            c.setReadTimeout(30000);
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null) throw new Exception("redirección sin destino");
                u = new URL(new URL(u), loc).toString();
                continue;
            }
            if (code != 200) { c.disconnect(); throw new Exception("HTTP " + code); }
            try (InputStream in = c.getInputStream(); FileOutputStream fo = new FileOutputStream(out)) {
                byte[] b = new byte[65536];
                int k;
                while ((k = in.read(b)) > 0) fo.write(b, 0, k);
            } finally {
                c.disconnect();
            }
            return;
        }
        throw new Exception("demasiadas redirecciones");
    }
}
