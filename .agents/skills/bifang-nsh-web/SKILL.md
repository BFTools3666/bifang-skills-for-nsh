---
name: bifang-nsh-web
description: 接入或维护 NSH Mixed 浏览器目标，验证响应式布局、浏览器交互和静态站点制品。
---

# NSH 浏览器目标

在浏览器标签页挂起和恢复时核对事件订阅，切换数据源时作废过期结果，回流后检查焦点、滚动归属和完整标签。按[读取调度](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/async-consistency.md)和[预取范围](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/host-performance.md)检查。

读 [NSH 图形标准](https://github.com/BFTools3666/bifang-skills-for-nsh/blob/main/.agents/skills/desktop-add-nsh-adapter/references/nsh-gui.md)，使用生成的 `npm run dev:web` 在浏览器检查。按可用宽度回流导航，复用主题、语言和可访问控件。保留指针、键盘及窄屏可见操作。构建实际静态站点时，从 `nsh.package` 获取对应目标命令，核对包内资源和浏览器真实运行。

使用 GPU 视图时，Web 后端通过 WebGPU 绘制。验证支持和缺少 WebGPU 的浏览器，给无法使用 GPU 的环境提供可操作的回退。跨视图拖放时验证拖入、移出、拒绝和取消，确保键盘用户也能完成同一动作。
