---
name: bifang-nsh-tray
description: 为已选 NSH desktop 托盘使用官方 Tray 和 WindowRef，实现关窗隐藏、双语菜单、显示和退出。
---

# NSH 托盘

从桌面 profile 核对 `system_tray`，按 [桌面生命周期](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md#官方能力优先) 复用现有主窗口引用。启用时用 Tray 菜单恢复现有主窗、显式退出，关闭动作隐藏窗口，`application.quitMode` 取 `explicit`。禁用时核对 Tray 资源及处理器缺席，并恢复 `lastWindowClosed`。在已选系统验证关窗、二次恢复、两种语言和退出。
