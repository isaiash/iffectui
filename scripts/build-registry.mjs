import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const vendor = 'vendor/affectui';
const output = 'public/r';
const upstream = JSON.parse(readFileSync(`${vendor}/registry-index.json`, 'utf8'));
const sources = new Map();
for (const dir of ['components', 'blocks', 'illustrations', 'motion']) {
  for (const filename of readdirSync(`${vendor}/${dir}`)) {
    if (!filename.endsWith('.tsx')) continue;
    const name = filename.slice(0, -4);
    assert.match(name, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert(!sources.has(name), `Duplicate TSX basename: ${name}`);
    sources.set(name, readFileSync(`${vendor}/${dir}/${filename}`, 'utf8'));
  }
}
assert.deepEqual(upstream.items.map(({name}) => name).sort(), [...sources.keys()].sort());
for (const item of upstream.items) {
  assert(['registry:ui', 'registry:block'].includes(item.type), item.name);
  assert.deepEqual(item.dependencies, [], item.name);
  assert.equal(item.registryDependencies, undefined, item.name);
  assert.equal(item.files.length, 1, item.name);
  assert.equal(item.files[0].type, item.type, item.name);
  assert.equal(item.files[0].path.split('/').at(-1), `${item.name}.tsx`, item.name);
  assert.equal(item.files[0].content, undefined, item.name);
}
rmSync(output, { recursive: true, force: true }); // generated directory only
mkdirSync(output, { recursive: true });
const write = (name, value) => writeFileSync(`${output}/${name}.json`, `${JSON.stringify(value, null, 2)}\n`);
write('registry', { $schema: upstream.$schema, name: 'iffectui', homepage: 'http://127.0.0.1:4173', items: upstream.items });
for (const item of upstream.items) {
  write(item.name, {
    $schema: 'https://ui.shadcn.com/schema/registry-item.json', ...item,
    files: [{ ...item.files[0], content: sources.get(item.name) }],
  });
}
console.log(`Generated ${sources.size} iffectui entries`);
