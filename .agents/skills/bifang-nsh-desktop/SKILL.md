---
name: bifang-nsh-desktop
description: 接入或维护 NSH Mixed 桌面宿主、多窗口、菜单和退出行为，适用于 Windows、macOS 与 Linux 桌面。
---

# NSH 桌面与多窗口

读 [NSH 图形标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/nsh-gui.md) 的桌面章节。已有项目从 Cargo `nsh-targets` 和 `nsh.json` 确认目标，选用生成器时把 `nsh.desktop` 和已确认的附加能力放进完整计划。

使用官方 `Window`、`WindowRef`、`Menu` 与 `Application`，给具体窗口声明所需权限。窗口独立关闭，托盘禁用时采用 `lastWindowClosed`。验证再打开、恢复焦点、各窗独立关闭、最后一窗退出、侧栏和语言主题同步。托盘、单实例和 URL Scheme 各由其专项入口接线。

首次命令行启动通过 `Application.launch()` 读取 `args` 与 `cwd`，相对路径按启动目录解析。开发时用 `npm run dev:desktop -- -- <参数>` 把参数传给应用。Windows 和 Linux 启用单实例后通过 `secondInstance` 接收后续启动参数，按外部输入校验路径和选项。macOS 重新打开应用时不发送 `secondInstance`，Finder 打开的文件从 `openFiles` 获取。窗口恢复与聚焦走 `reopen`。应用自绘窗控用 `titleBar.controls: "app"`，在目标系统验收拖动区域、缩放与关闭。[启动参数](https://github.com/longbridge/nsh/blob/v0.10.0/website/modules/nsh-desktop.md#single-instance)
