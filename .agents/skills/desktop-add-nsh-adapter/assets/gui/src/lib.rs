//! NSH Mixed 模式的原生模块入口；默认端内实现，按需接入本地 NSHM 或跨程序共享库。
use nsh_core::prelude::*;

__DESKTOP_EXTENSION_MODULES__

__SCAFFOLD_STATUS_DEF__

/// 提供应用级原生宿主能力入口。
#[module]
pub struct Scaffold;

#[module]
impl Scaffold {
    /// 返回应用工程状态；当显式接入了共享 Core 时委托给共享 Core。
    pub async fn status() -> bool {
        __SCAFFOLD_STATUS_BODY__
    }

    __BACKEND_STAGE_METHOD__

    __RELEASE_NOTES_METHOD__
}

__DESKTOP_DISPATCH_IMPL__

/// 导出明确的原生模块映射，不在 UI 桥接层复制跨端共享业务规则。
#[native_module("__PROJECT_ID__/native")]
fn native(registry: &mut Registry) {
    __DESKTOP_DISPATCH_CALL__
    registry.module::<Scaffold>();
}
