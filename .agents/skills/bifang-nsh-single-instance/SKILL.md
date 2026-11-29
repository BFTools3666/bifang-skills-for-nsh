---
name: bifang-nsh-single-instance
description: 为已选 NSH desktop 单实例使用官方 singleInstance 与 reopen，验证第二次启动恢复已有窗口。
---

# NSH 单实例

经桌面选择确认后在 `nsh.json` 声明 `singleInstance: true`，现有应用使用 `Application.on("reopen")` 恢复并聚焦同一主窗。关闭时删除对应声明，仍按所选窗体生命周期处理正常恢复。用真实二次启动验证只有一个长期主进程、窗口和既有状态保持。若还选择 URL Scheme，由 [深链接 Skill](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-deep-link/SKILL.md) 处理输入与启动时序。
