# AGENTS.md — AI Maintainer Guide for `t3code-ios16-ipa`

This repository is a standalone, stateless builder that fetches `pingdotgg/t3code`, applies iOS 16.6 compatibility patches via [`scripts/patch-ios16.mjs`](./scripts/patch-ios16.mjs), builds an unsigned `.ipa` for TrollStore, and publishes it to GitHub Releases.

## Architecture

1. **`.github/workflows/build-ios16-ipa.yml`**:
   - **Schedule**: `41 19 * * *` (03:41 CST / Beijing Time daily).
   - **Job 1 (`check`, `ubuntu-latest`)**:
     - Resolves the latest `*nightly*` tag from `https://github.com/pingdotgg/t3code.git` (unless `inputs.upstream_ref` is specified) and fetches its commit SHA.
     - Checks GitHub Releases (latest release body contains `Upstream-SHA: <sha>`) to find the last built upstream SHA, and checks if `ios16-<tag>` already exists.
     - Runs `git diff --quiet <last_sha> <current_sha> -- apps/mobile packages/contracts packages/shared packages/client-runtime native/libghostty-vt patches package.json pnpm-lock.yaml`.
     - Skips the macOS build unless there are mobile-relevant changes (or `inputs.force == true` or no prior release exists).
   - **Job 2 (`build`, `macos-26-intel`)**:
     - Checks out `pingdotgg/t3code` at `needs.check.outputs.sha`.
     - Runs `node "$GITHUB_WORKSPACE/scripts/patch-ios16.mjs"` against the checked-out upstream directory.
     - Runs `pnpm install --frozen-lockfile --filter=@t3tools/mobile...`, `npx expo prebuild --clean --platform ios`, and `xcodebuild` with `CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY="" DEVELOPMENT_TEAM=""`.
     - Packages `Payload/*.app` into `T3Code-iOS16.6-unsigned.ipa` and creates a GitHub Release tagged `ios16-<short_sha>-r<run_number>`.

## Known Pitfalls & Lessons Learned (Do Not Regress)

1. **Runner Selection (`macos-26-intel` vs others)**:
   - `macos-latest` (arm64) frequently hits 15-minute queue timeouts (`The job was not acquired by Runner of type hosted even after multiple attempts`) during peak hours.
   - `macos-15-intel` only has Xcode 26.3, whose Swift compiler fails on `expo-modules-jsi@58.0.23` (`JavaScriptObject.swift:946: error: sending 'slot' risks causing data races`).
   - `macos-26-large` is a paid Larger Runner and fails immediately without GitHub Billing enabled.
   - `macos-26-intel` has `Xcode_26.6.app`, acquires runners immediately, and compiles `ExpoModulesJSI` cleanly (~45 min total). Keep `timeout-minutes: 90`.

2. **Clerk (`@clerk/expo` / `@clerk/expo-native-components`)**:
   - `@clerk/expo`'s Expo config plugin overrides `ios.deploymentTarget` back to `17.0` and injects `ClerkKit` / `ClerkKitUI` SPM dependencies, which also crashes `pod install` (`spm.rb: undefined method 'package_product_dependencies' for nil`) under personal-team / unsigned prebuild.
   - Keep `@clerk/expo` commented out in `apps/mobile/app.config.ts` plugins and excluded under `expo.autolinking.ios.exclude` in `apps/mobile/package.json`. Do **not** copy `.env.example` to `.env`.

3. **Xcode Scheme Selection**:
   - Do **not** pick the first non-`Pods-` scheme from `T3Code.xcworkspace` (that matches `boost`!).
   - Always resolve the app scheme from `ios/*.xcodeproj` (`xcodebuild -project "ios/${PROJECT_NAME}.xcodeproj" -list -json | jq -r '.project.schemes[0]'`).

4. **iOS 17+ APIs in Local Native Modules**:
   - `T3TunnelWebView.swift` (`t3-preview-tunnel`): `ProxyConfiguration` and `store.proxyConfigurations` require `if #available(iOS 17.0, *)`.
   - `T3LayoutMetricsView.swift` (`t3-native-controls`): `registerForTraitChanges([UITraitHorizontalSizeClass.self, UITraitVerticalSizeClass.self])` requires `if #available(iOS 17.0, *)` + `traitCollectionDidChange` fallback.
   - `T3ScrollEdgeBleedView.swift` (`t3-native-controls`): `windowTraitRegistration` must be typed `Any?` and cast inside `if #available(iOS 17.0, *)` when unregistering.

## How to Fix Breakage When Upstream Changes

- `scripts/patch-ios16.mjs` fails fast if an expected pattern is missing (e.g., upstream refactored one of the Swift files or `app.config.ts`).
- Inspect the upstream file at the failing SHA, update the corresponding replacement in `scripts/patch-ios16.mjs`, and re-run `workflow_dispatch` with `force: true`.
- If `xcodebuild` fails with a new `'...' is only available in iOS 17.0 or newer` (or `18.0`) error, add a new `#available` guard rule to `scripts/patch-ios16.mjs`.
