---
name: bifang-nsh-app-update
description: 根据已发布 NSH 宿主的更新协议和目标配置，实施并验收整包、商店和 OTA 更新。
---

# NSH 应用更新、整包与 OTA

从 Harness SOP 取得范围、授权、角色交接及证据要求。读取已发布版本的 Cargo pin、`nsh.json`、真实产物内的更新配置和实际调用的原生入口，确认实际 NSH 运行时、原生模块、权限、分发渠道、版本和构建号。当前受管模板使用 NSH 0.10.1，维护已发布宿主时按宿主版本查阅 API。 [Harness 应用更新与整包升级 SOP](https://github.com/BFTools3666/bifang-harness/blob/main/WORKFLOWS.md#应用更新与整包升级) · [NSH 0.10 更新 API](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh-updater.md)

1. 修改宿主、原生模块、运行时、权限或安装行为时，用 `checkForUpdate` 检查整包。只修改与已分发宿主兼容的 TSX 和随包资源时，可用 `checkForPackage` 检查 OTA。桌面 `canInstall` 为假时走项目的下载或外部安装入口，移动端核对商店链接、应用身份和升级用发行证书。
2. 分开验证 NSH 清单公钥、OTA 根及发行证书、安装包平台签名和公证。按实际 `updater.publicKey` 和 `updater.packages.roots` 核对已发布宿主的信任锚，再用公开指纹确认签发材料。清单和 OTA 继续按已选原生协议验证。允许普通下载时，无平台签名的安装包仍可按项目配置上传或交给客户端下载，以签名状态展示实际核验结果。系统或商店要求签名的安装由所选分发路径处理，保持现有验签。
3. 对 `checkForUpdate` 的 `canInstall`、`shell` 与 `checkForPackage` 的构建号和宿主能力匹配分别验证。用已发布包执行真实查询，覆盖可激活的 OTA、运行时或构建号不符、无可用更新、错误配置、无效清单或制品及下载中断重试。用实际渠道记录请求和制品证据。下载完成后，重启并用 `runningPackage`、`shellInfo` 或项目等价入口观察实际运行的内容。

NSH 0.10 的桌面内置 `promptForUpdate` 由框架显示，无需为提示窗增加 `capabilities.windows`。自定义整包进度可调用 `downloadUpdate(onProgress, { signal })`。主动取消会以 `AbortError` 结束并清除残片，下次从头下载。网络中断保留可续传残片。OTA 的 `downloadPackage` 仍只接收进度回调。启用整包退出时安装的项目应覆盖暂存刷新失败后按原暂存版本安装的场景。 [提示窗口](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh-updater.md#promptforupdate) · [下载与取消](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh-updater.md#downloadupdate) · [暂存刷新](https://github.com/longbridge/nsh/pull/4049)

0.10.1 修正了更新清单中相对地址的解析。使用 `//主机/路径` 时，下载地址沿用清单的协议。升级后核对最终的协议、主机和端口。项目显式允许 HTTP 更新源时，验证跨源的明文 HTTP 下载会被拒绝。[地址解析](https://github.com/longbridge/nsh/blob/v0.10.1/crates/nsh-updater/src/lib.rs#L1046) · [同源检查](https://github.com/longbridge/nsh/blob/v0.10.1/crates/nsh-updater/src/lib.rs#L665)

## 宿主兼容性

`checkForPackage` 同时检查更新构建号、最低运行时、Rust nshm 和运行时组件。缺少必需模块时可以返回 `null`。排查时将包头和清单的 `minRuntime`、`requires`、`parts` 与已发布宿主的实际能力逐项比较。原生验收同时检查下载后的包和启动结果。

Rust 入口 `nsh_updater::Config::check_package`、`check_extension`、`nsh_engine::verify_package` 和 `load_package` 使用 `&HostProfile`。优先读取平台的 `host_profile()`，单独调用 `HostProfile::new(runtime)` 得到的模块和组件集合为空。服务端可用 `profile.check(&entry.requirements())` 筛选清单，客户端仍按自己的真实能力校验。构造签名包内容用 `nsh_package::Contents::new(app, code)` 和构建方法。[原生能力检查](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/signed-packages.md#native-code-a-package-needs)

## 签名扩展包

独立交付的附加功能可用 `nsh/extensions`，与宿主程序一起运行。宿主在 `nsh.json` 中声明 `extensions.api` 和 `extensions.roots`。扩展 API 的主版本必须一致，宿主次版本须满足扩展最低要求。扩展与宿主共享 VM、权限和存储，只接入受信任的代码。启用前核对扩展 ID、宿主 ID、接口类型和签名根。应用 OTA 使用自己的 `updater.packages.roots`。

扩展通过 `nsh publish --extension --host <应用ID> --api <主版本.次版本>` 和项目签发入口生成单独的 `.nshpkg`，在扩展目录绑定自己的清单和递增构建号。按运行时选择更新源时设 `extensions.source` 为 `"runtime"`，以 `updater.publicKey` 验证清单。用 `checkForExtension(id, { url })` 检查，有更新才调用 `downloadExtension(available)`。下次启动后由宿主执行 `Extensions.activate(api)`，通过 `Extensions.list()` 核对激活、版本不兼容和失败回退。扩展无法热卸载。[扩展包](https://github.com/longbridge/nsh/blob/v0.10.1/website/docs/extensions.md) · [扩展更新](https://github.com/longbridge/nsh/blob/v0.10.1/website/modules/nsh-updater.md#extensions)

构建 OTA 或管理密钥时读取 [OTA 打包与密钥管理](references/ota-packaging-and-keys.md)，以项目锁定的 CLI 和已发布宿主为准。整包构建与归档另见 [NSH 打包 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/SKILL.md)。
