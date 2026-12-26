#!/usr/bin/env bash
set -euo pipefail

# NoirFlow — Automated macOS Safari Web Extension Converter & Headless CI Builder
# Supports:
#   - Unsigned / Ad-hoc Release build (GitHub Actions & Safari Develop mode):
#       ./scripts/build-safari.sh --unsigned
#   - Free Apple ID / Personal Team signing:
#       ./scripts/build-safari.sh --team YOUR_TEAM_ID
#   - Open generated Xcode project locally:
#       ./scripts/build-safari.sh --open

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
CONFIG_FILE="${ROOT_DIR}/config/app.config.json"
EXT_DIR="${ROOT_DIR}/extension"
SWIFT_SRC_DIR="${ROOT_DIR}/macos-app/Sources"
ENTITLEMENTS_DIR="${ROOT_DIR}/macos-app/Resources"
OUTPUT_DIR="${ROOT_DIR}/build/safari-xcode"
DERIVED_DATA="${ROOT_DIR}/build/DerivedData"
DIST_DIR="${ROOT_DIR}/dist"

MODE="convert-only"
TEAM_ID=""
OPEN_XCODE=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --unsigned)
      MODE="unsigned"
      shift
      ;;
    --team)
      MODE="signed"
      TEAM_ID="${2:-}"
      shift 2
      ;;
    --open)
      OPEN_XCODE=1
      shift
      ;;
    --clean)
      rm -rf "${OUTPUT_DIR}" "${DERIVED_DATA}" "${DIST_DIR}"
      shift
      ;;
    -h|--help)
      cat <<EOF
Usage: ./scripts/build-safari.sh [options]
  --unsigned         Headless Release build with ad-hoc signing to dist/NoirFlow.app
  --team <TEAM_ID>   Build signed with your Apple Developer / Personal Team ID
  --open             Open the generated Xcode project after conversion
  --clean            Remove previous generated build/ and dist/ artifacts
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      exit 1
      ;;
  esac
done

if [[ ! -f "${CONFIG_FILE}" ]]; then
  echo "ERROR: Missing config file: ${CONFIG_FILE}" >&2
  exit 1
fi

APP_NAME="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["appName"])' "${CONFIG_FILE}")"
BUNDLE_ID="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["bundleId"])' "${CONFIG_FILE}")"
EXT_BUNDLE_ID="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["extensionBundleId"])' "${CONFIG_FILE}")"
MIN_MACOS="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("minMacOS", "13.0"))' "${CONFIG_FILE}")"

echo "==> NoirFlow Safari Builder"
echo "    App Name:            ${APP_NAME}"
echo "    Host Bundle ID:      ${BUNDLE_ID}"
echo "    Extension Bundle ID: ${EXT_BUNDLE_ID}"
echo "    Mode:                ${MODE}"

# 1. Regenerate icons if missing
if [[ ! -f "${EXT_DIR}/icons/icon-512.png" ]]; then
  echo "==> Generating extension icons..."
  python3 "${SCRIPT_DIR}/generate-icons.py"
fi

# 2. Verify full Xcode / safari-web-extension-converter
if ! xcrun --find safari-web-extension-converter >/dev/null 2>&1; then
  cat >&2 <<EOF

ERROR: 'safari-web-extension-converter' was not found.
This environment does not have full Xcode selected.

On macOS with Xcode installed, run:
  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
  ./scripts/build-safari.sh --unsigned
EOF
  exit 2
fi

rm -rf "${OUTPUT_DIR}" "${DERIVED_DATA}"
mkdir -p "${OUTPUT_DIR}" "${DIST_DIR}"

# 3. Non-interactive MV3 -> macOS Safari Xcode project conversion
echo "==> Converting MV3 extension to native macOS Safari Xcode project..."
xcrun safari-web-extension-converter "${EXT_DIR}" \
  --project-location "${OUTPUT_DIR}" \
  --app-name "${APP_NAME}" \
  --bundle-identifier "${BUNDLE_ID}" \
  --swift \
  --macos-only \
  --copy-resources \
  --no-open \
  --no-prompt \
  --force

XCODE_PROJ_DIR="${OUTPUT_DIR}/${APP_NAME}"
XCODE_PROJ="${XCODE_PROJ_DIR}/${APP_NAME}.xcodeproj"

if [[ ! -d "${XCODE_PROJ}" ]]; then
  echo "ERROR: Expected Xcode project not found at: ${XCODE_PROJ}" >&2
  find "${OUTPUT_DIR}" -maxdepth 3 >&2 || true
  exit 1
fi

