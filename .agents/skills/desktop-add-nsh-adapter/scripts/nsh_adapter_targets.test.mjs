import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { normalizeNshOptions, nshDependencies, nshPackageScripts, renderNshAdapterFiles } from './nsh_adapter_files.mjs';
import { NSH_CARGO_VERSION, NSH_STABLE_REVISION, NSH_STABLE_VERSION, assertNshCliVersion, assertNshDefaultCargoBuildTarget, assertNshNativeDevelopmentTarget, assertNshWorkspacePin, nshCargoEnvironment, nshIosEnvironment } from './nsh_runtime_policy.mjs';
import { backendHttpGrants, validateOptions } from './workspace.mjs';

const checkNsh = "node .agents/skills/desktop-add-nsh-adapter/scripts/check_nsh_toolchain.mjs";
const preflight = checkNsh + ' -- ';
const scopedTests = 'node .agents/skills/desktop-add-nsh-adapter/scripts/run_scoped_tests.mjs';
const nshTests = scopedTests + ' nsh --nsh-app sample_tool_nsh';
const profile = Object.freeze({
  system_tray: 'disabled', system_notification: 'disabled', autostart: 'disabled',
  about_page: 'disabled', sponsor_page: 'disabled', single_instance: 'disabled',
  deep_link: 'disabled', global_shortcut: 'disabled', sidebar_mode: 'detailed',
});
const base = { projectId: 'sample_tool', nameZh: '示例工具', nameEn: 'Sample Tool', owner: 'test-owner' };

test('NSH consumes the Harness-normalized backend and derives network grants per stage', () => {
  const plan = { steps: [{ id: 'nsh.desktop' }] };
  const identity = { ...base, targetPlatforms: ['macos'] };
  assert.deepEqual(backendHttpGrants({ dev: 'http://127.0.0.1:8080' }),
    [{ host: '127.0.0.1', schemes: ['http'], port: 8080, pathPrefix: '/' }]);
  assert.throws(() => validateOptions({ identity, plan, options: { devBaseUrl: 'http://localhost:8080' },
    backend: { serverMode: 'none', baseUrls: {} } }), /未知 NSH 初始化参数/u);
  assert.match(nshPackageScripts('sample_tool', ['web'], ['web'], undefined, 'create')['dev:web'], /--port 8790$/u);
});

test('connected scaffold scopes NSH permissions and requests to the configured API base', async t => {
  const requests = [];
  const server = http.createServer((request, response) => {
    requests.push(request.url);
    response.end('test response');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const { port } = server.address();
  const target = { ...base, nshTargets: ['desktop'], targetPlatforms: ['macos'], profile };
  const baseUrls = { dev: `http://127.0.0.1:${port}/v1` };
  const backend = { serverMode: 'existing', baseUrls, httpGrants: backendHttpGrants(baseUrls) };
  const files = renderNshAdapterFiles(target, undefined, { backend });
  const config = JSON.parse(files.get('sample_tool_nsh/nsh.json'));
  assert.deepEqual(config.capabilities.network, {
    http: [{ host: '127.0.0.1', schemes: ['http'], port, pathPrefix: '/v1' }],
  });
  const disconnected = renderNshAdapterFiles(target);
  assert.ok(!disconnected.has('sample_tool_nsh/backend.ts'));
  assert.equal(JSON.parse(disconnected.get('sample_tool_nsh/nsh.json')).capabilities.network, undefined);
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'nsh-backend-'));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  const source = path.join(temporary, 'backend.ts');
  const generated = files.get('sample_tool_nsh/backend.ts');
  assert.ok(generated.includes('import { Scaffold } from "sample_tool/native"'));
  assert.ok(files.get('sample_tool_nsh/src/lib.rs').includes('option_env!("BIFANG_STAGE")'));
  fs.writeFileSync(source, generated.replace('"sample_tool/native"', '"./native.mjs"'));
  const shim = path.join(temporary, 'native.mjs');
  fs.writeFileSync(shim, 'export const Scaffold = { backendStage: () => "dev" };');
  const { backendBaseUrl, backendBaseUrls, resolveBackendBaseUrl, requestBackend } = await import(pathToFileURL(source));
  assert.equal(backendBaseUrl, `http://127.0.0.1:${port}/v1`);
  assert.deepEqual(backendBaseUrls, { dev: `http://127.0.0.1:${port}/v1` });
  assert.equal(resolveBackendBaseUrl('dev'), `http://127.0.0.1:${port}/v1`);
  assert.throws(() => resolveBackendBaseUrl('release'), /尚未配置后端地址/u);
  assert.deepEqual(JSON.parse(files.get('sample_tool_nsh/backend.config.json')), { dev: `http://127.0.0.1:${port}/v1` });
  assert.equal(await (await requestBackend('/items?q=example')).text(), 'test response');
  await assert.rejects(requestBackend('../missing'), /API 基址/u);
  await assert.rejects(requestBackend('https://example.org/v1/items'), /API 基址/u);
  assert.deepEqual(requests, ['/v1/items?q=example']);
  const { Scaffold } = await import(pathToFileURL(shim));
  Scaffold.backendStage = () => 'test';
  assert.throws(() => resolveBackendBaseUrl(), /test.*尚未配置/u);
});

