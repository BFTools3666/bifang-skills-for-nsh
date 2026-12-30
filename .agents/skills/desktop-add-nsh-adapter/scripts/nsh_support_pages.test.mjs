import assert from 'node:assert/strict';
import test from 'node:test';
import { renderNshAdapterFiles } from './nsh_adapter_files.mjs';
import { renderNshSponsor } from './nsh_support_pages.mjs';

const options = {
  projectId: 'sample_tool', nameZh: '示例工具', nameEn: 'Sample Tool', owner: 'Fixture Owner',
  targetPlatforms: ['macos'], nshTargets: ['desktop'],
  profile: {
    system_tray: 'disabled', system_notification: 'disabled', autostart: 'disabled',
    about_page: 'disabled', sponsor_page: 'disabled', single_instance: 'disabled',
    deep_link: 'disabled', global_shortcut: 'disabled', sidebar_mode: 'detailed',
  },
};

test('disabled support pages and autostart leave no desktop imports, assets, or template tokens', () => {
  const files = renderNshAdapterFiles(options);
  const member = 'sample_tool_nsh/';
  assert.equal(files.has(member + 'about.tsx'), false);
  assert.equal(files.has(member + 'sponsor.tsx'), false);
  assert.equal([...files.keys()].some(name => name.startsWith(member + 'assets/sponsor/')), false);
  for (const language of ['en', 'zh']) {
    const keys = JSON.parse(files.get(member + `locales/${language}.json`));
    for (const key of ['start_at_login', 'autostart_error', 'deep_link_received']) assert.equal(keys[key], undefined);
  }
  for (const name of ['App.tsx', 'desktop.tsx']) {
    const source = files.get(member + name);
    assert.doesNotMatch(source, /__AUTOSTART_IMPORT__|__[A-Z][A-Z_]+__|BaseSwitch|autostart\.get|autostart\.set|\.\/about|\.\/sponsor/u);
  }
});

test('sponsor generator uses supplied media, currency, and official translation keys', () => {
  const brand = { sponsor: {
    background: 'sponsor/banner.png',
    tiers: [{ image: 'sponsor/tier.png', nameKey: 'sponsor.tier_name', imageAltKey: 'sponsor.tier_alt', currencyCode: 'USD', price: 7, benefits: [{ mainKey: 'sponsor.benefit' }] }],
    payments: [{ image: 'sponsor/payment.png', altKey: 'sponsor.payment_alt' }],
  } };
  const source = renderNshSponsor(brand);
  for (const filename of ['banner.png', 'tier.png', 'payment.png']) assert.match(source, new RegExp(filename.replace('.', '\\.'), 'u'));
  assert.match(source, /USD 7/u);
  assert.match(source, /t\("sponsor\.payment_instructions", \{ locale: props\.language \}\)/u);
  assert.match(source, /"sponsor\.tier_name"|tokens\.sponsorMaxWidth/u);
  assert.match(source, /<Each of=\{tiers\}/u);
  assert.doesNotMatch(source, /palette\(/u);
  assert.match(source, /const columns = \(\) => width\(\) >= tokens\.sponsorCardMinWidth \* 3/u);
});
