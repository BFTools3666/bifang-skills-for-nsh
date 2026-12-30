import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = new URL('../.agents/skills/bifang-nsh-desktop/SKILL.md', import.meta.url);
const [, example] = readFileSync(source, 'utf8').match(/^```js\r?\n(function overlaySpan[\s\S]*?)^```/mu);
const overlaySpan = runInNewContext(example + '\n;overlaySpan');

test('独立覆盖层只避让相交的窗控，分栏和全屏切换后重新计算', () => {
  const bar = { left: 80, right: 120, height: 32 };
  const rect = { x: 0, y: 0, width: 600, height: 24 };
  const span = (changes, controls = bar) => Array.from(overlaySpan(600, controls, { ...rect, ...changes }));
  assert.deepEqual(span({}), [80, 480]);
  assert.deepEqual(span({ x: 40, width: 200 }), [80, 240]);
  assert.deepEqual(span({ x: 360, width: 180 }), [360, 480]);
  assert.deepEqual(span({ x: 100, width: 200 }), [100, 300]);
  assert.deepEqual(span({ y: 32 }), [0, 600]);
  assert.deepEqual(span({}, { left: 0, right: 0, height: 32 }), [0, 600]);
  assert.equal(overlaySpan(180, bar, { ...rect, width: 180 }), null);
  assert.deepEqual(span({}), [80, 480]);
});
