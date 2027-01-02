# bifang-skills-for-nsh

Mixed 项目优先用 TS 实现当前宿主能力范围内的客户端业务逻辑。用 `load --select nsh.adapter --task "Mixed 项目 TSX 优先"` 加载 [开发与迁移](.agents/skills/desktop-add-nsh-adapter/references/mixed-tsx-first.md)，应用更新见 [NSH 应用更新](.agents/skills/bifang-nsh-app-update/SKILL.md)。

跨页面操作见[无界面 TS 服务](.agents/skills/desktop-add-nsh-adapter/references/headless-services.md)和[写入回执与回读](.agents/skills/desktop-add-nsh-adapter/references/write-receipts.md)。用 `load --select nsh.adapter --task "无界面 TS 服务、写入回执、共享客户端协议"` 同时核对原生依赖范围。

Rust 与 TS 共用离线规则时，参考[跨语言规则表生成与差分验证](.agents/skills/desktop-add-nsh-adapter/references/cross-language-rules.md)。用 `load --select nsh.adapter --task "跨语言规则表生成与差分验证、无宿主导入验证"` 同时加载[服务依赖检查](.agents/skills/desktop-add-nsh-adapter/references/headless-services.md#无宿主导入验证)。

新项目按 [TSX 与 NSHM 开发标准](.agents/skills/desktop-add-nsh-adapter/references/tsx-and-nshm.md) 划分请求编排、状态归属和原生模块。用 `load --select nsh.adapter --task "TSX NSHM"` 加载。

应用更新、整包升级与 OTA 使用随适配器安装的 [`nsh.app-update`](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/SKILL.md)。签名 OTA 的构建、验签和轮换见 [OTA 打包与密钥管理](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-app-update/references/ota-packaging-and-keys.md)。

NSH Mixed 适配器、desktop/mobile/web/tui 与桌面扩展能力。通过 [Harness 能力地图](https://github.com/BFTools3666/bifang-harness/blob/main/CAPABILITIES.md) 选择目标和附加项。[适配器 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/SKILL.md) 提供接线工具、输入结构和验证入口。

NSH 知识、受管模板及运行入口统一使用正式版 0.12.0，CLI 校验发行修订号，官方 Cargo 依赖精确锁定到 crates.io。升级已有工程时同步所有官方 NSH crate，检查泛型声明、受控输入、重定向和存储写入，并复核运行时裁剪、整包频道与移动端 OTA 重启。 [NSH 0.12 开发标准](.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md#nsh-012-开发标准)

自动加载 [共用 Rust 标准](https://github.com/BFTools3666/bifang-skills-for-rust)。[NSH Rust 接线](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-rust-core/SKILL.md) 提供 Cargo 工作区与按需共享库标准，依赖审查、文件和进程接线也使用对应的 Rust 标准。NSH 的运行时、目标和 native module 由本包维护。图形目标使用 NSH 自有 TSX、官方 `nsh` 与 `nsh-design-guides` Skill，以及 Harness 内置的共用界面规范。官方 Skill 直接从上游安装，具体 API 按项目锁定的版本查阅。 [0.12 官方开发 Skill](https://github.com/longbridge/nsh/blob/v0.12.0/skills/nsh/SKILL.md) · [0.12 官方设计指南](https://github.com/longbridge/nsh/blob/v0.12.0/skills/nsh-design-guides/SKILL.md)

原生桌面、Android、iOS 设备与模拟器、Web 统一由 Harness 的 `build` 构建并收集成品。成员可通过 `package:<目标>` 保留项目签名与资源准备步骤。TUI 使用运行和测试入口验收。[NSH 打包指南](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/SKILL.md) · [目标指引表单](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/references/package-form.json)

## 升级回归

维护 Harness、NSH 或 Rust 源码时，`pre-commit` 按三个仓库的暂存区自动选择检查范围。跨仓修改先分别暂存，再依次提交。检查范围、缓存复用、报告和耗时见 [NSH 从零验证](https://github.com/BFTools3666/bifang-harness/blob/main/GUIDE.md#nsh-从零验证)。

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

从 Harness 检出目录用 `--packs-dir ..` 读取同级仓库的当前文件。先检查桌面工具链和控件指南，再用临时独立 Web 工程演示受管入口。

```sh
node scripts/harness.mjs discover --pack nsh --query "NSH 0.12.0" --packs-dir ..
node scripts/harness.mjs load --select nsh.desktop --role developer --task "NSH 0.12.0、contextMenu、smoothWheel" --packs-dir ..
node scripts/harness.mjs load --select nsh.web --packs-dir ..
node scripts/harness.mjs form create --phase details --select nsh.web --packs-dir ..
node scripts/harness.mjs form create --phase review --select nsh.web --packs-dir ..
```

按汇总表单在工程目录外准备请求文件，填写项目身份、`targetPlatforms: ["web"]` 和本次选定的 Logo。临时演练可用三张方形 PNG 测试图。在以下示例中，请求的 `projectId` 是 `example_app`，`request` 是请求的绝对路径，`project_root` 是临时目录下以 `example_app` 结尾的工程路径。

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
npm run nsh:test -- --test example_app_nsh/App.test.tsx
```

官方 `nsh init` 用于独立的 NSH 工程。验证 Harness 的版本门禁时，从 Harness 生成的工程根运行上面的项目脚本。脚本所需的共用 Rust Skill 由 Harness 随工程安装。
