import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

// the screens are JSX: bundle the one we need for Node
const out = await build({ entryPoints: ['src/ui/views/player.jsx'], bundle: true, write: false, format: 'esm', platform: 'node', jsx: 'automatic', jsxImportSource: 'preact', loader: { '.css': 'text', '.svg': 'text' }, logLevel: 'silent' });
const { FORMATS, moment, paragraphs, sung, wordAt } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

const lines = [{ a: 0, b: 3, t: 'Vandaag bekijken we de vraag.' }, { a: 3, b: 7.5, t: 'Als de prijs stijgt, kopen mensen minder.' }, { a: 12, b: 15.25, t: 'Zijn er nog vragen?' }, { a: 3725.5, b: 3727, t: 'Tot volgende week.' }];
test('a longer silence starts a new paragraph', () => assert.deepEqual(paragraphs(lines).map((p) => [p.a, p.from, p.text.length]), [[0, 0, 71], [12, 2, 19], [3725.5, 3, 18]]));
test('a word you search for leads to the line it is in', () => {
  const [p] = paragraphs(lines);
  assert.equal(moment(p, lines, 'Vandaag'), 0); assert.equal(moment(p, lines, 'als de prijs'), 3); assert.equal(moment(p, lines, 'minder'), 3); assert.equal(moment(p, lines, 'zeppelin'), 0);
});
test('subtitles and text', () => {
  assert.equal(FORMATS.srt[2]({ lines }).split('\n\n')[3], '4\n01:02:05,500 --> 01:02:07,000\nTot volgende week.\n');
  assert.match(FORMATS.vtt[2]({ lines }), /^WEBVTT\n\n00:00:00\.000 --> 00:00:03\.000\nVandaag/);
  assert.equal(FORMATS.txt[2]({ lines }).split('\n\n').length, 3); assert.match(FORMATS.tijd[2]({ lines }), /\[01:02:05\] Tot volgende week\./);
});
test('the word that is being said', () => {
  const l = [{ a: 10, b: 12, t: 'een twee drie', w: [0, 50, 150] }, { a: 14, b: 16, t: 'vier vijf' }], ws = sung(l, 0, 2), at = (t) => { const { i, on } = wordAt(ws, t); return [i < 0 ? '' : ws[i].t, on]; };
  assert.deepEqual([9, 10, 10.6, 11.9, 13, 14.2, 15.5].map(at), [['', false], ['een', true], ['twee', true], ['drie', true], ['drie', false], ['vier', true], ['vijf', true]]);
  assert.equal(ws.map((w) => w.t).join(' '), l.map((x) => x.t).join(' '));
});
