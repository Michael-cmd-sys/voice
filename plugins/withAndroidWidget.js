const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

/**
 * Config plugin that adds a native Android AppWidget (home screen widget)
 * to the Deep Focus app. The widget shows a "Record" button and last note title.
 */
function withAndroidWidget(config) {
  config = withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    const app = manifest.manifest.application[0];

    // Register the AppWidget receiver
    if (!app.receiver) app.receiver = [];
    const alreadyAdded = app.receiver.some(
      (r) => r.$?.['android:name'] === '.DeepFocusWidgetProvider'
    );
    if (!alreadyAdded) {
      app.receiver.push({
        $: {
          'android:name': '.DeepFocusWidgetProvider',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }],
          },
        ],
        'meta-data': [
          {
            $: {
              'android:name': 'android.appwidget.provider',
              'android:resource': '@xml/deep_focus_widget_info',
            },
          },
        ],
      });
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    (cfg) => {
      const resDir = path.join(cfg.modRequest.platformProjectRoot, 'app/src/main/res');

      // Widget provider XML (AppWidgetProviderInfo)
      const xmlDir = path.join(resDir, 'xml');
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.writeFileSync(
        path.join(xmlDir, 'deep_focus_widget_info.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider
    xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="110dp"
    android:minHeight="40dp"
    android:targetCellWidth="2"
    android:targetCellHeight="1"
    android:maxResizeWidth="250dp"
    android:maxResizeHeight="120dp"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/deep_focus_widget"
    android:resizeMode="horizontal|vertical"
    android:widgetCategory="home_screen"
    android:description="@string/widget_description" />
`
      );

      // Widget layout XML
      const layoutDir = path.join(resDir, 'layout');
      fs.mkdirSync(layoutDir, { recursive: true });
      fs.writeFileSync(
        path.join(layoutDir, 'deep_focus_widget.xml'),
        `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="horizontal"
    android:background="#000000"
    android:padding="8dp"
    android:gravity="center_vertical">

    <!-- Record button -->
    <LinearLayout
        android:id="@+id/widget_record_btn"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="1"
        android:orientation="vertical"
        android:gravity="center"
        android:background="#0E0E0E"
        android:padding="8dp">
        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="⏺ RECORD"
            android:textColor="#5E9CFF"
            android:textSize="11sp"
            android:fontFamily="monospace"
            android:letterSpacing="0.15" />
    </LinearLayout>

    <!-- Divider -->
    <View
        android:layout_width="1dp"
        android:layout_height="match_parent"
        android:background="#2A2A2A"
        android:layout_marginStart="4dp"
        android:layout_marginEnd="4dp" />

    <!-- Latest note info -->
    <LinearLayout
        android:id="@+id/widget_note_area"
        android:layout_width="0dp"
        android:layout_height="match_parent"
        android:layout_weight="2"
        android:orientation="vertical"
        android:gravity="center_vertical"
        android:paddingStart="8dp"
        android:paddingEnd="8dp">
        <TextView
            android:id="@+id/widget_note_title"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="No notes yet"
            android:textColor="#E3E3E3"
            android:textSize="12sp"
            android:fontFamily="monospace"
            android:singleLine="true"
            android:ellipsize="end" />
        <TextView
            android:id="@+id/widget_note_meta"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text=""
            android:textColor="#666666"
            android:textSize="10sp"
            android:fontFamily="monospace"
            android:letterSpacing="0.1" />
    </LinearLayout>
</LinearLayout>
`
      );

      // strings for widget description
      const valuesDir = path.join(resDir, 'values');
      fs.mkdirSync(valuesDir, { recursive: true });
      const stringsPath = path.join(valuesDir, 'widget_strings.xml');
      if (!fs.existsSync(stringsPath)) {
        fs.writeFileSync(
          stringsPath,
          `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="widget_description">Quick-record a voice note without opening the app.</string>
</resources>
`
        );
      }

      // AppWidgetProvider Kotlin class
      const javaDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app/src/main/java/com/deepfocus/voice'
      );
      fs.mkdirSync(javaDir, { recursive: true });
      fs.writeFileSync(
        path.join(javaDir, 'DeepFocusWidgetProvider.kt'),
        `package com.deepfocus.voice

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.widget.RemoteViews

class DeepFocusWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        val prefs: SharedPreferences =
            context.getSharedPreferences("widget-data", Context.MODE_PRIVATE)
        val title = prefs.getString("latestNoteTitle", "") ?: ""
        val duration = prefs.getString("latestNoteDuration", "") ?: ""
        val dateLabel = prefs.getString("latestNoteDateLabel", "") ?: ""

        for (id in ids) {
            val views = RemoteViews(context.packageName, R.layout.deep_focus_widget)

            // Tap record → open capture screen via deep link
            val recordIntent = Intent(Intent.ACTION_VIEW, Uri.parse("voice://capture")).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            val recordPi = PendingIntent.getActivity(
                context, 0, recordIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_record_btn, recordPi)

            // Tap note area → open library
            val libraryIntent = Intent(Intent.ACTION_VIEW, Uri.parse("voice://")).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK
            }
            val libraryPi = PendingIntent.getActivity(
                context, 1, libraryIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_note_area, libraryPi)

            // Update note info
            if (title.isNotEmpty()) {
                views.setTextViewText(R.id.widget_note_title, title)
                val meta = if (duration.isNotEmpty() && dateLabel.isNotEmpty())
                    "\${duration} · \${dateLabel.uppercase()}"
                else duration.ifEmpty { dateLabel.uppercase() }
                views.setTextViewText(R.id.widget_note_meta, meta)
            }

            manager.updateAppWidget(id, views)
        }
    }
}
`
      );

      return cfg;
    },
  ]);

  return config;
}

module.exports = withAndroidWidget;
