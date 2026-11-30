import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';
import { normalizeNshOptions, nshDependencies, nshPackageScripts, renderNshAdapterFiles } from './nsh_adapter_files.mjs';
import { assertNshCliVersion, assertNshDefaultCargoBuildTarget, assertNshNativeDevelopmentTarget, nshCargoEnvironment, nshIosEnvironment } from './nsh_runtime_policy.mjs';
import { validateBackendOptions } from './workspace.mjs';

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
const goPlan = { steps: [{ id: 'go-server.adapter' }] };

test('backend is opt-in and same-batch Go defaults to 127.0.0.1:8080 across desktop and mobile', () => {
  const desktop = { ...base, targetPlatforms: ['macos'] };
  const mobile = { ...base, targetPlatforms: ['android', 'ios'] };
  assert.deepEqual(validateBackendOptions({ identity: desktop, plan: goPlan }), { serverMode: 'none' });
  const create = { serverMode: 'create' };
  assert.throws(() => validateBackendOptions({ identity: desktop, options: create, plan: { steps: [] } }), /go-server\.adapter/u);
  const created = validateBackendOptions({ identity: desktop, options: create, plan: goPlan });
  assert.equal(created.devBaseUrl, 'http://127.0.0.1:8080');
  assert.deepEqual(created.httpGrant, { host: '127.0.0.1', schemes: ['http'], port: 8080, pathPrefix: '/' });
  const createdMobile = validateBackendOptions({ identity: mobile, options: create, plan: goPlan });
  assert.equal(createdMobile.devBaseUrl, 'http://127.0.0.1:8080');
  const manual = validateBackendOptions({ identity: mobile, options: { ...create, devBaseUrl: 'http://10.0.2.2:8080' }, plan: goPlan });
  assert.equal(manual.devBaseUrl, 'http://10.0.2.2:8080');
  const existing = { serverMode: 'existing' };
  assert.throws(() => validateBackendOptions({ identity: desktop, options: existing }), /devBaseUrl/u);
  assert.throws(() => validateBackendOptions({ identity: desktop, options: { devBaseUrl: 'http://localhost:8080' } }), /暂不接入/u);
  for (const input of ['https://name:secret@example.org', 'ftp://example.org', 'http://*.example.org',
    'https://service.example.org?token=example', 'https://service.example.org#fragment']) {
    assert.throws(() => validateBackendOptions({ identity: desktop, options: { ...existing, devBaseUrl: input } }), /HTTP\(S\)/u);
  }
  assert.match(nshPackageScripts('sample_tool', ['web'], ['web'], undefined, create.serverMode)['dev:web'], /--port 8790$/u);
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
  const backend = validateBackendOptions({ identity: target,
    options: { serverMode: 'existing', devBaseUrl: `http://127.0.0.1:${port}/v1/` } });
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
  fs.writeFileSync(source, files.get('sample_tool_nsh/backend.ts'));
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
});

test('NSH validates and renders four-stage backend URLs with HTTPS enforcement and deduplicated grants', () => {
  const target = { ...base, nshTargets: ['desktop'], targetPlatforms: ['macos'], profile };
  assert.throws(() => validateBackendOptions({
    identity: target,
    plan: goPlan,
    options: { serverMode: 'create', releaseBaseUrl: 'http://api.example.org' },
  }), /releaseBaseUrl.*HTTPS/u);
  assert.throws(() => validateBackendOptions({
    identity: target,
    plan: goPlan,
    options: { serverMode: 'none', betaBaseUrl: 'https://beta.example.org' },
  }), /暂不接入/u);

  const backend = validateBackendOptions({
    identity: target,
    plan: goPlan,
    options: {
      serverMode: 'create',
      testBaseUrl: 'http://127.0.0.1:8080/',
      betaBaseUrl: 'https://beta.example.org/api/',
      releaseBaseUrl: 'https://api.example.org/api',
    },
  });
  assert.deepEqual(backend.baseUrls, {
    dev: 'http://127.0.0.1:8080',
    test: 'http://127.0.0.1:8080',
    beta: 'https://beta.example.org/api',
    release: 'https://api.example.org/api',
  });
  assert.equal(backend.httpGrants.length, 3);
  const files = renderNshAdapterFiles(target, undefined, { backend });
  assert.deepEqual(JSON.parse(files.get('sample_tool_nsh/backend.config.json')), backend.baseUrls);
  assert.deepEqual(JSON.parse(files.get('sample_tool_nsh/nsh.json')).capabilities.network.http, backend.httpGrants);
});

