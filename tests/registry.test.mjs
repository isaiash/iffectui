import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const dirs = ['components', 'blocks', 'illustrations', 'motion'];
const sources = new Map(dirs.flatMap((dir) => readdirSync(`vendor/affectui/${dir}`)
  .filter((name) => name.endsWith('.tsx'))
  .map((name) => [name.slice(0, -4), `vendor/affectui/${dir}/${name}`])));

test('local registry has exactly the MIT sources, byte for byte', () => {
  assert.match(execFileSync(process.execPath, ['scripts/build-registry.mjs'], { encoding: 'utf8' }), /Generated 128 iffectui entries/);
  const index = read('public/r/registry.json');
  assert.equal(index.name, 'iffectui');
  assert.deepEqual(index.items.map(({ name }) => name).sort(), [...sources.keys()].sort());
  assert.deepEqual(readdirSync('public/r').sort(), ['registry.json', ...[...sources.keys()].map((name) => `${name}.json`)].sort());
  for (const meta of index.items) {
    const item = read(`public/r/${meta.name}.json`);
    assert.equal(item.$schema, 'https://ui.shadcn.com/schema/registry-item.json');
    assert.equal(item.name, meta.name);
    assert.equal(item.type, meta.type);
    assert.deepEqual(item.dependencies, []);
    assert.deepEqual(item.files, [{ ...meta.files[0], content: readFileSync(sources.get(meta.name), 'utf8') }]);
  }
});
