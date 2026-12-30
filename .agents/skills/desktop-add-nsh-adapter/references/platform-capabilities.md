# NSH 官方扩展与平台能力

`nsh-extra` 随 NSH 同版发布。含自有 Rust crate 的 Mixed 工程仍需编译宿主。TSX 打包若仅依赖官方 `nsh-extra` 的原生代码，且目标桌面或 iOS 的预编译 Link Kit 覆盖所选功能，`nsh package` 可直接重新链接。[预编译适用条件](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-cli/src/package.rs#L4494-L4525) 按已确认的功能启用对应 feature，用 `nsh.lock` 或 Cargo 锁文件复核版本。应用先探测可用性，再按需请求系统权限。真实目标上核对授权、拒绝、取消与不可用的回退，必要时检查制品清单和系统设置。 [官方扩展与功能开关](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/nshm.md#nsh-extra) · [应用权限](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/sandbox-and-capabilities.md)

| 功能 | 目标与验收 |
| --- | --- |
| `camera` | iOS 与 Android 相机。核对 iOS 用途文案和 Android 相机应用发现，在设备上检查拍摄、取消和拒绝。 |
| `location` | macOS、iOS、Android、Windows 与支持 Geolocation 的浏览器。检查 Apple 位置用途和受沙箱约束的 macOS entitlement，复核浏览器权限和获取失败的回退。 |
| `photos` | iOS 相册读取。复核相册用途文案、受限授权和无权限行为。选图片用 `Picker.pickImages()`。iOS 单选视频用 `Photos.pickVideo()`，显式策略下授予 `picker`，无需申请读取整个相册。取消返回 `null`，其他平台会拒绝调用。[视频选择](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/nshm.md#picking-a-video) |
| `push` | iOS 或接入推送服务绑定的 Android。启用 `capabilities.notifications`，核对 iOS 签名带来的 APNs entitlement 和 Android 服务配置，以真机复核注册、前后台送达、展示和点击。 |
| `share` | iOS、Android、AppKit macOS、Windows 与具备 Web Share 的浏览器。显式能力策略须允许 `share`。复核取消、受支持的项目类型及不可用时的提示。 |
| `speech` | macOS、iOS、Android、Windows 与支持 Web Speech 的浏览器。显式策略须允许 `speech`，按目标核对麦克风和语言设置，验证授权、失败及停止。 |
| 文件读写 | 小文件优先用 `fs/promises`。Web 通过 HTTPS 或 localhost 访问 OPFS，只能读写应用私有文件。导入外部文件用 `Picker.pickFiles()`。按[文件操作指南](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-file-operations/SKILL.md)检查权限、读写上限和失败恢复。 |
| 系统链接与打开文件 | macOS 打包应用可能在首个链接到达前启动，首次 `UrlScheme.url()` 可能为 `null`。用 `UrlScheme.on("open", …)` 和 `Application.on("openFiles", …)` 接收系统事件，按外部输入校验。验证冷启动、运行中交付和无效值。 [URL Scheme](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#urlscheme) |
| 内嵌网页 | 声明 `capabilities.webview.hosts`，对照实际导航和嵌入来源验证。`WebView` 的 `src` 不再接受 `javascript:`，用 `ref.injectJavaScript()` 执行可信脚本。由顶层页面向 `onMessage` 传递消息，始终校验载荷，旧 Android WebView 也可能放行子框架消息。[页面通信](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/web-view-and-video.md#messaging-between-the-page-and-the-app) |
| 系统媒体控制 | 显式策略下启用 `capabilities.mediaSession`。用 `nsh` 的 `MediaSession` 发布曲目信息和播放状态，通过 `setActionHandler` 处理系统播放、暂停等动作，随播放器释放处理器。验证系统媒体键、被打断和恢复后的状态。 [媒体会话](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#mediasession) |
| 登录时启动 | macOS、Windows、Linux 安装后的应用通过 `Application.launchAtLogin()` 读取系统状态，用户切换时调用 `setLaunchAtLogin`，按需启用 `capabilities.application`。用实际安装包验证系统登录项、登录启动和关闭设置后的结果。 |
| 系统通知 | 启用 `capabilities.notifications`。用 `Notifications.show({ id, title, body, actions, icon })` 提供可选按钮和配图。启动时订阅 `Notifications.on("press", …)`，按 `id` 和 `action` 分发，点击正文时 `action` 为 `null`。Android 最多三个按钮，Windows 最多五个。Web 无按钮，Linux 依赖通知服务且退出后不能唤醒。保留正文入口，验证 macOS 签名包、Android 13 起的 `POST_NOTIFICATIONS` 及 iOS 授权。 |
| 全局快捷键 | 在 macOS、Windows 和 Linux 使用 `nsh/desktop` 的 `GlobalShortcut`，声明 `capabilities.application`。Windows 验证系统保留键和已占用键，Linux 核对桌面 portal、应用 ID 和 `.desktop` 文件。验证失焦时触发、冲突反馈及撤销注册。 |

[登录时启动](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-desktop.md#opening-at-login) · [系统通知](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#notifications) · [全局快捷键](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-desktop.md#globalshortcut)
