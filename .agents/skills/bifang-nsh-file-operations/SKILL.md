---
name: bifang-nsh-file-operations
description: 按共用 Rust 文件合同为 NSH 映射真实文件操作及失败。
---

# NSH 文件接线

用宿主选取器的有效授权访问目标，保留权限句柄直到[提交和恢复](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-file-operations/references/file-recovery.md)结束。窗口关闭时先向任务传递取消，重开后按实际输出读回，不凭弹窗推断写入成功。

在桌面用 `nsh/desktop` 的 `FileDialog`，显式权限策略下启用 `capabilities.picker`。`openFile()`、`openFolder()`、`saveFile({ fileName, filters })` 返回绝对路径，取消返回 `null`。`openFiles()` 和 `openFolders()` 返回路径数组，取消返回 `[]`。Rust 对应 `file_dialog().open_files()` 和 `file_dialog().file_name(name).save_file()`。取消、授权被拒和读写失败要分别处理。[原生对话框](https://github.com/longbridge/nsh/blob/v0.11.0/website/modules/nsh-desktop.md#filedialog)

对话框只返回路径。在本次运行及宿主允许的范围内，`fs/promises` 可读选中文件，也可用 `readdir` 枚举选中目录和其子树。选中目录不授予写权限。`saveFile()` 授予目标文件本身的读写权限。原子保存若需在同目录创建临时文件，须为该目录声明 `capabilities.fs.write`，授权不足时保留原文件并报告。打开或定位本地文件用 `openPath`、`revealPath`，移入废纸篓用 `moveToTrash` 并核对写权限。[本地文件](https://github.com/longbridge/nsh/blob/v0.11.0/website/modules/nsh-desktop.md#local-files)

Web 用 `Picker.pickFiles({ multiple: true })` 或拖放接收文件，没有目录选择接口。移动端按需使用文件或图片选择器。逐项校验文件大小和实际可读内容。[跨端选择器](https://github.com/longbridge/nsh/blob/v0.11.0/website/modules/nsh.md#picker)

使用 [Rust 文件操作](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-file-operations/SKILL.md) 实施路径、覆盖、失败恢复和数据保留。通过现有 Rust API 或 Mixed 的窄 NSH native module 导出结果和稳定错误。 验证实际宿主调用和隔离目录中的数据保留。
