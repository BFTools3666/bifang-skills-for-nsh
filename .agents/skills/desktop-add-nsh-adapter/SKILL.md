---
name: desktop-add-nsh-adapter
description: 为 NSH Native Shell Mixed 工程接入桌面、Android、iOS、Web 或 TUI 时使用。由完整能力计划选择目标，生成 Rust Core 边界、TSX 入口、官方指南和定向验证脚本。
---

# 接入 NSH Mixed 适配器

Harness 入口 `load --select nsh.adapter`。选中 NSH 后用 `form add --select nsh.adapter` 读取本包的目标、平台与桌面功能。系统托盘可按选择接入；开机启动由本表单收集为需求，交给 Harness 角色排期和验证。

先读 [受管运行时](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md)。改已有 NSH 工程时从当前 Cargo metadata、`nsh.json` 和实际应用入口取事实，按 `nsh.develop` 和命中的目标维护。以下生成工具用于具有中性 core 的工作区。

1. 用 [NSH Rust 工作区](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-rust-core/SKILL.md) 建立或确认目标项目根。生成器要求真实工作区根、无接口的同名 core member，以及公开异步 `scaffold_status()`。Cargo 的 `project-id` 和 `target-platforms` 必须与已确认参数一致。
2. 从 Harness 取得完整能力计划，其中至少选择一个 `nsh.desktop`、`nsh.mobile`、`nsh.web`、`nsh.tui`。NSH 按计划和 `sidebarMode` 接线。Harness 派发已选 Logo 和关于页或赞助页所需的品牌资料，NSH 将它们放入运行时资源。
3. 在需要单独向已有 Core 增加适配器时，可直接调用下列工具。身份 JSON 包含 `projectId`、`nameZh`、`nameEn`、`owner`、`targetPlatforms` 和适用的 `sidebarMode`。资源由调用方以 `logo`（已获批准的方形 PNG 绝对路径）和 `brandSupportRoot`（已获批准的品牌资料绝对路径）传入。按计划推导 `nshTargets` 和桌面九字段 profile，并读取计划中 `rust.core` 的 Cargo 工具。省略 Plan 时，在身份 JSON 提供 `nshTargets` 和适用的 `profile`，从 `load --select rust.core` 取得 `skill` 路径并通过 `--rust-core` 传入。

   ```text
   node <本-Skill-目录>/scripts/add_nsh_adapter.mjs --root <项目根> --options <身份.json> --plan <能力计划.json>
   ```

   工具会合入 Cargo 和项目脚本，生成所选目标的 Mixed `App.tsx`、窄 native module 和配置。写入前检查已有文件和冲突，保留 core。项目本地获得对应版本的两份官方 Skills、许可证与运行脚本。
4. 图形目标读取 [NSH 图形标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/nsh-gui.md)。按本次目标和 `nsh.verify` 验证真实应用；独立打包进入 `nsh.package`。

交回具体目标、实际写入文件、启用能力及已执行的目标验证。
