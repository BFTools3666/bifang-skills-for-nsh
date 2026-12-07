/** Render a neutral NSH Mixed adapter without creating core, Git, or product state. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { renderNshSponsor } from './nsh_support_pages.mjs';
import { NSH_OFFICIAL_GIT, NSH_STABLE_REVISION, NSH_STABLE_VERSION, NSH_TARGETS, validateNshPlatforms } from './nsh_runtime_policy.mjs';
import { validNshIdentity } from './nsh_identity.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const assetRoot = path.resolve(here, '../assets/gui');
const runtimeFiles = {
  'check_nsh_toolchain.mjs': '../assets/runtime/check_nsh_toolchain.mjs',
  'run_scoped_tests.mjs': '../assets/runtime/run_scoped_tests.mjs',
  'nsh_runtime_policy.mjs': './nsh_runtime_policy.mjs',
  'nsh_workspace_inputs.mjs': '../assets/runtime/nsh_workspace_inputs.mjs',
};
const FIXED_DISABLED_PROFILE_FIELDS = ['system_notification', 'autostart', 'global_shortcut'];
export const PROFILE_FIELDS = ['system_tray', 'system_notification', 'autostart', 'about_page', 'sponsor_page', 'single_instance', 'deep_link', 'global_shortcut', 'sidebar_mode'];
const NEUTRAL_PROFILE = Object.freeze(Object.fromEntries(PROFILE_FIELDS.map(key => [key, key === 'sidebar_mode' ? 'detailed' : 'disabled'])));

/** Reject unknown fields and unsupported host requests before any output is written. */
export function normalizeNshOptions(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).some(key => !['projectId','nameZh','nameEn','owner','targetPlatforms','nshTargets','profile','logo','brandSupportRoot'].includes(key))) throw new Error('unknown NSH initialization fields');
  for (const key of ['projectId', 'nameZh', 'nameEn', 'owner']) {
    if (!validNshIdentity(key, input[key])) throw new Error('invalid ' + key);
  }
  validateNshPlatforms(input.nshTargets, input.targetPlatforms);
  const selected = new Set(input.nshTargets);
  if (selected.has('desktop')) {
    if (!input.profile || Array.isArray(input.profile) || typeof input.profile !== 'object' || Object.keys(input.profile).sort().join() !== [...PROFILE_FIELDS].sort().join()) throw new Error('requires exactly nine desktop profile fields');
    for (const key of PROFILE_FIELDS) if (!(key === 'sidebar_mode' ? ['compact','detailed'] : ['enabled','disabled']).includes(input.profile[key])) throw new Error('invalid ' + key);
    for (const key of FIXED_DISABLED_PROFILE_FIELDS) if (input.profile[key] !== 'disabled') throw new Error('NSH desktop capability unavailable: ' + key);
    if (input.profile.deep_link === 'enabled' && input.profile.single_instance !== 'enabled') throw new Error('NSH deep_link requires single_instance');
  } else if (input.profile !== undefined) throw new Error('NSH desktop profile requires desktop target');
  const usesBrand = input.profile?.about_page === 'enabled' || input.profile?.sponsor_page === 'enabled';
  if (usesBrand && (typeof input.brandSupportRoot !== 'string' || !path.isAbsolute(input.brandSupportRoot) ||
      !fs.statSync(input.brandSupportRoot, { throwIfNoEntry: false })?.isDirectory())) {
    throw new Error('NSH about or sponsor requires an approved, absolute brandSupportRoot directory');
  }
  if (!usesBrand && input.brandSupportRoot !== undefined) throw new Error('brandSupportRoot requires about or sponsor');
  if (input.logo !== undefined) {
    if (!selected.has('desktop')) throw new Error('NSH logo selection requires desktop target');
    if (!path.isAbsolute(input.logo) || !fs.lstatSync(input.logo).isFile() || fs.lstatSync(input.logo).isSymbolicLink()) throw new Error('logo must be a selected ordinary PNG');
    const bytes = fs.readFileSync(input.logo);
    if (bytes.length < 24 || !bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ||
        bytes.subarray(12,16).toString() !== 'IHDR' || !bytes.readUInt32BE(16) ||
        bytes.readUInt32BE(16) !== bytes.readUInt32BE(20)) throw new Error('logo must be a square PNG');
  }
  return { ...structuredClone(input), nshTargets: NSH_TARGETS.filter(target => selected.has(target)) };
}

