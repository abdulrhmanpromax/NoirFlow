import Foundation
import os.log
import SafariServices

final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    private let logger = Logger(subsystem: "com.noirflow.safari.extension", category: "NativeHandler")

    func beginRequest(with context: NSExtensionContext) {
        let item = context.inputItems.first as? NSExtensionItem
        let message = item?.userInfo?[SFExtensionMessageKey]
        logger.debug("Received native message from NoirFlow extension")

        let responsePayload: [String: Any] = [
            "ok": true,
            "app": "NoirFlow",
            "received": message != nil
        ]

        let response = NSExtensionItem()
        response.userInfo = [SFExtensionMessageKey: responsePayload]
        context.completeRequest(returningItems: [response], completionHandler: nil)
    }
}
