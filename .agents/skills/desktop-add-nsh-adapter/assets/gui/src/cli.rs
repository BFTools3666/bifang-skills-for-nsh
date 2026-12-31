//! 桌面端同进程命令行入口；与界面共享端内状态查询逻辑，按显式入口分发执行。

use std::io::Write;

use clap::{Args, Parser, Subcommand};
use serde::Serialize;

/// 定义客户端内置命令行的全局标志与顶层子命令。
#[derive(Parser)]
#[command(
    name = env!("CARGO_PKG_NAME"),
    version = concat!("v", env!("CARGO_PKG_VERSION")),
    about,
    long_about = None
)]
struct Cli {
    /// 以机器可读的单行 JSON 信封输出命令结果。
    #[arg(long, global = true)]
    json: bool,

    /// 选择要执行的命令行子命令。
    #[command(subcommand)]
    command: Command,
}

/// 顶层命令路由。
#[derive(Subcommand)]
enum Command {
    /// 查询脚手架初始化状态，不打开图形界面。
    Scaffold(ScaffoldArgs),
}

/// 脚手架命令组参数。
#[derive(Args)]
struct ScaffoldArgs {
    /// 选择要执行的只读状态检查。
    #[command(subcommand)]
    command: ScaffoldCommand,
}

/// 脚手架命令组子命令。
#[derive(Subcommand)]
enum ScaffoldCommand {
    /// 返回应用端内模块的当前初始化状态。
    Status,
}

/// CLI `--json` 模式的统一外层信封。
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Envelope<T> {
    ok: bool,
    data: Option<T>,
    error: Option<ErrorBody>,
    meta: Meta,
}

/// 脚手架状态的序列化结构。
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StatusData {
    initialized: bool,
    product_definition_required: bool,
}

/// 参数解析错误时的稳定机器错误体。
#[derive(Serialize)]
struct ErrorBody {
    code: &'static str,
    message: &'static str,
}

/// 响应协议元数据。
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Meta {
    schema_version: &'static str,
    command: &'static str,
}

/// 执行同进程 CLI 并返回进程退出码。
pub(crate) fn run(program: &str, args: &[String]) -> i32 {
    let wants_json = args
        .iter()
        .take_while(|argument| argument.as_str() != "--")
        .any(|argument| argument == "--json");
    let argv = std::iter::once(program).chain(args.iter().map(String::as_str));
    let cli = match Cli::try_parse_from(argv) {
        Ok(cli) => cli,
        Err(error) if wants_json && error.use_stderr() => {
            return write_json(
                &Envelope::<StatusData> {
                    ok: false,
                    data: None,
                    error: Some(ErrorBody {
                        code: "cli.argument.invalid",
                        message: "参数无效，请查看 --help。",
                    }),
                    meta: Meta {
                        schema_version: "1",
                        command: "cli.parse",
                    },
                },
                2,
            );
        }
        Err(error) => {
            let code = error.exit_code();
            let _ = error.print();
            return code;
        }
    };

    let runtime = match tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
    {
        Ok(runtime) => runtime,
        Err(error) => {
            eprintln!("创建 CLI 运行时失败: {error}");
            return 70;
        }
    };
    let status = runtime.block_on(crate::scaffold_status());
    match cli.command {
        Command::Scaffold(ScaffoldArgs {
            command: ScaffoldCommand::Status,
        }) => {
            if cli.json {
                write_json(
                    &Envelope {
                        ok: true,
                        data: Some(StatusData {
                            initialized: status.initialized,
                            product_definition_required: status.product_definition_required,
                        }),
                        error: None,
                        meta: Meta {
                            schema_version: "1",
                            command: "scaffold.status",
                        },
                    },
                    0,
                )
            } else {
                write_human(status)
            }
        }
    }
}

fn write_human(status: crate::ScaffoldStatus) -> i32 {
    let initialized = if status.initialized {
        "项目脚手架已初始化"
    } else {
        "项目脚手架尚未初始化"
    };
    let product = if status.product_definition_required {
        "；仍需定义产品"
    } else {
        ""
    };
    if writeln!(std::io::stdout().lock(), "{initialized}{product}。").is_err() {
        eprintln!("写入脚手架状态失败");
        return 70;
    }
    0
}

fn write_json<T: Serialize>(envelope: &Envelope<T>, exit_code: i32) -> i32 {
    let stdout = std::io::stdout();
    let mut output = stdout.lock();
    if serde_json::to_writer(&mut output, envelope).is_err() || writeln!(output).is_err() {
        eprintln!("写入 JSON 结果失败");
        return 70;
    }
    exit_code
}

#[cfg(test)]
mod tests {
    use super::{Cli, Command, ScaffoldCommand, run};
    use clap::Parser;

    #[test]
    fn parses_scaffold_status_with_json_flag() {
        let cli = Cli::try_parse_from(["probe", "scaffold", "status", "--json"]).expect("parse");
        assert!(cli.json);
        assert!(matches!(
            cli.command,
            Command::Scaffold(args) if matches!(args.command, ScaffoldCommand::Status)
        ));
    }

    #[test]
    fn invalid_arguments_exit_with_usage_code() {
        assert_eq!(run("probe", &["unknown".into()]), 2);
        assert_eq!(run("probe", &["--help".into()]), 0);
        assert_eq!(run("probe", &["scaffold".into(), "status".into(), "--json".into()]), 0);
    }
}