test('NSH renders four-stage backend URLs with deduplicated grants', () => {
  const target = { ...base, nshTargets: ['desktop'], targetPlatforms: ['macos'], profile };
  const baseUrls = {
    dev: 'http://127.0.0.1:8080',
    test: 'http://127.0.0.1:8080',
    beta: 'https://beta.example.org/api',
    release: 'https://api.example.org/api',
  };
  const backend = { serverMode: 'create', baseUrls, httpGrants: backendHttpGrants(baseUrls) };
  assert.equal(backend.httpGrants.length, 3);
  const files = renderNshAdapterFiles(target, undefined, { backend });
  assert.deepEqual(JSON.parse(files.get('sample_tool_nsh/backend.config.json')), backend.baseUrls);
  assert.deepEqual(JSON.parse(files.get('sample_tool_nsh/nsh.json')).capabilities.network.http, backend.httpGrants);
});

/** 版本相同而提交不同的 CLI 也不能启动运行器。 */
test('official CLI requires the exact release revision', () => {
  const commit = NSH_STABLE_REVISION.slice(0, 7);
  assert.doesNotThrow(() => assertNshCliVersion(`nsh ${NSH_STABLE_VERSION} (${commit})\n`));
  for (const version of ['nsh 0.0.1 (0000000)', `nsh ${NSH_STABLE_VERSION} (0000000)`, `nsh 0.0.1 (${commit})`, `nsh ${NSH_STABLE_VERSION}-nightly (${commit})`]) {
    assert.throws(() => assertNshCliVersion(version), /do not match/u);
  }
});

