package com.dailyframe.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DailyframeWidgetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DailyframeWidget")

    Function("refresh") {
      val context = appContext.reactContext
      if (context != null) {
        val manager = AppWidgetManager.getInstance(context)
        val ids = manager.getAppWidgetIds(ComponentName(context, TodayWidget::class.java))
        if (ids.isNotEmpty()) TodayWidget().onUpdate(context, manager, ids)
      }
    }
  }
}
