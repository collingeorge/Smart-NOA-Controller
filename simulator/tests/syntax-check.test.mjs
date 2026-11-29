// Every browser module parses (29 Nov 2026). Most UI files are not imported by the node tests (they need a DOM),
// so a syntax error in one of them would otherwise reach the site unnoticed. `node --check` parses without running.
import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));

test('every ui/, engine/ and data/ module is valid JavaScript (node --check)', () => {
  const failures = [];
  let checked = 0;
  for (const dir of ['ui', 'engine', 'data']) {
    for (const name of readdirSync(join(root, dir)).filter((f) => f.endsWith('.js'))) {
      const r = spawnSync(process.execPath, ['--check', join(root, dir, name)], { encoding: 'utf8' });
      checked++;
      if (r.status !== 0) failures.push(`${dir}/${name}: ${(r.stderr || '').split('\n').slice(0, 4).join(' ')}`);
    }
  }
  assert.ok(checked > 40, `checked ${checked} modules`);
  assert.deepEqual(failures, []);
});
