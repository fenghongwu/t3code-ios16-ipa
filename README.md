# t3code-ios16-ipa (Unofficial Builder)

> **免责与非官方声明（Unofficial Notice）**  
> 本项目是一个**非官方（Unofficial）**的个人自动化构建脚本仓库，基于 [pingdotgg/t3code](https://github.com/pingdotgg/t3code) 的开源代码构建，**与 T3 Tools, Inc. 没有任何关联、背书或官方维护关系**。官方版本请前往 [t3.codes](https://t3.codes) 或 [App Store](https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824)。

---

## 这个仓库在干什么？

原版 `pingdotgg/t3code` iOS 客户端默认要求 **iOS 18.0+**。本项目通过 GitHub Actions 自动化流水线，帮助老版本系统设备（如 **iPhone 13 / iOS 16.6.1** 且安装有 **TrollStore** 的设备）持续获取最新版的无签名 `.ipa`：

1. **每日自动检测上游更新**：每天 **北京时间凌晨 03:41（UTC 19:41）** 自动获取 `pingdotgg/t3code` 最新的 `nightly` tag（如 `v0.1.17-nightly.*`）。
2. **按需触发编译**：仅当该 `nightly` tag 尚未发布过对应 Release，且自上次成功构建以来移动端相关路径（`apps/mobile/**`、`packages/{contracts,shared,client-runtime}/**`、`native/libghostty-vt/**`、`patches/**`、`package.json`、`pnpm-lock.yaml`）有新改动时，才启动 macOS 编译任务；若无更新则直接跳过。
3. **动态打补丁并无签名打包**：在 Runner 临时目录中拉取上游源码，运行 [`scripts/patch-ios16.mjs`](./scripts/patch-ios16.mjs) 自动将最低系统版本降级到 `16.6` 并补充兼容性保护，随后通过 `xcodebuild` 编译出未签名的 `.app` 并打包为 `.ipa`。
4. **自动发布到 Releases**：构建完成后自动发布到本仓库的 **GitHub Releases**，可直接在 GitHub 手机 App 的 **Releases** 页面下载并用 TrollStore 安装。

---

## 与官方原版相比，此 IPA 缺少了哪些功能？

为了在无苹果开发者证书的情况下降级编译并运行在 **iOS 16.6.1** 上，本构建做了以下裁剪与降级，因此以下功能**不可用或被禁用**：

1. **T3 Connect 云端中继与 Clerk 原生账号登录（已禁用）**
   - `@clerk/expo` 的 iOS 原生插件强依赖 iOS 17.0+，且 `ClerkKit` SPM 在无证书降级构建中会导致 `pod install` 崩溃，因此构建时已移除 `@clerk/expo` 原生插件与云端配置。
   - **替代方式**：请使用 **公网 URL + Pairing Code** 或局域网 / Tailscale 直连你的 T3 Code 服务端。
2. **桌面小组件（Widgets）（已禁用）**
   - 构建启用了上游自带的 `T3CODE_IOS_PERSONAL_TEAM=1` 模式，会跳过 `expo-widgets` 扩展。
3. **系统推送通知（APNs）、Sign in with Apple、App Groups（已禁用）**
   - 上述受限 entitlements 已由 `withoutIosPersonalTeamCapabilities.cjs` 移除。
4. **内置浏览器 SOCKS5 隧道代理预览（iOS < 17 降级跳过）**
   - `T3TunnelWebView.swift` 使用了 iOS 17.0+ 的 `ProxyConfiguration` 与 `WKWebsiteDataStore.proxyConfigurations`，已加上 `#available(iOS 17.0, *)` 保护；在 iOS 16.6 上内置浏览器无法通过隧道代理预览远程 `localhost` 端口（不影响主 App 聊天、终端、文件浏览、代码 Diff 等核心功能）。
5. **iOS 17+ / iOS 26+ 专属系统视觉与原生能力（自动降级）**
   - 如 Liquid Glass 液态玻璃效果、iOS 26 原生 Apple Speech 语音转录等，源码已包含运行时版本探测，在 iOS 16.6 上会自动降级或不可用。

---

## 开源协议与商标说明（License & Trademark）

- **源代码协议**：
  - 本仓库的构建脚本与配置采用 **MIT License**（见 [`LICENSE`](./LICENSE)）。
  - 上游 `pingdotgg/t3code` 源代码同样采用 **MIT License**（`Copyright (c) 2026 T3 Tools Inc.`）。
- **商标声明（重要）**：
  - 根据上游 [`TRADEMARK.md`](https://github.com/pingdotgg/t3code/blob/main/TRADEMARK.md)，**MIT 协议仅适用于源代码，不授予 `T3 Code`、`T3 Connect`、`T3 Tools` 名称、Logo、应用图标及官方域名的商标使用权**。
  - 本仓库及构建产物仅供个人学习与在自有设备上侧载使用；如需公开分发衍生产品，必须更换所有官方品牌名称、图标与标识，并明确标注为非官方版本。

---

## 使用方法

### 下载与安装
1. 打开本仓库的 **Releases** 页面（GitHub 手机 App 也可直接打开）。
2. 下载最新 Release 中的 `T3Code-iOS16.6-unsigned.ipa`。
3. 分享或导入到 **TrollStore** 完成安装。

### 手动触发构建
在 GitHub 仓库页面进入 **Actions** → **Build iOS 16.6 Unsigned IPA** → **Run workflow**，可按需配置：
- `upstream_ref`：要拉取的上游分支或 tag（留空则自动选取最新的 `nightly` tag）
- `force`：是否忽略“无移动端改动”检查并强制重新编译（默认 `false`）
- `variant`：`production` 或 `preview`
- `bundle_id`：自定义 iOS Bundle Identifier（默认 `com.t3tools.t3code`）

---

## 给后续 AI 维护者的说明（For AI Maintainers）

更多面向 AI 的架构细节、补丁逻辑与 CI 避坑指南请查看 [`AGENTS.md`](./AGENTS.md)。

当上游 `pingdotgg/t3code` 重构了移动端源码导致补丁失败或 Xcode 编译报错时，AI 应按以下顺序处理：
1. 检查 [`scripts/patch-ios16.mjs`](./scripts/patch-ios16.mjs)：补丁采用精确文本校验（匹配失败会立即报错中止，不会浪费 45 分钟 macOS 构建时间），根据上游最新文件更新替换规则即可。
2. 检查 GitHub Actions 失败日志中的 `error:` 行：若上游新增了未加 `if #available(iOS 17.0, *)` / `18.0` 保护的 Swift API，在 `scripts/patch-ios16.mjs` 中追加对应的 `#available` 守卫规则。