# Locate generated host app & extension source folders (handles slight naming differences across Xcode versions)
HOST_DIR="$(find "${XCODE_PROJ_DIR}" -maxdepth 1 -type d -name "${APP_NAME}" | head -n 1 || true)"
EXT_TARGET_DIR="$(find "${XCODE_PROJ_DIR}" -maxdepth 1 -type d -name "${APP_NAME} Extension" | head -n 1 || true)"

# 4. Integrate native SwiftUI host UI WITHOUT modifying project.pbxproj file references.
#    By embedding ContentView inside the generated ViewController.swift (via NSHostingView),
#    we keep 100% compatibility with Xcode's generated Main.storyboard & build phases in headless CI.
if [[ -n "${HOST_DIR}" && -d "${HOST_DIR}" && -d "${SWIFT_SRC_DIR}" ]]; then
  echo "==> Integrating custom SwiftUI host UI into ${HOST_DIR}..."
  python3 - "${SWIFT_SRC_DIR}" "${HOST_DIR}" <<'PYEOF'
import os
import re
import sys

swift_src, host_dir = sys.argv[1], sys.argv[2]

def read_stripped(filename):
    path = os.path.join(swift_src, filename)
    with open(path, "r", encoding="utf-8") as f:
        lines = f.read().splitlines()
    # Remove top-level import lines (we emit a unified import block once)
    return "\n".join(line for line in lines if not re.match(r"^\s*import\s+\w+", line))

vc_path = os.path.join(host_dir, "ViewController.swift")
if os.path.exists(vc_path):
    combined = "\n\n".join([
        "import AppKit",
        "import Combine",
        "import Foundation",
        "import SafariServices",
        "import SwiftUI",
        "import WebKit",
        "// --- Generated by scripts/build-safari.sh (preserves project.pbxproj & Main.storyboard) ---",
        read_stripped("Localization.swift"),
        read_stripped("ExtensionStatusModel.swift"),
        read_stripped("ContentView.swift"),
        """final class ViewController: NSViewController {
    // Kept solely to satisfy Main.storyboard's generated KVC outlet if present.
    @IBOutlet weak var webView: WKWebView?

    override func viewDidLoad() {
        super.viewDidLoad()
        webView?.removeFromSuperview()
        view.subviews.forEach { $0.removeFromSuperview() }

        let hostingView = NSHostingView(rootView: ContentView())
        hostingView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(hostingView)
        NSLayoutConstraint.activate([
            hostingView.topAnchor.constraint(equalTo: view.topAnchor),
            hostingView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            hostingView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            hostingView.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
    }

    override func viewDidAppear() {
        super.viewDidAppear()
        if let window = self.view.window {
            window.title = "NoirFlow"
            window.setContentSize(NSSize(width: 560, height: 590))
            window.center()
        }
    }
}
"""
    ])
    with open(vc_path, "w", encoding="utf-8") as f:
        f.write(combined)
    print(f"    Updated {vc_path} with SwiftUI ContentView host")
else:
    print("    WARNING: ViewController.swift not found; keeping generated host UI.")
PYEOF

  # Also replace SafariWebExtensionHandler.swift in the extension target (file already in pbxproj)
  if [[ -n "${EXT_TARGET_DIR}" && -f "${EXT_TARGET_DIR}/SafariWebExtensionHandler.swift" && -f "${SWIFT_SRC_DIR}/SafariWebExtensionHandler.swift" ]]; then
    echo "==> Updating SafariWebExtensionHandler.swift..."
    cp "${SWIFT_SRC_DIR}/SafariWebExtensionHandler.swift" "${EXT_TARGET_DIR}/SafariWebExtensionHandler.swift"
  fi
fi

# 5. Inject NoirFlowExtensionBundleID into generated host Info.plist if present
HOST_PLIST="${HOST_DIR}/Info.plist"
if [[ -f "${HOST_PLIST}" ]]; then
  /usr/libexec/PlistBuddy -c "Delete :NoirFlowExtensionBundleID" "${HOST_PLIST}" >/dev/null 2>&1 || true
  /usr/libexec/PlistBuddy -c "Add :NoirFlowExtensionBundleID string ${EXT_BUNDLE_ID}" "${HOST_PLIST}"
fi

