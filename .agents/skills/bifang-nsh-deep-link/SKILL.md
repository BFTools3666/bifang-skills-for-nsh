---
name: bifang-nsh-deep-link
description: 为已确认单实例的 NSH desktop 接入仅恢复主窗口的 URL Scheme，并验证冷启动、热启动和拒绝边界。
---

# NSH 恢复深链接

与 [单实例](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-single-instance/SKILL.md) 同选。在 `nsh.json` 注册由项目 ID 派生的 `app-<kebab-id>` scheme，使用官方 UrlScheme 读取当前及后续事件。只消费精确的 `app-<kebab-id>://restore`，校验后集中恢复已有窗口。拒绝其他 host、路径、参数或业务载荷。

定向验证冷启动、已运行时交付、无效值无副作用和禁用时的配置、事件及文案缺席。系统协议关联在适用的真实系统和安装形态复核。
