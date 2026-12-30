---
name: bifang-nsh-desktop
description: 接入或维护 NSH Mixed 桌面宿主、多窗口、自绘标题栏、原生窗控、菜单和退出行为，适用于 Windows、macOS 与 Linux 桌面。
---

# NSH 桌面与多窗口

以窗口为单位持有订阅。托盘隐藏、最小化、失焦与销毁分别处理，恢复时保留选择和阅读位置，跨窗口只广播失效范围。复测键盘、触控板与跨屏缩放。按[读取调度](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/async-consistency.md)和[预取范围](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/host-performance.md)检查。

读 [NSH 图形标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/nsh-gui.md) 的桌面章节。已有项目从 Cargo `nsh-targets` 和 `nsh.json` 确认目标，选用生成器时把 `nsh.desktop` 和已确认的附加能力放进完整计划。

需要限制系统录屏时，在创建窗口时设置 `<Window capture={false}>`，分别核对 macOS 和 Windows 10 2004 及以上版本。同时检查窗口内 `nsh/base` 的弹出层、菜单和提示。系统菜单及系统对话框仍可能被捕获。macOS 27.2 反复切换该属性时可能失效，敏感窗口应从创建起保持关闭捕获。其余平台可能照常捕获，敏感内容仍需应用控制展示。[窗口属性](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-desktop.md)

使用官方 `Window`、`WindowRef`、`Menu` 与 `Application`，给具体窗口声明所需权限。窗口独立关闭，托盘禁用时采用 `lastWindowClosed`。验证再打开、恢复焦点、各窗独立关闭、最后一窗退出、侧栏和语言主题同步。托盘、单实例和 URL Scheme 各由其专项入口接线。

首次命令行启动通过 `Application.launch()` 读取 `args` 与 `cwd`，相对路径按启动目录解析。开发时用 `npm run dev:desktop -- -- <参数>` 把参数传给应用。Windows 和 Linux 启用单实例后通过 `secondInstance` 接收后续启动参数，按外部输入校验路径和选项。macOS 重新打开应用时不发送 `secondInstance`，Finder 打开的文件从 `openFiles` 获取。链接的接收时机见 [平台能力](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/platform-capabilities.md)。窗口恢复与聚焦走 `reopen`。macOS 分别测试隐藏、最小化后点击 Dock。Windows 从全局快捷键或托盘打开普通窗口时默认取得键盘焦点，需要保留原焦点时设 `activate={false}`。Linux Wayland 在弹层打开时隐藏窗口，再从托盘恢复，确认首次激活、键盘和指针交互正常。[启动参数](https://github.com/longbridge/nsh/blob/v0.12.0/website/modules/nsh-desktop.md#single-instance)

## 自绘标题栏与原生窗控

保留系统按钮时用 `titleBar: { style: "hidden", controls: "system" }`。分栏各放一个 `nsh/base` 的 `TitleBar`，由它处理拖动、双击和窗控避让。0.12 会把 `class` 或 `style` 的左右内边距加到实际重叠宽度上。直接设置设计所需的间距，去掉只为留白添加的包装层和重复的窗控宽度。`transform` 不改变避让计算使用的布局位置。[官方标题栏](https://github.com/longbridge/nsh/blob/v0.12.0/website/elements/title-bar.md)

独立覆盖层无法放进 `TitleBar` 时，再自行计算可用区间。渲染时通过 `nsh/desktop` 的 `currentWindow()` 取得目标窗口 `win`。以下示例只处理位于窗口内容区内的矩形，`bar` 取自 `win.titleBar()`，`rect` 与内容宽度 `width` 取自同一轮布局。返回值是窗口坐标中的水平区间，`null` 表示没有可用宽度，此时收起或另排内容。物理左右不跟随文字方向交换。[官方布局用例](https://github.com/longbridge/nsh/blob/v0.12.0/crates/nsh-base/tests/base/title_bar.rs)

```js
function overlaySpan(width, bar, rect) {
  const overlaps = rect.y < bar.height && rect.y + rect.height > 0
  const start = overlaps ? Math.max(rect.x, bar.left) : rect.x
  const end = Math.min(rect.x + rect.width, overlaps ? width - bar.right : width)
  return end > start ? [start, end] : null
}
```

`TitleBar` 内的按钮、输入框和链接保留点击行为。自定义拖动区内需要局部禁用拖动时才用 `<View desktop={{ windowDrag: false }}>`。纯装饰层用 `style={{ pointerEvents: "none" }}` 让指针穿透，背景保留拖动。应用自行绘制窗控时用 `titleBar.controls: "app"`，在目标系统验收拖动、缩放与关闭。

原生测试窗显式采用与实际窗口相同的标题栏配置，只放长标题和一个计数按钮。缩窄窗口、放大字号、最大化再还原，逐次核对标题和按钮不遮挡窗控。单击按钮只加一且窗口不移动，拖动空白处可移动窗口且计数不变。按宿主实际边框比较 `bounds` 与 `contentBounds`，例如 Windows 保留侧边框时只核对顶边对齐。
