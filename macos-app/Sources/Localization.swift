import Foundation
import SwiftUI

enum AppLanguage: String, CaseIterable, Identifiable {
    case auto
    case en
    case ar

    var id: String { rawValue }

    var resolvedCode: String {
        switch self {
        case .en:
            return "en"
        case .ar:
            return "ar"
        case .auto:
            let preferred = Locale.preferredLanguages.first?.lowercased() ?? "en"
            return preferred.hasPrefix("ar") ? "ar" : "en"
        }
    }

    var isRTL: Bool {
        resolvedCode == "ar"
    }

    var displayLabel: String {
        switch self {
        case .auto: return "Auto"
        case .en: return "EN"
        case .ar: return "عربي"
        }
    }
}

struct AppStrings {
    let isArabic: Bool

    var tagline: String {
        isArabic ? "وضع داكن تكيّفي خالٍ من الوميض لمتصفح Safari" : "Zero-flash adaptive dark mode for Safari"
    }

    var statusChecking: String {
        isArabic ? "جارٍ التحقق من حالة الإضافة…" : "Checking extension status…"
    }

    var statusEnabled: String {
        isArabic ? "الإضافة مفعّلة في Safari" : "Enabled in Safari"
    }

    var statusDisabled: String {
        isArabic ? "غير مفعّلة بعد في Safari" : "Not Enabled in Safari"
    }

    var statusUnknown: String {
        isArabic ? "افتح إعدادات Safari للتحقق" : "Open Safari Settings to verify"
    }

    var openPreferencesButton: String {
        isArabic ? "فتح إعدادات إضافات Safari" : "Open Safari Extensions Settings"
    }

    var refreshStatusButton: String {
        isArabic ? "تحديث الحالة" : "Refresh Status"
    }

    var step1Title: String {
        isArabic ? "1. فعّل الإضافة" : "1. Enable Extension"
    }

    var step1Body: String {
        isArabic
            ? "اضغط الزر أعلاه ثم ضع علامة صح بجانب NoirFlow في قسم الإضافات داخل Safari."
            : "Click the button above, then check the box next to NoirFlow in Safari's Extensions list."
    }

    var step2Title: String {
        isArabic ? "2. اسمح بالوصول لكل المواقع" : "2. Allow on Every Website"
    }

    var step2Body: String {
        isArabic
            ? "اختر «السماح دائماً على كل موقع» لتفعيل الحماية من الوميض الأبيض والوضع الداكن التلقائي."
            : "Choose “Always Allow on Every Website” for zero-flash pre-paint shielding and smart dark mode."
    }

    var step3Title: String {
        isArabic ? "3. اختصار لوحة المفاتيح" : "3. Keyboard Shortcut"
    }

    var step3Body: String {
        isArabic
            ? "استخدم الاختصار ⌥⇧D (Option + Shift + D) لتبديل الوضع الداكن للموقع الحالي فوراً."
            : "Press ⌥⇧D (Option + Shift + D) inside Safari to toggle dark mode for the active site instantly."
    }

    var privacyFooter: String {
        isArabic
            ? "خصوصية تامة: يعمل محلياً 100% بدون أي اتصال خارجي أو تتبّع."
            : "100% Local & Private — zero external servers, zero telemetry."
    }
}
