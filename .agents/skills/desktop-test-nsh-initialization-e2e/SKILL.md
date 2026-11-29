---
name: desktop-test-nsh-initialization-e2e
description: 按已选平台验证 NSH Mixed 工程，执行非空 Rust 和 NSH 回归并在目标宿主观察真实行为。
---

# NSH 目标验证

从 Cargo、实际应用和 [运行时合同](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/runtime-and-capabilities.md) 确认项目版本、目标和可执行入口。生成器创建的中性工程可用以下定向检查。

```text
npm test -- --rust-package <id>_core --rust-test tests::reports_that_product_definition_is_required
npm run nsh:check
npm run nsh:test -- --test <id>_nsh/App.test.tsx
npm run nsh:test -- --test <id>_nsh/App.platform.test.tsx
```

测试文件以实际生成或维护的文件为准。桌面用当前宿主核对多窗口、打开和关闭、再次启动及已选托盘/深链。TUI 用专属测试和 `dev:tui` 在真实终端核对键盘与退出。移动在真实运行的模拟器或设备验导航和安全区，Web 在浏览器验实际页面。需要验安装或 URL 系统关联时，使用对应 `nsh.package` 产物。结束时还原验证改动的偏好或注册，记录真实运行环境、命令和观察结果。
