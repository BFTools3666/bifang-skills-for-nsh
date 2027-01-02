---
name: bifang-nsh-about
description: 为已选 NSH 桌面应用接入关于页，使用已确认的双语品牌、版本和嵌入式离线更新日志。
---

# NSH 关于页

选 `nsh.desktop` 与 `nsh.about`，从 `ui.brand-support` 取得联系方式、致谢和免责声明，省略品牌资料时使用其默认资料（无需询问）。由 [生成器](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/SKILL.md) 消费派发的 `brandSupportRoot`。用 `nsh/i18n` 管理文案，版本从应用元数据读取，更新日志按两个语言分别从随包资源加载。已有项目按现有面板和 native module 接线，验证日志展开、切换语言、窄窗口和空日志状态。正式构建提供同一版本的两份已审阅日志给 `HARNESS_RELEASE_NOTES_ZH_PATH` 和 `HARNESS_RELEASE_NOTES_EN_PATH`。
