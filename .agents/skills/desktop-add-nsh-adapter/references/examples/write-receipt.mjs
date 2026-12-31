// Bind the ports to one session and query scope. Only server snapshots are complete.
function checked(items) {
  if (!Array.isArray(items)) throw new Error('invalid snapshot');
  const snapshot = [];
  for (const item of items) {
    if (typeof item !== 'string') throw new Error('invalid snapshot');
    snapshot.push(item);
  }
  return snapshot;
}

function checkReceipt(receipt) {
  if (receipt && typeof receipt === 'object' && !Array.isArray(receipt)) {
    if (receipt.source === 'accepted' && !('items' in receipt)) return { outcome: 'accepted' };
    if (receipt.source === 'local' || receipt.source === 'server') {
      const items = checked(receipt.items);
      return receipt.source === 'server' ? { outcome: 'committed', items } : { outcome: 'local' };
    }
  }
  throw new Error('invalid receipt');
}

export function createWriteService({ read, write, publish }) {
  let latest, busy = false, disposed = false;

  async function refresh() {
    if (disposed) return;
    const request = latest = Symbol();
    let items;
    try {
      items = await read();
    } catch (error) {
      if (request !== latest) return;
      latest = undefined;
      throw error;
    }
    if (request !== latest) return;
    // Retire this read before a synchronous notification can start another one.
    latest = undefined;
    publish(checked(items));
    return true;
  }

  async function save(command) {
    if (disposed) return;
    if (busy) throw new Error('busy');
    busy = true;
    let outcome;
    try {
      const receipt = await write(command);
      if (disposed) return;
      latest = undefined;
      const result = checkReceipt(receipt);
      outcome = result.outcome;
      // A fresh snapshot cannot prove an accepted command has finished.
      let synced = true;
      if (outcome === 'committed') publish(result.items);
      else synced = (await refresh()) === true;
      if (!disposed) return { outcome, synced };
    } catch (error) {
      if (disposed) return;
      if (outcome) return { outcome, synced: false, error };
      // An indeterminate write invalidates older reads too. Never replay the command.
      latest = undefined;
      throw error;
    } finally {
      busy = false;
    }
  }

  return {
    refresh, save,
    dispose() { disposed = true; latest = undefined; },
  };
}
