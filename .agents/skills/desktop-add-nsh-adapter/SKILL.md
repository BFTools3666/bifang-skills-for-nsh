---
name: desktop-add-nsh-adapter
description: 为 NSH Native Shell Mixed 工程接入桌面、Android、iOS、Web 或 TUI 时使用。由完整能力计划选择目标，生成 Rust Core 边界、TSX 入口、官方指南和定向验证脚本。
---

# 接入 NSH Mixed 适配器

Harness 入口 `load --select nsh.adapter`。

先读 [受管运行时](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md)。改已有 NSH 工程时从当前 Cargo metadata、`nsh.json` 和实际应用入口取事实，按 `nsh.develop` 和命中的目标维护。以下生成工具用于具有中性 core 的工作区。

1. 用 [NSH Rust 工作区](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-rust-core/SKILL.md) 建立或确认目标项目根。生成器要求真实工作区根、无接口的同名 core member，以及公开异步 `scaffold_status()`。Cargo 的 `project-id` 和 `target-platforms` 必须与已确认参数一致。
2. 从 Harness 生成含已确认 `nsh.desktop`、`nsh.mobile`、`nsh.web`、`nsh.tui` 中至少一项的完整 `plan` JSON。可选桌面能力随计划读取。另准备身份 JSON，包括 `projectId`、`nameZh`、`nameEn`、`owner`、`targetPlatforms`。桌面可用 `logo` 传入 Harness `ui.identity` 交付的已选方形 PNG 的绝对路径。侧栏可传 `sidebarMode`（`compact` 或默认 `detailed`）。关于或赞助页还须提供经确认的绝对 `brandSupportRoot`。
3. 从本 Skill 的目录取实际脚本路径，在目标项目执行下列入口。按计划推导 `nshTargets` 和桌面九字段 profile，并读取计划中 `rust.core` 的 Cargo 工具。若独立调用，需在身份 JSON 提供 `nshTargets` 和适用的 `profile`，从 Harness 的 `load --select rust.core` 取得 `skill` 路径并通过 `--rust-core` 传入。

   ```text
   node <本-Skill-目录>/scripts/add_nsh_adapter.mjs --root <项目根> --options <身份.json> --plan <能力计划.json>
   ```

   工具会合入 Cargo 和项目脚本，生成所选目标的 Mixed `App.tsx`、窄 native module 和配置。写入前检查已有文件和冲突，保留 core。项目本地获得对应版本的两份官方 Skills、许可证与运行脚本。
4. 图形目标读取 [NSH 图形标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/nsh-gui.md)。按本次目标和 `nsh.verify` 验证真实应用；独立打包进入 `nsh.package`。

交回具体目标、实际写入文件、启用能力及已执行的目标验证。
