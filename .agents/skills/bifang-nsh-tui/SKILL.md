---
name: bifang-nsh-tui
description: 接入或维护 NSH Mixed 的终端视图，使用 Cell 布局和原生键盘行为验证终端闭环。
---

# NSH TUI

读 [运行时与目标](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md#目标与宿主)。按 `platform.idiom === "terminal"` 启用紧凑 Cell 布局，保留语言、键盘焦点、设置与退出。以生成的 `dev:tui` 运行，并在真实窄终端验证 Tab、Enter、可见选中态及退出后的终端恢复。Harness 表单的 TUI 选项用于该项运行与测试验证。

Mixed 模式可由应用的 Rust crate 注册终端原生组件。用实际宿主和对应类型声明核对组件能力。`nsh/base` 的 `Terminal` 控件与 `--target tui` 终端宿主各有用途。`Terminal` 的 `readOnly`、`palette`、`cursorBlink` 分别控制只读输入、终端颜色和光标闪烁。只读模式仍可滚动、选择和复制文本。程序启用鼠标跟踪时，`Terminal` 通过 `onData` 转发点击、拖动和滚轮，按住 Shift 可选择文字。此时浏览器的 Shift 加滚轮不回滚，iOS 不发送鼠标报告。[Terminal 属性](https://github.com/longbridge/nsh/blob/v0.12.0/website/elements/terminal.md)

项目需要交付终端包时，`nsh package --target tui` 会为当前系统和架构生成程序目录与 `.tar.gz`。发布到多个平台时分别在对应宿主构建。在项目实际分发环境解包，保留可执行程序旁的 `nsh/`，验证启动、键盘交互和退出。[官方终端打包](https://github.com/longbridge/nsh/blob/v0.12.0/website/docs/tui.md#packaging)
