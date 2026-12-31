# NSH 运行时、目标与生态

## NSH 0.12 开发标准

Harness 的模板和运行入口统一使用官方 NSH 0.12.0。根工作区声明 `nsh-core = { version = "=0.12.0" }`，CLI 返回 `nsh 0.12.0 (7b4d3a7)`。安装时以 `NSH_VERSION=v0.12.0` 固定官方发行版，用 `nsh component list` 核对所选目标运行时。上游声明 Rust 1.97，Harness 新项目声明 Rust 1.100.0 并使用宿主全局 Cargo 配置。 [机器版本策略](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs) · [正式发行](https://github.com/longbridge/nsh/releases/tag/v0.12.0) · [安装与组件](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/installation.md)

从 0.11 升级时，先查 [0.12.0 迁移清单](https://github.com/longbridge/nsh/releases/tag/v0.12.0#upgrading-from-011)。以下变化需要回归。原生行为随宿主重建生效，单发 TSX 和资源无法更新引擎。

- 工具链。团队一起升级 CLI，再检查 Git 来源 NSHM 在 `nsh.lock` 一次性改写的 `dir`。运行 `nsh check` 时使用官方 TypeScript 7.1.2。跨设备连接开发宿主时用 `nsh dev --server-only` 打印的完整地址，保留令牌，日志中隐藏令牌。
- 界面。按[控件与交互](nsh-gui.md)迁移文本菜单、富文本图片和装饰、受控输入及表格选择。移除只为标题栏留白增加的容器前，验证两侧窗控和拖动。复查百分比布局、滚动边框、Apple 平台行高以及跟随应用语言的方向。
- 模块。Rust 编辑器回调改读 `EditorChange.value`，通知点击结果改读 `.id` 和可选动作。检查新增结构字段、枚举分支和 `ScrollProp::SmoothWheel(Option<bool>)`。按[模块接入](tsx-and-nshm.md#模块接入)重新生成泛型类型。
- 数据。按[网络与存储](mixed-tsx-first.md#请求与身份分开处理)验证跨域重定向、读写权限和写盘失败。嵌入式应用在 macOS 和 iOS 与宿主分开保存 Cookie 和缓存，需要宿主会话时用 `import { host } from "nsh"`，通过 [host.call](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#host) 调用宿主允许的操作。
- 交付。用 `nsh.package` 复核运行时裁剪、预留功能和 iOS 图标。用 `nsh.app-update` 核对包身份、频道及手机上的安装切换。用[定向测试](testing.md)覆盖遮挡、焦点、请求跳转和独立数据目录。

0.12 的官方 NSH crates 互相依赖精确的同一版本。升级时同时核对所有直接依赖、NSHM 和生成的 runner。官方正式版 CLI 从 crates.io 构建时采用自身版本，版本要求不匹配时会在生成的工作区改写依赖，项目原清单保持不变。直接锁定 Git 提交的应用则沿用 Cargo 解析的源码，修订号不一致时 CLI 会告警。因此启动成功无法证明项目已升级。Harness 另行校验 CLI 修订号、项目清单和 Cargo 来源。crates.io 的 `nsh-core` 包内 `.cargo_vcs_info.json` 中 `git.sha1` 应为 `7b4d3a743925613d6b709ed111032741c7f49383`。[官方 CLI 的依赖解析](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-cli/src/rust_app/mod.rs#L42-L57)

官方 CLI 在 Git 来源下会给生成的 Cargo 工作区写入整套源码补丁。当前目标只解析部分包时，Cargo 会报告 `patch was not used in the crate graph`。新项目的官方 NSH 依赖统一从 crates.io 精确锁定到 `=0.12.0`。本地 NSHM 仍用路径接入，所需官方包由受管命令自动登记。

在成员目录运行 `npm run nsh:check -- -v`，再用官方 `nsh check <应用目录> -v` 和所选目标测试复核原始日志。对项目根和实际生成的 `.nsh/rust-describe`、`.nsh/rust` 分别运行 `cargo metadata --locked --format-version 1` 与 `cargo tree --locked -d`。确认每张依赖图只有一个来自 crates.io 的 `nsh-core`，锁文件没有未选用的 NSH `[[patch.unused]]`。若仍有警告，核对根清单、Cargo 配置中的来源覆盖和生成器的输入。保留完整日志，不改写生成文件、不屏蔽诊断、不为消除警告添加依赖。

维护 Harness、NSH 或 Rust 源码时，`pre-commit` 按三个仓库的暂存区自动选择检查范围，纯文档只验证检索和加载，其余改动从零回归。结果写入 Harness 源码仓的 `.git/bifang-nsh-check/verification/results.json`，用 `timingsMs.total` 和 `commands[].durationMs` 查看耗时。范围、缓存和报告字段见 [NSH 从零验证](https://github.com/BFTools3666/bifang-harness/blob/main/GUIDE.md#nsh-从零验证)。

开发和设计使用官方 `nsh` 和 `nsh-design-guides`。可用 `npx skills add longbridge/nsh@v0.12.0 --skill nsh --skill nsh-design-guides` 取得固定版。 [官方开发 Skill](https://github.com/longbridge/nsh/blob/v0.12.0/skills/nsh/SKILL.md) · [官方设计指南](https://github.com/longbridge/nsh/blob/v0.12.0/skills/nsh-design-guides/SKILL.md)

根 Cargo 声明 `interfaces = ["nsh"]`、`nsh-targets` 和具体 `target-platforms`。运行受管命令前，对齐项目的直接 NSH 依赖、Cargo 锁文件、nshm 锁和本机 CLI，再用所选目标验证构建与实际运行。 [NSH 兼容性合同](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/compatibility.md)

| 场景 | 0.12 项目核对项 |
| --- | --- |
| CLI 和模块 | `nsh upgrade stable` 跟随最新正式版并更新已安装组件。复现指定版本时用上面的固定标签，核对 `nsh --version`。`nsh update` 更新应用模块，未指定模块名时也可能改写应用的 NSH 依赖和锁文件。受管工程用 `npm run nsh:update -- <包名>` 更新指定模块，复查根声明及 `nsh.lock`、`Cargo.lock`。 |
| 离线构建 | 在应用目录用 `nsh vendor` 准备 `.nsh/vendor`。依赖或版本变化后重新准备。在工具链、目标组件、类型检查器和已安装 NSHM 就绪后用 `nsh build --offline` 验证。 |
| Rust 依赖 | 用 `cargo tree -d` 和 `cargo metadata --format-version 1` 核对解析结果。CLI 会拒绝链接两份 `nsh-core` 的构建。同版本也要检查 Git、路径和 registry 是否混用。 |
| 响应式状态 | 允许用户临时覆盖的派生值用 `linkedSignal`。依赖变化会重置覆盖值。`computed(async …)` 只追踪首次 `await` 前的读取，返回带 `loading` 和 `error` 的资源。普通函数返回 Promise 时仍按同步 `computed` 处理。`<Loading fallback={…}>` 负责子树内创建的资源首载，刷新和错误由页面处理。 |
| 本地化 | `npm run nsh:check` 从 `locales/` 生成 `.nsh/types/nsh/translations.d.ts`，校验翻译键和占位符。使用 `Intl.ListFormat`、`Intl.RelativeTimeFormat` 格式化列表和相对时间。 |
| 测试 | 用 `npm run nsh:check` 和 `npm run nsh:build` 检查类型、导入与目标依赖，用 `npm run nsh:test -- --test <文件>` 运行定向测试。配置 headless TSX 覆盖率时，在经过同一 Cargo 目录校验的项目入口中使用官方 CLI 的 `--coverage`。需要控制动画时按[定向测试](testing.md)选用官方手动时钟。按真实目标验证焦点、退出和交互。 |

升级 Mixed 工程的框架时，同步更新 CLI 与根 `[workspace.dependencies]` 的精确发行版本，成员继承根声明并保留所需 features。按项目锁策略更新并复核依赖图，再通过受管命令重新生成 `.nsh/types`、资源和字节码。QuickJS 采用 `quickjs-jit` 0.15.5，内存耗尽和引擎内部错误无法由 JS `catch` 恢复。用当前宿主重新构建和回归。

Rust 组件或 effect 的 `cleanup` 执行时仍可读取其创建的信号与计算值。清理时写入这些信号不会再触发 `computed` 或其他订阅者，需执行的释放操作直接在回调内完成。

[响应式与加载边界](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/reactivity.md) · [0.12 CLI](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/cli.md) · [0.12 测试](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/testing-and-trace.md) · [本地化 API](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-i18n.md)

## Mixed 与官方扩展

模板目标使用 TSX UI 与原生宿主模块 `<project-id>_nsh`（按需搭配 `ext/` 本地 NSHM；仅在跨程序复用时提取共享 Rust Core 到 `framework/`）。`<project-id>_nsh/nsh.json` 的 `rust: "."` 指向自身 Cargo 清单，`App.tsx` 为 Mixed 模式入口，应用 crate 只直接依赖 `nsh-core` 及显式引入的本地/共享库。官方 runner 提供 `nsh/base`、其他运行时模块及所需平台宿主。[官方 Mixed 指南](https://github.com/longbridge/nsh/blob/v0.12.0/skills/nsh/references/mixed.md)

新项目按 [TSX 与 NSHM 开发标准](tsx-and-nshm.md) 确定原生边界，用其中的 `nsh:add`、`nsh:update`、`nsh:remove` 接入和维护本地 NSHM。复核模块锁、注册名与所选目标的链接结果。 [nshm](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/nshm.md)

运行时按需加载的签名扩展包走 `nsh/extensions`。宿主声明 `extensions.api` 和 `extensions.roots`，准备好应用 API 后调用 `Extensions.activate(api)`，逐个处理激活结果。扩展与宿主共享 VM、权限和存储，只加载可信代码，存储键按扩展 ID 区分。扩展自身不能附带新的 Rust 代码。开发时可向 `npm run dev:desktop -- --extension <扩展目录>` 传入扩展。签发与更新见 [NSH 应用更新](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/SKILL.md#签名扩展包)。[官方扩展包指南](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/extensions.md)

官方扩展、系统链接、通知、快捷键等功能的权限和目标验收见 [NSH 官方扩展与平台能力](platform-capabilities.md)。选择器、诊断输出与原生验证见 [NSH 定向测试](testing.md)。

## 目标与宿主

在项目根使用已生成的开发及测试脚本。制品通过 Harness 打包表单选择目标并构建。

| `nsh-targets` | `target-platforms` | 开发与交付 |
| --- | --- | --- |
| desktop | Windows、macOS、Linux | `npm run dev:desktop`。在对应系统构建所选桌面制品。 |
| mobile | Android、iOS | `npm run dev:android` 或 `npm run dev:ios`。制品包括 APK/AAB、模拟器或设备 app，IPA 另需明确签名身份和描述文件。 |
| web | Web | `npm run dev:web`。打包生成完整静态站点。 |
| tui | Windows、macOS、Linux 终端 | `npm run dev:tui`。用 `npm run nsh:test:tui -- --test <文件>` 验证精确测试文件，Harness 表单记录运行验证，终端分发包走项目已登记入口。 |

用 `platform.idiom === "terminal"` 区分终端。TUI 使用共享 core、键盘焦点和 Cell 布局，`platform.os` 仍表示宿主系统。[TUI 指南](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/tui.md)

随附的 Linux 运行时要求 glibc 2.39 和 GTK 4.14 或更高版本。Mixed 桌面宿主构建使用 GTK 4 和 Graphene 开发库、Clang 与 libclang。启用 WebView 时还需 WebKitGTK 6.0。Debian 13 的开发包包含 `libgtk-4-dev`、`libclang-dev`，WebView 再加 `libwebkitgtk-6.0-dev`。定位构建失败时用 `pkg-config` 核对对应的 `gtk4`、`graphene-gobject-1.0` 与 `webkitgtk-6.0`。[Linux 前置条件](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/installation.md#platform-tools)

官方 CLI 根据 `Sound`、`AudioPlayer`、`Video` 的实际使用启用媒体支持。Linux 声音后端在运行时动态加载 GStreamer，启用媒体时按组件核对运行库。Windows 由官方 runner 按需启用 Media Foundation。Linux 打包前核对由展示名派生的可执行文件名，避开包内的 `nsh/` 资源目录名。[Linux Cargo features](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-platform-linux/Cargo.toml) · [发布 runner](https://github.com/longbridge/nsh/blob/v0.12.0/skills/nsh/references/tooling.md#packaging)

## 官方能力优先

| 模板职责 | 官方实现与边界 |
| --- | --- |
| 语义控件与 `ui` 层 | `ui.tsx` 包装 `nsh/base` 的 Button、RadioGroup（`axis="horizontal"`）/Radio、Collapsible，统一原生 `transition`、`active:scale-[0.97]`、`focus-visible:`、`selected:`/`checked:`，保留焦点、键盘与可访问语义。 |
| 主题与样式 | `theme.json`（shadcn `cssVars` 格式，含 `radius` 与 `light`/`dark` 语义色板）由 `nsh.json` `"theme"` 加载；组件使用原生 Tailwind 语义类，零 JS 色板重算。`tokens.ts` 仅保留响应式断点与动态尺寸常数。 |
| 控制流与安全区 | `<If when={...} else={...}>` 与 `<Each of={...} key={...}>` 避免重建丢状态；移动安全区优先用原生 CSS `env(safe-area-inset-*)`，动态几何计算时再用 `safeArea()`。 |
| 语言与格式化 | `locales/zh.json`、`locales/en.json` 提供离线文案和官方翻译类型。`t` 查找与回退，`setLocale` 同步当前 surface 的语言和 Intl。NSH Storage 持久化选择，各窗口订阅共享偏好。 |
| 异步状态 | 仅在需要读取异步原生或远端数据源时用 `resource(...)` 管理 loading/value/error、owner 释放与过期结果，不手工维护 Promise 的存活标记；纯端内初始化提示直接由 TSX 渲染。 |
| 主题偏好与动效 | 用 `setColorScheme` 设置外观，等待 Storage 写入并显示失败。折叠侧栏前调用 `LayoutAnimation.configureNext`，框架按系统的减少动态效果设置跳过普通布局动画。页面临时状态由 TSX signal 持有，不移入业务 core。 |
| 桌面能力探测与窗口 | `nsh/desktop` 的 `isAvailable` 探测桌面原生能力，`Window`、`WindowRef`、`Menu`、`Application` 管理多窗口与菜单；声明 `capabilities.application` 与受限的 windows 权限。 |
| 托盘、单实例、链接 | 选中才使用 Tray、singleInstance、schemes 与 UrlScheme；深链接只接受固定恢复 URL，并恢复聚焦。 |
| 移动导航 | 当前主题底栏基于 `ui.tsx` 的语义 Button 与原生 `env(safe-area-inset-*)`；产品要求系统导航时用 `nsh/mobile` TabBar，验证安全区和选中态。 |
| 在线更新 | 按项目已选协议加载 [NSH 应用更新 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/SKILL.md)。离线更新日志继续用随包资源。 |

隐式主窗口关闭时会退出应用，各 `<Window>` 场景独立管理。模板无托盘时用 `application.quitMode: "lastWindowClosed"` 明确最后一窗关闭退出的策略。有托盘时用 `"explicit"`，主窗关闭隐藏，由菜单调用 `Application.quit()`。`Application.on("reopen")` 负责再次启动或 Dock 恢复窗口。[桌面生命周期](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-desktop.md#quitting)

自启、通知和 OS 全局快捷键在中性 profile 固定关闭。后续产品按[平台能力](platform-capabilities.md)接入和验收。移动状态栏使用 `statusBar.foreground: "auto"` 和 `capabilities.statusBar`。组合工程的移动/Web 构建副本移除 `window`、`application`、windows/application 权限、singleInstance 与模板恢复协议，保留产品自有配置。

## 初始化身份与 iOS 头文件

官方 CLI 在 iOS 交叉编译时清除宿主 macOS 的 `SDKROOT`。受管 iOS 入口另用 `xcrun` 为 QuickJS bindgen 设置目标专属参数。模拟器使用 `iphonesimulator`。带 `--device`、`--sign`、`--profile` 的开发命令同时为设备目标准备 `iphoneos`，由 NSH 解析实际设备。打包时按所选目标使用对应 SDK。官方 Intel 分发只提供模拟器与 Mac Catalyst 运行时。显式设置的 bindgen 参数优先。[官方 iOS 组件](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/installation.md#components)

新建工程将中文名写入 `nsh.json.name`，英文名写入 `localizedNames.en`。iOS、macOS、Android 和 Linux 在系统展示名中使用相应语言，Windows 和 Web 沿用 `name`。包文件名仍按 `name` 派生。NSH 支持 SVG 和方形 PNG 图标，Harness 保留已选 PNG。若共享图标有透明像素，为真机指定不透明的 `icon.ios`，由官方打包器检查。[应用名称与图标](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/packaging.md#the-apps-name-in-other-languages)

初始化派生的应用 ID 供工程试用。产品明确发布身份后，在 `nsh.json` 登记受控的反向域名 ID、应用图标和渠道 build 编号。项目版本门禁同步 Cargo 和 `nsh.json` 的版本。关于页通过 `appInfo().version` 读取运行时版本。

源码与 headless 回归只证明各自范围。实际窗口、托盘、OS 事件、设备和签名按真实宿主分别取证。
