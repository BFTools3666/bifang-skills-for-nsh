---
name: bifang-nsh-rust-core
description: 建立或维护 NSH 项目的 Rust 核心 crate 和 Cargo 工作区。新建项目提供基础模板，已有项目沿用当前 core。
---

# NSH Rust 工作区与核心 crate

业务校验、默认值、状态转换、幂等性和领域错误进入 core。适配器解析自身协议或交互，调用一个 core 用例并转换结果。具体文件、进程和网络驱动保留各自的资源所有权。

- 已有项目从根 `Cargo.toml` 和实际调用路径确认工作区、版本、工具链和用例。复用现有 core API、依赖与锁策略。
- 新项目复制 [中性 workspace](assets/core-workspace/) 到目标根。将清单、成员目录及 crate 名中的 `example_tool` 替换为经确认的项目 ID，填写根 metadata 的 `project-id` 和实际 `target-platforms`。保留空 `interfaces` 直到接入所选适配器。中性核心只提供异步 `scaffold_status()`。
- 对新增或调整的依赖加载 `nsh.dependency-review`。Cargo 使用当前设备已配置的共享产物目录。需定位输出时从 NSH 适配器的运行工具读取实际 Cargo metadata。
- 先验证 core 的成功与高风险失败路径，再验证每个修改的适配器到 core 的映射。可用 `cargo test -p <crate> --lib <用例> -- --exact` 定向运行，并从输出确认选中了用例。

交回 core 用例、稳定输入输出和错误、接入的适配器，以及实际测试证据。
