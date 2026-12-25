package com.sdigitalcore.mobilev2

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.widget.RemoteViews
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.text.NumberFormat
import java.util.Locale

internal object WidgetStore {
    private fun prefs(context: Context) = context.getSharedPreferences("core_widget", Context.MODE_PRIVATE)
    fun save(context: Context, chart: JSONObject?, count: Int) {
        prefs(context).edit().putString("chart", chart?.toString()).putInt("count", count).putBoolean("ready", true).apply()
    }
    fun clear(context: Context) { prefs(context).edit().clear().apply() }
    fun ready(context: Context) = prefs(context).getBoolean("ready", false)
    fun chart(context: Context) = prefs(context).getString("chart", null)?.let { JSONObject(it) }
    fun count(context: Context) = prefs(context).getInt("count", 0)
}

/** Widget con la misma gráfica del inicio. */
class PendingWidget : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        render(context)
        PendingWorker.now(context)
    }

    companion object {
        private fun money(value: Double) = "RD$ " + NumberFormat.getIntegerInstance(Locale("es", "DO")).format(value)

        private fun bars(context: Context, chart: JSONObject): Bitmap {
            val bars = chart.getJSONArray("bars")
            val width = 600
            val row = 62
            val bitmap = Bitmap.createBitmap(width, row * maxOf(1, bars.length()), Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { textSize = 28f; color = ContextCompat.getColor(context, R.color.widget_muted) }
            val track = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = ContextCompat.getColor(context, R.color.widget_track) }
            val fill = Paint(Paint.ANTI_ALIAS_FLAG)
            val values = (0 until bars.length()).map { bars.getJSONObject(it).getDouble("value") }
            val max = maxOf(1.0, values.maxOrNull() ?: 1.0)
            values.forEachIndexed { index, value ->
                val bar = bars.getJSONObject(index)
                val top = index * row.toFloat()
                text.textAlign = Paint.Align.LEFT
                canvas.drawText(bar.getString("label"), 0f, top + 28f, text)
                text.textAlign = Paint.Align.RIGHT
                canvas.drawText(money(value), width.toFloat(), top + 28f, text)
                canvas.drawRoundRect(RectF(0f, top + 38f, width.toFloat(), top + 52f), 7f, 7f, track)
                if (value > 0) {
                    fill.color = Color.parseColor(bar.getString("color"))
                    canvas.drawRoundRect(RectF(0f, top + 38f, maxOf(14f, (width * value / max).toFloat()), top + 52f), 7f, 7f, fill)
                }
            }
            return bitmap
        }

        fun render(context: Context) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, PendingWidget::class.java))
            if (ids.isEmpty()) return
            val views = RemoteViews(context.packageName, R.layout.widget_pending)
            val chart = WidgetStore.chart(context)
            views.setOnClickPendingIntent(R.id.widget_root, PendingIntent.getActivity(context, 0,
                Intent(context, MainActivity::class.java), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
            if (chart != null) {
                views.setTextViewText(R.id.widget_title, chart.getString("title"))
                views.setTextViewText(R.id.widget_total, money(chart.getDouble("total")))
                views.setImageViewBitmap(R.id.widget_chart, bars(context, chart))
            } else {
                val ready = WidgetStore.ready(context)
                views.setTextViewText(R.id.widget_title, if (ready) "Mis pendientes" else "SDigitalCore")
                views.setTextViewText(R.id.widget_total, if (ready) WidgetStore.count(context).toString() else "Abre la app para entrar")
                views.setImageViewBitmap(R.id.widget_chart, Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888))
            }
            manager.updateAppWidget(ids, views)
        }
    }
}
