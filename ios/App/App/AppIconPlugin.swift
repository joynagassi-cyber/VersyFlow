import Foundation
import UIKit
import Capacitor

/**
 * Capacitor 8 iOS native bridge (`AppIcon`) updating the iOS / iPadOS home-screen
 * icon via `UIApplication.shared.setAlternateIconName` against `CFBundleAlternateIcons`
 * declared in `Info.plist`.
 */
@objc(AppIconPlugin)
public class AppIconPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppIconPlugin"
    public let jsName = "AppIcon"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "change", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reset", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise)
    ]

    @objc func isSupported(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["value": UIApplication.shared.supportsAlternateIcons])
        }
    }

    @objc func change(_ call: CAPPluginCall) {
        guard let iconName = call.getString("name"), !iconName.isEmpty else {
            call.reject("Missing alternate icon 'name'.")
            return
        }
        DispatchQueue.main.async {
            guard UIApplication.shared.supportsAlternateIcons else {
                call.reject("Alternate icons are not supported on this iOS device.")
                return
            }
            if UIApplication.shared.alternateIconName == iconName {
                call.resolve(["activeIcon": iconName])
                return
            }
            UIApplication.shared.setAlternateIconName(iconName) { error in
                if let error = error {
                    call.reject("Failed to set iOS alternate icon: \(error.localizedDescription)", nil, error)
                } else {
                    call.resolve(["activeIcon": iconName])
                }
            }
        }
    }

    @objc func reset(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard UIApplication.shared.supportsAlternateIcons else {
                call.resolve(["activeIcon": NSNull()])
                return
            }
            if UIApplication.shared.alternateIconName == nil {
                call.resolve(["activeIcon": NSNull()])
                return
            }
            UIApplication.shared.setAlternateIconName(nil) { error in
                if let error = error {
                    call.reject("Failed to reset iOS icon: \(error.localizedDescription)", nil, error)
                } else {
                    call.resolve(["activeIcon": NSNull()])
                }
            }
        }
    }
}
