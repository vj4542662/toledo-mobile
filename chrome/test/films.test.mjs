import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { entryOf, filesIn, keyIn, pageOf, shot } from '../src/data/films.js';
import { allowed, KALTURA } from '../src/net.js';

const out = await build({ entryPoints: ['src/ui/video.jsx'], bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', jsxImportSource: 'preact', logLevel: 'silent' });
const { keyOf, lineAt, nextSpeed, pickOf } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const link = KALTURA + '/browseandembed/index/media/entryid/1_abcd1234/showTitle/false/playerSize/960x540/', v = { id: '1_abcd1234', src: 'https://ultra.edu.kuleuven.cloud/webapps/blackboard/execute/blti/launchLink?' + new URLSearchParams({ url: link }) };

test('only a recording at Kaltura has a number there', () => {
  assert.equal(entryOf(v), '1_abcd1234'); assert.equal(entryOf({ id: 'c_22_1' }), ''); assert.equal(entryOf({ id: 'c_22_1', entry: '0_abcd1234' }), '0_abcd1234');
  assert.equal(entryOf({ id: 'f:/x', file: {} }), ''); assert.equal(shot({ id: 'ytabc', yt: 'abc' }), ''); assert.match(shot(v, 320, 61.4), /1_abcd1234\/width\/320\/vid_sec\/61$/);
});
test('the page of the player may be read, other pages of Kaltura not', () => {
  assert.equal(pageOf(v), link.replace('/media/', '/media-redirect/')); assert.ok(allowed('GET', pageOf(v))); assert.ok(allowed('GET', pageOf({ id: '1_abcd1234' })));
  assert.ok(!allowed('GET', KALTURA + '/user/index')); assert.ok(!allowed('POST', pageOf(v)));
});
test('the key is the one in the script that starts the player', () => {
  assert.equal(keyIn('<script>var a={"ks":"verkeerde-sleutel-die-langer-is"}</script><script type="x">config={"provider":{"ks":"de-goede-sleutel-van-de-speler"}};__thumbnailEmbed({config})</script>'), 'de-goede-sleutel-van-de-speler');
  assert.equal(keyIn('<h1>Geen toegang</h1>'), '');
});
test('files: best first, one per height, nothing that a browser cannot play', () => {
  const f = (height, x) => ({ id: 'f' + height, height, fileExt: 'mp4', size: 10, bitrate: 100, tags: 'web,mbr', ...x });
  assert.deepEqual(filesIn('1_a', { flavorAssets: [f(360), f(720), f(720, { id: 'low', bitrate: 9 }), f(1080, { tags: 'source' }), f(540, { fileExt: 'mov' })] }).map((x) => [x.h, x.size, /flavorId\/(\w+)/.exec(x.url)[1]]), [[720, 10240, 'f720'], [360, 10240, 'f360']]);
});
test('quality, speed, keys and subtitles', () => {
  const l = [{ h: 720 }, { h: 480 }, { h: 360 }];
  assert.deepEqual([0, 1080, 720, 540, 360, 240].map((h) => pickOf(l, h)), [0, 0, 0, 1, 2, 2]);
  assert.deepEqual([nextSpeed(1, 1), nextSpeed(1, -1), nextSpeed(3, 1), nextSpeed(0.75, -1), nextSpeed(1.1, 1)], [1.25, 0.75, 3, 0.75, 1.25]);
  assert.equal(keyOf({ key: 'k', metaKey: true }), ''); assert.equal(keyOf({ key: '5' }), 'part:5'); assert.equal(keyOf({ key: ' ' }), 'play'); assert.equal(keyOf({ key: 'z' }), '');
  const s = [{ a: 1, b: 3, t: 'een' }, { a: 3, b: 5, t: 'twee' }, { a: 20, b: 22, t: 'drie' }];
  assert.deepEqual([0, 1, 3, 5.3, 9, 21].map((t) => (lineAt(s, t) || {}).t), [undefined, 'een', 'twee', 'twee', undefined, 'drie']);
});
