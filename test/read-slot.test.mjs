import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as flush } from 'node:timers/promises';
import { createReadSlot } from '../.agents/skills/desktop-add-nsh-adapter/references/examples/read-slot.mjs';

for (const late of ['resolve', 'reject']) {
  test('two observers share a read, stale ' + late + ' cannot overwrite the current value', async () => {
    const reads = [], history = [];
    const slot = createReadSlot(() => new Promise((resolve, reject) => reads.push({ resolve, reject })));
    const listener = state => history.push(state);
    const stop = slot.observe(listener);
    const stopLast = slot.observe(listener);
    await flush();
    assert.equal(reads.length, 1);
    stop();
    slot.invalidate();
    slot.invalidate();
    await flush();
    assert.equal(reads.length, 2);
    reads[1].resolve('new');
    await flush();
    const count = history.length;
    reads[0][late]('old');
    await flush();
    assert.equal(history.length, count);
    assert.deepEqual(history.at(-1), { data: 'new', pending: false });
    slot.visible(false);
    slot.invalidate();
    await flush();
    slot.invalidate();
    await flush();
    assert.equal(reads.length, 2);
    slot.visible(true);
    await flush();
    assert.equal(reads.length, 3);
    assert.deepEqual(history.at(-1), { data: 'new', pending: true });
    stopLast();
    reads[2].resolve('abandoned');
    slot.invalidate();
    await flush();
    assert.equal(history.length, count + 1);
    assert.equal(reads.length, 3);
    slot.observe(listener);
    slot.dispose();
    await flush();
    assert.equal(reads.length, 3);
    assert.throws(() => slot.observe(listener), /disposed/);
  });
}
