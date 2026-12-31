---
name: bifang-nsh-rust-core
description: 将共用 Rust 工作区标准按需用于 NSH 的 Cargo 工作区、版本与跨程序共享库接线。
---

# NSH Rust 接线

使用 [共用 Rust 工作区标准](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-core/SKILL.md) 维护 Cargo 工作区与按需共享领域库。

NSH Mixed 默认优先在客户端 TSX 或本地 `ext/` NSHM 实现业务，不强制预先拆分 `_core`；**仅当业务需要 Rust 实现且可能被多个程序或入口复用时，才提取共享 Rust Core 到 Workspace 根 `framework/`**。对只影响当前端的业务流程、查询组合和展示策略，先按 [TSX 优先开发](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/mixed-tsx-first.md) 复用已有操作与快照。

单宿主可在内部模块保留设备校验。若第二个程序只共用报文，按[共享客户端协议](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-core/references/client-protocol.md)隔离网络、设备驱动和持久化依赖。分别核对受影响的消费者与需要同版交付的包。

NSH Mixed 成员登记目标与实际运行时版本。核对根 Cargo 元数据、`nsh.json` 及 Rust native module 的调用映射。
