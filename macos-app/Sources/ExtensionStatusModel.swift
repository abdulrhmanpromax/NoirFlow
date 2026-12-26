import Combine
import Foundation
import SafariServices

@MainActor
final class ExtensionStatusModel: ObservableObject {
    enum Status {
        case checking
        case enabled
        case disabled
        case error(String)
    }

    let extensionBundleIdentifier: String

    @Published private(set) var status: Status = .checking
    @Published private(set) var lastChecked: Date?

    init(extensionBundleIdentifier: String? = nil) {
        if let explicit = extensionBundleIdentifier, !explicit.isEmpty {
            self.extensionBundleIdentifier = explicit
        } else if let fromPlist = Bundle.main.object(forInfoDictionaryKey: "NoirFlowExtensionBundleID") as? String,
                  !fromPlist.isEmpty {
            self.extensionBundleIdentifier = fromPlist
        } else if let pluginsURL = Bundle.main.builtInPlugInsURL,
                  let items = try? FileManager.default.contentsOfDirectory(
                      at: pluginsURL,
                      includingPropertiesForKeys: nil,
                      options: [.skipsHiddenFiles]
                  ),
                  let appexURL = items.first(where: { $0.pathExtension == "appex" }),
                  let appexID = Bundle(url: appexURL)?.bundleIdentifier,
                  !appexID.isEmpty {
            self.extensionBundleIdentifier = appexID
        } else {
            self.extensionBundleIdentifier = "com.noirflow.safari.extension"
        }
    }

    func refreshStatus() {
        status = .checking
        let identifier = extensionBundleIdentifier

        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: identifier) { [weak self] state, error in
            Task { @MainActor in
                guard let self else { return }
                self.lastChecked = Date()
                if let error {
                    self.status = .error(error.localizedDescription)
                    return
                }
                guard let state else {
                    self.status = .disabled
                    return
                }
                self.status = state.isEnabled ? .enabled : .disabled
            }
        }
    }

    func openSafariPreferences() {
        let identifier = extensionBundleIdentifier
        SFSafariApplication.showPreferencesForExtension(withIdentifier: identifier) { [weak self] error in
            Task { @MainActor in
                guard let self else { return }
                if let error {
                    self.status = .error(error.localizedDescription)
                } else {
                    // Re-check shortly after the user returns to the window
                    try? await Task.sleep(nanoseconds: 1_000_000_000)
                    self.refreshStatus()
                }
            }
        }
    }
}
