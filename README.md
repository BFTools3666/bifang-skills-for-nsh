# bifang-skills-for-nsh

新项目按 [TSX 与 NSHM 开发标准](.agents/skills/desktop-add-nsh-adapter/references/tsx-and-nshm.md) 划分请求编排、状态归属和原生模块。用 `load --select nsh.adapter --task "TSX NSHM"` 加载。

应用更新、整包升级与 OTA 使用随适配器安装的 [`nsh.app-update`](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/SKILL.md)。签名 OTA 的构建、验签和轮换见 [OTA 打包与密钥管理](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/references/ota-packaging-and-keys.md)。

NSH Mixed 适配器、desktop/mobile/web/tui 与桌面扩展能力。通过 [Harness 能力地图](https://github.com/BFTools3666/bifang-harness/blob/main/CAPABILITIES.md) 选择目标和附加项。[适配器 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/SKILL.md) 提供接线工具、输入结构和验证入口。

NSH 知识、受管模板及运行入口统一使用正式版 0.10.1，CLI 校验发行修订号，官方 Cargo 依赖精确锁定到 crates.io 的 `=0.10.1`。升级已有工程时一并核对 NSH 依赖来源、控件引用、macOS 签名方式及 OTA 宿主能力。 [NSH 0.10 开发标准](.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md#nsh-010-开发标准)

自动加载 [共用 Rust 标准](https://github.com/BFTools3666/bifang-skills-for-rust)。[NSH Rust 接线](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-rust-core/SKILL.md) 调用共用 Core 模板，依赖审查、文件和进程接线也使用对应的 Rust 标准。NSH 的运行时、目标和 native module 由本包维护。图形目标使用 NSH 自有 TSX、官方 `nsh` 与 `nsh-design-guides` Skill，以及 Harness 内置的共用界面规范。官方 Skill 直接从上游安装，具体 API 按项目锁定的版本查阅。 [0.10 官方开发 Skill](https://github.com/longbridge/nsh/blob/v0.10.1/skills/nsh/SKILL.md) · [0.10 官方设计指南](https://github.com/longbridge/nsh/blob/v0.10.1/skills/nsh-design-guides/SKILL.md)

原生桌面、Android、iOS 设备与模拟器、Web 统一由 Harness 的 `build` 构建并收集成品。成员可通过 `package:<目标>` 保留项目签名与资源准备步骤。TUI 使用运行和测试入口验收。[NSH 打包指南](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/SKILL.md) · [目标指引表单](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/references/package-form.json)

## 升级回归

维护 Harness、NSH 或 Rust 源码时，Harness 在 `branch sync` 或本地能力包校验成功后自动安装 `pre-commit`。跨仓修改先分别暂存，再依次提交。只改 NSH 文档、知识索引或 Skill 说明时，提交前合并三个暂存区的影响范围，仅对受影响的检索词、角色及关联 Skill 验证检索和加载。任一文件无法确定范围时，自动回退到完整检索和加载。模板、脚本、依赖或执行配置有改动时，自动从零创建项目并检查依赖图和原始警告。相同快照可跨仓复用通过记录，轻量结果不能代替全量回归。任一检查失败都会阻止提交。

纯文档提交复用 Harness 源码仓 `.git/bifang-nsh-check/knowledge-cache/` 中已核对的源码快照和能力包。只更新变化、缺失或损坏的部分。Git 批量读取暂存改动前后的内容。同一 Node 进程按缓存、筛选条件和角色复用索引，逐词检索并读取命中的指南。首次安装钩子时，macOS 和 Linux 会为同级仓库中已确认的配套能力包准备本地快照。提交时重新核对暂存区、来源和分支。配置、版本和清单摘要一致时复用 Git 文件清单，其他情况由 Git 重新读取。工作线程并行校验文件清单、内容和执行权限，检查前后都核对能力包和受管层。Windows 使用 Git 检出和索引核验。无法判断范围时完整检索和加载，验证失败或报告缺失都会拦截提交。报告中的 `cache.origins` 和 `cache.packs` 分别记录复用和重建的源码及能力包。全量回归始终从空缓存开始。

报告保存在 Harness 源码仓的 `.git/bifang-nsh-check/verification/results.json`，其中 `mode` 为 `knowledge` 表示只做检索和加载，为 `full` 表示全量回归。文档检查的 `scope` 为 `affected` 时，可在 `roles` 和 `skills` 查看关联项，为 `all` 时可从 `fallback` 查看回退原因。`timingsMs.total` 记录回归运行器耗时。衡量实际提交耗时时，从启动 `git commit` 计到命令结束。全量回归还可用 `commands[].durationMs` 定位慢命令，并在同级 `logs/` 查看原始日志。计时单位为毫秒。空模块、共享依赖和配套测试并行执行，各项耗时会重叠。详见[NSH 从零验证](https://github.com/BFTools3666/bifang-harness/blob/main/GUIDE.md#nsh-从零验证)。

本仓单测用 `node --test test/*.test.mjs .agents/skills/desktop-add-nsh-adapter/scripts/*.test.mjs`。`test/` 下的运行器检查、签名样例、[空模块用例](test/blank-module.mjs)和[检索对照](test/guide-cases.mjs)由上游回归使用，下游工程不安装这些测试资源。新增或调整检索词时，在同一提交更新检索对照。

## 在 Harness 中使用

在 [bifang-harness](https://github.com/BFTools3666/bifang-harness) 检出目录执行。

```sh
node scripts/harness.mjs packs sync --pack nsh
# 使用返回的 cache 路径作为 --cache-dir（查看全量地图时运行 packs sync）
node scripts/harness.mjs discover --pack nsh --cache-dir "$pack_cache"
node scripts/harness.mjs load --select nsh.adapter --cache-dir "$pack_cache"
```

### 联调本地能力包

从 Harness 检出目录用 `--packs-dir ..` 读取同级仓库的当前文件。下面以临时独立 Web 工程演示如何核对 NSH 版本和受管入口。

```sh
node scripts/harness.mjs discover --pack nsh --query "NSH 0.10.1" --packs-dir ..
node scripts/harness.mjs load --select nsh.web --packs-dir ..
node scripts/harness.mjs form create --phase details --select nsh.web --packs-dir ..
node scripts/harness.mjs form create --phase review --select nsh.web --packs-dir ..
```

按汇总表单在工程目录外准备请求文件，填写项目身份、`targetPlatforms: ["web"]` 和本次选定的 Logo。临时演练可用三张方形 PNG 测试图。在以下示例中，请求的 `projectId` 是 `nsh_probe`，`request` 是请求的绝对路径，`project_root` 是临时目录下以 `nsh_probe` 结尾的工程路径。

```sh
node scripts/harness.mjs create --root "$project_root" --request "$request" \
  --select nsh.web --packs-dir ..
```

检查预览，然后用返回的绝对路径沿用同一命令并加 `--apply`。继续从 Harness 检出目录携带 `--packs-dir ..` 验证，确保检查使用创建时的同一批本地能力包。

```sh
node scripts/harness.mjs verify --root "$project_root" --packs-dir ..
```

接着在生成的工程根检查 `Cargo.toml` 的 NSH pin 和 `nsh --version`，再运行受管命令。

```sh
cd "$project_root"
npm run nsh:check
npm run nsh:build
npm run nsh:test -- --test nsh_probe_nsh/App.test.tsx
```

官方 `nsh init` 用于独立的 NSH 工程。验证 Harness 的版本门禁时，从 Harness 生成的工程根运行上面的项目脚本。脚本所需的共用 Rust Skill 由 Harness 随工程安装。
