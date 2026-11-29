---
name: bifang-nsh-rust-core
description: 维护当前 NSH 项目的 Rust 核心 crate、Cargo 版本和适配器职责。
---

# NSH Rust 工作区与核心 crate

根 Cargo workspace 持有版本及目标。业务校验、状态、幂等性和稳定错误由 core 负责。已选接口负责协议、展示和调用映射。新增行为先验证 core 成功和最高风险失败，再验证受影响的接口。使用设备已配置的共享 Cargo 输出目录。
