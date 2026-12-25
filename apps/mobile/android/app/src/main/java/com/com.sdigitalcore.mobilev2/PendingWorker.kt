package com.sdigitalcore.mobilev2

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.work.*
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/**
 * Revisión periódica: actualiza el widget y avisa de pendientes nuevos aunque
 * la app esté cerrada y Firebase no esté configurado.
 */
class PendingWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
    override fun doWork(): Result {
        val context = applicationContext
        val token = SessionVault(context).read() ?: return Result.success()
        val connection = URL("https://sdigitalcore.vercel.app/api/movil/widget").openConnection() as HttpURLConnection
        return try {
            connection.connectTimeout = 20000
            connection.readTimeout = 30000
            connection.instanceFollowRedirects = false
            connection.setRequestProperty("Authorization", "Bearer $token")
            when (connection.responseCode) {
                200 -> {
                    val body = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
                    // La sesión pudo cerrarse mientras llegaba la respuesta.
                    if (SessionVault(context).read() == token) {
                        WidgetStore.save(context, body.optJSONObject("chart"), body.optInt("count"))
                        announce(context, body)
                    }
                    Result.success()
                }
                401 -> { WidgetStore.clear(context); Result.success() }
                else -> Result.retry()
            }
        } catch (_: Exception) {
            Result.retry()
        } finally {
            connection.disconnect()
            PendingWidget.render(context)
        }
    }

    private fun announce(context: Context, body: JSONObject) {
        val prefs = context.getSharedPreferences("core_pending", Context.MODE_PRIVATE)
        val seen = prefs.getStringSet("seen", null)
        val items = body.optJSONArray("items") ?: return
        val current = (0 until items.length()).map { items.getJSONObject(it) }
        val keys = current.map { "${it.getString("kind")}:${it.getString("id")}" }.toSet()
        // Una respuesta incompleta no debe olvidar lo que ya se avisó.
        prefs.edit().putStringSet("seen", if (body.optBoolean("complete", true)) keys else keys + seen.orEmpty()).apply()
        if (seen == null) return // Primera vez: lo que ya había no es nuevo.
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return

        val manager = context.getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(NotificationChannel(CHANNEL, "Pendientes", NotificationManager.IMPORTANCE_HIGH))
        val showing = manager.activeNotifications.mapNotNull { it.tag }.toSet()
        current.filter { "${it.getString("kind")}:${it.getString("id")}".let { key -> key !in seen && key !in showing } }.take(5).forEach { item ->
            val kind = item.getString("kind")
            val id = item.getString("id")
            val tag = "$kind:$id"
            val intent = Intent(context, MainActivity::class.java)
                .putExtra("pendingKind", kind).putExtra("pendingId", id)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            val open = PendingIntent.getActivity(context, tag.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            manager.notify(tag, 0, NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.drawable.notification_icon)
                .setContentTitle("SDigitalCore")
                // Sin nombres ni montos: se ve con el teléfono bloqueado.
                .setContentText("Nuevo pendiente: ${item.optString("label", "Revisar")}")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setOnlyAlertOnce(true)
                .setAutoCancel(true)
                .setContentIntent(open)
                .build())
        }
    }

    companion object {
        const val CHANNEL = "sdigitalcore"
        private const val PERIODIC = "sdc-pending"
        private val online = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        fun schedule(context: Context) {
            WorkManager.getInstance(context).enqueueUniquePeriodicWork(PERIODIC, ExistingPeriodicWorkPolicy.KEEP,
                PeriodicWorkRequestBuilder<PendingWorker>(15, TimeUnit.MINUTES).setConstraints(online).build())
        }

        fun now(context: Context) {
            WorkManager.getInstance(context).enqueueUniqueWork("sdc-pending-now", ExistingWorkPolicy.REPLACE,
                OneTimeWorkRequestBuilder<PendingWorker>().setConstraints(online).build())
        }

        fun stop(context: Context) {
            WorkManager.getInstance(context).cancelUniqueWork(PERIODIC)
            WorkManager.getInstance(context).cancelUniqueWork("sdc-pending-now")
            context.getSharedPreferences("core_pending", Context.MODE_PRIVATE).edit().clear().apply()
        }
    }
}
