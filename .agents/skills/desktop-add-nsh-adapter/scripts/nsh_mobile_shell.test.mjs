import assert from 'node:assert/strict';
import test from 'node:test';
import { renderNshAdapterFiles } from './nsh_adapter_files.mjs';

const base = {
  projectId: 'sample_tool', nameZh: '示例工具', nameEn: 'Sample Tool', owner: 'Fixture Owner',
};
const desktopProfile = {
  system_tray: 'disabled', system_notification: 'disabled', autostart: 'disabled',
  about_page: 'disabled', sponsor_page: 'disabled', single_instance: 'disabled',
  deep_link: 'disabled', global_shortcut: 'disabled', sidebar_mode: 'detailed',
};

test('mobile Mixed app uses CSS env safe-area bottom tabs, theme.json, and ui layer', () => {
  const files = renderNshAdapterFiles({ ...base, targetPlatforms: ['android', 'ios'], nshTargets: ['mobile'] });
  const app = files.get('sample_tool_nsh/App.tsx');
  const ui = files.get('sample_tool_nsh/ui.tsx');
  const theme = JSON.parse(files.get('sample_tool_nsh/theme.json'));
  const appTest = files.get('sample_tool_nsh/App.platform.test.tsx');
  const config = JSON.parse(files.get('sample_tool_nsh/nsh.json'));
  assert.equal(config.theme, 'theme.json');
  assert.equal(theme.cssVars.theme.radius, '8px');
  assert.ok(theme.cssVars.light.background && theme.cssVars.dark.background);
  assert.match(app, /pt-\[env\(safe-area-inset-top\)\]/u);
  assert.match(app, /pl-\[env\(safe-area-inset-left\)\]/u);
  assert.match(app, /pr-\[env\(safe-area-inset-right\)\]/u);
  assert.match(app, /pb-\[env\(safe-area-inset-bottom\)\]/u);
  assert.doesNotMatch(app, /\bsafeArea\b|palette\(|hoverStyle|activeStyle|focusStyle/u);
  assert.match(app, /nativeMobile \|\| narrow\(\) \? "flex-col" : "flex-row"/u);
  assert.match(app, /if \(nativeMobile \|\| narrow\(\)\) return "100%"/u);
  assert.match(app, /<If when=\{!nativeMobile\}>/u);
  assert.match(app, /<Scroll[\s\S]*?class="min-h-0 flex-1"/u);
  assert.match(app, /<\/Scroll>\s*<\/View>\s*<If when=\{nativeMobile\}>\s*<View\s+testID="mobile-bottom-nav"/u);
  assert.match(app, /<MobileTabItem label=\{t\("home", \{ locale: language\(\) \}\)\} selected=\{page\(\) === "home"\} onPress=\{\(\) => page\.set\("home"\)\} \/>/u);
  assert.match(app, /<MobileTabItem label=\{t\("settings", \{ locale: language\(\) \}\)\} selected=\{page\(\) === "settings"\} onPress=\{\(\) => page\.set\("settings"\)\} \/>/u);
  assert.match(ui, /min-h-12/u);
  assert.match(ui, /axis="horizontal"/u);
  assert.match(ui, /<Each of=\{props\.options\}/u);
  assert.match(ui, /focus-visible:border-ring/u);
  assert.match(ui, /accessibilityLabel=\{props\.label\}/u);
  assert.match(ui, /selected=\{props\.selected\}/u);
  assert.match(appTest, /for \(const mobilePlatform of \["ios", "android"\] as const\)/u);
  assert.match(appTest, /id:mobile-bottom-nav >> role:button\[Settings\]/u);
  assert.match(appTest, /id:mobile-bottom-nav >> role:button\[Home\]/u);
  assert.equal((app.match(/<If when=\{page\(\) === "settings"\}>/gu) ?? []).length, 1);
  assert.match(app, /<SettingsSection title=\{t\("language", \{ locale: language\(\) \}\)\}/u);
  assert.match(app, /<SettingsSection title=\{t\("appearance", \{ locale: language\(\) \}\)\}/u);
  assert.match(app, /<ChoiceGroup[\s\S]*?groupLabel=\{t\("language", \{ locale: language\(\) \}\)\}/u);
  assert.doesNotMatch(app, /<Action label="中文"|<Action label=\{t\("system", \{ locale: language\(\) \}\)\}/u);
  assert.deepEqual(config.statusBar, { foreground: 'auto' });
  assert.deepEqual(config.capabilities, { statusBar: true });
});

test('combined targets retain official desktop windows while mobile receives status-bar permission', () => {
  const mixed = renderNshAdapterFiles({
    ...base, targetPlatforms: ['macos', 'android', 'ios'], nshTargets: ['desktop', 'mobile'],
    profile: desktopProfile,
  });
  const mixedConfig = JSON.parse(mixed.get('sample_tool_nsh/nsh.json'));
  assert.deepEqual(mixedConfig.statusBar, { foreground: 'auto' });
  assert.equal(mixedConfig.capabilities.statusBar, true);
  assert.equal(mixedConfig.capabilities.application, true);
  assert.deepEqual(mixedConfig.capabilities.windows, { kinds: ['normal'], levels: ['normal'] });

  const web = renderNshAdapterFiles({ ...base, targetPlatforms: ['web'], nshTargets: ['web'] });
  const webConfig = JSON.parse(web.get('sample_tool_nsh/nsh.json'));
  assert.equal(webConfig.statusBar, undefined);
  assert.deepEqual(webConfig.capabilities, {});
  assert.doesNotMatch(web.get('sample_tool_nsh/App.test.tsx'), /mobile-bottom-nav|__MOBILE_TEST__/u);
});
