# NSH OTA 增量基线与补丁还原校验

按[打包与签发规则](ota-packaging-and-keys.md)同时提供完整 OTA 包和可用的增量条目。应用通过更新 API 让框架选包。不要以显示版本判断基线，也不要自行操作框架内部文件。

## 暂存包也可能命中

新候选出现时先使旧重启操作失效，保留仍可验证的暂存包。NSH 0.12.0 在 `package.deltas` 非空时，先检查暂存包身份是否匹配补丁的 `result`。已是目标且复验通过时，无需再下载包体。否则依次从试运行包、已确认健康的包、待生效的暂存包中寻找匹配 `base` 的内容。此顺序属于该版本的[选包实现](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-core/src/runtime/updater.rs#L2260-L2299)，升级后应复核。

## 区分三组校验

| 对象 | 核对内容 |
| --- | --- |
| 完整 `.nshpkg` | 完整包条目的 `sha256` 和 `size` 校验实际下载的文件。 |
| 增量 `.nshpatch` | 增量条目的 `sha256` 和 `size` 只校验补丁文件。 |
| 还原前后的包 | `base` 和 `result` 分别对应旧包和目标包的原始编码身份。同一签名包压缩前后身份相同，传输文件摘要可能不同。还原后核对 `result`，再验证信任链、签名、应用 ID、构建号和宿主兼容性，全部通过才可暂存。 |

基线不匹配、超过补丁处理上限或补丁应用失败时可退回完整 OTA 包，完整包仍须独立校验。底层确认传输取消时停止，不继续下载完整包。JS 的 `downloadPackage(onProgress)` 与原生整包的 `downloadUpdate(onProgress, { signal })` 参数不同，不能向前者套用后者的取消接口。[包身份定义](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-package/src/package.rs#L554-L577) · [失败与取消分支](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-core/src/runtime/updater.rs#L2192-L2249)

## 最小回归

分别统计清单、补丁和完整 OTA 包的请求数与传输字节。用相同显示版本、不同构建号的 A 和 B 验证以下路径。

- A 已暂存且尚未运行，B 只有 A 到 B 的增量条目。命中 A 时只取补丁。B 已暂存且复验通过时不取包体。没有匹配基线时只取完整 OTA 包。
- 对同一签名包分别使用压缩与原始编码，核对相同包身份。另有 `NshTrust` 嵌入宿主时，向其应用该身份的吊销记录，两种编码都应被拒绝。
- 分别篡改补丁、提供文件摘要正确但还原结果不匹配的补丁。错误结果均不得激活。仅当回退的完整包验证通过才可暂存。另在底层模拟取消，断言完整包请求数为零。
