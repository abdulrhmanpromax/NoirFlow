# NoirFlow macOS Host App

The SwiftUI macOS Host App wraps the NoirFlow Safari Web Extension and provides:
- Live extension activation status via `SFSafariExtensionManager.getStateOfSafariExtension`
- One-click launch to Safari Extensions Settings via `SFSafariApplication.showPreferencesForExtension`
- Bilingual onboarding cards in English (LTR) and Arabic (RTL) with an in-app language switcher

## Files
- `Sources/NoirFlowApp.swift` — SwiftUI `@main` app entry point
- `Sources/ContentView.swift` — Native onboarding UI, live status pill, and language switcher
- `Sources/ExtensionStatusModel.swift` — ObservableObject bridging `SafariServices`
- `Sources/Localization.swift` — Native English & Arabic string catalog
- `Sources/SafariWebExtensionHandler.swift` — Native messaging bridge stub for Safari extension
- `Resources/*.entitlements` — App Sandbox entitlements

## Generating the Xcode Project
Run from the repository root (requires Xcode from the Mac App Store):
```bash
chmod +x scripts/build-safari.sh
./scripts/build-safari.sh --open
```

> Note: When converting with `xcrun safari-web-extension-converter`, add the copied Swift files (`ContentView.swift`, `ExtensionStatusModel.swift`, `Localization.swift`, `NoirFlowApp.swift`) to the host app target membership in Xcode if Xcode doesn't auto-include them, and remove `Base.lproj/Main.storyboard` reference from the host app target's `Info.plist` (`NSMainStoryboardFile`).
