---
name: bifang-nsh-desktop
description: 接入或维护 NSH Mixed 桌面宿主、多窗口、菜单和退出行为，适用于 Windows、macOS 与 Linux 桌面。
---

# NSH 桌面与多窗口

读 [NSH 图形标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/nsh-gui.md) 的桌面章节。已有项目从 Cargo `nsh-targets` 和 `nsh.json` 确认目标，选用生成器时把 `nsh.desktop` 和已确认的附加能力放进完整计划。

使用官方 `Window`、`WindowRef`、`Menu` 与 `Application`，给具体窗口声明所需权限。窗口独立关闭，托盘禁用时采用 `lastWindowClosed`。验证再打开、恢复焦点、各窗独立关闭、最后一窗退出、侧栏和语言主题同步。托盘、单实例和 URL Scheme 各由其专项入口接线。
