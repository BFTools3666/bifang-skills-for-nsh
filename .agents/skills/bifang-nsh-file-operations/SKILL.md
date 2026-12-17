---
name: bifang-nsh-file-operations
description: 按共用 Rust 文件合同为 NSH 映射真实文件操作及失败。
---

# NSH 文件接线

用宿主选取器的有效授权访问目标，保留权限句柄直到[提交和恢复](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-file-operations/references/file-recovery.md)结束。窗口关闭时先向任务传递取消，重开后按实际输出读回，不凭弹窗推断写入成功。

桌面系统交互优先用 `nsh/desktop`。打开本地文件或在文件管理器中显示它用 `openPath`、`revealPath`，检查绝对路径及读授权。保存位置用 `pickSavePath`，需要 `capabilities.picker`，取消返回 `null`。选择路径不会写文件，写入和 `moveToTrash` 仍须 `capabilities.fs.write` 覆盖。三个桌面以外的目标须提供适用入口。[本地文件 API](https://github.com/longbridge/nsh/blob/v0.10.0/website/modules/nsh-desktop.md#local-files)

桌面和 Web 选目录用 `nsh` 的 `Picker.pickFolder()`，结果为含 `relativePath` 的文件列表，取消返回空数组。最多 100 项，超限拒绝。逐项检查未读内容、路径和大小，移动端改用支持的单文件或图片选择器。[选择目录](https://github.com/longbridge/nsh/blob/v0.10.0/website/modules/nsh.md#pickerpickfolder)

使用 [Rust 文件操作](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-file-operations/SKILL.md) 实施路径、覆盖、失败恢复和数据保留。通过现有 Rust API 或 Mixed 的窄 NSH native module 导出结果和稳定错误。 验证实际宿主调用和隔离目录中的数据保留。
