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
  'NSH 升级', 'NSH升级', 'NSH 框架升级', '升级 NSH', 'NSH 0.12', `NSH ${version}`, 'NSH0.12', `NSH${version}`, `升级NSH到${version}`,
  `升级NSH相关知识到${version}`, 'NSH 知识库', `升级NSH知识库 到${version}`, 'NSH 工具链', 'nsh vendor'];
const platform = ['MediaSession', 'UrlScheme', 'Notifications.show', 'Notifications.on', 'Photos.pickVideo', 'WebView', 'injectJavaScript'];
const testing = ['__eh_frame section too large', 'nsh test --changed', 'nsh test --attach', 'ERR_NSH_TEST_COVERED', 'role:splitter', 'nsh-unknown-key', 'nsh-invalid-value'];
const gui = ['AlertDialog.show', 'RichEditor', 'DataTable', 'ShortcutInput', 'sharedScope', 'sharedResize', 'onColumnMove',
  'selectionMenu', 'contextMenu', 'LayoutAnimation', 'smoothWheel', 'wheelMomentum', 'onFileDragOver', 'spellCheck'];
const titleBar = ['自定义标题栏避让原生窗控并保留拖动区域', '自绘标题栏保留系统按钮', 'NSH 标题栏按钮无法点击',
  'NSH custom title bar', 'custom title bar with native window controls', 'titleBar.controls', 'win.titleBar()', 'windowDrag', 'TitleBar'];
const manifests = ['updater.replaces', 'nsh update-manifest', 'nsh update-manifest --channel'];
const updates = ['升级', '应用升级', '升级逻辑', '强更'];
const combined = ['TSX、NSHM 和升级逻辑', '验证升级、NSHM以及TSX的开发标准', 'TSX NSHM 升级逻辑',
  '从零创建一个NSH测试项目，验证升级、NSHM以及TSX的开发标准能否被正确检索、加载和执行'];
