import { randomUUID } from 'node:crypto';
import { closeSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The caller owns this directory. Neither the source nor a table entry can choose a filename.
export function generate(source, directory) {
  const lines = source.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
  const scales = lines.map(Number);
  for (const [i, value] of scales.entries()) {
    if (!Number.isSafeInteger(value) || String(value) !== lines[i] ||
        (i === 0 ? value !== 1 : value <= scales[i - 1])) {
      throw new Error('invalid scale at line ' + (i + 1));
    }
  }
  const output = join(directory, 'scales.json');
  const bytes = Buffer.from(JSON.stringify(scales) + '\n');
  try {
    if (readFileSync(output).equals(bytes)) return false;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const temp = join(directory, '.' + randomUUID() + '.tmp');
  const handle = openSync(temp, 'wx');
  try {
    try { writeFileSync(handle, bytes); } finally { closeSync(handle); }
    renameSync(temp, output);
  } catch (error) {
    unlinkSync(temp);
    throw error;
  }
  return true;
}
