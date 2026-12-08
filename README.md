# bifang-skills-for-nsh

应用更新、整包升级与 OTA 使用随适配器安装的 [`nsh.app-update`](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/SKILL.md)。签名 OTA 的构建、验签和轮换见 [OTA 打包与密钥管理](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/references/ota-packaging-and-keys.md)。

NSH Mixed 适配器、desktop/mobile/web/tui 与桌面扩展能力。通过 [Harness 能力地图](https://github.com/BFTools3666/bifang-harness/blob/main/CAPABILITIES.md) 选择目标和附加项。[适配器 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/SKILL.md) 提供接线工具、输入结构和验证入口。

受管模板使用正式 NSH 0.8.1，CLI 与 Cargo 提交按同一发行校验。运行时组件、目标 SDK 和既有项目迁移步骤见 [受管运行时](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md)。

自动加载 [共用 Rust 标准](https://github.com/BFTools3666/bifang-skills-for-rust)。[NSH Rust 接线](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-rust-core/SKILL.md) 调用共用 Core 模板，依赖审查、文件和进程接线也使用对应的 Rust 标准。NSH 的运行时、目标和 native module 由本包维护。图形目标使用 NSH 自有 TSX、官方 `nsh` 与 `nsh-design-guides` Skill，以及 Harness 内置的共用界面规范。官方 Skill 直接从上游安装，本包不随附副本。 [官方开发 Skill](https://github.com/longbridge/nsh/blob/v0.8.1/skills/nsh/SKILL.md) · [官方设计指南](https://github.com/longbridge/nsh/blob/v0.8.1/skills/nsh-design-guides/SKILL.md)

原生桌面、Android、iOS 设备与模拟器、Web 统一由 Harness 的 `build` 构建并收集成品。成员可通过 `package:<目标>` 保留项目签名与资源准备步骤。TUI 使用运行和测试入口验收。[NSH 打包指南](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/SKILL.md) · [目标指引表单](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/references/package-form.json)

## 在 Harness 中使用

在 [bifang-harness](https://github.com/BFTools3666/bifang-harness) 检出目录执行。

```sh
node scripts/harness.mjs packs sync --pack nsh
# 使用返回的 cache 路径作为 --cache-dir（查看全量地图时运行 packs sync）
node scripts/harness.mjs discover --pack nsh --cache-dir "$pack_cache"
node scripts/harness.mjs load --select nsh.adapter --cache-dir "$pack_cache"
```
