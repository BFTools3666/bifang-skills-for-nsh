---
name: bifang-nsh-file-operations
description: 按共用 Rust 文件合同为 NSH 映射真实文件操作及失败。
---

# NSH 文件接线

用宿主选取器的有效授权访问目标，保留权限句柄直到[提交和恢复](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-file-operations/references/file-recovery.md)结束。窗口关闭时先向任务传递取消，重开后按实际输出读回，不凭弹窗推断写入成功。

在桌面用 `nsh/desktop` 的 `FileDialog`，显式权限策略下启用 `capabilities.picker`。`openFile()`、`openFolder()`、`saveFile({ fileName, filters })` 返回绝对路径，取消返回 `null`。`openFiles()` 和 `openFolders()` 返回路径数组，取消返回 `[]`。Rust 对应 `file_dialog().open_files()` 和 `file_dialog().file_name(name).save_file()`。取消、授权被拒和读写失败要分别处理。[原生对话框](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-desktop.md#filedialog)

对话框只返回路径。在本次运行及宿主允许的范围内，`fs/promises` 可读选中文件，也可用 `readdir` 枚举选中目录和其子树。选中目录不授予写权限。`saveFile()` 授予目标文件本身的读写权限。原子保存若需在同目录创建临时文件，须为该目录声明 `capabilities.fs.write`，授权不足时保留原文件并报告。打开或定位本地文件用 `openPath`、`revealPath`，移入废纸篓用 `moveToTrash` 并核对写权限。[本地文件](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-desktop.md#local-files)

文件拖入用 `onFileDragOver` 提示，在 `onFileDrop` 按实际 `modifiers` 决定操作。拖入未释放时没有授权。收到的 `file:` URL 仅授予本次运行的对应路径读取，拖入目录可列直接条目，子项读取仍需授权。拖放虚拟文件时 `uris` 可能为空，逐项检查 `files` 的 `status`。网页链接单独从 `links` 读取。[文件拖放](https://github.com/longbridge/nsh/blob/v0.12.0/website/elements/view.md#desktop-file-drops)

Web 用 `Picker.pickFiles({ multiple: true })` 或拖放接收用户文件，应用私有文件使用 HTTPS 或 localhost 下的 `fs/promises` 和 OPFS。浏览器不支持 OPFS 时处理 `ERR_FEATURE_UNAVAILABLE_ON_PLATFORM`，不支持原子移动时 `rename` 可返回 `ENOTSUP`。移动端按需使用文件或图片选择器。逐项校验文件大小和实际可读内容。[跨端选择器](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#picker)

常规小文件优先使用官方 `fs/promises`。`readFile`、`writeFile` 各限 64 MiB，单个 VM 未完成的读写共享 64 MiB 配额。大文件、原子替换和失败恢复按实际语义选用 [Rust 文件操作](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-file-operations/SKILL.md)，通过现有 Rust API 或 Mixed 的窄 NSH native module 导出结果和稳定错误。验证实际宿主调用和隔离目录中的数据保留。[官方文件操作与限制](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/standard-modules.md#files)
