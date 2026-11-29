---
name: bifang-nsh-dependency-review
description: 在创建 NSH 项目或实际新增、替换、提高依赖下界时执行依赖准入、最小特性、锁策略和当前环境验证；不因日常开发或构建自动更新依赖。
---

# 管理 NSH 项目的依赖

读取 [NSH Rust 工作区](../bifang-nsh-rust-core/SKILL.md) 和目标项目的清单、锁策略及NSH 基线。NSH 运行时与 CLI 的版本约束见本包的 [NSH 运行策略](../desktop-add-nsh-adapter/references/runtime-and-capabilities.md)。

2026-11-25 登记候选及官方 registry 来源见 [registry-candidates.json](references/registry-candidates.json)。它记录当次兼容筛选，不替代目标项目实际清单、stable 测试或平台验证；后续依赖任务仍须重新查询 registry。

采用或更新候选前读取 [兼容反馈](references/compatibility-feedback.md)。已核实的 peer 上界、API 迁移和平台行为约束必须参与筛选，不能仅因 registry latest 或最低版本测试成功而忽略。

## 执行

1. 确认已批准能力、目标平台和实际依赖变更。优先标准库和项目已声明依赖；新增第三方运行时依赖确有必要时，解释原因并取得授权，初始化已确认接口的固定依赖或当前会话已批准的依赖复用授权，不重复询问；显式声明在项目本地隔离环境中，不假设或安装全局第三方包。
2. 初始化复用初始化上下文；已初始化项目直接调用时，任何写入前先进入目标项目的同一实施流程。已经由该流程调用时不重复分支、版本或提交。
3. 按权威准入规则查询官方 registry 的稳定候选与官方 API，核对实际用途、最小 features、Rust 兼容下限与实际 stable 环境、peer、目标平台、安全和产物影响。兼容范围的全部可解析版本必须落在已知 peer 支持范围内；有上界时使用带完整下界的官方支持范围，不能无条件扩为 caret。固定技术族不重新选框架；最新候选不兼容时记录依据再逐次选择。不得把模板旧下界当作当前 registry 查询结论。
4. 根 workspace 集中声明 Rust 第三方与内部路径依赖，成员复用 `workspace = true`；其他语言在项目自身清单显式声明。缺失/初始化/运行失败映射为稳定错误，由 NSH 调用边界映射。
5. 复用 [锁策略模块](scripts/project_lock_policy.mjs) 的 `readDependencyLockPolicy`、`assertDependencyLocks`；它是库而非 CLI，不执行版本选择。遵守 `ignored`/`tracked` 的真实声明，未知值失败关闭，跟踪锁才冻结解析。构建只读检查锁，不进入本依赖更新流程。
6. Rust 新增或提高下界时复用已安装且满足根清单 `rust-version` 下限的 stable，正常解析依赖并执行受影响非空测试；不得下载 nightly 或历史 Rust 工具链，不执行不稳定的最低直接版本解析。前端依赖按所选前端能力的合同复核。核对正常解析及 peer 并记录实际环境；当前 stable 成功不证明 MSRV 下限已实测，缺少既有证据时明确未验证，不为追逐版本号升级可用工具。
7. 返回原实施流程，仅更新真实受影响清单、锁文件及已触发记录。不改发布版本、CI pin、摘要或工具数字来凑依赖范围。

## 输出

报告标准库/现有依赖不足的理由、候选兼容依据、实际下界和特性、清单/锁变化、实际 stable 与前端环境验证，以及未验证的最低版本或平台。失败不能被计划或普通最新环境成功替代。
