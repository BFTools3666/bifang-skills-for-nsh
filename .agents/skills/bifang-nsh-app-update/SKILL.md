---
name: bifang-nsh-app-update
description: 为 NSH 应用制定首发整包、普通升级、强更、按需下载签名 OTA、增量校验和扩展激活的交付与验收标准。
---

# NSH 应用更新、整包与 OTA

启用更新时先按 [Harness 应用更新与整包升级 SOP](https://github.com/BFTools3666/bifang-harness/blob/main/WORKFLOWS.md#应用更新与整包升级) 约定分发范围、强制策略、验收证据和授权。[NSH 更新 API](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-updater.md)

## 首发整包

1. 从 Cargo pin、`nsh.json`、`nsh.lock` 和最终制品确认应用 ID、渠道、平台、实际 ABI、版本、构建号、运行时、已链接的原生模块和权限。设备外观或布局不能证明 ABI。逐目标确认可用的安装、商店或外部更新入口。
2. 选用签名 OTA 时，把更新源、清单公钥 `updater.publicKey` 和包信任根 `updater.packages.roots` 纳入宿主配置。用公开指纹核对成品、签发端和服务端。清单、OTA 发行证书与平台签名分别核验。独立整包的平台签名、公证和回执遵循通用 SOP 与分发要求。
3. 在安装态用 `shellInfo()` 读取宿主版本、构建号、NSH 运行时及包支持状态。用 `runningPackage()` 确认实际运行的 OTA，返回 `null` 表示运行内置内容。另记已暂存构建。嵌入宿主从应用外加载的 bundle 不能使用 `nsh/updater`，检查返回 `null`。用目标制品演练安装中断和写入失败。重启后确认已安装包仍可用，再重试并核对实际生效版本。macOS 整包重启后确认 Dock 只保留一个应用图标。[官方 OTA 指南](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/ota-updates.md)

## 交付选择

先按 [Mixed 项目 TSX 优先开发](../desktop-add-nsh-adapter/references/mixed-tsx-first.md) 核对端内业务逻辑，再按当前宿主标准核对签名包所需的运行时、原生模块、组件和权限。超出当前宿主合同的变更通过整包交付，不做历史兼容。

| 变更 | 交付与检查 |
| --- | --- |
| 只改 TSX、TSX NSHM 或随包资源 | 核对依赖和权限后，用 `checkForPackage` 检查签名 OTA。构建号须高于宿主内置构建和当前运行构建，已暂存的相同制品不重复下载。 |
| Rust NSHM、其他原生代码、运行时、宿主权限、信任锚或安装机制变化 | 构建整包，用 `checkForUpdate` 检查更新。替换 OTA 的整包内置构建号应高于要取代的包。新原生能力先随整包交付，再投放依赖它的 OTA。 |

整包迁移应用 ID 时，在新应用的 `nsh.json` 中用 `updater.replaces` 列出原 ID，交给 `nsh update-manifest` 写入清单。原 ID 的应用可以接受这份整包清单，不能运行新 ID 的 OTA。按渠道发布整包时，在 `updater.channels` 声明来源。`nsh update-manifest --channel beta` 生成的清单只对同名渠道生效，客户端用 `checkForUpdate({ channel: "beta" })` 检查。省略 `--channel` 的清单不限制渠道。分别验证 ID 不匹配和渠道不匹配时的拒绝路径。[清单校验](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/app-updates.md#what-is-checked) · [OTA 的应用身份](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-updater/src/lib.rs#L582-L603)

TSX 负责请求时机、进度、更新说明和交互。下载前复核候选的身份、版本和构建号，再交给 `nsh/updater` 验签、暂存和安装。OTA 下载成功只记暂存。用户确认后可调用 `restartToPackage()`，桌面重启应用，iOS 和 Android 在原进程内重新加载。也可等下次冷启动。切换后用 `runningPackage()` 核对实际构建，覆盖试运行失败回退、撤回和中断重试。

- [按需下载、宿主版本门槛与暂存撤回](references/ota-scheduling.md) 说明如何串行复查同一候选，区分原生宿主、运行包和暂存包，避免旧操作影响替换后的候选。
- [增量基线与补丁校验](references/ota-delta.md) 说明如何复用待生效包，分别核对传输文件与还原结果，区分失败回退和取消。

按 `canInstall` 选择整包安装路径。桌面需可写安装位置。Android 直发 APK 在应用声明 `REQUEST_INSTALL_PACKAGES` 且清单提供匹配 ABI 和 `sha256` 的 APK 时，可用 `downloadUpdate` 和 `installAndRestart` 交给系统安装器，复核签名连续性、授权、取消和重试。`installOnQuit` 仅供桌面使用。iOS、Android 商店 AAB 及 `--link` 条目按 `url` 打开已核准的外部入口。若项目提供独立安装桥，显式声明其能力，按接收端上限计算编码后的传输大小，验证完整长度、摘要、应用身份与签名，再交给系统。测试授权返回、取消和重试，系统确认后复查实际版本。[平台更新能力](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/app-updates.md#use-it)

普通桌面整包更新可直接用 `promptForUpdate()` 展示版本、说明和进度，无需为提示窗增加 `capabilities.windows`。自定义交互时用 `downloadUpdate(onProgress, { signal })`。主动取消会以 `AbortError` 结束并清除残片，下次从头下载。网络中断保留可续传残片。启用退出时安装的项目应验证暂存刷新失败后仍可安装原暂存版本。 [提示窗口](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-updater.md#promptforupdate) · [下载与取消](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-updater.md#downloadupdate) · [暂存刷新](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-core/src/runtime/updater.rs#L2917-L2925)

清单使用 `//主机/路径` 时，下载地址沿用清单的协议。核对解析后的协议、主机和端口。项目显式允许 HTTP 更新源时，验证跨源的明文 HTTP 下载会被拒绝。[地址解析](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-updater/src/lib.rs#L1183-L1201) · [同源检查](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/app-updates.md#a-feed-chosen-at-run-time)

## 按宿主能力筛选 OTA

自建分发服务从已验签包提取最低运行时 `minRuntime`、Rust NSHM 依赖 `requires` 和运行时组件 `parts`，生成清单时保持一致。按每次请求的真实 `HostProfile` 判断，另外核对应用自有原生接口与权限。无法证明满足要求时不下发该 OTA。即使版本号相同，不同目标也可能链接不同模块。可以按制品摘要缓存已核实的依赖，禁止跨宿主复用筛选结果。

`checkForPackage` 会检查构建号和宿主能力。返回 `null` 时，对照当前构建和包头要求排查。分别测试同一包在满足要求、缺少模块、模块版本不符和缺少运行时组件时的结果。

Rust 入口 `nsh_updater::Config::check_package`、`check_extension`、`nsh_engine::verify_package` 和 `load_package` 使用 `&HostProfile`。优先读取平台的 `host_profile()`，单独调用 `HostProfile::new(runtime)` 得到的模块和组件集合为空。服务端可用 `profile.check(&entry.requirements())` 筛选清单，客户端仍按自己的真实能力校验。构造签名包内容用 `nsh_package::Contents::new(app, code)` 和构建方法。[原生能力检查](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/signed-packages.md#native-code-a-package-needs)

## 签名扩展包

独立交付的附加功能可用 `nsh/extensions`，与宿主程序一起运行。宿主在 `nsh.json` 中声明 `extensions.api` 和 `extensions.roots`。扩展 API 的主版本必须一致，宿主次版本须满足扩展最低要求。扩展与宿主共享 VM、权限和存储，只接入受信任的代码。启用前核对扩展 ID、宿主 ID、接口类型和签名根。应用 OTA 使用自己的 `updater.packages.roots`。

纯 TSX 网站可把扩展包放在 `nsh.json` 旁的 `extensions/`。`nsh package --target web` 构建时验签，发布每个扩展的最新构建。网页用 `Extensions.list()` 列举、`Extensions.activate(api)` 激活，增删或更新需重新构建部署。以下运行时安装和回退仅适用于原生应用。[随应用交付扩展](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/extensions.md#ship-it-with-the-app)

扩展通过 `nsh publish --extension --host <应用ID> --api <主版本.次版本>` 和项目签发入口生成单独的 `.nshpkg`，在扩展目录绑定自己的清单和递增构建号。按运行时选择更新源时设 `extensions.source` 为 `"runtime"`，以 `updater.publicKey` 验证清单。用 `checkForExtension(id, { url })` 检查，有更新才调用 `downloadExtension(available)`。只下载时在下次启动调用 `Extensions.activate(api)`。需要立即生效时，宿主先用 `Extensions.activate(api)` 提供 API，再调用 `Extensions.install(id)` 激活已下载扩展，或用 `Extensions.install(bytes)` 安装已签名的包，检查 `result.ok`。扩展的 `activate` 返回清理函数，在升级或 `Extensions.uninstall(id)` 时释放注册项、订阅和定时器。按[签名扩展按需安装与激活恢复](references/extension-activation.md)处理调用拒绝和失败结果，复核旧实例是否恢复、卸载后是否保留防回滚记录。[扩展包](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/extensions.md) · [扩展更新](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-updater.md#extensions)

构建 OTA 或管理密钥时读取 [OTA 打包与密钥管理](references/ota-packaging-and-keys.md)，使用项目锁定的 CLI 和目标整包。整包构建与归档另见 [NSH 打包 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/SKILL.md)。
