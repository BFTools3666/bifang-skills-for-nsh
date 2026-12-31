# NSH 定向测试

模板的开发、构建和测试脚本继承宿主全局 Cargo 配置，按实际构建工作目录核对有效的共享输出目录，并将核验后的 `CARGO_TARGET_DIR` 传给 NSH CLI 和生成的 Rust runner。NSH 0.12.0 的 runner 构建在缺少该环境变量时回退到应用的 `target/`，即使 Cargo 用户配置已有 `build.target-dir`。`npm run dev` 使用当前系统已选的 desktop 或 TUI。只有移动或 Web 时显式选择 `dev:ios`、`dev:android` 或 `dev:web`。iOS 模拟器可传 `npm run dev:ios -- --device <名称或UDID>`。`npm run nsh:check` 检查 Rust/TSX 类型，`npm run nsh:build` 编译资源与字节码。自动化诊断使用 `npm run --silent nsh:check -- --format json`，按 `code`、`file`、`line`、`column` 定位诊断。除 `nsh-warning` 外也要处理 `nsh-unknown-key` 和 `nsh-invalid-value`，保留原始代码。

NSH 0.12.0 在 macOS 的调试 runner 可能触发链接警告 `__eh_frame section too large`。选了 macOS 的新成员用 `.cargo/config.toml` 将 `nsh-core`、`nsh-base`、`nsh-platform-macos` 的 `profile.dev.package` 优化级别设为 1。它也适用于该成员其他目标的开发构建及继承 dev 的测试，首次编译可能稍慢，release 不变。已有 Cargo 配置会保留。遇到警告时在原配置中逐包核对，用默认 `nsh test` 和 `--target macos --headless` 复测，保留链接警告检查。

受管测试入口在启动前拒绝无选择器、无效或零命中选择器。Rust 传成员范围内的包和精确用例，NSH 传具体文件及必要 filter。若项目按需提取了共享 Rust 业务库，可在 Workspace 根用 `cargo test -p <共享库包名> --lib <精确用例名> -- --exact` 运行，核对命中数。

跨页面操作先按[无界面 TS 服务](headless-services.md)检查依赖、替身和真实入口。按[写入回执](write-receipts.md)模拟权威空快照、仅受理、同步通知引发的新读及回读失败，断言写入次数和已发布的内容。

共享 TS 规则先用项目声明的定向入口验证边界值，再在每个受影响成员的实际 TSX 入口核对导入、生成资源和交互。按 [TSX 优先开发](mixed-tsx-first.md) 复用迁移前的输入输出，验证当前宿主合同下的行为。

```text
npm test -- --rust-package <包含用例的成员包名> --rust-test <实际查询到的精确用例名>
npm run nsh:test -- --test <project-id>_nsh/App.test.tsx
npm run nsh:test -- --test <project-id>_nsh/App.platform.test.tsx
npm run nsh:test:macos -- --test <project-id>_nsh/App.platform.test.tsx --nsh-filter "official desktop window opens and closes through WindowRef"
npm run nsh:test:tui -- --test <project-id>_nsh/App.test.tsx
```

生成的 `App.platform.test.tsx` 含模拟移动平台、读取应用退出状态和注入 URL Scheme 的 headless 用例。应用有这个文件时，使用不带宿主目标的 `nsh:test` 执行全文件。原生桌面测试通过 `--nsh-filter` 选取实际支持宿主运行的用例。

在应用目录运行官方 `nsh test --changed[=<基准提交>]`，只跑受 Git 变化影响的测试文件，含已暂存、未暂存和未跟踪文件。省略基准时对比 `HEAD`，工作区干净时改为对比与 `origin/main` 的共同祖先。共用配置、清单、Rust 源码变更或删除非测试文件会触发全量。`--reporter json` 输出结构化结果，与 `--trace` 互斥。需要用真实平台渲染引擎做无头视觉截图验收时，可在应用目录运行官方 `nsh test --target <平台> --headless` 并结合 `app.screenshot(path)` 分别检查浅色与深色主题；需要附着到已运行的 `nsh dev` 窗口实时交互调试时，可使用 `nsh test --attach`。`--attach` 仅从本机驱动现有会话，测试结束后应用继续运行，不能与 `--headless` 合用。受管 `nsh:test` 仍按上述精确选择器运行。

## 0.12 测试迁移

- 用 `app.press` 前先打开抽屉或滚动至目标。选择器按实际绘制位置查找，分隔条改用 `role:splitter`。对被弹窗遮挡的输入框执行输入、清空、粘贴或提交会返回 `ERR_NSH_TEST_COVERED`，先关闭遮挡层。切换输入框也要断言失焦处理。
- 非 Web 的无界面 `open` 各有独立的空 `process.dataDir`，关闭时删除。用实际读写验证隔离，`platform: "web"` 无此目录。模拟网络重定向时给下一跳也设置路由。原生模块替身抛出的值原样到达应用，按实际错误断言。
- 无界面测试可用 `open(".", { clock: {}, reducedMotion: true })` 验证减少动态效果时的最终布局。用 `app.clock.pause()`、`runFor(ms)` 和 `resume()` 定位动画进度，支持无界面和 Windows、Linux、macOS 原生宿主。Linux 与 macOS 的图片渐显和动态图仍按真实时间运行。[官方测试指南](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/testing-and-trace.md#controlling-time)

官方 `nsh test <目录>` 会发现 TSX 测试并可能先运行 Rust 测试，不能把目录当精确文件。开发只运行本次受影响测试；全量仍须当次人类明确授权，显式传 `--scope full --human-authorization <来源>`。平台模拟只证明模拟交互，原生运行、安装、签名与候选 E2E 各自取证。

在生成项目中，测试脚本与工具链入口随适配器写入。既有应用沿用其项目脚本，按实际测试文件和目标执行。

既有项目直接编译生成的 runner 时，将 TSX 入口实际导入的原生模块与各目标的 Cargo feature 对照，尤其检查使用 `--no-default-features` 的路径。例如导入 `nsh/base/plot` 时确认实际 runner 含 `plot`。给编译参数加入回归，并依照 [目标验证](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-test-nsh-initialization-e2e/SKILL.md) 在适用的运行变更中正常启动最终制品，观察页面挂载及已启用的窗口或托盘行为。缺少注册模块时优先查看启动日志。若命令行诊断开关在引擎启动前退出，它只证明开关自身的执行。

已有项目启用后台登录启动和单实例时，按实际安装包验证后台重复启动保持隐藏，正常前台再次启动恢复并聚焦窗口。更换可执行文件名时固定原安装标识和数据归属，只迁移本安装拥有的快捷方式和登录项并保留原参数，在真实宿主验证新装、原位升级和卸载。项目保留原生补丁时，见 `nsh.package` 的 [NSH 补丁试应用与回归](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-package-nsh/references/framework-patches.md)。
