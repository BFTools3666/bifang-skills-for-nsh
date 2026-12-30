# NSH 签名扩展按需安装与激活恢复

本指南适用于原生应用。网站扩展随[站点构建与部署](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/extensions.md#ship-it-with-the-app)更新。

只需减少传输字节时优先评估[应用 OTA 增量](ota-delta.md)。需要独立安装、替换或卸载模块时再评估签名扩展。扩展与宿主共享 VM、权限和存储。接入前核对可信来源、宿主 ID、扩展 ID、`extensions.roots` 和 `extensions.api`，确认 API 主版本相同且宿主次版本满足最低要求。

## 下载与激活分开验收

1. 运行时选源时按[签名扩展配置](../SKILL.md)设置更新源和清单公钥。应用更新与扩展检查、下载共用调度，避免同一运行环境中的重叠操作。
2. 调用 `checkForExtension(id, { url })` 后，仅把该 ID 的最新有效结果传给 `downloadExtension(available)`。NSH 0.12.0 会比对 ID 和构建号。结果已过期时重新检查，不能将旧确认沿用到新构建。
3. 下载后可等到下次启动调用 `Extensions.activate(api)`。需要立即生效时，先由宿主完成 `Extensions.activate(api)` 初始化，再调用 `Extensions.install(id)`。同时处理调用拒绝和返回 `ok: false`，参见[独立示例中的 installChecked](examples/update-flow.mjs)。

## 区分导入、激活和恢复失败

NSH 0.12.0 先导入并校验新模块，再清理旧实例。导入失败时旧实例应继续可用。若新模块在激活时失败，框架会尝试恢复旧实例。恢复也可能失败，需单独检查可用性并报告，不能只凭安装返回值断言已经恢复。扩展应在激活中途失败时清理已创建的订阅，成功时返回清理函数，替换或卸载时释放资源。

[扩展检查与下载](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-core/src/runtime/updater.rs#L2442-L2547) · [安装与恢复实现](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-js/src/extensions.rs#L408-L454)

## 最小回归

- 同一扩展先查到构建 2，再查到构建 3。用构建 2 的结果下载应被拒绝，重新确认后仅下载 3。只下载时不宣告激活成功。
- 让安装调用分别拒绝和返回 `ok: false`，两者均不得报告成功。模拟导入失败，确认旧实例未被清理。模拟激活失败，确认旧实例恢复。两种情况下各发送一次事件，旧实例均只收到一次。
- 再令旧实例恢复失败，明确报告扩展不可用，检查订阅无残留。卸载后保留防回滚记录。
