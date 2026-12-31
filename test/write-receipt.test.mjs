import assert from 'node:assert/strict';
import test from 'node:test';
import { createWriteService } from '../.agents/skills/desktop-add-nsh-adapter/references/examples/write-receipt.mjs';

test('an authoritative empty snapshot replaces the previous list without rereading', async () => {
  const values = [];
  let reads = 0;
  const service = createWriteService({
    read: async () => { reads++; return ['old']; },
    write: async () => ({ source: 'server', items: [] }),
    publish: items => values.push(items),
  });
  await service.refresh();
  assert.deepEqual(await service.save('clear'), { outcome: 'committed', synced: true });
  assert.deepEqual(values, [['old'], []]);
  assert.equal(reads, 1);
});

for (const receipt of [{ source: 'local', items: ['draft'] }, { source: 'accepted' }]) {
  test(receipt.source + ' triggers a read without upgrading the write outcome', async () => {
    const values = [];
    let reads = 0;
    const service = createWriteService({
      read: async () => { reads++; return ['confirmed']; },
      write: async () => receipt,
      publish: items => values.push(items),
    });
    assert.deepEqual(await service.save('edit'), { outcome: receipt.source, synced: true });
    assert.deepEqual(values, [['confirmed']]);
    assert.equal(reads, 1);
  });
}

test('malformed receipts cannot publish or clear the last confirmed snapshot', async () => {
  const values = [];
  const service = createWriteService({
    read: async () => ['previous'],
    write: async receipt => receipt,
    publish: items => values.push(items),
  });
  await service.refresh();
  for (const invalid of [[], null, { items: [] }, { source: 'unknown', items: [] },
    { source: 'server', items: [1] }, { source: 'server', items: Array(1) }, { source: 'local' }, { source: 'accepted', items: [] }]) {
    await assert.rejects(service.save(invalid), /invalid/);
  }
  assert.deepEqual(values, [['previous']]);
});

for (const late of ['resolve', 'reject']) {
  test('a late ' + late + ' cannot retire a new read started by the write notification', async () => {
    const old = Promise.withResolvers(), fresh = Promise.withResolvers();
    const values = [];
    let reading, reads = 0;
    const service = createWriteService({
      read: () => ++reads === 1 ? old.promise : fresh.promise,
      write: async () => ({ source: 'server', items: ['saved'] }),
      publish(items) {
        values.push(items);
        if (items[0] === 'saved') reading = service.refresh();
      },
    });
    const first = service.refresh();
    await service.save('edit');
    old[late](['old']);
    assert.equal(await first, undefined);
    fresh.resolve(['fresh']);
    assert.equal(await reading, true);
    assert.deepEqual(values, [['saved'], ['fresh']]);
    assert.equal(reads, 2);
  });
}

test('failed reconciliation preserves the local result and a manual retry only reads', async () => {
  const error = new Error('offline');
  const values = [];
  let writes = 0, reads = 0;
  const service = createWriteService({
    read: async () => { if (++reads === 1) throw error; return ['fresh']; },
    write: async () => { writes++; return { source: 'local', items: [] }; },
    publish: items => values.push(items),
  });
  assert.deepEqual(await service.save('edit'), { outcome: 'local', synced: false, error });
  assert.deepEqual(values, []);
  await service.refresh();
  assert.deepEqual(values, [['fresh']]);
  assert.equal(writes, 1);
});

test('writes cannot overlap and disposal retires pending reads and writes', async () => {
  const read = Promise.withResolvers(), write = Promise.withResolvers();
  const values = [];
  let writes = 0;
  const service = createWriteService({
    read: () => read.promise,
    write: () => { writes++; return write.promise; },
    publish: items => values.push(items),
  });
  const pendingRead = service.refresh(), pendingWrite = service.save('edit');
  await assert.rejects(service.save('again'), /busy/);
  service.dispose();
  read.resolve(['old']);
  write.resolve({ source: 'server', items: ['saved'] });
  assert.deepEqual(await Promise.all([pendingRead, pendingWrite]), [undefined, undefined]);
  assert.deepEqual(values, []);
  assert.equal(writes, 1);
});

test('an ambiguous write failure rejects without replay and retires earlier reads', async () => {
  const stale = Promise.withResolvers();
  const values = [];
  let reads = 0, writes = 0;
  const service = createWriteService({
    read: () => ++reads === 1 ? stale.promise : ['fresh'],
    write: async () => { writes++; throw new Error('timeout'); },
    publish: items => values.push(items),
  });
  const first = service.refresh();
  await assert.rejects(service.save('edit'), /timeout/);
  stale.resolve(['stale']);
  await first;
  await service.refresh();
  assert.deepEqual(values, [['fresh']]);
  assert.equal(writes, 1);
});

test('notification errors survive a reentrant read without invalidating that read', async () => {
  const error = new Error('notification failed');
  const next = Promise.withResolvers();
  let fresh, reads = 0;
  const values = [];
  const service = createWriteService({
    read: () => ++reads === 1 ? ['first'] : next.promise,
    write: () => ({ source: 'accepted' }),
    publish(items) {
      if (items[0] === 'first') {
        fresh = service.refresh();
        throw error;
      }
      values.push(items);
    },
  });
  assert.deepEqual(await service.save('edit'), { outcome: 'accepted', synced: false, error });
  next.resolve(['latest']);
  assert.equal(await fresh, true);
  assert.deepEqual(values, [['latest']]);
});

test('a failed notification cannot turn a committed write into a failed command', async () => {
  const error = new Error('notification failed');
  let writes = 0;
  const service = createWriteService({
    read: assert.fail,
    write: async () => { writes++; return { source: 'server', items: [] }; },
    publish() { throw error; },
  });
  assert.deepEqual(await service.save('edit'), { outcome: 'committed', synced: false, error });
  assert.equal(writes, 1);
});
