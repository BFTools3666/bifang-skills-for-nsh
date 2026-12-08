# NSH 运行时、目标与生态

2026-12-04 核对正式 v0.8.1。Cargo 固定提交 `98b97b1cca7ee1a316e22747458d11c112b44c47`，CLI 的 `nsh --version` 应返回 `nsh 0.8.1 (98b97b1)`。采用官方安装器时，用 `NSH_VERSION=v0.8.1` 选择发行版，用同版 CLI 的 `nsh component list` 核对已安装的目标运行时。上游声明 Rust 1.97，Harness 新项目声明 Rust 1.100.0 并使用标准 Cargo 与已配置的全局 target。[机器版本策略](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs) · [正式发行](https://github.com/longbridge/nsh/releases/tag/v0.8.1) · [安装与组件](https://github.com/longbridge/nsh/blob/v0.8.1/website/docs/installation.md)

根 Cargo 声明 `interfaces = ["nsh"]`、`nsh-targets` 和具体 `target-platforms`。受管入口检查所有直接 NSH 依赖的版本和提交，以及本机 CLI。旧工程在自己的项目完成迁移后再运行 Harness 开发、工程升级或构建。既有项目的 Cargo、界面和应用身份由下游维护。

## 0.8 系列原生能力

| 场景 | 上游变化和项目核对项 |
| --- | --- |
| 表格和编辑 | `DataTable` 支持单元格范围选择、隐藏列和自定义单元格。`Editor` 支持行间自定义内容和带占位符的补全。`DiffView` 可忽略空白变化。 |
| 本地化 | `nsh check` 从 `locales/` 生成 `.nsh/types/nsh/translations.d.ts`，检查翻译键、占位符和语言之间的差异。列表和相对时间可用 `Intl.ListFormat`、`Intl.RelativeTimeFormat`。 |
| 桌面 | 官方应用菜单补齐平台标准菜单项。需要操作发起事件的窗口时，在渲染阶段取得 `currentWindow()`，在回调中使用该引用的 `titleBar()` 或 `state()`。 |
| 构建与分发 | `nsh build` 对未解析导入报错，发布 runner 按使用的组件选择 `nsh/base` 部件。Linux 支持 `.deb`、`.rpm`，Mac App Store 支持 `.pkg`。 |

[0.7.2 到 0.8.0 的源码差异](https://github.com/longbridge/nsh/compare/v0.7.2...v0.8.0) · [桌面 API](https://github.com/longbridge/nsh/blob/v0.8.1/website/modules/nsh-desktop.md) · [本地化 API](https://github.com/longbridge/nsh/blob/v0.8.1/website/modules/nsh-i18n.md) · [TSX 文本规则](https://github.com/longbridge/nsh/blob/v0.8.1/skills/nsh/references/tsx.md#text)

## Mixed 与官方扩展

所有模板目标共用 TSX UI、窄 Rust native module 和共享 Rust core。`<project-id>_nsh/nsh.json` 的 `rust: "."` 指向自身 Cargo 清单，`App.tsx` 为 Mixed 模式入口。桥接 crate 只直接依赖共享 core 和 `nsh-core`。官方 runner 提供 `nsh/base`、其他运行时模块及所需平台宿主。[官方 Mixed 指南](https://github.com/longbridge/nsh/blob/v0.8.1/skills/nsh/references/mixed.md)

官方 `nsh init --template mixed` 默认把 Rust 扩展放在 `ext/<name>-native/`，通过 `nsh.json.dependencies` 的 path 接入。Harness 的 workspace 成员布局用于共享 core。增加可复用扩展时使用官方 `nshm` 和 `#[native_module]`。`nsh add`、`nsh upgrade`、`nsh remove` 管理依赖和 `nsh.lock`。CLI 支持读取扩展从 workspace 继承的版本与 `nsh-core` 约束。外部模块按项目依赖准入选择、声明和锁定。[nshm](https://github.com/longbridge/nsh/blob/v0.8.1/website/docs/nshm.md)

NSH 开发与界面设计直接使用官方 `nsh` 和 `nsh-design-guides` Skill，版本与 Cargo pin 的 NSH 发行一致（当前 `v0.8.1`），通过 Skills CLI 安装（`npx skills add longbridge/nsh`）。本包不随附官方资料副本。 [官方开发 Skill](https://github.com/longbridge/nsh/blob/v0.8.1/skills/nsh/SKILL.md) · [官方设计指南](https://github.com/longbridge/nsh/blob/v0.8.1/skills/nsh-design-guides/SKILL.md)

## 官方扩展与平台能力

`nsh-extra` 随 NSH 同版发布。按已确认的功能启用对应 feature，用 `nsh.lock` 或 Cargo 锁文件复核版本。应用先探测可用性，再按需请求系统权限。真实目标上核对授权、拒绝、取消与不可用的回退，必要时检查制品清单和系统设置。 [官方扩展与功能开关](https://github.com/longbridge/nsh/blob/v0.8.1/website/docs/nshm.md#nsh-extra) · [应用权限](https://github.com/longbridge/nsh/blob/v0.8.1/website/docs/sandbox-and-capabilities.md)

| 功能 | 目标与验收 |
| --- | --- |
| `camera` | iOS 与 Android 相机。核对 iOS 用途文案和 Android 相机应用发现，在设备上检查拍摄、取消和拒绝。 |
| `location` | macOS、iOS 与支持 Geolocation 的浏览器。检查 Apple 位置用途和受沙箱约束的 macOS entitlement，复核浏览器权限和获取失败的回退。 |
| `photos` | iOS 相册读取。复核相册用途文案、受限授权和无权限行为。只需选取图片时，使用系统 Picker。 |
| `push` | iOS 或接入推送服务绑定的 Android。启用 `capabilities.notifications`，核对 iOS 签名带来的 APNs entitlement 和 Android 服务配置，以真机复核注册、前后台送达、展示和点击。 |
| `share` | iOS、Android、AppKit macOS 与具备 Web Share 的浏览器。显式能力策略须允许 `share`。复核取消、受支持的项目类型及不可用时的提示。 |
| `speech` | macOS、iOS、Android、Windows 与支持 Web Speech 的浏览器。显式策略须允许 `speech`，按目标核对麦克风和语言设置，验证授权、失败及停止。 |
| OAuth 登录会话 | 使用兼容 NSH 0.8 的官方 `nsh-oauth2` 0.2 系列，核对 `nsh.lock`、已登记的回调 URI、URL Scheme 和 `capabilities.openUrl` 的 HTTPS 授权。应用核对 PKCE、`state` 和回调路径，完成授权码交换。iOS、Android 和原生桌面分别核对成功、取消和回调，桌面提供可主动取消的等待界面。Web、TUI 和 GPUI 不能依赖该回调流程。 |
| 登录时启动 | macOS、Windows、Linux 安装后的应用通过 `Application.launchAtLogin()` 读取系统状态，用户切换时调用 `setLaunchAtLogin`，按需启用 `capabilities.application`。用实际安装包验证系统登录项、登录启动和关闭设置后的结果。 |
| 系统通知 | 使用 `nsh` 的 `Notifications` 并启用 `capabilities.notifications`。macOS 用签名包，Android 13 起核对 `POST_NOTIFICATIONS`，iOS 核对系统授权，Windows 和 Linux 核对系统通知设置或服务，Web 检查浏览器支持。验证收到、点击恢复与拒绝权限后的表现。 |
| 全局快捷键 | 在 macOS、Windows 和 Linux 使用 `nsh/desktop` 的 `GlobalShortcut`，声明 `capabilities.application`。Windows 验证系统保留键和已占用键，Linux 核对桌面 portal、应用 ID 和 `.desktop` 文件。验证失焦时触发、冲突反馈及撤销注册。 |

[OAuth 2 会话](https://github.com/longbridge/nsh-oauth2/blob/bcc6ef1adb4f26384c26b540c3595d4a5beff33d/README.md) · [登录时启动](https://github.com/longbridge/nsh/blob/v0.8.1/website/modules/nsh-desktop.md#opening-at-login) · [系统通知](https://github.com/longbridge/nsh/blob/v0.8.1/website/modules/nsh.md#notifications) · [全局快捷键](https://github.com/longbridge/nsh/blob/v0.8.1/website/modules/nsh-desktop.md#globalshortcut)

## 目标与宿主

| `nsh-targets` | `target-platforms` | 官方入口 |
| --- | --- | --- |
| desktop | Windows、macOS、Linux | `nsh run`；对应系统的 `nsh package --target macos\|windows\|linux` |
| mobile | Android、iOS | `nsh run --target android\|ios`；APK/AAB、模拟器或设备 app，IPA 另需明确签名身份和描述文件 |
| web | Web | `nsh run --target web`；`nsh package --target web` 生成完整静态站点 |
| tui | Windows、macOS、Linux 终端 | `nsh run --target tui`、精确测试文件的 `nsh test --target tui` |

用 `platform.idiom === "terminal"` 区分终端。TUI 使用共享 core、键盘焦点和 Cell 布局，`platform.os` 仍表示宿主系统。[TUI 指南](https://github.com/longbridge/nsh/blob/v0.8.1/website/docs/tui.md)

随附的 Linux 运行时要求 glibc 2.39 和 GTK 4.14 或更高版本。Mixed 桌面宿主构建使用 GTK 4 和 Graphene 开发库、Clang 与 libclang。启用 WebView 时还需 WebKitGTK 6.0。Debian 13 的开发包包含 `libgtk-4-dev`、`libclang-dev`，WebView 再加 `libwebkitgtk-6.0-dev`。定位构建失败时用 `pkg-config` 核对对应的 `gtk4`、`graphene-gobject-1.0` 与 `webkitgtk-6.0`。[Linux 前置条件](https://github.com/longbridge/nsh/blob/v0.8.1/website/docs/installation.md#platform-tools)

官方 CLI 根据 `Sound`、`AudioPlayer`、`Video` 的实际使用启用媒体支持。Linux 声音后端在运行时动态加载 GStreamer，启用媒体时按组件核对运行库。Windows 由官方 runner 按需启用 Media Foundation。Linux 打包前核对由展示名派生的可执行文件名，避开包内的 `nsh/` 资源目录名。[Linux Cargo features](https://github.com/longbridge/nsh/blob/v0.8.1/crates/nsh-platform-linux/Cargo.toml) · [发布 runner](https://github.com/longbridge/nsh/blob/v0.8.1/skills/nsh/references/tooling.md#packaging)

## 官方能力优先

| 模板职责 | 官方实现与边界 |
| --- | --- |
| 语义控件 | `nsh/base` 的 Button、Radio/RadioGroup、Collapsible；应用 Token 只负责外观，控件拥有焦点、键盘和可访问性。 |
| 语言与格式化 | `locales/zh.json`、`locales/en.json` 提供离线文案和官方翻译类型。`t` 查找与回退，`setLocale` 同步当前 surface 的语言和 Intl。NSH Storage 持久化选择，各窗口订阅共享偏好。 |
| 异步 core 状态 | `resource(() => Scaffold.status())` 管理 loading/value/error、owner 释放与过期结果，不手工维护 Promise 的存活标记。 |
| 主题与偏好 | `colorScheme`、`setColorScheme`、Storage；持久化失败保持可见。页面临时状态由 TSX signal 持有，不移入业务 core。 |
| 桌面窗口、菜单 | `nsh/desktop` 的 Window、WindowRef、Menu、Application；声明 `capabilities.application` 与受限的 windows 权限。 |
| 托盘、单实例、链接 | 选中才使用 Tray、singleInstance、schemes 与 UrlScheme；深链接只接受固定恢复 URL，并恢复聚焦。 |
| 移动导航 | 当前主题底栏基于官方语义 Button 和 safeArea；产品要求系统导航时用 `nsh/mobile` TabBar，验证安全区和选中态。 |
| 在线更新 | 按项目已选协议加载 [NSH 应用更新 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/SKILL.md)。离线更新日志继续用随包资源。 |

NSH 从 0.8.0 起会在隐式主窗口关闭时退出应用，各 `<Window>` 场景仍独立管理。模板无托盘时用 `application.quitMode: "lastWindowClosed"` 明确最后一窗关闭退出的策略。有托盘时用 `"explicit"`，主窗关闭隐藏，由菜单调用 `Application.quit()`。`Application.on("reopen")` 负责再次启动或 Dock 恢复窗口。[桌面生命周期](https://github.com/longbridge/nsh/blob/v0.8.1/website/modules/nsh-desktop.md#quitting)

自启、通知和 OS 全局快捷键在中性 profile 固定关闭。后续产品按[平台能力](#官方扩展与平台能力)接入和验收。移动状态栏使用 `statusBar.foreground: "auto"` 和 `capabilities.statusBar`。组合工程的移动/Web 构建副本移除 `window`、`application`、windows/application 权限、singleInstance 与模板恢复协议，保留产品自有配置。

## 升级到 0.8.1

0.8.1 是兼容 0.8.0 公开 API 的修复版本。此次修复涉及窗口关闭时释放内容、菜单的键盘与指针交互、移动端图片加载，以及 CLI 在依赖命令失败时保留 UTF-16 配置。[官方变更](https://github.com/longbridge/nsh/releases/tag/v0.8.1)

- 在原项目同步升级 CLI、目标运行时组件和直接 NSH crate 的 Cargo 版本及 Git revision，更新项目的 Cargo 锁文件。使用 nshm 时核对扩展的兼容范围，并更新已有的 `nsh.lock`。[扩展和锁文件](https://github.com/longbridge/nsh/blob/v0.8.1/website/docs/nshm.md)
- 用项目入口执行 `nsh:check`、`nsh:build` 和受影响的场景测试，再继续 Harness 工程升级。用到菜单、模态框或原生移动导航时，按所选目标核对焦点、关闭与切换行为。

### 从 0.8.0 之前的版本迁移

- 用到登录会话时改用官方 `nsh-oauth2`。原 `nsh/mobile` 的 `SegmentedControl`、`Switch` 和 `DateTimePicker` 改用官方 `nsh-system-controls`，`Share` 改用 `nsh-extra` 的 `share` feature。按实际调用安装这些模块。
- Rust 元素使用 `NavStack`、`NavPage`、`Dialog`。弹出系统警告的请求类型改用 `AlertDialogRequest`。原生全局 `WebSocket` 用到时声明 `websocket` feature。
- 核对隐式窗口关闭行为及显式退出策略。使用 `assets!` 时确保目录存在，去除无解析目标的导入。
- 0.6 或更早的项目先核对 0.7 的 API 变更。[0.7.0 变更](https://github.com/longbridge/nsh/releases/tag/v0.7.0#breaking-changes) · [0.8.0 变更](https://github.com/longbridge/nsh/releases/tag/v0.8.0#breaking-changes)

## 定向测试

模板的开发、构建和测试脚本先严格读取并应用宿主全局 Cargo 配置（含 `target-dir`、`build-dir`、`rustc-wrapper`、`sccache`、`profile` 等），再按脚本指定的工作目录核对共享 target，严禁私自修改 Rust 构建目录。NSH CLI 及其生成的 Rust runner 仅继承核验后的宿主路径。`npm run dev` 使用当前系统已选的 desktop 或 TUI。只有移动或 Web 时显式选择 `dev:ios`、`dev:android` 或 `dev:web`。iOS 模拟器可传 `npm run dev:ios -- --device <名称或UDID>`。`nsh:check` 检查 Rust/TSX 类型，`nsh:build` 编译资源与字节码。

受管测试入口在启动前拒绝无选择器、无效或零命中选择器。Rust 传 package 和精确用例，NSH 传具体文件及必要 filter：

```text
npm test -- --rust-package <project-id>_core --rust-test <实际查询到的精确用例名>
npm run nsh:test -- --test <project-id>_nsh/App.test.tsx
npm run nsh:test -- --test <project-id>_nsh/App.platform.test.tsx
npm run nsh:test:macos -- --test <project-id>_nsh/App.platform.test.tsx --nsh-filter "official desktop window opens and closes through WindowRef"
npm run nsh:test:tui -- --test <project-id>_nsh/App.test.tsx
```

生成的 `App.platform.test.tsx` 含模拟移动平台、读取应用退出状态和注入 URL Scheme 的 headless 用例。应用有这个文件时，使用不带宿主目标的 `nsh:test` 执行全文件。原生桌面测试通过 `--nsh-filter` 选取实际支持宿主运行的用例。

官方 `nsh test <目录>` 会发现 TSX 测试并可能先运行 Rust 测试，不能把目录当精确文件。开发只运行本次受影响测试；全量仍须当次人类明确授权，显式传 `--scope full --human-authorization <来源>`。平台模拟只证明模拟交互，原生运行、安装、签名与候选 E2E 各自取证。

在生成项目中，测试脚本与工具链入口随适配器写入。既有应用沿用其项目脚本，按实际测试文件和目标执行。

既有项目直接编译生成的 runner 时，将 TSX 入口实际导入的原生模块与各目标的 Cargo feature 对照，尤其检查使用 `--no-default-features` 的路径。例如导入 `nsh/base/plot` 时确认实际 runner 含 `plot`。给编译参数加入回归，并依照 [目标验证](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-test-nsh-initialization-e2e/SKILL.md) 在适用的运行变更中正常启动最终制品，观察页面挂载及已启用的窗口或托盘行为。缺少注册模块时优先查看启动日志。若命令行诊断开关在引擎启动前退出，它只证明开关自身的执行。

已有项目启用后台登录启动和单实例时，按实际安装包验证后台重复启动保持隐藏，正常前台再次启动恢复并聚焦窗口。更换可执行文件名时固定原安装标识和数据归属，只迁移本安装拥有的快捷方式和登录项并保留原参数，在真实宿主验证新装、原位升级和卸载。项目保留原生补丁时，见 `nsh.dependency-review` 的原生依赖补丁说明。

## 初始化身份与 iOS 头文件

受管 iOS 开发命令通过 `xcrun --sdk iphonesimulator --show-sdk-path` 向 QuickJS bindgen 提供模拟器 SDK，按宿主使用 Apple Silicon 或 Intel 的 Rust 目标。通过同一工具链入口打包时按所选目标使用模拟器或设备 SDK。官方 Intel 分发只提供模拟器与 Mac Catalyst 运行时。显式设置的 bindgen 参数优先。[官方 iOS 组件](https://github.com/longbridge/nsh/blob/v0.8.1/website/docs/installation.md#components)

初始化派生的应用 ID 供工程试用。产品明确发布身份后，在 `nsh.json` 登记受控的反向域名 ID、应用图标和渠道 build 编号。项目版本门禁同步 Cargo 和 `nsh.json` 的版本。关于页通过 `appInfo().version` 读取运行时版本。

源码与 headless 回归只证明各自范围。实际窗口、托盘、OS 事件、设备和签名按真实宿主分别取证。