/** 版本相同而提交不同的 CLI 也不能启动运行器。 */
test('official_072_cli_requires_the_exact_release_revision', () => {
  assert.doesNotThrow(() => assertNshCliVersion('nsh 0.7.2 (0c29b5e)\n'));
  for (const version of ['nsh 0.6.1 (2f51d86)', 'nsh 0.7.0 (3f8ecd8)', 'nsh 0.7.1 (f78eace)', 'nsh 0.7.2 (f78eace)', 'nsh 0.7.1 (0c29b5e)']) {
    assert.throws(() => assertNshCliVersion(version), /do not match/u);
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
  assert.deepEqual(nshIosEnvironment(simulator, env, options), {
    ...env, BINDGEN_EXTRA_CLANG_ARGS_aarch64_apple_ios_sim: '-isysroot "/Xcode SDK/iphonesimulator"',
  });
  assert.deepEqual(nshIosEnvironment(['package', '--target=ios'], env, options), {
    ...env, BINDGEN_EXTRA_CLANG_ARGS_aarch64_apple_ios: '-isysroot "/Xcode SDK/iphoneos"',
  });
  const override = { ...env, 'BINDGEN_EXTRA_CLANG_ARGS_aarch64-apple-ios-sim': '-isysroot /CustomSDK' };
  assert.equal(nshIosEnvironment(simulator, override, options), override);
  assert.equal(nshIosEnvironment(['run', '--target', 'android'], env, options), env);
  assert.deepEqual(queries, [
    ['xcrun', '--sdk', 'iphonesimulator', '--show-sdk-path'],
    ['xcrun', '--sdk', 'iphoneos', '--show-sdk-path'],
  ]);
});

/** 官方退出模式覆盖 macOS 默认留在 Dock 的变化，托盘保留显式退出。 */
test('desktop_quit_mode_and_reopen_use_official_lifecycle', () => {
  for (const tray of [false, true]) {
    const files = renderNshAdapterFiles({ ...base, targetPlatforms: ['macos'], nshTargets: ['desktop'],
      profile: { ...profile, system_tray: tray ? 'enabled' : 'disabled' } });
    const config = JSON.parse(files.get('sample_tool_nsh/nsh.json'));
    assert.deepEqual(config.application, { quitMode: tray ? 'explicit' : 'lastWindowClosed' });
    assert.match(files.get('sample_tool_nsh/desktop.tsx'), /Application\.on\("reopen", \(\) => win\.focus\(\)\)/u);
  }
  const mobile = renderNshAdapterFiles({ ...base, targetPlatforms: ['ios'], nshTargets: ['mobile'] });
  assert.equal(JSON.parse(mobile.get('sample_tool_nsh/nsh.json')).application, undefined);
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
  assert.match(files.get('sample_tool_nsh/translations.ts'), /return t\(key, \{ locale: language \}\)/u);
  assert.match(files.get('sample_tool_nsh/App.tsx'), /effect\(\(\) => setLocale\(language\(\)\)\)/u);
  const shared = files.get('sample_tool_nsh/App.shared.tsx');
  assert.match(shared, /resource\(\(\) => Scaffold\.status\(\)\)/u);
  assert.doesNotMatch(shared, /let live|coreStatus\.set/u);
});

/** 未选择 TUI 的工程不暴露终端入口。 */
test('supported NSH targets use only the released v0.7.2 runtime and scripts', () => {
  const desktop = { ...base, targetPlatforms: ['macos'], nshTargets: ['desktop'], profile };
  const mobileWeb = { ...base, targetPlatforms: ['android', 'web'], nshTargets: ['mobile', 'web'] };
  for (const options of [desktop, mobileWeb]) {
    const dependencies = nshDependencies(options);
    assert.equal(dependencies, 'nsh-core = { version = "0.7.2", git = "https://github.com/longbridge/nsh.git", rev = "0c29b5e3351128f489fe53bfb167160801707191" }');
    const files = renderNshAdapterFiles(options);
    assert.doesNotMatch(files.get('sample_tool_nsh/Cargo.toml'), /nsh-base/u);
    assert.ok(![...files.keys()].some(name => name.includes('.tui.')));
    const scripts = nshPackageScripts(options.projectId, options.nshTargets, options.targetPlatforms);
    assert.equal(scripts['nsh:check'], preflight + 'check sample_tool_nsh');
    assert.equal(scripts['nsh:test'], nshTests);
    assert.equal(scripts.test, scopedTests + ' rust');
    assert.equal(scripts['dev:tui'], undefined);
    assert.equal(scripts['nsh:test:tui'], undefined);
  }
});

/** 直接调用各生成入口也拒绝不受支持的目标。 */
test('generation_rejects_unsupported_nsh_targets', () => {
  const terminal = { ...base, targetPlatforms: ['macos'], nshTargets: ['unknown'] };
  const combined = { ...terminal, nshTargets: ['desktop', 'unknown'], profile };
  for (const options of [terminal, combined]) {
    assert.throws(() => normalizeNshOptions(options), /invalid NSH targets/u);
    assert.throws(() => renderNshAdapterFiles(options), /invalid NSH targets/u);
    assert.throws(() => nshDependencies(options), /invalid NSH targets/u);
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
  fs.writeFileSync(included, '[target.wasm32-unknown-unknown]\nrunner = "tools/runner"\n');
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
