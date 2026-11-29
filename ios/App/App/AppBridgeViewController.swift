import UIKit
import Capacitor

/**
 * Custom Capacitor BridgeViewController registering VersyFlow's local native plugins.
 */
class AppBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(AppIconPlugin())
    }
}
