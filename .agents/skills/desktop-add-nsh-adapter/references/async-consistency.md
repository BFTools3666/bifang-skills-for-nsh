# 读取调度与释放

单个组件的读取优先用官方 [resource](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/reactivity.md#resource)。将加载函数的 `signal` 与超时通过 `AbortSignal.any([signal, AbortSignal.timeout(10000)])` 合并，传给 `fetch`。在加载函数内检查状态、限量读完并校验响应体，确保取消覆盖整个请求。组件释放或新一轮加载会中止旧请求并忽略旧结果。刷新用 `refetch()`。

只有跨组件共享、按查询范围去重且需要隐藏暂停等额外调度时，再使用下面的读取槽。缓存由应用会话或窗口负责，按数据范围建立读取槽。Signal 承载数据、pending 和错误。Effect 只观察稳定的选择键、版本与生命周期，读取派生显示值时避免把结果重新引入触发条件。切换范围应先解绑旧槽再显示新槽。跨窗口是否共享由实际数据隔离要求决定。

[读取槽参考实现](examples/read-slot.mjs)可独立运行在 JS 测试中。每槽对应一个不可变查询范围。使用 `observe(listener)` 建立订阅，在 cleanup 取消订阅。`invalidate()` 合并同一轮事件，主动失效时原请求的成功和失败同时过期。`visible(false)` 暂停新的读取，恢复只消费积累的失效。最后一个观察者离开后停止接收结果，拥有者销毁时 `dispose()` 并从有界缓存移除。

在 effect 中读取 `nsh` 的 [lifecycle()](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#lifecycle)，进入 `background` 时暂停，`inactive` 仅表示失焦，内容仍可见。桌面多窗口还要结合对应窗口的 [win.state()?.visible](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-desktop.md#the-windows-state-and-the-displays) 驱动读取槽。电脑从睡眠中唤醒时前后台状态可能没变，可观察 [wakeCount()](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#wakecount) 的变化来检查连接。

观察者独占且可取消的原生任务另传取消句柄，清理时通知 Rust，仍要忽略过期返回。不可取消的桥接依靠请求身份。长任务回报进度，结束前核对最新版本。同一范围刷新可保留数据，切换范围禁用旧显示。事件只影响订阅范围，计时器仅补充缺少通知的来源。订阅、定时器和原生资源各自有明确释放点。

重新挂载时按[订阅与首读](headless-services.md#订阅与首读)消除事件空窗。已有写命令时按[写入回执](write-receipts.md)使写前读取失效，避免旧结果覆盖新状态。

以受控 Promise 验证并行订阅、A 晚于 B 成功或失败、隐藏与恢复、全部卸载。另在真实宿主检查计时器、窗口关闭和事件解绑。
