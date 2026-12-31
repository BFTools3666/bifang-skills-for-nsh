---
name: bifang-nsh-core-review
description: 只读核对 NSH 的端内业务归属、NSHM 边界，以及按需提取的共享 Rust Core 依赖方向。
---

# 审查 NSH Core 接线

按 [Rust Core 边界审查](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-core-review/SKILL.md) 使用同一依赖检查与证据标准。对照 [TSX 与 NSHM 开发标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/tsx-and-nshm.md)，从真实消费点追到状态写入方。核对界面能否从现有快照派生结果、端内 TSX 与 NSHM 是否足以承载而无需强拆 `_core`、跨程序共享规则是否提取到了 `framework/`，以及原生接口是否重复持有资源。沿导入名查注册与生成类型，结合模块锁和目标构建检查并列链接的原生模块，再核对用例和测试。

沿[无界面 TS 服务](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/headless-services.md)核对服务能否脱离窗口、信号和具体宿主独立验证。对照[写入回执](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/write-receipts.md)检查谁有权确认结果、迟到的读取能否覆盖已提交状态，以及回读失败会不会重复提交。

对每条新增桥接说明现有数据为何不够，以及谁负责权威校验、长期状态或高负载计算。按 [TSX 优先开发](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/mixed-tsx-first.md) 查找可以留在端内的策略。
