// 检索词、角色与应加载指南的对照。Harness 的提交检查按此核对本包的检索和加载结果。
import { NSH_STABLE_VERSION as version } from '../.agents/skills/desktop-add-nsh-adapter/scripts/nsh_runtime_policy.mjs';

const ui = [
  'NSHM 空模块', 'NSHM空模块接入', 'NSHM空模块接入时未使用依赖的警告', 'cargo::unused_dependencies',
  'cargo::unused_workspace_dependencies', 'unused dependency', 'unused workspace dependency',
  'nsh:update', 'nsh:remove', 'nsh update', 'nsh remove', 'NSHM更新', 'NSHM 移除', 'NSHM 依赖同步',
  'NSHM 依赖清理', 'NSHM 更新与移除', 'NSHM更新、移除时的Cargo工作区依赖同步', 'nsh:add', 'nsh add',
  'NSHM 接入', 'NSHM Cargo 工作区依赖登记', 'TSX', 'NSHM', 'TSX NSHM', 'TSX开发', 'NSHM开发',
  'TSX 开发', 'NSHM 开发', '原生模块', '请求编排', '事件订阅', 'nsh compat record', 'nsh compat check',
];
const framework = ['NSH 从零验证', 'NSH 从零回归', 'NSH 本地回归', 'NSH 提交前检查', 'NSH 回归耗时', 'NSH 文档提交', 'NSH CLI 回归测试', 'NSH CLI 补丁包未选用', 'NSH 补丁警告', 'patch was not used in the crate graph', 'NSH crates.io',
  'NSH 升级', 'NSH升级', 'NSH 框架升级', '升级 NSH', 'NSH 0.11', `NSH ${version}`, 'NSH0.11', `NSH${version}`, `升级NSH到${version}`,
  `升级NSH相关知识到${version}`, 'NSH 工具链', 'nsh vendor'];
const platform = ['MediaSession', 'UrlScheme'];
const testing = ['nsh test --changed', 'nsh-unknown-key', 'nsh-invalid-value'];
const gui = ['AlertDialog.show', 'RichEditor', 'DataTable', 'ShortcutInput', 'sharedScope', 'sharedResize', 'onColumnMove'];
const updates = ['升级', '应用升级', '升级逻辑', '强更'];
const combined = ['TSX、NSHM 和升级逻辑', '验证升级、NSHM以及TSX的开发标准', 'TSX NSHM 升级逻辑',
  '从零创建一个NSH测试项目，验证升级、NSHM以及TSX的开发标准能否被正确检索、加载和执行'];
const ref = 'skills/desktop-add-nsh-adapter/references/';
const dev = ref + 'tsx-and-nshm.md';
const update = 'skills/bifang-nsh-app-update/SKILL.md';
const ota = 'skills/bifang-nsh-app-update/references/ota-packaging-and-keys.md';
const qa = 'skills/bifang-qa/references/app-update-check.md';
const runtime = ref + 'runtime-and-capabilities.md';
const matrix = [
  ...ui.map(q => ['developer', q, [dev]]),
  ...updates.map(q => ['developer', q, [update, qa]]),
  ...framework.map(q => ['developer', q, [runtime]]),
  ...platform.map(q => ['developer', q, [ref + 'platform-capabilities.md']]),
  ...testing.map(q => ['developer', q, [ref + 'testing.md']]),
  ...[...gui, 'FileDialog.openFolder', 'FileDialog.saveFile'].map(q => ['developer', q, [ref + 'nsh-gui.md']]),
  ['developer', 'Extensions.install', [update]],
  ['developer', 'Extensions.uninstall', [update]],
  ...combined.map(q => ['developer', q, [dev, update, qa]]),
  ['developer', '宿主能力', [update]],
  ['developer', '应用更新', [update, ota, qa]],
  ['developer', '热更新', [update]],
  ['developer', 'OTA', [update, ota, qa]],
  ['developer', 'TSX NSHM 升级逻辑 OTA', [dev, update, ota, qa]],
  ['developer', '验证升级', [update, qa]],
  ['developer', '升级NSHM', [dev]],
  ['developer', '共享订阅与请求乱序', [ref + 'async-consistency.md', 'skills/bifang-rust-best-practices/references/async-cancellation.md']],
  ['project-manager', '首发整包', [update, qa]],
  ['project-manager', 'TSX 与 NSHM', [dev]],
  ['tester', '强更', [update, qa]],
  ['tester', '升级逻辑', [update, qa]],
  ['tester', 'NSHM TSX OTA', [dev, update, ota, qa]],
  ['operations', 'OTA 打包', [update, ota, qa]],
  ['operations', 'nshpkg --previous-package', [update, ota]],
  ...['asset:/', 'nsh symbolicate'].map(q => ['operations', q, ['skills/bifang-package-nsh/SKILL.md']]),
  ...['开发新功能', '无关问题', '升级依赖', '升级 Harness'].map(q => ['developer', q, []]),
];

const appTopics = [...updates, '应用更新', 'OTA', '宿主能力', 'Extensions.install', 'Extensions.uninstall', 'nshpkg --previous-package'];
const variants = ['ｎｓｈｍ开发', 'TSX / NSHM'];
const queries = [...ui, ...framework, ...platform, ...testing, ...gui, ...appTopics, ...combined, ...variants];
const exclusions = ['TSX9开发', 'NSHM Axum', 'TSX、NSHM，未知词'];
export { appTopics, combined, exclusions, matrix, queries, runtime, update, variants };
