//! 桌面端同进程 stdio MCP 工具服务；复用端内 Rust 逻辑且不污染标准输出。

use std::error::Error;

use rmcp::{
    Json, ServerHandler, ServiceExt,
    handler::server::wrapper::Parameters,
    model::{Implementation, ServerCapabilities, ServerConfig},
    schemars::{self, JsonSchema},
    service::ServerInitializeError,
    tool, tool_handler, tool_router,
    transport::stdio,
};
use serde::{Deserialize, Serialize};

#[derive(Deserialize, JsonSchema)]
#[serde(deny_unknown_fields)]
struct StatusRequest {}

#[derive(Serialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
struct StatusResponse {
    initialized: bool,
    product_definition_required: bool,
}

#[derive(Clone, Default)]
struct ScaffoldServer;

#[tool_router]
impl ScaffoldServer {
    #[tool(
        name = "status",
        description = "Read the client scaffold status.",
        annotations(
            read_only_hint = true,
            destructive_hint = false,
            idempotent_hint = true,
            open_world_hint = false
        )
    )]
    async fn status(&self, Parameters(_): Parameters<StatusRequest>) -> Json<StatusResponse> {
        let status = crate::scaffold_status().await;
        Json(StatusResponse {
            initialized: status.initialized,
            product_definition_required: status.product_definition_required,
        })
    }
}

#[tool_handler]
impl ServerHandler for ScaffoldServer {
    fn get_info(&self) -> ServerConfig {
        ServerConfig::new(ServerCapabilities::builder().enable_tools().build()).with_server_info(
            Implementation::new(env!("CARGO_PKG_NAME"), env!("CARGO_PKG_VERSION")),
        )
    }
}

async fn serve() -> Result<(), Box<dyn Error>> {
    match ScaffoldServer.serve(stdio()).await {
        Ok(server) => server.waiting().await.map(|_| ()).map_err(Into::into),
        Err(ServerInitializeError::ConnectionClosed(_)) => Ok(()),
        Err(error) => Err(error.into()),
    }
}

/// 按传入参数执行版本查询或启动 stdio MCP 服务循环。
pub(crate) fn run(program: &str, args: &[String]) -> i32 {
    match args {
        [flag] if flag == "--version" => {
            println!("{program} v{}", env!("CARGO_PKG_VERSION"));
            0
        }
        [] => {
            let runtime = match tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
            {
                Ok(runtime) => runtime,
                Err(error) => {
                    eprintln!("MCP runtime: {error}");
                    return 1;
                }
            };
            match runtime.block_on(serve()) {
                Ok(()) => 0,
                Err(error) => {
                    eprintln!("MCP stdio: {error}");
                    1
                }
            }
        }
        _ => {
            eprintln!("Usage: {program} mcp [--version]");
            2
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{ScaffoldServer, StatusRequest, run};
    use rmcp::{ServerHandler, handler::server::wrapper::Parameters};

    #[test]
    fn exposes_tools_capability_and_version() {
        let info = ScaffoldServer.get_info();
        assert!(info.capabilities.tools.is_some());
        assert_eq!(info.server_info.name, env!("CARGO_PKG_NAME"));
        assert_eq!(run("probe", &["--version".into()]), 0);
        assert_eq!(run("probe", &["--unexpected".into()]), 2);
    }

    #[tokio::test(flavor = "current_thread")]
    async fn status_tool_reads_shared_state() {
        let result = ScaffoldServer.status(Parameters(StatusRequest {})).await;
        assert!(result.0.initialized);
    }
}
