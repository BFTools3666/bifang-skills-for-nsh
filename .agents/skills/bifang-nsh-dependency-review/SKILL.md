---
name: bifang-nsh-dependency-review
description: 核对 NSH 项目新增或调整依赖时的宿主候选与兼容范围。
---

# NSH 依赖准入

涉及框架补丁时按[补丁试应用](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/references/framework-patches.md)检查源码提交与应用顺序，升级后用无补丁构建复现原问题再决定退役。

按 [Cargo 依赖与锁策略](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-dependency-review/SKILL.md) 核对新增、替换或提高下界的直接依赖。

通用 Cargo 候选采用 `rust.dependency-review` 的共用记录。NSH 0.10 会拒绝同时链接两份 `nsh-core`。在成员及实际生成的 runner 中分别检查 `cargo tree -d` 和 `cargo metadata --format-version 1`，确认每个最终程序只解析到一个来源。核对包含 Rust nshm 的依赖路径和已启用的 feature。实际变更结合当前清单、宿主和目标复核，同时按 [NSH 运行策略](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md) 核对 CLI、运行时固定提交和已选择的目标。
