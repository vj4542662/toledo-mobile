import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chromeOf, newer, old, read } from '../src/ext/version.js';
import { NEWS } from '../src/news.js';

const KEY = 'k', SUM = 'a'.repeat(64);
const site = (x = {}) => ({ version: '0.4.0', news: [], files: [['0.4.0/sw.js', 10, SUM], ['lib/ort-12345678/a.wasm', 0, SUM]], manifest: { version: '0.4.0', key: KEY, background: { service_worker: '0.4.0/sw.js' } }, ...x });

test('a version is newer by number, not by letter', () => {
  assert.ok(newer('0.10.0', '0.9.9')); assert.ok(newer('1.0.0', '0.99.0')); assert.ok(newer('0.3.1', '0.3'));
  for (const [a, b] of [['0.3.0', '0.3.0'], ['0.2.9', '0.3.0'], ['', '0.3.0'], [undefined, '0.3.0']]) assert.ok(!newer(a, b), `${a} ${b}`);
});

test('what GitHub says is only taken when all of it is right', () => {
  assert.equal(read(site(), KEY).version, '0.4.0');
  const wrong = {
    nothing: null, 'another extension': site({ manifest: { ...site().manifest, key: 'x' } }), 'two versions': site({ version: '0.5.0' }), 'no files': site({ files: [] }),
    'no service worker': site({ files: [['0.4.0/boot.js', 1, SUM]] }), 'no hash': site({ files: [['0.4.0/sw.js', 1, 'x']] }), 'no version': site({ version: 'x', manifest: { ...site().manifest, version: 'x' } }),
  };
  for (const p of ['../sw.js', '0.4.0/../../x.js', '/etc/x', 'manifest.json', '0.4.0', '0.4.0//x', '0.4.0/.x', 'src/x.js', '0.4.0\\x', '0.4.0/a/..']) wrong[p] = site({ files: [['0.4.0/sw.js', 1, SUM], [p, 1, SUM]] });
  for (const k in wrong) assert.throws(() => read(wrong[k], KEY), k);
});

test('only folders of older versions go', () => {
  assert.deepEqual(old(['0.1.0', '0.2.0', '0.3.0', 'lib/ort-aaaaaaaa', 'lib/ort-bbbbbbbb', 'foto’s', 'src', '0.2'], ['0.3.0', '0.2.0', 'lib/ort-bbbbbbbb']), ['0.1.0', 'lib/ort-aaaaaaaa']);
});

test('the number of Chrome', () => {
  assert.equal(chromeOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'), 143); assert.equal(chromeOf('iets anders'), 0);
});

test('every version tells what is new, newest first', () => {
  assert.equal(NEWS[0][0], JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
  NEWS.forEach(([v, d, l], i) => { assert.match(d, /^\d{4}-\d\d-\d\d$/); assert.ok(l.length && l.every((x) => x.trim())); if (i) assert.ok(newer(NEWS[i - 1][0], v)); });
});
