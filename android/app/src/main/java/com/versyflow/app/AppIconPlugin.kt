package com.versyflow.app

import android.content.ComponentName
import android.content.pm.PackageManager
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Capacitor native bridge for dynamic Android launcher icons via `<activity-alias>`.
 *
 * Each entry in `src/theme/app-icons.ts` maps to a `<activity-alias>` declared in
 * `AndroidManifest.xml` (`.MainActivityDefault` + 32 alternate aliases). Calling
 * `change({ name, disable })` enables the requested alias and disables all other
 * launcher aliases with `DONT_KILL_APP` so the active session continues smoothly.
 */
@CapacitorPlugin(name = "AppIcon")
class AppIconPlugin : Plugin() {

  private fun normalizeClassName(pkg: String, alias: String): String {
    return if (alias.startsWith(".")) "$pkg$alias" else alias
  }

  private fun applyAliasSelection(targetAlias: String, disableAliases: List<String>) {
    val pm = context.packageManager
    val pkg = context.packageName
    val targetComponent = ComponentName(pkg, normalizeClassName(pkg, targetAlias))

    pm.setComponentEnabledSetting(
      targetComponent,
      PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
      PackageManager.DONT_KILL_APP,
    )

    for (other in disableAliases) {
      if (other == targetAlias) continue
      val component = ComponentName(pkg, normalizeClassName(pkg, other))
      pm.setComponentEnabledSetting(
        component,
        PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
        PackageManager.DONT_KILL_APP,
      )
    }
  }

  @PluginMethod
  fun change(call: PluginCall) {
    val name = call.getString("name")
    if (name.isNullOrBlank()) {
      call.reject("Missing target activity-alias 'name'.")
      return
    }
    val disableArray = call.getArray("disable")
    val disableList = mutableListOf<String>()
    if (disableArray != null) {
      for (i in 0 until disableArray.length()) {
        val item = disableArray.optString(i, "")
        if (item.isNotBlank()) disableList.add(item)
      }
    }
    try {
      applyAliasSelection(name, disableList)
      val ret = JSObject()
      ret.put("activeAlias", name)
      call.resolve(ret)
    } catch (err: Exception) {
      call.reject("Failed to switch Android launcher icon: ${err.message}", err)
    }
  }

  @PluginMethod
  fun reset(call: PluginCall) {
    val defaultAlias = ".MainActivityDefault"
    val disableArray = call.getArray("disable")
    val disableList = mutableListOf<String>()
    if (disableArray != null) {
      for (i in 0 until disableArray.length()) {
        val item = disableArray.optString(i, "")
        if (item.isNotBlank()) disableList.add(item)
      }
    }
    try {
      applyAliasSelection(defaultAlias, disableList)
      val ret = JSObject()
      ret.put("activeAlias", defaultAlias)
      call.resolve(ret)
    } catch (err: Exception) {
      call.reject("Failed to reset Android launcher icon: ${err.message}", err)
    }
  }
}
