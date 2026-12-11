package com.familia.adrianaventura;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

// Respuesta de Android a la actualización silenciosa. Si Android pide que alguien confirme
// (en este móvil no se puede sin preguntar), NO se enseña nada al niño: se cancela y se apunta,
// y la actualización queda para el botón "Actualizar" de Configuración.
public class UpdateReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        int id = intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, -1);
        String res;
        if (status == PackageInstaller.STATUS_SUCCESS) res = "ok";
        else if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            if (!intent.getBooleanExtra("silent", true)) { // actualización manual (Configuración): se enseña la pantalla de Android
                Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm != null) { confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); ctx.startActivity(confirm); }
                return;
            }
            res = "needUser";
            try { if (id >= 0) ctx.getPackageManager().getPackageInstaller().abandonSession(id); } catch (Exception e) { }
            UpdaterPlugin.prefs(ctx).edit().putString("silent", res).apply();
            return;
        } else res = "fail " + status + " " + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
        if (!intent.getBooleanExtra("silent", true)) return; // de la manual no se apunta nada
        String prev = UpdaterPlugin.prefs(ctx).getString("silent", "");
        if (status == PackageInstaller.STATUS_FAILURE_ABORTED && "needUser".equals(prev)) return; // es el aviso de que se ha cancelado: se queda "needUser"
        UpdaterPlugin.prefs(ctx).edit().putString("silent", res).apply();
    }
}
