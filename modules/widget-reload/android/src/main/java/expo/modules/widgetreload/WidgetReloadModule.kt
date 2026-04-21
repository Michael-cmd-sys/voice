package expo.modules.widgetreload

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WidgetReloadModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("WidgetReload")

        Function("reloadAll") {
            val context = appContext.reactContext ?: return@Function null
            // Broadcast to all DeepFocus app widgets to update
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(
                ComponentName(context, "com.deepfocus.voice.DeepFocusWidgetProvider")
            )
            if (ids.isNotEmpty()) {
                val intent = Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE).apply {
                    putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
                    setPackage(context.packageName)
                }
                context.sendBroadcast(intent)
            }
        }
    }
}
