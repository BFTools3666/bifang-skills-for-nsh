---
name: bifang-nsh-mcp
description: 为已选 NSH 桌面应用在同一可执行文件内接入同进程 stdio MCP 工具服务，复用端内 Rust 逻辑，避免启动 GUI 窗口或污染标准输出。
---

# NSH 桌面同进程 stdio 工具服务

适用于用户已在 NSH 桌面应用中启用 `nsh.mcp` 的场景：在客户端的 `<id>_nsh` Crate 内通过 `rmcp`（`transport-io` `stdio()`）提供同进程工具服务，复用同一套端内 Rust 业务逻辑（仅在需要跨多个独立程序共享 Rust 逻辑时再提取到 `framework/<domain>`）。

> 若用户明确要求交付**独立的 stdio MCP 二进制项目**，请使用独立工具服务适配器，不要混入本流程。

## 触发与同进程执行时机

- **显式入口**：`<app> mcp`、`--mcp`，或通过基名以 `-mcp` / `_mcp` 结尾的符号链接直接启动；支持 `<app> mcp --version` 输出版本并退出 `0`，多余未知参数写 `stderr` 并退出非 `0`。
- **抢先执行与零 GUI 初始化**：在 `#[native_module("...")]` 入口最顶部检查上述触发入口；命中后构建 `tokio::runtime::Builder::new_current_thread().enable_all().build()` 并运行 `ServerHandler.serve(stdio())`，完成后立即 `std::process::exit(code)`。
- **不唤醒/不转发**：由于执行发生在 `nsh_<os>_app::main()` 之前，即使桌面客户端已开启 `nsh.single-instance` 且正在后台运行，工具服务调用也不会唤醒主窗口或被单实例锁转发，可直接读写共享持久化状态并退出。

## 协议与标准输出约束

- **依赖隔离**：`rmcp`、`tokio`、`serde`、`serde_json` 放在 `[target.'cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))'.dependencies]`，对应 `src/mcp.rs` 使用相同 `#[cfg(...)]` 条件编译，不污染移动端或 Web 目标。
- **stdout 绝对纯净**：`stdio()` 传输模式下，协议运行期间禁止任何 `println!` 或向 `stdout` 打印日志的行为；`tracing` / `eprintln!` 如需输出仅能写往 `stderr`。
- **生命周期与 schema**：正确处理 `ServerInitializeError::ConnectionClosed(_)` 使其在客户端关闭 `stdin`（EOF）后干净退出 `0`；工具参数与返回结构统一使用 `serde` `rename_all = "camelCase"`、`#[serde(deny_unknown_fields)]` 与 `schemars::JsonSchema`，只读工具完整标注 `annotations`。
- **Windows GUI 子系统**：由于 NSH Windows 宿主使用 `windows_subsystem = "windows"`，MCP 客户端以 piped `stdin`/`stdout` 方式拉起 `<app>.exe --mcp` 时可直接完成 JSON-RPC 握手并避免弹出多余控制台窗口。

## 验证要求

- 运行 `cargo test -p <id>_nsh --lib` 核对 `ServerHandler::get_info()`、工具路由、只读/写入逻辑及无参数拦截边界。
- 执行打包交付时，通过向桌面可执行文件传入 `initialize` -> `notifications/initialized` -> `tools/list` -> `tools/call` 并关闭 `stdin` 的 stdio 冒烟测试，核对纯 JSON-RPC 响应与干净退出。
