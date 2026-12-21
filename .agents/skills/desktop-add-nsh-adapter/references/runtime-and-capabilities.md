# NSH 运行时、目标与生态

## NSH 0.10 开发标准

Harness 的模板和运行入口统一使用官方 NSH 0.10.1。根工作区声明 `nsh-core = { version = "=0.10.1" }`，CLI 返回 `nsh 0.10.1 (b799cb0)`。安装时以 `NSH_VERSION=v0.10.1` 固定官方发行版，用 `nsh component list` 核对所选目标运行时。上游声明 Rust 1.97，Harness 新项目声明 Rust 1.100.0 并使用宿主全局 Cargo 配置。 [机器版本策略](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs) · [正式发行](https://github.com/longbridge/nsh/releases/tag/v0.10.1) · [安装与组件](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/installation.md)

0.10.1 保持 0.10 的公开 API。若开发宿主编译时报 `non-exhaustive patterns: TestStep::PressButton`，请同步升级 CLI 与项目的 NSH 依赖，再重新构建宿主。发布来源可用 crates.io 的 `nsh-core` 包内 `.cargo_vcs_info.json` 核对，`git.sha1` 应为 `b799cb02bf7b01ffec81b2d2df6b42fee56f9b74`，与发行标签、CLI 修订号一致。

官方 CLI 在 Git 来源下会给生成的 Cargo 工作区写入整套源码补丁。当前目标只解析部分包时，Cargo 会报告 `patch was not used in the crate graph`。新项目的官方 NSH 依赖统一从 crates.io 精确锁定到 `=0.10.1`。本地 NSHM 仍用路径接入，所需官方包由受管命令自动登记。

在成员目录运行 `npm run nsh:check -- -v`，再用官方 `nsh check <应用目录> -v` 和所选目标测试复核原始日志。对项目根和实际生成的 `.nsh/rust-describe`、`.nsh/rust` 分别运行 `cargo metadata --locked --format-version 1` 与 `cargo tree --locked -d`。确认每张依赖图只有一个来自 crates.io 的 `nsh-core`，锁文件没有未选用的 NSH `[[patch.unused]]`。若仍有警告，核对根清单、Cargo 配置中的来源覆盖和生成器的输入。保留完整日志，不改写生成文件、不屏蔽诊断、不为消除警告添加依赖。

维护 Harness、NSH 或 Rust 源码时，Harness 在 `branch sync` 或本地能力包校验成功后自动安装 `pre-commit`。跨仓修改先分别暂存，再依次提交。只改 NSH 文档、知识索引或 Skill 说明时，提交前合并三个暂存区的影响范围，仅对受影响的检索词、角色及关联 Skill 验证检索和加载。任一文件无法确定范围时，自动回退到完整检索和加载。模板、脚本、依赖或执行配置有改动时，自动从零创建项目并检查依赖图和原始警告。相同快照可跨仓复用通过记录，轻量结果不能代替全量回归。任一检查失败都会阻止提交。

纯文档提交复用 Harness 源码仓 `.git/bifang-nsh-check/knowledge-cache/` 中已核对的源码快照和能力包。只更新变化、缺失或损坏的部分。Git 批量读取暂存改动前后的内容。同一 Node 进程按缓存、筛选条件和角色复用索引，逐词检索并读取命中的指南。首次安装钩子时，macOS 和 Linux 会为同级仓库中已确认的配套能力包准备本地快照。提交时重新核对暂存区、来源和分支。配置、版本和清单摘要一致时复用 Git 文件清单，其他情况由 Git 重新读取。工作线程并行校验文件清单、内容和执行权限，检查前后都核对能力包和受管层。Windows 使用 Git 检出和索引核验。无法判断范围时完整检索和加载，验证失败或报告缺失都会拦截提交。报告中的 `cache.origins` 和 `cache.packs` 分别记录复用和重建的源码及能力包。全量回归始终从空缓存开始。

报告保存在 Harness 源码仓的 `.git/bifang-nsh-check/verification/results.json`，其中 `mode` 为 `knowledge` 表示只做检索和加载，为 `full` 表示全量回归。文档检查的 `scope` 为 `affected` 时，可在 `roles` 和 `skills` 查看关联项，为 `all` 时可从 `fallback` 查看回退原因。`timingsMs.total` 记录回归运行器耗时。衡量实际提交耗时时，从启动 `git commit` 计到命令结束。全量回归还可用 `commands[].durationMs` 定位慢命令，并在同级 `logs/` 查看原始日志。计时单位为毫秒。空模块、共享依赖和配套测试并行执行，各项耗时会重叠。详见[NSH 从零验证](https://github.com/BFTools3666/bifang-harness/blob/main/GUIDE.md#nsh-从零验证)。

开发和设计使用官方 `nsh` 和 `nsh-design-guides`。可用 `npx skills add longbridge/nsh@v0.10.1 --skill nsh --skill nsh-design-guides` 取得固定版。 [官方开发 Skill](https://github.com/longbridge/nsh/blob/v0.10.1/skills/nsh/SKILL.md) · [官方设计指南](https://github.com/longbridge/nsh/blob/v0.10.1/skills/nsh-design-guides/SKILL.md)

根 Cargo 声明 `interfaces = ["nsh"]`、`nsh-targets` 和具体 `target-platforms`。运行受管命令前，对齐项目的直接 NSH 依赖、Cargo 锁文件、nshm 锁和本机 CLI，再用所选目标验证构建与实际运行。 [NSH 兼容性合同](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/compatibility.md)

| 场景 | 0.10 项目核对项 |
| --- | --- |
| CLI 和模块 | `nsh upgrade stable` 跟随最新稳定版，固定版本用官方安装器的 `NSH_VERSION`。`nsh update [NAME]...` 在 `nsh.json` 约束内更新 `nsh.lock` 中的 nshm。`nsh add` 和 `nsh remove` 管理其增删。 |
| Rust 依赖 | 用 `cargo tree -d` 和 `cargo metadata --format-version 1` 核对解析结果。CLI 会拒绝链接两份 `nsh-core` 的构建。同版本也要检查 Git、路径和 registry 是否混用。使用 `nsh-gpu` 导出的 wgpu 30 时，通过 `queue.present(texture)` 提交画面。 |
| Rust API | 导航和弹层使用 `NavStack`、`NavPage`、`Dialog`。列表使用 `List`、`list()`，条件和重复渲染使用 `when`、`each`。剪贴板使用 `set_clipboard_text`、`clipboard_text`、`clipboard_has_text`，测试用 `nsh_testing::Platform` 选择平台。 |
| 原生扩展迁移 | 穷举匹配补齐 `ScreenAnimation::Shared`、转场事件、`Key::PrintScreen`、`Op::CreateTemplate` 和 `VerticalAlign` 新变体。`WindowLevel` 需要兜底分支。核对 `HostEnvironment::ui_scale`、`ScrollBehavior::fading_edge` 等新字段。`Op::Draw` 改持有 `Arc<Drawing>`，Canvas 指令通过 `js::canvas::decode` 解码。 |
| TSX | RichEditor 用 `bulletMarker`、`orderedMarker`，TextView 用 `listMarker`。用 `ios:` 匹配 iOS 样式，桌面样式用对应桌面条件。大数据列表可用 `ReadonlyListSource`，`<List each>` 接受数组或该接口。 |
| 响应式状态 | 允许用户临时覆盖的派生值用 `linkedSignal`。依赖变化会重置覆盖值。`computed(async …)` 只追踪首次 `await` 前的读取，返回带 `loading` 和 `error` 的资源。普通函数返回 Promise 时仍按同步 `computed` 处理。`<Loading fallback={…}>` 负责子树内创建的资源首载，刷新和错误由页面处理。 |
| 本地化 | `npm run nsh:check` 从 `locales/` 生成 `.nsh/types/nsh/translations.d.ts`，校验翻译键和占位符。使用 `Intl.ListFormat`、`Intl.RelativeTimeFormat` 格式化列表和相对时间。 |
| 测试 | 用 `npm run nsh:check` 和 `npm run nsh:build` 检查类型、导入与目标依赖，用 `npm run nsh:test -- --test <文件>` 运行定向测试。配置 headless TSX 覆盖率时，在经过同一 Cargo 目录校验的项目入口中使用官方 CLI 的 `--coverage`。需要控制动画时可在 headless 或 Windows 测试使用 `app.clock.pause()` 和 `resume()`。按真实目标验证焦点、退出和交互。 |

升级 Mixed 工程的框架时，同步更新 CLI 与根 `[workspace.dependencies]` 的精确发行版本，成员继承根声明并保留所需 features。按项目锁策略更新并复核依赖图，再通过受管命令重新生成 `.nsh/types`、资源和字节码。QuickJS 采用 `quickjs-jit` 0.15.1，内存耗尽和引擎内部错误无法由 JS `catch` 恢复。用当前宿主重新构建和回归。涉及界面时按 [控件与交互](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/nsh-gui.md#010-控件与交互) 迁移。打包与更新分别核对 `nsh.package` 和 `nsh.app-update`。

[响应式与加载边界](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/reactivity.md) · [0.10 CLI](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/cli.md) · [0.10 测试](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/testing-and-trace.md) · [本地化 API](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh-i18n.md)

## Mixed 与官方扩展

所有模板目标共用 TSX UI、窄 Rust native module 和共享 Rust core。`<project-id>_nsh/nsh.json` 的 `rust: "."` 指向自身 Cargo 清单，`App.tsx` 为 Mixed 模式入口。桥接 crate 只直接依赖共享 core 和 `nsh-core`。官方 runner 提供 `nsh/base`、其他运行时模块及所需平台宿主。[官方 Mixed 指南](https://github.com/longbridge/nsh/blob/v0.10.1/skills/nsh/references/mixed.md)

新项目按 [TSX 与 NSHM 开发标准](tsx-and-nshm.md) 确定原生边界。在 NSH 成员目录运行 `npm run nsh:add -- --path ext/<模块名> --init` 新建本地 Rust NSHM。接入现有模块时省略 `--init`。空模块只依赖 `nsh-core`。NSH 根据 `nsh.json` 和 `nsh.lock` 单独链接模块。仅在应用 Rust 代码直接使用模块时给 `nsh:add` 加 `--host-dependency`。在成员目录用 `npm run nsh:update -- <包名>` 更新，用 `npm run nsh:remove -- <包名>` 解除接入并保留源码。工具会同步 Cargo 工作区，只清理自动登记且已无引用的依赖。直接运行官方增删或更新命令后，用 `npm run nsh:check` 同步登记，复核模块锁、注册名与所选目标的链接结果。 [nshm](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/nshm.md)

运行时按需加载的签名扩展包走 `nsh/extensions`。宿主声明 `extensions.api` 和 `extensions.roots`，准备好应用 API 后调用 `Extensions.activate(api)`，逐个处理激活结果。扩展与宿主共享 VM、权限和存储，只加载可信代码，存储键按扩展 ID 区分。扩展自身不能附带新的 Rust 代码。开发时可向 `npm run dev:desktop -- --extension <扩展目录>` 传入扩展。签发与更新见 [NSH 应用更新](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/SKILL.md#签名扩展包)。[官方扩展包指南](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/extensions.md)

## 官方扩展与平台能力

`nsh-extra` 随 NSH 同版发布。按已确认的功能启用对应 feature，用 `nsh.lock` 或 Cargo 锁文件复核版本。应用先探测可用性，再按需请求系统权限。真实目标上核对授权、拒绝、取消与不可用的回退，必要时检查制品清单和系统设置。 [官方扩展与功能开关](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/nshm.md#nsh-extra) · [应用权限](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/sandbox-and-capabilities.md)

| 功能 | 目标与验收 |
| --- | --- |
| `camera` | iOS 与 Android 相机。核对 iOS 用途文案和 Android 相机应用发现，在设备上检查拍摄、取消和拒绝。 |
| `location` | macOS、iOS 与支持 Geolocation 的浏览器。检查 Apple 位置用途和受沙箱约束的 macOS entitlement，复核浏览器权限和获取失败的回退。 |
| `photos` | iOS 相册读取。复核相册用途文案、受限授权和无权限行为。只需选取图片时，使用系统 Picker。 |
| `push` | iOS 或接入推送服务绑定的 Android。启用 `capabilities.notifications`，核对 iOS 签名带来的 APNs entitlement 和 Android 服务配置，以真机复核注册、前后台送达、展示和点击。 |
| `share` | iOS、Android、AppKit macOS 与具备 Web Share 的浏览器。显式能力策略须允许 `share`。复核取消、受支持的项目类型及不可用时的提示。 |
| `speech` | macOS、iOS、Android、Windows 与支持 Web Speech 的浏览器。显式策略须允许 `speech`，按目标核对麦克风和语言设置，验证授权、失败及停止。 |
| 登录时启动 | macOS、Windows、Linux 安装后的应用通过 `Application.launchAtLogin()` 读取系统状态，用户切换时调用 `setLaunchAtLogin`，按需启用 `capabilities.application`。用实际安装包验证系统登录项、登录启动和关闭设置后的结果。 |
| 系统通知 | 使用 `nsh` 的 `Notifications` 并启用 `capabilities.notifications`。macOS 用签名包，Android 13 起核对 `POST_NOTIFICATIONS`，iOS 核对系统授权，Windows 和 Linux 核对系统通知设置或服务，Web 检查浏览器支持。验证收到、点击恢复与拒绝权限后的表现。 |
| 全局快捷键 | 在 macOS、Windows 和 Linux 使用 `nsh/desktop` 的 `GlobalShortcut`，声明 `capabilities.application`。Windows 验证系统保留键和已占用键，Linux 核对桌面 portal、应用 ID 和 `.desktop` 文件。验证失焦时触发、冲突反馈及撤销注册。 |

[登录时启动](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh-desktop.md#opening-at-login) · [系统通知](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh.md#notifications) · [全局快捷键](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh-desktop.md#globalshortcut)

## 目标与宿主

在项目根使用已生成的开发及测试脚本。制品通过 Harness 打包表单选择目标并构建。

| `nsh-targets` | `target-platforms` | 开发与交付 |
| --- | --- | --- |
| desktop | Windows、macOS、Linux | `npm run dev:desktop`。在对应系统构建所选桌面制品。 |
| mobile | Android、iOS | `npm run dev:android` 或 `npm run dev:ios`。制品包括 APK/AAB、模拟器或设备 app，IPA 另需明确签名身份和描述文件。 |
| web | Web | `npm run dev:web`。打包生成完整静态站点。 |
| tui | Windows、macOS、Linux 终端 | `npm run dev:tui`。用 `npm run nsh:test:tui -- --test <文件>` 验证精确测试文件，Harness 表单记录运行验证，终端分发包走项目已登记入口。 |

用 `platform.idiom === "terminal"` 区分终端。TUI 使用共享 core、键盘焦点和 Cell 布局，`platform.os` 仍表示宿主系统。[TUI 指南](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/tui.md)

随附的 Linux 运行时要求 glibc 2.39 和 GTK 4.14 或更高版本。Mixed 桌面宿主构建使用 GTK 4 和 Graphene 开发库、Clang 与 libclang。启用 WebView 时还需 WebKitGTK 6.0。Debian 13 的开发包包含 `libgtk-4-dev`、`libclang-dev`，WebView 再加 `libwebkitgtk-6.0-dev`。定位构建失败时用 `pkg-config` 核对对应的 `gtk4`、`graphene-gobject-1.0` 与 `webkitgtk-6.0`。[Linux 前置条件](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/installation.md#platform-tools)

官方 CLI 根据 `Sound`、`AudioPlayer`、`Video` 的实际使用启用媒体支持。Linux 声音后端在运行时动态加载 GStreamer，启用媒体时按组件核对运行库。Windows 由官方 runner 按需启用 Media Foundation。Linux 打包前核对由展示名派生的可执行文件名，避开包内的 `nsh/` 资源目录名。[Linux Cargo features](https://github.com/longbridge/nsh/blob/v0.10.1/crates/nsh-platform-linux/Cargo.toml) · [发布 runner](https://github.com/longbridge/nsh/blob/v0.10.1/skills/nsh/references/tooling.md#packaging)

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

隐式主窗口关闭时会退出应用，各 `<Window>` 场景独立管理。模板无托盘时用 `application.quitMode: "lastWindowClosed"` 明确最后一窗关闭退出的策略。有托盘时用 `"explicit"`，主窗关闭隐藏，由菜单调用 `Application.quit()`。`Application.on("reopen")` 负责再次启动或 Dock 恢复窗口。[桌面生命周期](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh-desktop.md#quitting)

自启、通知和 OS 全局快捷键在中性 profile 固定关闭。后续产品按[平台能力](#官方扩展与平台能力)接入和验收。移动状态栏使用 `statusBar.foreground: "auto"` 和 `capabilities.statusBar`。组合工程的移动/Web 构建副本移除 `window`、`application`、windows/application 权限、singleInstance 与模板恢复协议，保留产品自有配置。

## 定向测试

模板的开发、构建和测试脚本继承宿主全局 Cargo 配置，按实际构建工作目录核对有效的共享输出目录，并将核验后的 `CARGO_TARGET_DIR` 传给 NSH CLI 和生成的 Rust runner。NSH 0.10.1 的 runner 构建在缺少该环境变量时回退到应用的 `target/`，即使 Cargo 用户配置已有 `build.target-dir`。`npm run dev` 使用当前系统已选的 desktop 或 TUI。只有移动或 Web 时显式选择 `dev:ios`、`dev:android` 或 `dev:web`。iOS 模拟器可传 `npm run dev:ios -- --device <名称或UDID>`。`npm run nsh:check` 检查 Rust/TSX 类型，`npm run nsh:build` 编译资源与字节码。自动化诊断使用 `npm run --silent nsh:check -- --format json`，按 `code`、`file`、`line`、`column` 定位错误及未知样式类警告。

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

受管 iOS 入口用 `xcrun` 为 QuickJS bindgen 设置目标专属参数。模拟器使用 `iphonesimulator`。带 `--device`、`--sign`、`--profile` 的开发命令同时为设备目标准备 `iphoneos`，由 NSH 解析实际设备。打包时按所选目标使用对应 SDK。官方 Intel 分发只提供模拟器与 Mac Catalyst 运行时。显式设置的 bindgen 参数优先。[官方 iOS 组件](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/installation.md#components)

新建工程将中文名写入 `nsh.json.name`，英文名写入 `localizedNames.en`。iOS、macOS、Android 和 Linux 在系统展示名中使用相应语言，Windows 和 Web 沿用 `name`。包文件名仍按 `name` 派生。NSH 支持 SVG 和方形 PNG 图标，Harness 保留已选 PNG。[应用名称与图标](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/packaging.md#the-apps-name-in-other-languages)

初始化派生的应用 ID 供工程试用。产品明确发布身份后，在 `nsh.json` 登记受控的反向域名 ID、应用图标和渠道 build 编号。项目版本门禁同步 Cargo 和 `nsh.json` 的版本。关于页通过 `appInfo().version` 读取运行时版本。

源码与 headless 回归只证明各自范围。实际窗口、托盘、OS 事件、设备和签名按真实宿主分别取证。
