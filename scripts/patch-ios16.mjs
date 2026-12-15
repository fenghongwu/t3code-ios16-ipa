#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const targetRoot = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();

function patchFile(relativePath, transforms) {
  const fullPath = path.join(targetRoot, relativePath);
  let content = readFileSync(fullPath, "utf8");
  for (const { name, target, replacement, alreadyApplied } of transforms) {
    if (alreadyApplied && content.includes(alreadyApplied)) {
      console.log(`[skip] ${relativePath}: ${name} already applied`);
      continue;
    }
    if (!content.includes(target)) {
      throw new Error(`Patch failed in ${relativePath} (${name}): expected snippet not found.`);
    }
    content = content.replace(target, replacement);
    console.log(`[ok]   ${relativePath}: ${name}`);
  }
  writeFileSync(fullPath, content, "utf8");
}

patchFile("apps/mobile/app.config.ts", [
  {
    name: "deploymentTarget 18.0 -> 16.6",
    target: '          deploymentTarget: "18.0",',
    replacement: '          deploymentTarget: "16.6",',
    alreadyApplied: '          deploymentTarget: "16.6",',
  },
  {
    name: "disable @clerk/expo iOS plugin",
    target: '    ["@clerk/expo", { theme: "./clerk-theme.json", appleSignIn: !isIosPersonalTeamBuild }],',
    replacement:
      '    // Disabled for iOS 16.6 build: Clerk iOS plugin forces 17.0 and ClerkKit SPM.\n    // ["@clerk/expo", { theme: "./clerk-theme.json", appleSignIn: !isIosPersonalTeamBuild }],',
    alreadyApplied: '// ["@clerk/expo",',
  },
]);

patchFile("apps/mobile/package.json", [
  {
    name: "exclude @clerk/expo and @clerk/expo-native-components from iOS autolinking",
    target: `      "ios": {
        "exclude": [
          "react-native-pdf-jsi"
        ]
      }`,
    replacement: `      "ios": {
        "exclude": [
          "react-native-pdf-jsi",
          "@clerk/expo",
          "@clerk/expo-native-components"
        ]
      }`,
    alreadyApplied: `"react-native-pdf-jsi",\n          "@clerk/expo"`,
  },
]);

patchFile("apps/mobile/modules/t3-native-controls/ios/T3NativeControls.podspec", [
  {
    name: "ios deployment target 18.0 -> 16.6",
    target: "    :ios => '18.0',",
    replacement: "    :ios => '16.6',",
    alreadyApplied: "    :ios => '16.6',",
  },
]);

patchFile("apps/mobile/modules/t3-preview-tunnel/ios/T3PreviewTunnel.podspec", [
  {
    name: "ios deployment target 18.0 -> 16.6",
    target: "  s.platform = :ios, '18.0'",
    replacement: "  s.platform = :ios, '16.6'",
    alreadyApplied: "  s.platform = :ios, '16.6'",
  },
]);

patchFile("apps/mobile/modules/t3-voice-transcription/ios/T3VoiceTranscription.podspec", [
  {
    name: "ios deployment target 18.0 -> 16.6",
    target: "  s.platform = :ios, '18.0'",
    replacement: "  s.platform = :ios, '16.6'",
    alreadyApplied: "  s.platform = :ios, '16.6'",
  },
]);

patchFile("apps/mobile/modules/t3-web-socket/ios/T3WebSocket.podspec", [
  {
    name: "ios deployment target 18.0 -> 16.6",
    target: "  s.platform = :ios, '18.0'",
    replacement: "  s.platform = :ios, '16.6'",
    alreadyApplied: "  s.platform = :ios, '16.6'",
  },
]);