test('the NSH workspace uses the exact release from the public registry', () => {
  const manifest = '[workspace.dependencies]\n' + nshDependencies;
  assert.doesNotThrow(() => assertNshWorkspacePin(manifest));
  assert.ok(manifest.includes(`nsh-core = { version = "=${NSH_STABLE_VERSION}" }`));
  assert.doesNotMatch(manifest, /git = |rev = |\[patch/u);
  for (const invalid of [NSH_STABLE_VERSION, '=0.0.1']) {
    assert.throws(() => assertNshWorkspacePin(manifest.replace(NSH_CARGO_VERSION, invalid)), /仅支持官方/u);
  }
});

test('iOS runner uses the SDK for its Rust target and keeps explicit toolchain arguments', () => {
  const queries = [];
  const options = {
    host: 'darwin',
    run(tool, args) {
      queries.push([tool, ...args]);
      return { status: 0, stdout: '/Xcode SDK/' + args[1] + '\n' };
    },
  };
  const env = { CARGO_TARGET_DIR: '/cargo-target' };
  const simulator = ['run', 'sample_nsh', '--target', 'ios'];
  const simulatorSdk = '-isysroot "/Xcode SDK/iphonesimulator"';
  const simulatorEnvironment = {
    ...env,
    BINDGEN_EXTRA_CLANG_ARGS_aarch64_apple_ios_sim: simulatorSdk,
    BINDGEN_EXTRA_CLANG_ARGS_x86_64_apple_ios: simulatorSdk,
  };
  assert.deepEqual(nshIosEnvironment(simulator, env, options), simulatorEnvironment);
  assert.deepEqual(nshIosEnvironment(['package', '--target=ios-simulator'], env, options), simulatorEnvironment);
  assert.deepEqual(nshIosEnvironment(['package', '--target=ios'], env, options), {
    ...env, BINDGEN_EXTRA_CLANG_ARGS_aarch64_apple_ios: '-isysroot "/Xcode SDK/iphoneos"',
  });
  const override = { ...env, 'BINDGEN_EXTRA_CLANG_ARGS_aarch64-apple-ios-sim': '-isysroot /CustomSDK' };
  assert.deepEqual(nshIosEnvironment(simulator, override, options), {
    ...override, BINDGEN_EXTRA_CLANG_ARGS_x86_64_apple_ios: simulatorSdk,
  });
  const globalOverride = { ...env, BINDGEN_EXTRA_CLANG_ARGS: '-isysroot /CustomSDK' };
  assert.equal(nshIosEnvironment(simulator, globalOverride, options), globalOverride);
  assert.equal(nshIosEnvironment(['run', '--target', 'android'], env, options), env);
  assert.deepEqual(queries, [
    ['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-path'],
    ['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-path'],
    ['xcrun', '--sdk', 'iphoneos', '--show-sdk-path'],
    ['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-path'],
  ]);
});

test('signed iOS development lets NSH resolve a paired device or a simulator by name', () => {
  const options = { host: 'darwin', run: (_, args) => ({ status: 0, stdout: '/SDK/' + args[1] }) };
  const flags = ['--target=ios', '--device', 'Phone', '--sign=Development', '--profile', 'dev.mobileprovision'];
  const simulator = nshIosEnvironment(['run', '--target', 'ios', '--device=Phone'], {}, options);
  const key = 'BINDGEN_EXTRA_CLANG_ARGS_aarch64_apple_ios';
  assert.equal(simulator[key], undefined);
  for (const action of ['run', 'test']) {
    assert.deepEqual(nshIosEnvironment([action, ...flags], {}, options), {
      ...simulator, [key]: '-isysroot "/SDK/iphoneos"',
    });
    assert.equal(nshIosEnvironment([action, ...flags], { [key]: 'custom' }, options)[key], 'custom');
  }
  assert.deepEqual(nshIosEnvironment(['run', 'app', '--', ...flags], {}, options), {});
});

/** AppKit 标准应用菜单与模板的操作菜单各自命名。 */
test('desktop menu and quit mode use official application behavior', () => {
  for (const tray of [false, true]) {
    const files = renderNshAdapterFiles({ ...base, targetPlatforms: ['macos'], nshTargets: ['desktop'],
      profile: { ...profile, system_tray: tray ? 'enabled' : 'disabled' } });
    const config = JSON.parse(files.get('sample_tool_nsh/nsh.json'));
    assert.deepEqual(config.application, { quitMode: tray ? 'explicit' : 'lastWindowClosed' });
    const desktop = files.get('sample_tool_nsh/desktop.tsx');
    assert.match(desktop, /Application\.on\("reopen", \(\) => win\.focus\(\)\)/u);
    assert.match(desktop, /label: t\("desktop_actions", \{ locale: props\.language \}\), submenu/u);
    assert.doesNotMatch(desktop, /label: props\.title, submenu/u);
  }
  const mobile = renderNshAdapterFiles({ ...base, targetPlatforms: ['ios'], nshTargets: ['mobile'] });
  assert.equal(JSON.parse(mobile.get('sample_tool_nsh/nsh.json')).application, undefined);
  assert.equal(JSON.parse(mobile.get('sample_tool_nsh/locales/en.json')).desktop_actions, undefined);
});

/** 翻译交给官方加载器；禁用能力不留文案，异步状态由 resource 的 owner 管理。 */
test('official_i18n_locales_and_resource_replace_manual_state_machines', () => {
  const files = renderNshAdapterFiles({ ...base, targetPlatforms: ['macos'], nshTargets: ['desktop'], profile });
  const en = JSON.parse(files.get('sample_tool_nsh/locales/en.json'));
  const zh = JSON.parse(files.get('sample_tool_nsh/locales/zh.json'));
  assert.deepEqual(Object.keys(en).sort(), Object.keys(zh).sort());
  assert.equal(en.home, 'Home');
  assert.equal(zh.home, '首页');
  for (const key of ['about', 'sponsor', 'deep_link_received']) assert.equal(en[key], undefined);
  assert.equal(files.has('sample_tool_nsh/translations.ts'), false);
  const app = files.get('sample_tool_nsh/App.tsx');
  assert.match(app, /import \{ setLocale, t \} from "nsh\/i18n"/u);
  assert.match(app, /t\("home", \{ locale: language\(\) \}\)/u);
  assert.match(app, /const language = \(\): Language => locale\(\)\.startsWith\("zh"\)/u);
  assert.match(app, /Storage\.on\("change",[\s\S]*?key === "interface-language"[\s\S]*?setLocale\(value/u);
  assert.match(app, /Storage\.setItem\("interface-language", next\);\s+setLocale\(next\)/u);
  assert.doesNotMatch(app, /effect\(\(\) => setLocale|language\.set\(/u);
  assert.match(app, /LayoutAnimation\.configureNext\(/u);
  assert.doesNotMatch(app, /reduced?Motion/u);
  const shared = files.get('sample_tool_nsh/App.shared.tsx');
  assert.match(shared, /t\("neutral", \{ locale: props\.language \}\)/u);
  assert.match(shared, /import \{ isAvailable \} from "nsh\/desktop"/u);
  assert.doesNotMatch(shared, /let live|coreStatus\.set|palette\(|Scaffold\.status/u);
  assert.doesNotMatch(files.get('sample_tool_nsh/Cargo.toml'), /sample_tool_core/u);
  assert.match(files.get('sample_tool_nsh/src/lib.rs'), /pub async fn status\(\) -> bool \{\s*true\s*\}/u);
  const withCore = renderNshAdapterFiles({ ...base, targetPlatforms: ['macos'], nshTargets: ['desktop'], profile }, '0.1.0', { includeCore: true });
  assert.match(withCore.get('sample_tool_nsh/Cargo.toml'), /sample_tool_core\.workspace = true/u);
  assert.match(withCore.get('sample_tool_nsh/src/lib.rs'), /sample_tool_core::scaffold_status\(\)\.await\.initialized/u);
});

/** 未选择 TUI 的工程不暴露终端入口。 */
test('supported NSH targets use only the released runtime and scripts', () => {
  const desktop = { ...base, targetPlatforms: ['macos'], nshTargets: ['desktop'], profile };
  const mobileWeb = { ...base, targetPlatforms: ['android', 'web'], nshTargets: ['mobile', 'web'] };
  assert.equal(renderNshAdapterFiles(desktop).get('.cargo/config.toml'), [
    '[profile.dev.package.nsh-core]', 'opt-level = 1', '',
    '[profile.dev.package.nsh-base]', 'opt-level = 1', '',
    '[profile.dev.package.nsh-platform-macos]', 'opt-level = 1', '',
  ].join('\n'));
  assert.equal(renderNshAdapterFiles(mobileWeb).has('.cargo/config.toml'), false);
  for (const options of [desktop, mobileWeb]) {
    const files = renderNshAdapterFiles(options);
    const config = JSON.parse(files.get('sample_tool_nsh/nsh.json'));
    assert.equal(config.name, options.nameZh);
    assert.deepEqual(config.localizedNames, { en: options.nameEn });
    assert.doesNotMatch(files.get('sample_tool_nsh/Cargo.toml'), /nsh-base/u);
    assert.ok(![...files.keys()].some(name => name.includes('.tui.')));
    const scripts = nshPackageScripts(options.projectId, options.nshTargets, options.targetPlatforms);
    const managed = '.harness/bifang/skills/desktop-add-nsh-adapter/assets/runtime';
    const installed = nshPackageScripts(options.projectId, options.nshTargets, options.targetPlatforms, managed);
    for (const action of ['add', 'update', 'remove']) {
      assert.equal(installed['nsh:' + action], 'node ' + managed + '/check_nsh_toolchain.mjs -- ' + action);
      assert.equal(scripts['nsh:' + action], undefined);
    }
    assert.equal(scripts['nsh:check'], preflight + 'check sample_tool_nsh');
    assert.equal(scripts['nsh:test'], nshTests);
    assert.equal(scripts.test, scopedTests + ' rust');
    assert.equal(scripts['dev:tui'], undefined);
    assert.equal(scripts['nsh:test:tui'], undefined);
  }
});

test('the direct generator leaves the official NSH skills to their upstream install', () => {
  const files = renderNshAdapterFiles({ ...base, targetPlatforms: ['macos'], nshTargets: ['desktop'], profile });
  for (const name of ['nsh', 'nsh-design-guides']) {
    assert.ok(![...files.keys()].some(file => file.startsWith('.agents/skills/' + name + '/')), name);
  }
});

/** 直接调用各生成入口也拒绝不受支持的目标。 */
test('generation_rejects_unsupported_nsh_targets', () => {
  const terminal = { ...base, targetPlatforms: ['macos'], nshTargets: ['unknown'] };
  const combined = { ...terminal, nshTargets: ['desktop', 'unknown'], profile };
  for (const options of [terminal, combined]) {
    assert.throws(() => normalizeNshOptions(options), /invalid NSH targets/u);
    assert.throws(() => renderNshAdapterFiles(options), /invalid NSH targets/u);
    assert.throws(() => nshPackageScripts(options.projectId, options.nshTargets, options.targetPlatforms), /invalid NSH targets/u);
  }
});

test('development defaults are native and iOS runs only through its explicit script', () => {
  const ios = nshPackageScripts('sample_tool', ['mobile'], ['ios']);
  assert.equal(ios.dev, undefined);
  assert.equal(ios['dev:ios'], preflight + 'run sample_tool_nsh --target ios');
  assert.equal(ios['dev:android'], undefined);
  assert.equal(ios['nsh:test:ios'], undefined);
  const mixed = nshPackageScripts('sample_tool', ['desktop','mobile','web','tui'], ['macos','ios','android','web']);
  assert.equal(mixed.dev, checkNsh + ' desktop -- run sample_tool_nsh');
  assert.equal(mixed['dev:web'], preflight + 'run sample_tool_nsh --target web');
  assert.equal(mixed['nsh:test:web'], undefined);
  assert.equal(mixed['nsh:test:android'], undefined);
  assert.equal(mixed['nsh:test:macos'], nshTests + ' --target macos');
  assert.equal(mixed['nsh:test:tui'], nshTests + ' --target tui');
});

test('native development checks both the execution host and project selection', () => {
  const selection = { 'nsh-targets': ['desktop', 'tui'], 'target-platforms': ['macos', 'windows'] };
  assert.doesNotThrow(() => assertNshNativeDevelopmentTarget(selection, 'macos', 'darwin'));
  assert.doesNotThrow(() => assertNshNativeDevelopmentTarget(selection, 'desktop', 'win32'));
  assert.doesNotThrow(() => assertNshNativeDevelopmentTarget(selection, 'tui', 'darwin'));
  assert.throws(() => assertNshNativeDevelopmentTarget(selection, 'windows', 'darwin'), /native host/u);
  assert.throws(() => assertNshNativeDevelopmentTarget(selection, 'tui', 'linux'), /native host/u);
});

test('NSH child receives the resolved global directory when Cargo config is the only source', () => {
  const sharedTarget = path.join(os.tmpdir(), 'shared-cargo-target');
  const configOnly = { SYSTEM_PROFILE: 'device' };
  assert.deepEqual(nshCargoEnvironment(sharedTarget, configOnly), {
    ...configOnly, CARGO_TARGET_DIR: sharedTarget,
  });
  assert.equal(Object.hasOwn(configOnly, 'CARGO_TARGET_DIR'), false);
  const inherited = { ...configOnly, CARGO_TARGET_DIR: sharedTarget };
  assert.equal(nshCargoEnvironment(sharedTarget, inherited), inherited);
  assert.deepEqual(nshCargoEnvironment(sharedTarget, { ...configOnly, CARGO_TARGET_DIR: '../shared-cargo-target' }), inherited);
});

test('NSH refuses an implicit target configured for upstream Cargo subprocesses', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nsh-cargo-config-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const cargoHome = path.join(root, 'global');
  const member = path.join(root, 'workspace', 'app');
  fs.mkdirSync(cargoHome);
  fs.mkdirSync(member, { recursive: true });
  const environment = { CARGO_HOME: cargoHome };
  const global = path.join(cargoHome, 'config.toml');
  fs.writeFileSync(global, '[build]\ntarget-dir = "shared"\n');
  assert.doesNotThrow(() => assertNshDefaultCargoBuildTarget(member, environment));
  assert.throws(() => assertNshDefaultCargoBuildTarget(member, { ...environment, CARGO_BUILD_TARGET: 'wasm32-unknown-unknown' }), /host target/u);
  fs.writeFileSync(global, 'include = [{ path = "absent.toml", optional = true }, "target.toml"]\n');
  const included = path.join(cargoHome, 'target.toml');
  fs.writeFileSync(included, '"build"."target" = ["wasm32-unknown-unknown"]\n');
  assert.throws(() => assertNshDefaultCargoBuildTarget(member, environment), /host target/u);
  fs.writeFileSync(included, '[patch.crates-io]\nother = { package = "nsh-core", path = "local" }\n');
  assert.throws(() => assertNshDefaultCargoBuildTarget(member, environment), /仅支持官方/u);
  fs.writeFileSync(included, '[target.wasm32-unknown-unknown]\nrunner = "tools/runner"\n[patch.crates-io]\nother = { path = "local" }\n');
  assert.doesNotThrow(() => assertNshDefaultCargoBuildTarget(member, environment));
  fs.mkdirSync(path.join(member, '.cargo'));
  fs.writeFileSync(path.join(member, '.cargo', 'config'), 'build = { target = "wasm32-unknown-unknown" }\n');
  assert.throws(() => assertNshDefaultCargoBuildTarget(member, environment), /host target/u);
});

test('renderer preserves literal dollar replacements and token-shaped names', () => {
  const options = {...base, nameZh:'工具 $& __PROJECT_ID__', nshTargets:['tui'], targetPlatforms:['macos']};
  const files = renderNshAdapterFiles(options);
  assert.equal(JSON.parse(files.get('sample_tool_nsh/nsh.json')).name, options.nameZh);
  assert.ok(files.get('sample_tool_nsh/App.tsx').includes(JSON.stringify(options.nameZh)));
});

test('desktop extensions render target-gated CLI and MCP entrypoints only when selected', async () => {
  const { optionsFromPlan } = await import('./nsh_selection.mjs');
  const plain = optionsFromPlan({ ...base, targetPlatforms: ['macos'] }, { schemaVersion: 1, steps: [{ id: 'nsh.adapter' }, { id: 'nsh.desktop' }] });
  assert.equal(Object.hasOwn(plain, 'desktopExtensions'), false);
  const plainFiles = renderNshAdapterFiles(plain);
  assert.equal(plainFiles.has('sample_tool_nsh/src/cli.rs'), false);
  assert.equal(plainFiles.has('sample_tool_nsh/src/mcp.rs'), false);
  assert.doesNotMatch(plainFiles.get('sample_tool_nsh/Cargo.toml'), /\b(?:clap|rmcp)\b/u);

  const extended = optionsFromPlan({ ...base, targetPlatforms: ['macos'] }, {
    schemaVersion: 1,
    steps: [{ id: 'nsh.adapter' }, { id: 'nsh.desktop' }, { id: 'nsh.cli' }, { id: 'nsh.mcp' }],
  });
  assert.deepEqual(extended.desktopExtensions, { cli: true, mcp: true });
  const files = renderNshAdapterFiles(extended);
  assert.ok(files.has('sample_tool_nsh/src/cli.rs'));
  assert.ok(files.has('sample_tool_nsh/src/mcp.rs'));
  assert.match(files.get('sample_tool_nsh/Cargo.toml'), /cfg\(any\(target_os = "macos", target_os = "windows", target_os = "linux"\)\)/u);
  assert.match(files.get('sample_tool_nsh/Cargo.toml'), /clap\.workspace = true/u);
  assert.match(files.get('sample_tool_nsh/Cargo.toml'), /rmcp\.workspace = true/u);
  assert.match(files.get('sample_tool_nsh/src/lib.rs'), /dispatch_desktop_entrypoint\(\);/u);
  assert.throws(() => normalizeNshOptions({ ...base, nshTargets: ['web'], targetPlatforms: ['web'], desktopExtensions: { cli: true } }),
    /desktopExtensions requires desktop target/u);
});
