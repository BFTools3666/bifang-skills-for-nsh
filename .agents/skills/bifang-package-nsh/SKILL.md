---
name: bifang-package-nsh
description: 在已确认的 NSH 宿主针对桌面、移动或 Web 构建本地包并复核产物。
---

# NSH 目标打包

从 Harness 的 `form package` 确认本轮打包配置，按 [NSH 打包指引表单](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/references/package-form.json) 核对目标专属要求。复用匹配 Cargo pin 的 NSH CLI、项目入口及目标 SDK；接入后端时，各阶段服务地址按 [表单 Skill](https://github.com/BFTools3666/bifang-harness/blob/main/.agents/skills/bifang-workflow-forms/SKILL.md) 的 Workspace 共用规则确定，并核对 `backend.config.json` 与 `nsh.json` 网络权限一致。完成直接相关的测试，按 [随附工具指南的 Packaging 小节](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/assets/vendor/nsh/references/tooling.md#packaging) 核对具体参数。

## 原生桌面

`nsh.package` 支持通过 `ship` 调用项目启用的 `macos`、`windows` 和 `linux` desktop 目标，构建宿主与目标一致。beta 输出到 `release/nsh-beta-<版本>-<目标>`，正式发布使用 `release/nsh-<版本>-<目标>`。从 `route.output` 收集本轮产物，选中的 E2E 可从 `BIFANG_ARTIFACTS` 读取该目录。按发布目标复核应用包、ZIP 或 tar.gz 的版本、架构、启动和渠道要求。

## 项目打包入口

Android、iOS 和 Web 按项目选项与随附工具指南执行。受管 Mixed 工程在项目根运行以下包装器，由它解析应用成员、Cargo 全局 target 和 NSH CLI。

```text
node .harness/bifang/skills/desktop-add-nsh-adapter/assets/runtime/check_nsh_toolchain.mjs -- package --target <目标> --app-version <版本> --out <绝对输出目录>
```

- Android 使用 `android` 并匹配表单确认的 ABI、构建用途和签名，核对实际安装包及目标设备验证。
- iOS 使用 `ios-simulator` 或 `ios`，按项目指定的 SDK、签名和描述文件执行，记录实际设备或模拟器证据。
- Web 使用 `web`，收集完整静态站点目录并检查入口和资源加载。
- TUI 按 [终端 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-tui/SKILL.md) 运行验收。需要终端制品时复用项目已经接入的交付入口。

已有项目可沿用原来位于 `.agents/skills/desktop-add-nsh-adapter/scripts/` 的运行时包装器。手动打包桌面时，可将本机桌面目标放在 `--` 前校验宿主。桌面与移动或 Web 共存时，按项目契约隔离桌面窗口、权限和 URL Scheme，再复核实际包内配置。
