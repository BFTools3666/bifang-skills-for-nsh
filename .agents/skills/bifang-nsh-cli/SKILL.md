---
name: bifang-nsh-cli
description: 为已选 NSH 桌面应用在同一可执行文件内接入同进程命令行扩展，支持子命令、结构化 JSON 信封、退出码与独立终端测试。
---

# NSH 桌面同进程命令行扩展

适用于用户已在 NSH 桌面应用中启用 `nsh.cli` 的场景：直接在客户端的 `<id>_nsh` Crate 内提供同进程命令行入口，复用同一套端内 Rust 业务逻辑（仅在需要跨多个独立程序共享 Rust 逻辑时再提取到 `framework/<domain>`）。

> 若用户明确要求交付**独立的命令行二进制项目**（而非合入桌面客户端），请使用独立的命令行适配器，不要混入本流程。

## 触发与分发边界

桌面应用在正常打开界面时会接收操作系统或宿主传入的参数（如 macOS `-psn_*` / `--fps`、URL Scheme、关联文件路径或开发宿主参数）。同进程命令行不得直接抢占顶层裸参数，必须通过显式入口触发后再交给 `clap` 解析：

- **显式前缀**：`<app> cli <子命令...>` 或 `<app> --cli <子命令...>`（移除前缀后以程序名补位传入 `Parser::try_parse_from`）。
- **别名符号链接（可选）**：当 `argv[0]` 基名以 `-cli` 或 `_cli` 结尾时，直接将 `argv[1..]` 传入 `Parser::try_parse_from`。
- **抢先执行与退出**：分发逻辑写在 `#[native_module("...")]` 入口函数最顶部，仅在匹配上述命令行入口时执行并调用 `std::process::exit(code)`，避免初始化 AppKit / GTK / Win32 窗口、安装宿主日志或触发 `singleInstance` 单实例转发；其余情况立即返回以继续正常 GUI 启动及 NSH 描述/测试流程。

## 依赖与多端隔离

- 命令行依赖（`clap`、`serde`、`serde_json`）必须放在 `<id>_nsh/Cargo.toml` 的桌面目标条件表下：
  ```toml
  [target.'cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))'.dependencies]
  ```
- 实现模块（`src/cli.rs`）和分发调用统一使用 `#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]` 隔离，不引入移动端或浏览器目标。

## 输出与错误契约

- **`--json` 全局标志**：成功时向标准输出打印单行 `camelCase` JSON 信封（`ok: true`, `data`, `error: null`, `meta: { schemaVersion, command }`）；错误码使用 `.` 分隔层级（如 `scaffold.argument.invalid`）。
- **退出码**：成功返回 `0`，参数/用法错误返回 `2`，帮助或版本信息（`--help` / `--version`）正常打印后返回 `0`。
- **标准输出纯净**：CLI 分支执行前不得向 `stdout` 打印启动日志，诊断信息仅走 `stderr`。

## Windows GUI 子系统注意事项

NSH 生成的 Windows 发行宿主带有 `#![cfg_attr(windows, windows_subsystem = "windows")]`：
- 通过管道/子进程重定向执行（脚本、Agent、`Stdio::piped()`）时，标准输入输出可直接正常读写，且不弹黑框。
- 若产品要求直接在交互式 `cmd.exe` 或 PowerShell 中无重定向打印，可按需在 `#[cfg(windows)]` CLI 入口增加受控控制台附着处理，或改用独立命令行项目。

## 验证要求

- 在 Workspace 根运行 `cargo test -p <id>_nsh --lib`，覆盖 `Cli::try_parse_from`、JSON 信封字段（`camelCase`）、退出码映射及非入口参数不误触发拦截的回归测试。
- 执行打包交付时，对生成的桌面可执行文件附加 `<bin> cli scaffold status --json` 实机冒烟验证，确认无窗口弹出且退出码与输出格式正确。