patchFile("apps/mobile/modules/t3-preview-tunnel/ios/T3TunnelWebView.swift", [
  {
    name: "guard ProxyConfiguration with #available(iOS 17.0, *)",
    target: `  func store(proxyPort: UInt16) -> WKWebsiteDataStore {
    if let dataStore { return dataStore }
    let store = WKWebsiteDataStore.nonPersistent()
    var proxy = ProxyConfiguration(
      socksv5Proxy: .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: proxyPort)!)
    )
    // Only the stand-in host belongs to the environment; everything else loads directly.
    proxy.matchDomains = [T3Loopback.standInHost]
    proxy.allowFailover = false
    store.proxyConfigurations = [proxy]
    dataStore = store
    return store
  }`,
    replacement: `  func store(proxyPort: UInt16) -> WKWebsiteDataStore {
    if let dataStore { return dataStore }
    let store = WKWebsiteDataStore.nonPersistent()
    if #available(iOS 17.0, *) {
      var proxy = ProxyConfiguration(
        socksv5Proxy: .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: proxyPort)!)
      )
      // Only the stand-in host belongs to the environment; everything else loads directly.
      proxy.matchDomains = [T3Loopback.standInHost]
      proxy.allowFailover = false
      store.proxyConfigurations = [proxy]
    }
    dataStore = store
    return store
  }`,
    alreadyApplied: "if #available(iOS 17.0, *) {\n      var proxy = ProxyConfiguration(",
  },
]);

patchFile("apps/mobile/modules/t3-native-controls/ios/T3LayoutMetricsView.swift", [
  {
    name: "guard registerForTraitChanges with #available(iOS 17.0, *)",
    target: `    registerForTraitChanges([UITraitHorizontalSizeClass.self, UITraitVerticalSizeClass.self]) { (view: T3LayoutMetricsView, _: UITraitCollection) in
      view.publishMetrics()
    }`,
    replacement: `    if #available(iOS 17.0, *) {
      registerForTraitChanges([UITraitHorizontalSizeClass.self, UITraitVerticalSizeClass.self]) { (view: T3LayoutMetricsView, _: UITraitCollection) in
        view.publishMetrics()
      }
    }`,
    alreadyApplied: "if #available(iOS 17.0, *) {\n      registerForTraitChanges([UITraitHorizontalSizeClass.self",
  },
  {
    name: "add iOS 16 traitCollectionDidChange fallback",
    target: `  override func safeAreaInsetsDidChange() {
    super.safeAreaInsetsDidChange()
    publishMetrics()
  }`,
    replacement: `  override func safeAreaInsetsDidChange() {
    super.safeAreaInsetsDidChange()
    publishMetrics()
  }

  override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
    super.traitCollectionDidChange(previousTraitCollection)
    if previousTraitCollection?.horizontalSizeClass != traitCollection.horizontalSizeClass ||
       previousTraitCollection?.verticalSizeClass != traitCollection.verticalSizeClass {
      publishMetrics()
    }
  }`,
    alreadyApplied: "override func traitCollectionDidChange(",
  },
]);

patchFile("apps/mobile/modules/t3-native-controls/ios/T3ScrollEdgeBleedView.swift", [
  {
    name: "erase UITraitChangeRegistration type for iOS 16",
    target: "  private var windowTraitRegistration: (any UITraitChangeRegistration)?",
    replacement: "  private var windowTraitRegistration: Any?",
    alreadyApplied: "  private var windowTraitRegistration: Any?",
  },
  {
    name: "guard unregisterForTraitChanges with #available(iOS 17.0, *)",
    target: `    if let observedWindow, let windowTraitRegistration {
      observedWindow.unregisterForTraitChanges(windowTraitRegistration)
    }`,
    replacement: `    if #available(iOS 17.0, *),
       let observedWindow,
       let windowTraitRegistration = windowTraitRegistration as? any UITraitChangeRegistration {
      observedWindow.unregisterForTraitChanges(windowTraitRegistration)
    }`,
    alreadyApplied: "let windowTraitRegistration = windowTraitRegistration as? any UITraitChangeRegistration",
  },
]);

console.log("All iOS 16.6 patches applied successfully.");
