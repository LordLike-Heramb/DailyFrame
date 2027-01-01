package com.dailyframe.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.graphics.BitmapFactory
import android.view.View
import android.widget.RemoteViews
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class TodayWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    // The app writes widget/<yyyy-MM-dd>.jpg, so yesterday's photo is never shown as today's.
    val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    val file = File(context.filesDir, "widget/$today.jpg")
    val views = RemoteViews(context.packageName, R.layout.today_widget)

    // Widgets have a small memory budget, so decode a reduced copy.
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.path, bounds)
    var sample = 1
    while (maxOf(bounds.outWidth, bounds.outHeight) / sample > 600) sample *= 2
    val bitmap = BitmapFactory.decodeFile(
      file.path,
      BitmapFactory.Options().apply { inSampleSize = sample },
    )

    views.setImageViewBitmap(R.id.widget_photo, bitmap)
    views.setViewVisibility(R.id.widget_text, if (bitmap == null) View.VISIBLE else View.GONE)
    context.packageManager.getLaunchIntentForPackage(context.packageName)?.let {
      val open = PendingIntent.getActivity(context, 0, it, PendingIntent.FLAG_IMMUTABLE)
      views.setOnClickPendingIntent(R.id.widget_root, open)
    }
    manager.updateAppWidget(ids, views)
  }
}
