---
name: bifang-nsh-external-process
description: 按共用 Rust 进程合同为 NSH 接入受限的真实外部程序。
---

# NSH 进程接线

随桌面应用交付的辅助程序通过 `nsh.json` 的 `assets` 登记，按目标放入 `macos`、`windows` 或 `linux` 配置。用 `process.run` 或 `process.spawn` 指定固定的 `asset:/` 路径，用户输入只作经校验的参数。应用自带程序可直接执行，来自 OTA、扩展或嵌入宿主的程序需对应的 `process.execute` 授权。`nsh run` 通过 HTTP 提供资源，须在打包应用内验证真实调用。[随包程序](https://github.com/longbridge/nsh/blob/v0.11.1/website/docs/packaging.md#programs-and-other-files) · [进程授权](https://github.com/longbridge/nsh/blob/v0.11.1/website/modules/standard-modules.md)

使用 [Rust 外部进程](https://github.com/BFTools3666/bifang-skills-for-rust/blob/main/.agents/skills/bifang-rust-external-process/SKILL.md) 核对驱动、参数、输出、取消与回收。通过现有 Rust API 或 Mixed 的窄 NSH native module 导出结果和稳定错误。 用受控进程夹具验证实际宿主映射。
