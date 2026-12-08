---
name: bifang-nsh-app-update
description: 根据已发布 NSH 宿主的更新协议和目标配置，实施并验收整包、商店和 OTA 更新。
---

# NSH 应用更新、整包与 OTA

从 Harness SOP 取得范围、授权、角色交接及证据要求。读取已发布版本的 Cargo pin、`nsh.json`、真实产物内的更新配置和实际调用的原生入口，复核 host runtime、native module、权限、分发渠道与版本/构建号。按项目锁定的发行版读取官方更新文档。下列 API 按现有模板所选发行版举例。 [Harness 应用更新与整包升级 SOP](https://github.com/BFTools3666/bifang-harness/blob/main/WORKFLOWS.md#应用更新与整包升级) · [NSH 更新 API](https://github.com/longbridge/nsh/blob/v0.8.1/website/modules/nsh-updater.md)

1. 对宿主、原生模块、运行时、权限或安装行为的变化，先确认本次 OTA 能在已分发宿主运行。按当前项目选择 `checkForUpdate` 的整包分支和 `checkForPackage` 的 OTA 分支。桌面 `canInstall` 为假时走项目的下载或外部安装入口，移动端核对现有商店链接、应用身份和升级用发行证书。NSH 旧宿主缺少所需整包协议时，保留旧端可用的 OTA，隐藏该端不支持的整包及强更门槛，提供目标用户可操作的安装入口及安装后恢复联机更新的版本。
2. 分开验证 NSH 清单公钥、OTA 根及发行证书、安装包平台签名和公证。按实际 `updater.publicKey` 和 `updater.packages.roots` 核对已发布宿主的信任锚，再用公开指纹确认签发材料。清单和 OTA 继续按已选原生协议验证。允许普通下载时，无平台签名的安装包仍可按项目配置上传或交给客户端下载，以签名状态展示实际核验结果。系统或商店要求签名的安装由所选分发路径处理，保持现有验签。
3. 对 `checkForUpdate` 的 `canInstall`、`shell` 与 `checkForPackage` 的 runtime/build 匹配分别验证。用已发布包执行真实查询，覆盖旧端未声明新增能力、兼容 OTA、无可用更新、错误配置、无效清单或制品及下载中断重试。用实际渠道记录请求和制品证据。`downloadUpdate`、`downloadPackage` 或服务端返回成功只证明对应环节，重启后用 `runningPackage`、`shellInfo` 或项目等价入口观察实际运行的内容。

构建 OTA 或管理密钥时读取 [OTA 打包与密钥管理](references/ota-packaging-and-keys.md)，以项目锁定的 CLI 和已发布宿主为准。整包构建与归档另见 [NSH 打包 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/SKILL.md)。
