# bifang-skills-for-nsh

NSH Mixed 适配器、desktop/mobile/web/tui 与桌面扩展能力。通过 [Harness 能力地图](https://github.com/BFTools3666/bifang-harness/blob/main/CAPABILITIES.md) 选择目标和附加项。[适配器 Skill](.agents/skills/desktop-add-nsh-adapter/SKILL.md) 提供接线工具、输入结构和验证入口。

本包维护 [NSH Rust 工作区](.agents/skills/bifang-nsh-rust-core/SKILL.md)、Cargo 依赖准入、文件与进程接线和核心边界审查。Cargo 产物目录由适配器随附的运行工具解析。图形目标使用 Harness 内置的共用界面规范，关于页和赞助页使用经确认的品牌资料。官方开发和设计 Skills 及 Apache 许可在适配器的 `assets/vendor/`。

适配器随附 [NSH 打包指南](.agents/skills/bifang-package-nsh/SKILL.md) 和 [目标指引表单](.agents/skills/bifang-package-nsh/references/package-form.json)，按所选目标使用原生桌面交付或项目入口。
