---
name: bifang-nsh-rust-core
description: 将共用 Rust 工作区标准用于 NSH 的核心 crate、版本与项目接线。
---

# NSH Rust 接线

使用 [共用 Rust 工作区标准](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-core/SKILL.md) 建立或维护项目核心。创建时由本端的初始化入口调用共用模板和脚本。

NSH Mixed 中的 Rust Core 负责权威规则与计算，宿主掌管系统资源和持久状态。对只影响当前端的业务流程、查询组合和展示策略，先按 [TSX 优先开发](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/mixed-tsx-first.md) 复用已有操作与快照。新增原生接口时说明现有能力的缺口和需要更新的宿主。

NSH Mixed 成员登记目标与实际运行时版本。核对根 Cargo 元数据、`nsh.json` 及 Rust native module 的调用映射。
