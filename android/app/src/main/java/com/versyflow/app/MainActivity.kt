package com.versyflow.app

import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    // Register dynamic home-screen icon Capacitor plugin before super.onCreate (Capacitor 8).
    registerPlugin(AppIconPlugin::class.java)
    // Set the theme to AppTheme BEFORE onCreate to support
    // coloring the background, status bar, and navigation bar.
    setTheme(R.style.AppTheme)
    super.onCreate(savedInstanceState)
  }
}
