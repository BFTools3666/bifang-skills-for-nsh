---
name: bifang-package-nsh
description: 在已确认的 NSH 宿主针对桌面、移动或 Web 构建本地包并复核产物。
---

# NSH 目标打包

从 Harness 的 `form package` 确认本轮打包配置，按 [NSH 打包指引表单](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/references/package-form.json) 核对目标专属要求。复用匹配 Cargo pin 的 NSH CLI、项目入口及目标 SDK；接入后端时，各阶段服务地址按 [表单 Skill](https://github.com/BFTools3666/bifang-harness/blob/main/.agents/skills/bifang-workflow-forms/SKILL.md) 的 Workspace 共用规则确定，并核对 `backend.config.json` 与 `nsh.json` 网络权限一致。完成直接相关的测试，按 [随附工具指南的 Packaging 小节](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/assets/vendor/nsh/references/tooling.md#packaging) 核对具体参数。

## 从发布标签构建

多成员 Workspace 直接沿用用户指定的成员；范围未定时从 Workspace 根用 `form package` 展示已登记成员供多选。接续源码发布时沿用本批已经回答的门禁，逐成员核对目标、工具链和产物。表单未列出目标的成员，查看该成员发布说明里的项目打包命令。

对发布候选，解析所选成员的标签到完整提交，使用该提交的文件树。先从该版本的 Workspace 登记、Cargo 清单和项目构建脚本确定输入。完整检出或暂存指定路径时，保持成员与外部 Cargo `path` 依赖的相对位置，一并恢复用到的共享资源、资源生成脚本、Workspace Cargo 配置及受管状态。集中布局的状态位于 `.harness/projects/<成员 ID>/`，旧标签可使用成员目录的 `.harness/`。构建脚本若比较历史标签，还需保留它读取的标签与提交历史。在还原目录运行 `cargo metadata --format-version 1`，核对应用及本地依赖的 `manifest_path`，再从该目录运行项目构建入口。锁文件按项目既有策略处理。

## 原生桌面

`nsh.package` 支持通过 `ship` 调用项目启用的 `macos`、`windows` 和 `linux` desktop 目标，构建宿主与目标一致。从 `route.output` 收集实际产物。使用集中受管入口时，输出在 Workspace 的 `release/<成员 ID>/` 下；使用独立或旧成员入口时，输出在项目的 `release/` 下。beta 子目录名为 `nsh-beta-<版本>-<目标>`，正式发布为 `nsh-<版本>-<目标>`。已启用的 E2E 可从 `BIFANG_ARTIFACTS` 读取该目录。按发布目标复核应用包、ZIP 或 tar.gz 的版本、架构、启动和渠道要求。

## 项目打包入口

Android、iOS 和 Web 按成员的项目构建脚本执行，以保留其宿主代码、资源准备和签名步骤。直接使用受管包装器时，在成员根运行以下命令。用该版本实际安装的 `check_nsh_toolchain.mjs` 替换占位符，可从项目脚本取得其路径。包装器会从 Cargo 元数据定位应用并使用已配置的 Cargo target 和 NSH CLI。

```text
node <受管包装器路径> -- package --target <目标> --app-version <版本> --out <绝对输出目录>
```

- Android 使用 `android` 并按所选设备确认 ABI。签名材料由本机或 CI 在签名步骤提供，口令经项目支持的凭据入口传递。对最终 APK 核对应用 ID、版本码、包内原生库 ABI 和签名证书指纹，计算最终文件的 SHA-256。升级包还要核对既有安装所用的签名身份或受支持的轮换配置。
- iOS 使用 `ios-simulator` 或 `ios`，按项目指定的 SDK、签名和描述文件执行，记录实际设备或模拟器证据。
- Web 使用 `web`，收集完整静态站点目录并检查入口和资源加载。
- TUI 按 [终端 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-tui/SKILL.md) 运行验收。需要终端制品时复用项目已经接入的交付入口。

将制品摘要、发布提交、目标和实际核验结果记入交付记录。设备 E2E 启用时，把安装、启动及所选场景的实际观察与同一制品摘要和设备关联；尚未执行时记为待验，用户选择跳过时记为跳过并保留已确认的原因与剩余风险。

已有项目可沿用原来位于 `.agents/skills/desktop-add-nsh-adapter/scripts/` 的运行时包装器。手动打包桌面时，可将本机桌面目标放在 `--` 前校验宿主。桌面与移动或 Web 共存时，按项目契约隔离桌面窗口、权限和 URL Scheme，再复核实际包内配置。
