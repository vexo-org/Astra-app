package app.veda.mobile

import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.List

class LauncherIconModule(reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "LauncherIconModule"

  @ReactMethod
  fun setIcon(icon: String) {
    val context = reactApplicationContext
    val packageName = context.packageName
    val aliases = mapOf(
      "white" to "LauncherWhite",
      "tomato" to "LauncherTomato",
      "gray" to "LauncherGray",
      "blue" to "LauncherBlue",
      "lavender" to "LauncherLavender",
    )

    // Disable all aliases first
    aliases.values.forEach { alias ->
      val component = ComponentName(packageName, "$packageName.$alias")
      context.packageManager.setComponentEnabledSetting(
        component,
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
        PackageManager.DONT_KILL_APP
      )
    }

    // Enable the selected alias
    val selectedAlias = aliases[icon] ?: "LauncherWhite"
    val component = ComponentName(packageName, "$packageName.$selectedAlias")
    context.packageManager.setComponentEnabledSetting(
      component,
      PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
      PackageManager.DONT_KILL_APP
    )
  }
}