# 6. Build macOS Release / Debug target
if [[ "${MODE}" == "unsigned" ]]; then
  echo "==> Building headless Release app (unsigned build step -> ad-hoc sign)..."
  xcodebuild \
    -project "${XCODE_PROJ}" \
    -scheme "${APP_NAME}" \
    -configuration Release \
    -destination "generic/platform=macOS" \
    -derivedDataPath "${DERIVED_DATA}" \
    MACOSX_DEPLOYMENT_TARGET="${MIN_MACOS}" \
    CODE_SIGN_IDENTITY="" \
    CODE_SIGNING_REQUIRED=NO \
    CODE_SIGNING_ALLOWED=NO \
    ONLY_ACTIVE_ARCH=NO \
    build

  BUILT_APP="$(find "${DERIVED_DATA}/Build/Products/Release" -maxdepth 2 -name "${APP_NAME}.app" -type d | head -n 1 || true)"
  if [[ -z "${BUILT_APP}" || ! -d "${BUILT_APP}" ]]; then
    echo "ERROR: Built ${APP_NAME}.app not found under ${DERIVED_DATA}/Build/Products/Release" >&2
    find "${DERIVED_DATA}/Build/Products" -maxdepth 3 >&2 || true
    exit 1
  fi

  FINAL_APP="${DIST_DIR}/${APP_NAME}.app"
  rm -rf "${FINAL_APP}"
  ditto "${BUILT_APP}" "${FINAL_APP}"

  # Verify embedded Safari Web Extension (.appex)
  APPEX_PATH="$(find "${FINAL_APP}/Contents/PlugIns" -maxdepth 1 -name "*.appex" -type d | head -n 1 || true)"
  if [[ -z "${APPEX_PATH}" || ! -d "${APPEX_PATH}" ]]; then
    echo "ERROR: Missing embedded .appex inside ${FINAL_APP}/Contents/PlugIns/" >&2
    find "${FINAL_APP}/Contents" -maxdepth 3 >&2 || true
    exit 1
  fi

  # Ensure extension bundle ID is recorded in built app Info.plist
  ACTUAL_EXT_ID="$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "${APPEX_PATH}/Contents/Info.plist" 2>/dev/null || echo "${EXT_BUNDLE_ID}")"
  if [[ -f "${FINAL_APP}/Contents/Info.plist" ]]; then
    /usr/libexec/PlistBuddy -c "Delete :NoirFlowExtensionBundleID" "${FINAL_APP}/Contents/Info.plist" >/dev/null 2>&1 || true
    /usr/libexec/PlistBuddy -c "Add :NoirFlowExtensionBundleID string ${ACTUAL_EXT_ID}" "${FINAL_APP}/Contents/Info.plist"
  fi

  # Apply ad-hoc code signing so Apple Silicon & Safari extension host accept the bundle locally
  echo "==> Applying ad-hoc signature to extension and host app..."
  EXT_ENT="${ENTITLEMENTS_DIR}/Extension.entitlements"
  APP_ENT="${ENTITLEMENTS_DIR}/NoirFlow.entitlements"
  if [[ -f "${EXT_ENT}" ]]; then
    codesign --force --sign - --entitlements "${EXT_ENT}" "${APPEX_PATH}"
  else
    codesign --force --sign - "${APPEX_PATH}"
  fi
  if [[ -f "${APP_ENT}" ]]; then
    codesign --force --sign - --entitlements "${APP_ENT}" "${FINAL_APP}"
  else
    codesign --force --sign - "${FINAL_APP}"
  fi

  echo "==> Verifying bundle structure and signature..."
  codesign --verify --deep --strict --verbose=2 "${FINAL_APP}"
  echo "==> SUCCESS: Ready-to-run app written to ${FINAL_APP}"
  echo "    Embedded extension: ${APPEX_PATH} (${ACTUAL_EXT_ID})"

elif [[ "${MODE}" == "signed" ]]; then
  if [[ -z "${TEAM_ID}" ]]; then
    echo "ERROR: --team requires your Apple Developer / Personal Team ID." >&2
    exit 1
  fi
  echo "==> Building signed Release app with Team ID: ${TEAM_ID}..."
  xcodebuild \
    -project "${XCODE_PROJ}" \
    -scheme "${APP_NAME}" \
    -configuration Release \
    -destination "platform=macOS" \
    -derivedDataPath "${DERIVED_DATA}" \
    MACOSX_DEPLOYMENT_TARGET="${MIN_MACOS}" \
    DEVELOPMENT_TEAM="${TEAM_ID}" \
    CODE_SIGN_STYLE=Automatic \
    build

  BUILT_APP="$(find "${DERIVED_DATA}/Build/Products/Release" -maxdepth 2 -name "${APP_NAME}.app" -type d | head -n 1 || true)"
  if [[ -n "${BUILT_APP}" && -d "${BUILT_APP}" ]]; then
    rm -rf "${DIST_DIR}/${APP_NAME}.app"
    ditto "${BUILT_APP}" "${DIST_DIR}/${APP_NAME}.app"
    echo "==> SUCCESS: Signed app written to ${DIST_DIR}/${APP_NAME}.app"
  fi
fi

if [[ "${OPEN_XCODE}" -eq 1 && -d "${XCODE_PROJ}" ]]; then
  echo "==> Opening ${XCODE_PROJ} in Xcode..."
  open "${XCODE_PROJ}"
fi

echo "==> Done!"
