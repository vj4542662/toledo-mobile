import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bytes, MODEL, needs } from '../src/transcribe/files.js';
import { add, timed, toLines } from '../src/transcribe/lines.js';
import { ahead, pieces, quiet, RATE, resampler } from '../src/transcribe/sound.js';

/** words that each last 0.3 s, with a pause after the ones in `still` */
const say = (text, still = {}) => { let at = 0; return text.split(' ').map((t) => { const w = { text: t, start: at, end: at + 0.3 }; at += 0.35 + (still[t] || 0); return w; }); };
const lines = (text, still, from) => toLines(timed(text, say(text, still), 60), from);

test('a line per sentence, short ones stay together, long ones are cut after a comma', () => {
  assert.deepEqual(lines('Vandaag bekijken we de vraag. Ja. Dat is belangrijk voor het examen.').map((l) => l.t), ['Vandaag bekijken we de vraag.', 'Ja. Dat is belangrijk voor het examen.']);
  const l = lines('Als de prijs van een goed stijgt terwijl het inkomen gelijk blijft, dan kopen mensen er minder van en kiezen ze voor iets anders.');
  assert.equal(l.length, 2); assert.match(l[0].t, /blijft,$/); l.forEach((x) => assert.ok(x.t.length <= 85, x.t));
  assert.equal(l.map((x) => x.t).join(' '), 'Als de prijs van een goed stijgt terwijl het inkomen gelijk blijft, dan kopen mensen er minder van en kiezen ze voor iets anders.');
});
test('an abbreviation does not end a line, a silence does', () => {
  assert.deepEqual(lines('Dat legt prof. Peeters uit met een voorbeeld, bv. de markt voor brood.').map((l) => l.t), ['Dat legt prof. Peeters uit met een voorbeeld, bv. de markt voor brood.']);
  assert.deepEqual(lines('Goed we gaan verder', { Goed: 2 }).map((l) => l.t), ['Goed', 'we gaan verder']);
});
test('no word gets lost, also not the ones without a time', () => {
  const words = say('De prijs is 5 % hoger').filter((w) => w.text !== '%' && w.text !== '5'), t = timed('De prijs is 5 % hoger', words, 10);
  assert.equal(t.map((w) => w.t).join(' '), 'De prijs is 5 % hoger'); t.forEach((w, i) => { assert.ok(w.b >= w.a); if (i) assert.ok(w.a >= t[i - 1].b - 1e-9); });
  assert.equal(timed('Alles zonder tijd', [], 6).at(-1).b, 6);
});
test('lines never overlap and stay a little longer when there is room', () => {
  const l = add(add([], [{ a: 1, b: 2, t: 'een' }]), [{ a: 5, b: 6, t: 'twee' }, { a: 6.1, b: 6.2, t: 'drie' }]);
  assert.deepEqual(l.map((x) => [x.a, x.b]), [[1, 2.5], [5, 6.1], [6.1, 6.4]]);
});

test('a line knows when each word starts, also when the line had to move up', () => {
  const [l] = lines('Vandaag bekijken we dat.', { bekijken: 0.5 }, 100);
  assert.deepEqual([l.a, l.w], [100, [0, 35, 120, 155]]);
  assert.deepEqual(add([], [{ a: 5, b: 5.2, t: 'ja' }, { a: 5, b: 6, t: 'nee dus', w: [0, 40] }])[1].w, [0, 30]);
});

const tone = (hz, rate, sec) => Float32Array.from({ length: rate * sec }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate));
const loud = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
test('44.1 and 48 kHz become 16 kHz: speech stays, too high tones go, nothing shifts', () => {
  for (const rate of [44100, 48000, 32000, 22050, 8000]) {
    const f = resampler(rate), x = tone(440, rate, 2), out = [];
    for (let i = 0; i < x.length; i += 1024) out.push(...f(x.subarray(i, i + 1024)));
    assert.ok(Math.abs(out.length - 2 * RATE) < 40, rate + ': ' + out.length);
    const want = tone(440, RATE, 2); let err = 0; for (let i = 800; i < out.length - 800; i++) err = Math.max(err, Math.abs(out[i] - want[i]));
    assert.ok(err < 0.01, rate + ': ' + err);
    if (rate > 24000) assert.ok(loud(resampler(rate)(tone(11000, rate, 1)).slice(2000)) < 0.01, 'te hoog blijft over bij ' + rate);
  }
});
/** a recording of `sec` seconds that is only quiet around the moments in `calm` */
const room = (sec, calm) => ({ async *stream(from) { for (let s = from; s < sec; s++) yield Float32Array.from({ length: Math.min(1, sec - s) * RATE }, (_, i) => (calm.some((c) => Math.abs(c - s - i / RATE) < 0.25) ? 0.0001 : 0.3 * Math.sin(i / 3))); } });
const all = async (g) => { const l = []; for await (const p of g) l.push(p); return l; };
test('pieces of at most 35 s, cut at quiet moments, together the whole recording', async () => {
  const calm = [30, 58, 76], p = await all(ahead(pieces(room(96, calm), 0, () => false)));
  assert.deepEqual(p.map((x) => Math.round(x.a)), [0, 30, 58, 76]); assert.ok(p.every((x) => x.x.length <= 35 * RATE));
  assert.equal(p.reduce((n, x) => n + x.x.length, 0), 96 * RATE);
  const rest = await all(pieces(room(96, calm), 58, () => false)); assert.deepEqual(rest.map((x) => Math.round(x.a)), [58, 76]);
  const x = new Float32Array(10 * RATE).fill(0.2); x.fill(0, 4 * RATE, 4.4 * RATE); assert.ok(Math.abs(quiet(x, 0, x.length) / RATE - 4.2) < 0.1);
});
test('an error in the sound reaches the one who asks for it', async () => {
  await assert.rejects(all(ahead((async function* () { yield { a: 0, x: new Float32Array(1) }; throw new Error('weg'); })())), /weg/);
});
test('which files a computer needs', () => {
  assert.equal(bytes(needs(true, true)), 286129246); assert.ok(needs(false, false).every((f) => MODEL.files[f])); assert.ok(needs(false, false).includes('decoder.onnx')); assert.ok(!needs(true, false).includes('decoder.onnx'));
});
