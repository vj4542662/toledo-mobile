/* Writes out weblectures, in a worker of the hidden page (desk.html). One recording at a time, the others wait their turn.
   What is written goes up every second or two, so nothing is lost when you stop or close the computer. */
import * as ort from './earshot/ort.ts';
import { Transcriber } from './earshot/asr.ts';
import { guardedChunk } from './earshot/guard.ts';
import { MODEL, needs } from './files.js';
import { add, timed, toLines } from './lines.js';
import { drop, fail, open } from './model.js';
import { ahead, openSound, pieces, RATE } from './sound.js';

const here = (f) => new URL(f, location.href).href, up = (m) => postMessage(m);
const HOME = ['nl', 'en']; // languages you may expect in any lecture; another one has to be the main language of the recording
const MODE = 'clean'; // without "euh" and false starts
ort.env.wasm.wasmPaths = here(__ORT__);
ort.env.logLevel = 'error';

/* ---- what the page gets to see */
function say(j, patch, now) { Object.assign(j.out, patch); if (now || Date.now() - j.sent > 1500) flush(j); else j.timer = j.timer || setTimeout(() => flush(j), 1500); }
function flush(j) { clearTimeout(j.timer); j.timer = 0; j.sent = Date.now(); up({ op: 'trPut', id: j.id, patch: j.out }); j.out = {}; }

/* ---- the recogniser: opened once, kept while there is work */
let ears = null, kind = '';
async function listen(j) {
  if (ears) return ears;
  const gpu = navigator.gpu ? await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }).catch(() => null) : null, f16 = !!gpu && gpu.features.has('shader-f16');
  const small = async (f) => (await fetch(here(__SPEECH__ + f))).arrayBuffer(), json = async (f) => JSON.parse(new TextDecoder().decode(await small(f)));
  if (gpu) ort.env.webgpu.powerPreference = 'high-performance';
  ort.env.wasm.numThreads = gpu || !self.crossOriginIsolated ? 1 : Math.max(1, Math.min(8, Math.ceil((navigator.hardwareConcurrency || 2) * 0.6)));
  // the fastest way this computer should be able to do it; if that fails after all, the next one
  let why; for (const [device, half] of [['webgpu', true], ['webgpu', false], ['wasm', false]].slice(f16 ? 0 : gpu ? 1 : 2)) {
    const names = needs(device === 'webgpu', half), t0 = Date.now();
    const file = await open(names, (n, all) => say(j, { phase: 'Spraakherkenning ophalen', p: all ? n / all : 1, left: n > 2e6 ? ((all - n) / n) * ((Date.now() - t0) / 1000) : 0 }), () => j.stop); if (!file) return null;
    say(j, { phase: 'Spraakherkenning starten', p: 0, left: 0 }, true);
    try {
      ears = await Transcriber.open({ device, encoder: names[0], file, mel: await small('mel_filters.bin'), tokenizer: await json('tokenizer.json'), ctcTokenizer: await json('ctc_tokenizer.json') });
      kind = device; up({ op: 'trModel', model: MODEL.id }); return ears;
    } catch (e) { if (e.nl) throw e; why = e; console.warn(device, half ? '16 bit' : '32 bit', e); }
  }
  throw fail('De spraakherkenning start niet op deze computer. Sluit andere zware programma’s en probeer het opnieuw.', why);
}
const forget = async () => { const e = ears; ears = null; if (e) await e.close(); };
const hear = (x, o) => guardedChunk((a, p) => ears.transcribeChunk(a, p), x, { mode: MODE, ...o });
/** the language that is mostly spoken: five short samples, spread over the recording */
async function main(s, j) {
  const n = {};
  if (s.sec > 240) for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) { if (j.stop) break; say(j, { phase: 'Luisteren welke taal er gesproken wordt', p: f }); const r = await hear(await s.clip(s.sec * f, 14)); if (r.language && r.text.split(' ').length > 5) n[r.language] = (n[r.language] || 0) + 1; }
  return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null;
}
/** one piece. Hearing a language nobody speaks here happens with noise or a few words; then the main language counts. */
async function write(x, lang) {
  const o = { timestamps: true }, r = await hear(x, o);
  return lang && r.language && r.language !== lang && !HOME.includes(r.language) ? hear(x, { ...o, language: lang }) : r;
}

/* ---- the work */
const jobs = []; let now = null, rest = 0;
async function run(j) {
  if (!(await listen(j)) || j.stop) return;
  say(j, { phase: 'Geluid ophalen', p: j.sec ? j.at / j.sec : 0, left: 0 }, true);
  const s = await openSound(j.url);
  try {
    const sec = s.sec || j.sec, lang = await main(s, j), from = j.at, began = performance.now(), pace = () => (j.at - from) / ((performance.now() - began) / 1000);
    say(j, { phase: 'Aan het uitschrijven', p: Math.min(1, j.at / sec) });
    for await (const p of ahead(pieces(s, j.at, () => j.stop))) {
      if (j.stop) return;
      const r = await write(p.x, lang);
      add(j.lines, toLines(timed(r.text, r.words || [], p.x.length / RATE), p.a)); j.at = p.a + p.x.length / RATE;
      say(j, { phase: 'Aan het uitschrijven', p: Math.min(1, j.at / sec), left: Math.max(0, (sec - j.at) / pace()), at: j.at, lines: j.lines });
    }
    if (j.stop) return;
    if (!j.lines.length) throw fail('In deze opname is geen gesproken tekst gevonden.');
    if (j.at - from > 120) up({ op: 'trModel', speed: Math.round(pace() * 10) / 10 });
    say(j, { state: 'done', phase: '', p: 1, left: 0, at: j.at, lines: j.lines, lang, by: kind }, true);
  } finally { s.close(); }
}
async function next() {
  if (now) return;
  const j = jobs[0]; clearTimeout(rest);
  if (!j) { rest = setTimeout(() => up({ op: 'trIdle' }), 6e4); return; }
  now = (async () => {
    let bad = null; try { await run(j); } catch (e) { console.warn('uitschrijven', e); bad = e; }
    if (bad && bad.nl && !j.stop) say(j, { state: 'error', err: bad.nl });
    flush(j); if (bad && !bad.nl && !j.stop) up({ op: 'broken', id: j.id }); // the page starts a new worker, from where we were
  })();
  await now; now = null; const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); next();
}
setInterval(() => jobs.forEach((j) => say(j, {}, true)), 2e4); // a sign of life, also for those that wait
next();

onmessage = async ({ data: m }) => {
  if (m.op === 'start' && !jobs.some((j) => j.id === m.v.id && !j.stop)) {
    const j = { id: m.v.id, url: m.v.url, sec: m.v.sec || 0, at: m.at || 0, lines: m.lines || [], out: {}, sent: 0, timer: 0, stop: false }; jobs.push(j);
    if (jobs.length > 1) say(j, { phase: 'Wacht op de vorige opname' }, true); next();
  }
  if (m.op === 'stop') for (const j of [...jobs]) if (j.id === m.id) { j.stop = true; if (j !== jobs[0]) jobs.splice(jobs.indexOf(j), 1); }
  if (m.op === 'drop') { jobs.forEach((j) => { j.stop = true; }); jobs.splice(1); await now; await forget(); await drop(); up({ op: 'dropped' }); }
};
