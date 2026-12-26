import SwiftUI

struct ContentView: View {
    @StateObject private var statusModel = ExtensionStatusModel()
    @AppStorage("noirflow_host_language") private var languageRaw: String = AppLanguage.auto.rawValue

    private var selectedLanguage: AppLanguage {
        AppLanguage(rawValue: languageRaw) ?? .auto
    }

    private var strings: AppStrings {
        AppStrings(isArabic: selectedLanguage.isRTL)
    }

    var body: some View {
        VStack(spacing: 22) {
            // Top Bar with Language Switcher
            HStack {
                Spacer()
                Picker("", selection: $languageRaw) {
                    ForEach(AppLanguage.allCases) { lang in
                        Text(lang.displayLabel).tag(lang.rawValue)
                    }
                }
                .pickerStyle(.segmented)
                .frame(width: 170)
                .labelsHidden()
            }

            // Hero Branding
            VStack(spacing: 10) {
                ZStack {
                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .fill(
                            LinearGradient(
                                colors: [Color(red: 0.145, green: 0.165, blue: 0.24), Color(red: 0.055, green: 0.063, blue: 0.10)],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )
                        .frame(width: 78, height: 78)
                        .overlay(
                            RoundedRectangle(cornerRadius: 20, style: .continuous)
                                .stroke(Color.white.opacity(0.18), lineWidth: 1)
                        )
                        .shadow(color: Color.indigo.opacity(0.28), radius: 14, y: 6)

                    Image(systemName: "moon.stars.fill")
                        .font(.system(size: 34, weight: .semibold))
                        .foregroundStyle(
                            LinearGradient(
                                colors: [Color.white, Color(red: 0.72, green: 0.76, blue: 0.98)],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )
                }

                Text("NoirFlow")
                    .font(.system(size: 28, weight: .bold, design: .rounded))

                Text(strings.tagline)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
            }

            // Live Status Pill
            statusBadge

            // Primary Action Buttons
            HStack(spacing: 12) {
                Button {
                    statusModel.openSafariPreferences()
                } label: {
                    Label(strings.openPreferencesButton, systemImage: "safari.fill")
                        .font(.system(size: 13.5, weight: .semibold))
                        .padding(.horizontal, 14)
                        .padding(.vertical, 6)
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.large)

                Button {
                    statusModel.refreshStatus()
                } label: {
                    Label(strings.refreshStatusButton, systemImage: "arrow.clockwise")
                        .font(.system(size: 13, weight: .medium))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                }
                .buttonStyle(.bordered)
                .controlSize(.large)
            }

            // Onboarding Cards
            VStack(spacing: 10) {
                OnboardingCard(
                    icon: "checkmark.shield.fill",
                    title: strings.step1Title,
                    detail: strings.step1Body
                )
                OnboardingCard(
                    icon: "globe",
                    title: strings.step2Title,
                    detail: strings.step2Body
                )
                OnboardingCard(
                    icon: "keyboard.fill",
                    title: strings.step3Title,
                    detail: strings.step3Body
                )
            }

            Spacer(minLength: 4)

            Text(strings.privacyFooter)
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .padding(26)
        .frame(width: 560, height: 590)
        .background(Color(nsColor: .windowBackgroundColor))
        .environment(\.layoutDirection, selectedLanguage.isRTL ? .rightToLeft : .leftToRight)
        .onAppear {
            statusModel.refreshStatus()
        }
        .onReceive(NotificationCenter.default.publisher(for: NSApplication.didBecomeActiveNotification)) { _ in
            statusModel.refreshStatus()
        }
    }

    @ViewBuilder
    private var statusBadge: some View {
        let info: (text: String, color: Color, icon: String) = {
            switch statusModel.status {
            case .checking:
                return (strings.statusChecking, .secondary, "hourglass")
            case .enabled:
                return (strings.statusEnabled, .green, "checkmark.circle.fill")
            case .disabled:
                return (strings.statusDisabled, .orange, "exclamationmark.circle.fill")
            case .error(let msg):
                return (msg.isEmpty ? strings.statusUnknown : msg, .red, "xmark.circle.fill")
            }
        }()

        HStack(spacing: 8) {
            Image(systemName: info.icon)
                .foregroundStyle(info.color)
            Text(info.text)
                .font(.system(size: 13, weight: .semibold))
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(info.color.opacity(0.12), in: Capsule())
        .overlay(Capsule().stroke(info.color.opacity(0.28), lineWidth: 1))
    }
}

private struct OnboardingCard: View {
    let icon: String
    let title: String
    let detail: String

    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            Image(systemName: icon)
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(.tint)
                .frame(width: 28, height: 28)
                .background(Color.accentColor.opacity(0.12), in: RoundedRectangle(cornerRadius: 8, style: .continuous))

            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .font(.system(size: 13.5, weight: .semibold))
                Text(detail)
                    .font(.system(size: 12))
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer()
        }
        .padding(13)
        .background(Color(nsColor: .controlBackgroundColor), in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 12, style: .continuous)
                .stroke(Color.primary.opacity(0.08), lineWidth: 1)
        )
    }
}