function readAsset(name) { return fs.readFileSync(path.join(assetRoot, name), 'utf8'); }
function fill(source, replacements) {
  return source.replace(/__[A-Z]+(?:_[A-Z]+)*__/gu, token => {
    if (!Object.hasOwn(replacements, token)) throw new Error('unresolved NSH template token: ' + token);
    return replacements[token];
  });
}

/** Conditional TSX, native-module, and host assets for one selected interface. */
export function renderNshAdapterFiles(input, version = '0.1.0', {
  installRuntime = true, installVendor = true, approvedLogo, backend,
} = {}) {
  const options = normalizeNshOptions(input);
  const { projectId: id, nameZh, nameEn, owner } = options;
  const profile = options.profile ?? NEUTRAL_PROFILE;
  const desktop = options.nshTargets.includes('desktop');
  const logo = desktop && (approvedLogo ?? (options.logo && fs.readFileSync(options.logo)));
  const mobile = options.nshTargets.includes('mobile');
  const about = desktop && profile.about_page === 'enabled';
  const sponsor = desktop && profile.sponsor_page === 'enabled';
  const tray = desktop && profile.system_tray === 'enabled';
  const deepLink = desktop && profile.deep_link === 'enabled';
  const member = id + '_nsh';
  const files = new Map();
  const shared = options.brandSupportRoot;
  const translations = about || sponsor ? Object.fromEntries(['zh-CN','en-US'].map(locale => [locale, JSON.parse(fs.readFileSync(path.join(shared,'i18n',locale + '.json'),'utf8'))])) : {};
  const brand = about || sponsor ? JSON.parse(fs.readFileSync(path.join(shared,'brand-support-profile.json'),'utf8')) : null;
  // Vendored upstream bytes are installed as project skills with the same release as the runtime.
  for (const name of installVendor ? ['nsh', 'nsh-design-guides'] : []) {
    const source = path.resolve(here, '../assets/vendor', name);
    const documents = fs.readdirSync(source, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile())
      .map(entry => path.relative(source, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
      .sort();
    for (const relative of documents) {
      files.set('.agents/skills/' + name + '/' + relative, fs.readFileSync(path.join(source, relative)));
    }
  }
  for (const [name, source] of installRuntime ? Object.entries(runtimeFiles) : []) {
    const target = '.agents/skills/desktop-add-nsh-adapter/scripts/' + name;
    files.set(target, fs.readFileSync(path.resolve(here, source)));
  }
  const releaseMethod = about ? [
    '/// Read the bilingual release notes embedded by the paired build script.',
    'pub fn release_notes(chinese: bool) -> String {',
    '    if chinese { include_str!(concat!(env!("OUT_DIR"), "/harness_release_notes_zh.txt")) }',
    '    else { include_str!(concat!(env!("OUT_DIR"), "/harness_release_notes_en.txt")) }.to_owned()',
    '}',
  ].join('\n') : '';
  files.set(member + '/src/lib.rs', fill(readAsset('src/lib.rs'), {
    '__PROJECT_ID__': id, '__RELEASE_NOTES_METHOD__': releaseMethod,
    '__BACKEND_STAGE_METHOD__': backend?.httpGrants?.length ? [
      '/// Bind the configured backend to the stage used to compile this application.',
      'pub fn backend_stage() -> String {',
      '    option_env!("BIFANG_STAGE").unwrap_or("dev").to_owned()',
      '}',
    ].join('\n') : '',
  }));
  const omittedLabels = new Set([
    ...(!desktop ? ['desktop_actions', 'windows', 'new_window', 'show_all', 'close_window', 'quit'] : []),
    ...(!about ? ['about'] : []),
    ...(!sponsor ? ['sponsor'] : []),
    ...(!deepLink ? ['deep_link_received'] : []),
  ]);
  const locales = {};
  for (const language of ['zh', 'en']) {
    const messages = JSON.parse(readAsset('locales/' + language + '.json'));
    for (const key of omittedLabels) delete messages[key];
    locales[language] = messages;
  }
  files.set(member + '/tokens.ts', readAsset('tokens.ts'));
  files.set(member + '/App.shared.tsx', fill(readAsset('App.shared.tsx'), { '__PROJECT_ID__': id }));
  files.set(member + '/tsconfig.json', readAsset('tsconfig.json'));
  const backendBaseUrls = backend?.baseUrls;
  const backendHttpGrants = backend?.httpGrants ?? [];
  if (backendHttpGrants.length && backendBaseUrls) {
    files.set(member + '/backend.config.json', JSON.stringify(backendBaseUrls, null, 2) + '\n');
    files.set(member + '/backend.ts', fill(readAsset('backend.ts'), {
      '__PROJECT_ID__': id, '__BACKEND_BASE_URLS__': JSON.stringify(backendBaseUrls, null, 2),
    }));
  }

  const app = {
    '__PROJECT_ID__': id,
    '__NAME_ZH__': JSON.stringify(nameZh), '__NAME_EN__': JSON.stringify(nameEn),
    '__COMPACT__': String(profile.sidebar_mode === 'compact'),
    '__DESKTOP_IMPORT__': desktop ? 'import { DesktopPanel } from ' + '"./desktop";' : '',
    '__DESKTOP_PANEL__': desktop ? '{nativeDesktop && <DesktopPanel language={language()} title={title()} showControls={page() === "home"} onSettings={() => page.set("settings")} renderWindow={() => <App secondary />} />}' : '',
    '__ABOUT_IMPORT__': about ? 'import { AboutPage } from ' + '"./about";' : '',
    '__ABOUT_NAV__': about ? '{nativeDesktop && <NavAction label={t("about", { locale: language() })} selected={page() === "about"} rail={rail} onPress={() => page.set("about")} />}' : '',
    '__ABOUT_PAGE__': about ? '{nativeDesktop && page() === "about" && <AboutPage language={language()} />}' : '',
    '__SPONSOR_IMPORT__': sponsor ? 'import { SponsorPage } from ' + '"./sponsor";' : '',
    '__SPONSOR_NAV__': sponsor ? '{nativeDesktop && <NavAction label={t("sponsor", { locale: language() })} selected={page() === "sponsor"} rail={rail} onPress={() => page.set("sponsor")} />}' : '',
    '__SPONSOR_PAGE__': sponsor ? '{nativeDesktop && page() === "sponsor" && <SponsorPage language={language()} availableWidth={Math.max(0, windowSize().width - (narrow() ? 0 : Number(sidebarWidth())) - (narrow() ? tokens.contentGap : tokens.contentPadding) * 2)} />}' : '',
    '__LOGO_IMPORT__': logo ? 'import { Image } from "nsh";\nimport logo from ' + '"./assets/logo.png";' : '',
    '__LOGO_NODE__': logo ? '{nativeDesktop && <Image src={logo} accessibilityLabel={title() + " Logo"} style={{ width: tokens.sidebarBrandMark, height: tokens.sidebarBrandMark, borderRadius: tokens.sidebarBrandRadius }} />}' : '',
  };
  files.set(member + '/App.tsx', fill(readAsset('App.tsx'), app));

  let desktopTest = '';
  if (desktop) {
    const scheme = 'app-' + id.replaceAll('_', '-');
    files.set(member + '/desktop.tsx', fill(readAsset('desktop.tsx'), {
      '__DESKTOP_OPTIONAL_IMPORTS__': [
        ...(tray ? ['import { Tray } from "nsh/desktop";', 'import trayIcon from ' + '"./assets/tray.svg";'] : []),
        ...(deepLink ? ['import { signal, UrlScheme } from "nsh";'] : []),
      ].join('\n'),
      '__DESKTOP_CLOSE__': tray ? 'if (win.main) win.hide(); else win.close();' : 'win.close();',
      '__TRAY_SETUP__': tray ? [
        'win.on("closePress", () => win.hide());',
        'effect(() => Tray.set({ icon: trayIcon, tooltip: props.title, onClick: () => win.focus(), menu: [',
        '  { label: t("new_window", { locale: props.language }), onSelect: openWindow },',
        '  { label: t("show_all", { locale: props.language }), onSelect: showAll },',
        '  { label: t("quit", { locale: props.language }), onSelect: quit },',
        '] }));',
      ].join('\n') : '',
      '__DEEP_LINK_SETUP__': deepLink ? [
        'const deepLinkCount = signal(0);',
        'if (win.main) UrlScheme.on("open", ({ url }) => { if (url === ' + JSON.stringify(scheme + '://restore') + ') { win.focus(); deepLinkCount.update(count => count + 1); } });',
      ].join('\n') : '',
      '__DEEP_LINK_NODE__': deepLink ? '{deepLinkCount() > 0 && <Text style={{ color: palette(colorScheme()).muted }}>{t("deep_link_received", { locale: props.language })}: {deepLinkCount()}</Text>}' : '',
    }));
    if (tray) files.set(member + '/assets/tray.svg', readAsset('tray.svg'));
    // The official headless API injects startup and runtime URLs without registering an OS handler.
    desktopTest = [
      'test("official desktop window opens and closes through WindowRef", async () => {',
      '  const app = await open(".", { locale: "en-US", platform: "macos" });',
      '  const secondary = app.window("window-1");',
      '  expect(secondary.state()).toBe(null);',
      '  await app.press("New window");',
      '  expect(secondary.state()?.visible).toBe(true);',
      '  await secondary.pressClose();',
      '  expect(secondary.state()).toBe(null);',
      '});',
      '',
      'test("official lifecycle keeps secondary windows independent and applies quit mode", async () => {',
      '  const app = await open(".", { locale: "en-US", platform: "macos" });',
      '  await app.press("New window");',
      '  const secondary = app.window("window-1");',
      '  await app.window("main").pressClose();',
      '  expect(secondary.state()?.visible).toBe(true);',
      '  expect(app.quit()).toBe(false);',
      ...(tray ? [
        '  expect(app.window("main").state()?.visible).toBe(false);',
        '  await app.reopen();',
        '  expect(app.window("main").state()?.visible).toBe(true);',
        '  await secondary.pressClose();',
        '  await app.press("Quit application");',
        '  expect(app.quit()).toBe(true);',
      ] : [
        '  expect(app.window("main").state()).toBe(null);',
        '  await secondary.pressClose();',
        '  expect(app.quit()).toBe(true);',
      ]),
      '});',
    ].join('\n');
    if (deepLink) desktopTest += '\n\n' + [
      'test("official URL scheme delivers startup and subsequent links", async () => {',
      '  const app = await open(".", { locale: "en-US", platform: "macos", urlScheme: ' + JSON.stringify(scheme + '://restore') + ' });',
      '  await app.waitFor("Received desktop deep link: 1");',
      '  await app.openWithUrl(' + JSON.stringify(scheme + '://restore') + ');',
      '  await app.waitFor("Received desktop deep link: 2");',
      '});',
    ].join('\n');
  }

  const fixturePlatform = options.targetPlatforms.find(value => ['macos','windows','linux'].includes(value));
  const supportTest = [
    ...(about ? [[
      'test("about page reads embedded release notes from the native module", async () => {',
      '  const app = await open(".", { locale: "en-US", platform: ' + JSON.stringify(fixturePlatform) + ' });',
      '  await app.press("About");',
      '  expect(app.texts().some((value) => value.includes(' + JSON.stringify(owner) + '))).toBe(true);',
      '  const releaseNotes = "role:button[Release notes]";',
      '  expect(app.texts()).not.toContain("No published release notes");',
      '  await app.press(releaseNotes);',
      '  await app.waitFor("No published release notes");',
      '  await app.press(releaseNotes);',
      '  expect(app.texts()).not.toContain("No published release notes");',
      '  await app.press("Settings");',
      '  await app.press("中文");',
      '  await app.press("关于");',
      '  await app.press(' + JSON.stringify('role:button[' + translations['zh-CN'].about.release_notes + ']') + ');',
      '  await app.waitFor("暂无已发布的更新日志");',
      '});',
    ].join('\n')] : []),
    ...(sponsor ? [[
      'test("sponsor page renders bundled local support content", async () => {',
      '  const app = await open(".", { locale: "en-US", platform: ' + JSON.stringify(fixturePlatform) + ' });',
      '  await app.press("Sponsor");',
      '  expect(app.texts().some((value) => value.startsWith("CNY "))).toBe(true);',
      '  await app.press("Settings");',
      '  await app.press("中文");',
      '  await app.press("赞助");',
      '  await app.waitFor(' + JSON.stringify(translations['zh-CN'].sponsor.title) + ');',
      '});',
    ].join('\n')] : []),
  ].join('\n\n');
  const mobileTest = options.nshTargets.includes('mobile') ? [
    'for (const mobilePlatform of ["ios", "android"] as const) {',
    '  test(`${mobilePlatform} bottom navigation switches between home and settings`, async () => {',
    '    const app = await open(".", { locale: "en-US", platform: mobilePlatform });',
    '    await app.press("id:mobile-bottom-nav >> role:button[Settings]");',
    '    await app.waitFor("Appearance");',
    '    await app.press("Dark");',
    '    expect(app.storage().appearance).toBe("dark");',
    '    await app.press("id:mobile-bottom-nav >> role:button[Home]");',
    '    expect(app.texts()).toContain("Neutral workspace initialized. Define the product in this downstream project.");',
    '  });',
    '}',
  ].join('\n') : '';
  files.set(member + '/App.test.tsx', readAsset('App.test.tsx'));
  const platformTests = [mobileTest, desktopTest, supportTest].filter(Boolean);
  if (platformTests.length) files.set(member + '/App.platform.test.tsx',
    'import { expect, open, test } from "nsh/test";\n\n' + platformTests.join('\n\n') + '\n');

  if (about) {
    const content = locale => ({
      contact: translations[locale].about.contact_author_title,
      contactDetail: translations[locale].about.contact_label.replaceAll('{{contact}}', brand.contacts.support.value),
      thanks: translations[locale].about.support_thanks,
      disclaimer: translations[locale].about.disclaimer_title,
      disclaimerItems: [1, 2, 3].map(index => translations[locale].about['disclaimer_' + index]),
      releaseNotes: translations[locale].about.release_notes,
    });
    for (const [language, locale] of [['zh', 'zh-CN'], ['en', 'en-US']]) {
      for (const [key, value] of Object.entries(content(locale))) {
        if (Array.isArray(value)) value.forEach((text, index) => { locales[language]['about.' + key + '.' + index] = text; });
        else locales[language]['about.' + key] = value;
      }
    }
    const aboutCopy = Object.entries(content('en-US')).map(([key, value]) => {
      const keys = Array.isArray(value) ? value.map((_, index) => 'about.' + key + '.' + index) : ['about.' + key];
      const values = keys.map(key => `t(${JSON.stringify(key)}, { locale: props.language })`);
      return `${key}: ${Array.isArray(value) ? '[' + values.join(', ') + ']' : values[0]}`;
    }).join(', ');
    files.set(member + '/about.tsx', fill(readAsset('about.tsx'), {
      '__PROJECT_ID__': id, '__OWNER__': JSON.stringify(owner), '__ABOUT_COPY__': '{ ' + aboutCopy + ' }',
    }));
    files.set(member + '/build.rs', readAsset('build.rs'));
  }
  if (sponsor) {
    for (const [language, locale] of [['zh', 'zh-CN'], ['en', 'en-US']]) {
      for (const [key, value] of Object.entries(translations[locale].sponsor)) locales[language]['sponsor.' + key] = value;
    }
    files.set(member + '/sponsor.tsx', renderNshSponsor(brand));
    for (const name of fs.readdirSync(path.join(shared,'media/sponsor'))) {
      const file = path.join(shared,'media/sponsor',name);
      if (fs.statSync(file).isFile()) files.set(member + '/assets/sponsor/' + name, fs.readFileSync(file));
    }
    files.set(member + '/assets/sponsor-media-manifest.json', fs.readFileSync(path.join(shared,'media-manifest.json')));
  }
  if (logo) files.set(member + '/assets/logo.png', logo);
  for (const [language, messages] of Object.entries(locales)) {
    files.set(member + '/locales/' + language + '.json', JSON.stringify(messages, null, 2) + '\n');
  }

  const manifest = [
    '[package]', 'name = "' + member + '"', 'version.workspace = true', 'edition.workspace = true',
    'rust-version.workspace = true', 'publish = false',
    '', '[lib]', 'crate-type = ["rlib"]', '', '[dependencies]', id + '_core.workspace = true',
    'nsh-core.workspace = true',
    '',
  ].join('\n');
  files.set(member + '/Cargo.toml', manifest);
  const applicationId = 'com.' + id.split('_').map(part => 'p' + part).join('.') + '.app';
  files.set(member + '/nsh.json', JSON.stringify({
    name: nameZh, id: applicationId, version, build: 1, rust: '.', appearance: 'system',
    ...(mobile ? { statusBar: { foreground: 'auto' } } : {}),
    ...(logo ? { icon: 'assets/logo.png' } : {}),
    ...(desktop ? { window: { title: nameZh, defaultSize: { width: 1024, height: 700 }, ...(tray ? { closeOnPress: false } : {}) } } : {}),
    ...(desktop ? { application: { quitMode: tray ? 'explicit' : 'lastWindowClosed' } } : {}),
    ...(desktop && profile.single_instance === 'enabled' ? { singleInstance: true } : {}),
    ...(deepLink ? { schemes: ['app-' + id.replaceAll('_', '-')] } : {}),
    capabilities: {
      ...(backendHttpGrants.length ? { network: { http: backendHttpGrants } } : {}),
      ...(mobile ? { statusBar: true } : {}),
      ...(desktop ? { application: true, windows: { kinds: ['normal'], levels: ['normal'] } } : {}),
    },
  }, null, 2) + '\n');
  if (desktop) files.set('docs/GUI_APP_PROFILE.md', '# NSH 桌面能力配置\n\n桌面目标由根 Cargo metadata 的 nsh-targets 声明。\n\n```gui-initialization-config\n' + PROFILE_FIELDS.map(key => key + ': ' + profile[key]).join('\n') + '\n```\n');

  // Format all rendered Rust before the caller can write the workspace.
  for (const [filename, source] of files) {
    if (!filename.endsWith('.rs')) continue;
    const result = spawnSync('rustfmt', ['--edition', '2024', '--emit', 'stdout', '--config', 'skip_children=true'], {
      input: source, encoding: 'utf8', timeout: 30_000, maxBuffer: 4 * 1024 * 1024, windowsHide: true,
    });
    if (result.error || result.status !== 0) throw new Error('Rust toolchain rustfmt failed for ' + filename + ': ' + (result.error?.message ?? result.stderr.slice(-2000)));
    files.set(filename, result.stdout);
  }
  return files;
}

/** Workspace dependencies use the pinned NSH revision, not a local Cargo cache path. */
export function nshDependencies(input) {
  normalizeNshOptions(input);
  return `nsh-core = { version = "${NSH_STABLE_VERSION}", git = "${NSH_OFFICIAL_GIT}", rev = "${NSH_STABLE_REVISION}" }`;
}

/** Root scripts call only helpers retained by the selected downstream. */
export function nshPackageScripts(id, targets = ['desktop'], platforms = ['macos'],
  runtime = '.agents/skills/desktop-add-nsh-adapter/scripts', serverMode) {
  validateNshPlatforms(targets, platforms);
  const member = id + '_nsh';
  const nshCommand = 'node ' + runtime + '/check_nsh_toolchain.mjs';
  const nsh = nshCommand + ' --';
  const nativeNsh = target => nshCommand + ' ' + target + ' --';
  const scopedTests = 'node ' + runtime + '/run_scoped_tests.mjs';
  const nshTests = scopedTests + ' nsh --nsh-app ' + member;
  const targetScripts = {};
  // NSH defaults to the current native desktop backend. iOS run uses ios, while package uses ios-simulator.
  if (targets.includes('desktop')) targetScripts['dev:desktop'] = nativeNsh('desktop') + ' run ' + member;
  for (const [target, enabled] of [
    ['tui', targets.includes('tui')],
    ['web', targets.includes('web')],
    ['android', platforms.includes('android')],
    ['ios', platforms.includes('ios')],
  ]) {
    if (!enabled) continue;
    const executable = target === 'tui' ? nativeNsh(target) : nsh;
    const port = target === 'web' && serverMode === 'create' ? ' --port 8790' : '';
    targetScripts['dev:' + target] = executable + ' run ' + member + ' --target ' + target + port;
    if (target === 'tui') targetScripts['nsh:test:tui'] = nshTests + ' --target tui';
  }
  if (targets.includes('desktop')) {
    for (const platform of platforms.filter(value => ['macos', 'windows', 'linux'].includes(value))) {
      targetScripts['nsh:test:' + platform] = nshTests + ' --target ' + platform;
    }
  }
  return {
    ...(targetScripts['dev:desktop'] || targetScripts['dev:tui'] ? { dev: targetScripts['dev:desktop'] ?? targetScripts['dev:tui'] } : {}),
    ...targetScripts,
    test: scopedTests + ' rust',
    'nsh:check': nsh + ' check ' + member,
    'nsh:build': nsh + ' build ' + member,
    'nsh:test': nshTests,
  };
}
