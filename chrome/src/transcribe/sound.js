/* The sound of a recording in pieces the speech model can take: one channel, 16 kHz, at most 35 seconds, cut where it is
   quiet. The file is read where it is, a little ahead of the work, and nothing of it is kept. */
import { ALL_FORMATS, AudioSampleSink, Input, UrlSource } from 'mediabunny';

export const RATE = 16000;
const MOST = 35, LOOK = 10, SPARE = 5; // seconds: a piece, where in it to look for a quiet moment, what stays behind for the next
const fail = (nl, e) => Object.assign(new Error(nl), { nl, cause: e });

/** from any sample rate to 16 kHz, fed bit by bit. Everything above 8 kHz is taken out first, so it can't turn into noise. */
export function resampler(from) {
  if (from === RATE) return (x) => x;
  let g = from, r = RATE; while (r) [g, r] = [r, g % r];
  const up = RATE / g, down = from / g, cut = Math.min(1, RATE / from) * 0.94, half = Math.ceil(14 / cut), taps = 2 * half, bank = new Float32Array(up * taps);
  for (let p = 0; p < up; p++) {
    let sum = 0; const o = p * taps;
    for (let i = 0; i < taps; i++) { const x = i - half + 1 - p / up, w = Math.abs(x) >= half ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * x) / half), s = x ? Math.sin(Math.PI * cut * x) / (Math.PI * cut * x) : 1; sum += bank[o + i] = w * s; }
    for (let i = 0; i < taps; i++) bank[o + i] /= sum;
  }
  let rest = new Float32Array(half - 1), phase = 0; // what the next output still needs of the past
  return (x) => {
    const buf = new Float32Array(rest.length + x.length); buf.set(rest); buf.set(x, rest.length);
    const out = new Float32Array(Math.max(0, Math.ceil(((buf.length - taps + 1) * up - phase) / down))); let i = 0;
    for (let n = 0; n < out.length; n++) { let s = 0; const o = phase * taps; for (let k = 0; k < taps; k++) s += bank[o + k] * buf[i + k]; out[n] = s; phase += down; i += Math.floor(phase / up); phase %= up; }
    rest = buf.slice(i); return out;
  };
}

/** the middle of the quietest 0.3 s between two points; of equally quiet ones the last */
export function quiet(x, lo, hi) {
  const step = RATE / 50, wide = 15, e = []; lo = Math.floor(lo);
  for (let i = lo; i + step <= hi; i += step) { let s = 0; for (let j = i; j < i + step; j++) s += x[j] * x[j]; e.push(s); }
  let sum = 0, best = Infinity, at = e.length - 1;
  e.forEach((s, i) => { sum += s - (i >= wide ? e[i - wide] : 0); if (i >= wide - 1 && sum <= best + 1e-9) { best = sum; at = i; } });
  return lo + Math.round((at + 1 - wide / 2) * step);
}

/** one channel out of however many there are */
function mono(s) {
  const n = s.numberOfFrames, x = new Float32Array(n), all = s.numberOfChannels, y = all > 1 ? new Float32Array(n) : null;
  s.copyTo(x, { planeIndex: 0, format: 'f32-planar' });
  for (let c = 1; c < all; c++) { s.copyTo(y, { planeIndex: c, format: 'f32-planar' }); for (let i = 0; i < n; i++) x[i] += y[i]; }
  if (all > 1) for (let i = 0; i < n; i++) x[i] /= all;
  return x;
}

export async function openSound(url) {
  const input = new Input({ source: new UrlSource(url, { requestInit: { credentials: /\.files\.blackboard\.com$/.test(new URL(url).hostname) ? 'omit' : 'include' }, getRetryDelay: (n) => (n > 6 ? null : Math.min(8, 0.5 * 2 ** n)) }), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack(); if (!track) throw fail('In deze opname zit geen geluid.');
    if (!(await track.canDecode())) throw fail('Chrome kan het geluid van deze opname niet lezen.');
    const sink = new AudioSampleSink(track), sec = await track.computeDuration();
    /** 16 kHz from a moment on. A hole in the recording becomes silence, so the times stay right. */
    async function* stream(from, stop) {
      let to, rate = 0, at = 0; // at = where we are, in samples of the recording since `from`
      for await (const s of sink.samples(from)) {
        let x; const ts = s.timestamp;
        try { if (stop()) return; if (s.sampleRate !== rate) { at = rate ? Math.round((at / rate) * s.sampleRate) : 0; rate = s.sampleRate; to = resampler(rate); } x = mono(s); } finally { s.close(); }
        let gap = Math.round((ts - from) * rate) - at; const slack = at ? rate / 20 : 0;
        if (gap < -slack) x = x.subarray(Math.min(x.length, -gap));
        else if (gap > slack) for (; gap > 0 && !stop(); gap -= rate) { const n = Math.min(gap, rate); at += n; yield to(new Float32Array(n)); }
        at += x.length; if (x.length) yield to(x);
      }
    }
    return {
      sec, stream, close: () => input.dispose(),
      /** a short stretch in one go */
      async clip(from, len) { const out = new Float32Array(len * RATE); let n = 0; for await (const x of stream(from, () => n >= out.length)) { out.set(x.subarray(0, out.length - n), n); n = Math.min(out.length, n + x.length); } return out.subarray(0, n); },
    };
  } catch (e) { input.dispose(); throw e.nl ? e : fail('De opname kon niet gelezen worden. Kijk of ze afspeelt en probeer het opnieuw.', e); }
}

/** the pieces one after the other: { a: where it starts, x: the sound } */
export async function* pieces(sound, from, stop) {
  const buf = new Float32Array((MOST + SPARE) * RATE); let n = 0, a = from;
  const cut = (len) => { const x = buf.slice(0, len), p = { a, x }; buf.copyWithin(0, len, n); n -= len; a += len / RATE; return p; };
  for await (const x of sound.stream(from, stop)) {
    for (let i = 0; i < x.length;) {
      const k = Math.min(x.length - i, buf.length - n); buf.set(x.subarray(i, i + k), n); n += k; i += k;
      if (n === buf.length) yield cut(quiet(buf, (MOST - LOOK) * RATE, MOST * RATE));
    }
  }
  if (stop()) return;
  if (n > MOST * RATE) yield cut(quiet(buf, n / 2 - 5 * RATE, n / 2 + 5 * RATE)); // two halves are better than a long piece and a scrap
  if (n > RATE / 2) yield cut(n);
}

/** keeps a few pieces ready, so fetching and writing happen at the same time */
export async function* ahead(from, most = 3) {
  const have = []; let over = false, err = null, wake = () => {}, room = () => {};
  (async () => { try { for await (const p of from) { have.push(p); wake(); while (have.length >= most && !over) await new Promise((ok) => { room = ok; }); if (over) return; } } catch (e) { err = e; } finally { over = true; wake(); } })();
  try { for (;;) { while (!have.length && !over) await new Promise((ok) => { wake = ok; }); if (!have.length) { if (err) throw err; return; } const p = have.shift(); room(); yield p; } } finally { over = true; room(); }
}
