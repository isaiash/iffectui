import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = 'vendor/affectui';
test('contains exactly the pinned MIT variant inventory and notice', () => {
  const entries = Object.entries({ components: 102, blocks: 4, illustrations: 18, motion: 4 });
  const names = entries.flatMap(([dir, count]) => {
    const files = readdirSync(`${root}/${dir}`).filter((name) => name.endsWith('.tsx'));
    assert.equal(files.length, count, dir);
    return files.map((name) => name.slice(0, -4));
  });
  assert.equal(new Set(names).size, 128);
  assert.equal(new Set(names.map((name) => name.replace(/-clean$/, ''))).size, 75);
  assert.match(readFileSync(`${root}/LICENSE`, 'utf8'), /Copyright \(c\) 2026 Florian Höller \(adfects\)/);
});
