---
name: bifang-nsh-app-update
description: 根据已发布 NSH 宿主的更新协议和目标配置，实施并验收整包、商店和 OTA 更新。
---

# NSH 应用更新、整包与 OTA

从 Harness SOP 取得范围、授权、角色交接及证据要求。读取已发布版本的 Cargo pin、`nsh.json`、真实产物内的更新配置和实际调用的原生入口，确认实际 NSH 运行时、原生模块、权限、分发渠道、版本和构建号。当前受管模板使用 NSH 0.9.0，维护已发布宿主时按宿主版本查阅 API。 [Harness 应用更新与整包升级 SOP](https://github.com/BFTools3666/bifang-harness/blob/main/WORKFLOWS.md#应用更新与整包升级) · [NSH 0.9 更新 API](https://github.com/longbridge/nsh/blob/v0.9.0/website/modules/nsh-updater.md)

1. 修改宿主、原生模块、运行时、权限或安装行为时，用 `checkForUpdate` 检查整包。只修改与已分发宿主兼容的 TSX 和随包资源时，可用 `checkForPackage` 检查 OTA。桌面 `canInstall` 为假时走项目的下载或外部安装入口，移动端核对商店链接、应用身份和升级用发行证书。
2. 分开验证 NSH 清单公钥、OTA 根及发行证书、安装包平台签名和公证。按实际 `updater.publicKey` 和 `updater.packages.roots` 核对已发布宿主的信任锚，再用公开指纹确认签发材料。清单和 OTA 继续按已选原生协议验证。允许普通下载时，无平台签名的安装包仍可按项目配置上传或交给客户端下载，以签名状态展示实际核验结果。系统或商店要求签名的安装由所选分发路径处理，保持现有验签。
3. 对 `checkForUpdate` 的 `canInstall`、`shell` 与 `checkForPackage` 的 runtime/build 匹配分别验证。用已发布包执行真实查询，覆盖可激活的 OTA、运行时或构建号不符、无可用更新、错误配置、无效清单或制品及下载中断重试。用实际渠道记录请求和制品证据。下载完成后，重启并用 `runningPackage`、`shellInfo` 或项目等价入口观察实际运行的内容。

NSH 0.9 的桌面内置 `promptForUpdate` 由框架显示，无需为提示窗增加 `capabilities.windows`。自定义整包进度可调用 `downloadUpdate(onProgress, { signal })`。主动取消会以 `AbortError` 结束并清除残片，下次从头下载。网络中断保留可续传残片。OTA 的 `downloadPackage` 仍只接收进度回调。启用整包退出时安装的项目应覆盖暂存刷新失败后按原暂存版本安装的场景。 [提示窗口](https://github.com/longbridge/nsh/blob/v0.9.0/website/modules/nsh-updater.md#promptforupdate) · [下载与取消](https://github.com/longbridge/nsh/blob/v0.9.0/website/modules/nsh-updater.md#downloadupdate) · [暂存刷新](https://github.com/longbridge/nsh/pull/4049)

构建 OTA 或管理密钥时读取 [OTA 打包与密钥管理](references/ota-packaging-and-keys.md)，以项目锁定的 CLI 和已发布宿主为准。整包构建与归档另见 [NSH 打包 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/SKILL.md)。
