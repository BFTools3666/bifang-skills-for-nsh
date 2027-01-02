import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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

test('support pages follow any brand bundle without built-in names, currency, or statement count', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nsh-brand-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (name, value) => {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), typeof value === 'string' ? value : JSON.stringify(value));
  };
  const copy = {
    about: { contact_author_title: 'Contact', contact_label: 'Mail {{contact}}', support_thanks: 'Thanks',
      disclaimer_title: 'Notice', disclaimer_2: 'Second', disclaimer_1: 'First', release_notes: 'Notes' },
    sponsor: { title: 'Support Example', subtitle_no_service: 'Subtitle', sponsor_message: 'Message', payment_instructions: 'Scan', tier: 'Tier', alt: 'Image', benefit: 'Benefit' },
  };
  write('i18n/zh-CN.json', { ...copy, about: { ...copy.about, release_notes: '变更记录' } });
  write('i18n/en-US.json', copy);
  write('brand-support-profile.json', {
    contacts: { support: { value: 'help@example.com' } },
    sponsor: {
      background: 'sponsor/a.png',
      tiers: [{ image: 'sponsor/a.png', nameKey: 'sponsor.tier', imageAltKey: 'sponsor.alt', currencyCode: 'EUR', price: 5, benefits: [{ mainKey: 'sponsor.benefit' }] }],
      payments: [{ image: 'sponsor/a.png', altKey: 'sponsor.alt' }],
    },
  });
  write('media-manifest.json', {});
  write('media/sponsor/a.png', 'fixture');

  const files = renderNshAdapterFiles({
    ...options, brandSupportRoot: root,
    profile: { ...options.profile, about_page: 'enabled', sponsor_page: 'enabled' },
  });
  const read = name => String(files.get('sample_tool_nsh/' + name));
  const keys = JSON.parse(read('locales/en.json'));
  assert.equal(keys['about.contactDetail'], 'Mail help@example.com');
  assert.deepEqual(Object.entries(keys).filter(([key]) => key.startsWith('about.disclaimerItems.')),
    [['about.disclaimerItems.0', 'First'], ['about.disclaimerItems.1', 'Second']]);
  assert.match(read('App.platform.test.tsx'), /role:button\[Notes\]/u);
  assert.match(read('App.platform.test.tsx'), /role:button\[变更记录\]/u);
  assert.match(read('sponsor.tsx'), /EUR 5/u);
  assert.match(read('App.platform.test.tsx'), /startsWith\("EUR "\)/u);
  for (const [name, content] of files) assert.doesNotMatch(String(content), /CNY|QQ|守城|飞鹰/u, name);
});