const ref = 'skills/desktop-add-nsh-adapter/references/';
const dev = ref + 'tsx-and-nshm.md';
const mixed = ref + 'mixed-tsx-first.md';
const layering = 'skills/bifang-workflow-stages/references/application-boundaries.md';
const protocol = 'skills/bifang-rust-core/references/client-protocol.md';
const rules = ref + 'cross-language-rules.md';
const ruleQueries = ['跨语言规则表生成与差分验证', '跨语言规则表', '规则表差分验证', 'cross-language rule table'];
const npm = ref + 'nsh-npm-dependencies.md';
const reuse = 'skills/bifang-workflow-stages/references/npm-library-reuse.md';
const reuseQueries = ['复用 npm 库', '利用NPM现有库', 'npm 库选型', '复用已有 npm 库', 'npm library reuse'];
const npmQueries = ['NSH npm 兼容性', 'NSH 独立安装', 'NSH npm dependencies'];
const services = ref + 'headless-services.md';
const receipts = ref + 'write-receipts.md';
const serviceQueries = ['无界面 TS 服务', '无宿主导入验证', '服务依赖边界检查', 'host-free import check', '无界面TS服务', 'TS Service', 'TS 服务分层', 'Service 与 Store', '会话代次隔离', 'headless TypeScript service'];
const receiptQueries = ['写入回执', '权威快照', '本地投影', 'write receipt', 'read after write'];
const mixedQueries = ['Mixed', 'NSH Mixed', 'Mixed 项目'];
const tsxQueries = ['TSX 优先开发', 'TSX 业务逻辑', 'TSX-first', 'Rust 逻辑迁到 TSX'];
const update = 'skills/bifang-nsh-app-update/SKILL.md';
const ota = 'skills/bifang-nsh-app-update/references/ota-packaging-and-keys.md';
const schedule = 'skills/bifang-nsh-app-update/references/ota-scheduling.md';
const delta = 'skills/bifang-nsh-app-update/references/ota-delta.md';
const extension = 'skills/bifang-nsh-app-update/references/extension-activation.md';
const qa = 'skills/bifang-qa/references/app-update-check.md';
const runtime = ref + 'runtime-and-capabilities.md';
const matrix = [
  ...ui.map(q => ['developer', q, [dev]]),
  ...manifests.map(q => ['developer', q, [update]]),
  ['developer', 'restartToPackage', [schedule]],
  ['developer', '移动端 OTA 重启', [update, ota, qa, schedule]],
  ['developer', 'Storage.setItem', [mixed]],
  ...['AbortSignal.any', 'lifecycle()', 'wakeCount'].map(q => ['developer', q, [ref + 'async-consistency.md']]),
  ...['onPrefetch', 'ReadonlyListSource'].map(q => ['developer', q, [ref + 'host-performance.md']]),
  ...['系统通知', 'Notifications', 'fs/promises', 'OPFS'].map(q => ['developer', q, [ref + 'platform-capabilities.md']]),
  ...updates.map(q => ['developer', q, [update, qa]]),
  ...framework.map(q => ['developer', q, [runtime]]),
  ...platform.map(q => ['developer', q, [ref + 'platform-capabilities.md']]),
  ...testing.map(q => ['developer', q, [ref + 'testing.md']]),
  ...[...gui, 'FileDialog.openFolder', 'FileDialog.saveFile'].map(q => ['developer', q, [ref + 'nsh-gui.md']]),
  ...titleBar.map(q => ['developer', q, ['skills/bifang-nsh-desktop/SKILL.md']]),
  ['tester', '验证标题栏拖动区域与按钮点击', ['skills/bifang-nsh-desktop/SKILL.md']],
  ...['网页标题栏拖动区域', '移动端标题栏按钮无法点击', 'windowDraggable', 'document.title'].map(q => ['developer', q, []]),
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
  ['tester', 'NSHM TSX OTA', [dev, mixed, update, ota, qa]],
  ['developer', 'Mixed OTA', [mixed, update, ota, qa]],
  ['operations', 'OTA 打包', [update, ota, qa]],
  ['operations', 'nshpkg --previous-package', [update, ota]],
  ...['NSH 构建输入清单', 'asset:/', 'nsh symbolicate', 'NSH 运行时裁剪'].map(q => ['operations', q, ['skills/bifang-package-nsh/SKILL.md']]),
  ['operations', 'iOS 透明图标', ['skills/bifang-package-nsh/SKILL.md', 'skills/bifang-ui-foundation/references/icons-and-imagery.md']],
  ['project-manager', 'NSH Mixed', [mixed]],
  ['project-manager', '应用分层、无界面 TS 服务、共享客户端协议', [layering, services, protocol]],
  ...reuseQueries.map(q => ['developer', q, [reuse, npm]]),
  ...npmQueries.map(q => ['developer', q, [npm]]),
  ['developer', '检查 TSX 中哪些可以使用NPM库而非自己实现', [dev, reuse, npm]],
  ['tester', 'NSH 独立安装、npm 依赖回归', [npm, 'skills/bifang-qa/references/npm-regression.md']],
  ...['npm run build', '升级 npm 依赖', 'pnpm 库复用'].map(q => ['developer', q, []]),
  ...ruleQueries.map(q => ['developer', q, [rules]]),
  ['tester', '跨语言规则表生成与差分验证、无宿主导入验证', [rules, services]],
  ['developer', '翻译规则', []],
  ['tester', '导入数据', []],
  ...serviceQueries.map(q => ['developer', q, [services]]),
  ...receiptQueries.map(q => ['developer', q, [receipts]]),
  ['developer', '无界面 TS 服务、写入回执、共享客户端协议', [services, receipts, protocol]],
  ['developer', 'Mixed 项目、TS服务、写后回读', [mixed, services, receipts]],
  ['tester', '订阅与首读、写后回读', [services, receipts]],
  ['tester', '写前旧读', [receipts]],
  ['tester', '运行时依赖隔离', [protocol]],
  ...['TS Service Worker', 'TypeScript 服务端', '快递回执', '协议版本号'].map(q => ['developer', q, []]),
  ...mixedQueries.map(q => ['developer', q, [mixed]]),
  ...tsxQueries.map(q => ['developer', q, [dev, mixed]]),
  ['developer', 'Mixed 项目 TSX 优先、OTA 暂存后检查整包', [mixed, dev, schedule, update, ota, qa]],
  ['tester', '强更缓存到期', [schedule, update, qa]],
  ['operations', 'OTA 构建号占用', [update, ota, qa]],
  ['operations', 'OTA 共享资源', [update, ota, qa]],
  ['developer', 'OTA 暂存后检查整包', [schedule, update, ota, qa]],
  ...['mixed content', 'TSX9 优先', '旧页面兼容', '宿主进程退出'].map(q => ['developer', q, []]),
  ['developer', '客户端 NSH OTA 按需更新', [update, ota, qa, schedule]],
  ['developer', 'NSH OTA 按需下载', [update, ota, qa, schedule]],
  ['tester', 'OTA 宿主版本门槛', [update, ota, qa, schedule]],
  ['developer', '暂存包能否作为增量基线', [delta]],
  ['operations', '补丁还原后摘要不同', [delta]],
  ['tester', '待重启更新撤回与替换', [schedule]],
  ['developer', '按需安装签名扩展', [extension]],
  ['tester', 'extension activation failure', [extension]],
  ['developer', '扩展激活失败', [extension]],
  ['developer', '浏览器扩展激活失败', []],
  ...['下载普通文件', '更新窗口标题', '浏览器扩展快捷键'].map(q => ['developer', q, []]),
  ...['开发新功能', '无关问题', '升级依赖', '升级 Harness'].map(q => ['developer', q, []]),
];

const appTopics = [...updates, ...manifests, 'restartToPackage', '移动端 OTA 重启',
  'OTA 构建号占用', 'OTA 共享资源', 'OTA 暂存后检查整包', '强更缓存到期', '应用更新', 'OTA', '宿主能力', 'Extensions.install', 'Extensions.uninstall', 'nshpkg --previous-package',
  'NSH OTA 按需下载', 'OTA 宿主版本门槛', '暂存包能否作为增量基线', '补丁还原后摘要不同', '待重启更新撤回与替换', '按需安装签名扩展'];
const variants = ['ｎｓｈｍ开发', 'TSX / NSHM'];
const queries = [...ui, ...mixedQueries, ...tsxQueries, ...reuseQueries, ...npmQueries, ...ruleQueries, ...serviceQueries, ...receiptQueries, ...framework, ...platform, ...testing, ...gui, 'Storage.setItem', 'AbortSignal.any', 'lifecycle()', 'wakeCount', 'onPrefetch', 'ReadonlyListSource', ...appTopics, ...combined, ...variants];
const exclusions = ['TSX9开发', 'NSHM Axum', 'TSX、NSHM，未知词'];
export { appTopics, combined, exclusions, matrix, queries, runtime, update, variants };
