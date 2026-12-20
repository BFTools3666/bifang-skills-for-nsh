---
name: desktop-add-nsh-adapter
description: 为 NSH Native Shell Mixed 工程接入桌面、Android、iOS、Web 或 TUI 时使用。按计划生成 TSX 入口与定向验证脚本，提供 TSX 与 NSHM 开发标准及 Rust Core 边界。
---

# 接入 NSH Mixed 适配器

新项目按 [TSX 与 NSHM 开发标准](references/tsx-and-nshm.md) 划分端内逻辑、原生接口与共享核心，确定状态归属和交付方式。

数据量增加或内存上涨时查[宿主负载与预取](references/host-performance.md)。

异步读取、事件风暴或可见性变化时查[读取调度与释放](references/async-consistency.md)。

Harness 入口 `load --select nsh.adapter`。从 Harness 的创建详情表单确认各成员的共用配置和本包提供的 NSH 目标、平台及可生成的桌面功能。系统托盘可按选择接入。桌面开机启动在后续开发中按目标平台实现。

新项目的官方 NSH 依赖统一从 crates.io 精确锁定到 `=0.10.1`。使用 `npm run nsh:check -- -v` 核对官方 CLI 的详细日志。遇到补丁包未选用警告时，加载 `load --task "NSH CLI 补丁包未选用"` 检查依赖来源和生成的工作区。

在 NSH 成员目录运行 `npm run nsh:add -- --path ext/<模块名> --init` 新建本地 Rust NSHM。接入现有模块时省略 `--init`。空模块只依赖 `nsh-core`。NSH 根据 `nsh.json` 和 `nsh.lock` 单独链接模块。仅在应用 Rust 代码直接使用模块时给 `nsh:add` 加 `--host-dependency`。在成员目录用 `npm run nsh:update -- <包名>` 更新，用 `npm run nsh:remove -- <包名>` 解除接入并保留源码。工具会同步 Cargo 工作区，只清理自动登记且已无引用的依赖。用 `npm run nsh:check` 复核类型和 Cargo 接线。

新建受管项目用 Harness 的 `form create --workspace-members` 和 `create --workspace-members`。创建后在成员目录运行生成的 `npm run nsh:check`、`npm run nsh:build` 和定向测试。版本门禁与共用 Rust Skill 随工程安装，通过生成的项目入口执行。

先读 [受管运行时](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md)。改已有 NSH 工程时从当前 Cargo metadata、`nsh.json` 和实际应用入口取事实，按官方 `nsh` Skill 和命中的目标维护。以下生成工具用于具有中性 core 的工作区。

按 NSH 0.10 的工具链、Rust/TSX API 和项目锁文件规则开发。 [NSH 0.10 开发标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md#nsh-010-开发标准)

1. 用 [NSH Rust 工作区](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-rust-core/SKILL.md) 建立或确认目标项目根。生成器要求真实工作区根、无接口的同名 core member，以及公开异步 `scaffold_status()`。Cargo 的 `project-id` 和 `target-platforms` 必须与已确认参数一致。
2. 从 Harness 取得完整能力计划，其中至少选择一个 `nsh.desktop`、`nsh.mobile`、`nsh.web`、`nsh.tui`。适配器使用 Harness 为 NSH 成员保存的 `adapterOptions.nsh` 配置侧栏和后端。Harness 派发已选 Logo，并为关于页或赞助页默认直接使用内置毕方品牌资料预设，NSH 将它们放入运行时资源。接入同批创建的服务时，各目标（含移动端）开发地址默认直接使用 `http://127.0.0.1:8080`。如需真机转发地址可在后续开发中调整。各发布阶段的地址按目标部署环境配置，通过 PR 合入后发布。
3. 在需要单独向已有 Core 增加适配器时，可直接调用下列工具。身份 JSON 包含 `projectId`、`nameZh`、`nameEn`、`owner`、`targetPlatforms` 和适用的 `sidebarMode`。资源由调用方以 `logo`（已获批准的方形 PNG 绝对路径）和 `brandSupportRoot`（已获批准的品牌资料绝对路径）传入。按计划推导 `nshTargets` 和桌面九字段 profile，并读取计划中 `rust.core` 的 Cargo 工具。省略 Plan 时，在身份 JSON 提供 `nshTargets` 和适用的 `profile`，从 `load --select rust.core` 取得 `skill` 路径并通过 `--rust-core` 传入。

   ```text
   node <本-Skill-目录>/scripts/add_nsh_adapter.mjs --root <项目根> --options <身份.json> --plan <能力计划.json>
   ```

   工具会合入 Cargo 和项目脚本，生成所选目标的 Mixed `App.tsx`、窄 native module 和配置。写入前检查已有文件和冲突，保留 core。项目本地获得运行脚本；官方 `nsh` 与 `nsh-design-guides` Skill 按受管运行时说明安装。
4. 图形目标读取 [NSH 图形标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/nsh-gui.md)。按本次目标和 `nsh.verify` 验证真实应用；独立打包进入 `nsh.package`。

接入后端时，NSH 应用目录会生成 `backend.ts`，并在 `nsh.json` 声明对应的 HTTP 协议、主机、端口和 API 路径。业务可通过 `requestBackend` 调用相对 API 路径。NSH Web 仍需由服务端允许浏览器来源，接入同批创建的服务时使用 `http://127.0.0.1:8790` 开发来源。发布前按部署环境一起调整应用地址和网络权限。

维护既有 Mixed 应用时，在成员根运行 `cargo metadata --no-deps --format-version 1`，从 `<project-id>_nsh` 的 `manifest_path` 定位应用。`Cargo.toml`、`nsh.json` 和 `App.tsx` 可以同在成员根，也可以在其 `<project-id>_nsh/` 子目录。定向 NSH 测试传入相对于成员根的实际文件，根布局使用 `--nsh-app .`。业务 core 位于 Workspace 的共享目录时，保持 Cargo 声明的成员关系和相对路径。发布候选的暂存范围及交付证据见 [NSH 目标打包](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/SKILL.md)。

交回具体目标、实际写入文件、启用能力及已执行的目标验证。
