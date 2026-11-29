---
name: desktop-add-nsh-adapter
description: 维护当前 NSH Mixed 项目、运行时 pin、目标和应用接线。
---

# NSH Mixed 适配器

从 Cargo 和应用的 nsh.json 确认当前运行时及已选目标。用户界面走 NSH TSX 和窄 Rust native module，业务继续归共享 Rust core。桌面 profile 约束可选的窗口生命周期、单实例、托盘和恢复 URL。

Rust 工作区与核心的实现、Cargo 输出及测试遵循 [共用 Rust 标准](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-core/SKILL.md)。界面使用项目能力地图所载的 NSH 开发与设计指南。

在项目根通过 npm run nsh:check 检查当前应用，并按目标运行项目声明的开发及非空定向测试。项目能力地图提供对应官方资料和宿主 Skill。

需要应用 Logo 或图标资源时，从项目能力地图打开 `ui.identity`。NSH 桌面使用已选方形 PNG，在 `nsh.json` 和应用中核对资源引用。
