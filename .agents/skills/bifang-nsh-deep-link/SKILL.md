---
name: bifang-nsh-deep-link
description: 为已确认单实例的 NSH desktop 接入仅恢复主窗口的 URL Scheme，并验证冷启动、热启动和拒绝边界。
---

# NSH 恢复深链接

与 [单实例](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/bifang-nsh-single-instance/SKILL.md) 同选。在 `nsh.json` 注册由项目 ID 派生的 `app-<kebab-id>` scheme，在主窗口初始化时订阅 `UrlScheme.on("open", …)` 处理启动和运行中的链接。macOS 打包应用可能先执行入口再收到系统链接，首次 `UrlScheme.url()` 返回 `null` 时仍需保留订阅。[URL Scheme](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#urlscheme)只消费精确的 `app-<kebab-id>://restore`，校验后集中恢复已有窗口。拒绝其他 host、路径、参数或业务载荷。

定向验证冷启动、已运行时交付、无效值无副作用和禁用时的配置、事件及文案缺席。Linux 由 NSH 登记协议处理程序，已有默认处理程序时保留用户选择。用实际安装包核对系统关联。邮件应用可另行声明 `mailto`，其收件人和正文按外部输入校验，恢复窗口的入口仍只接受固定 URL。[邮件链接](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh.md#email-links)
