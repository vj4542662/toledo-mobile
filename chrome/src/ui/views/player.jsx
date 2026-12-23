/* A weblecture: watch, download in the quality you want, and let your own computer write out what is said. */
import { createPortal } from 'preact/compat';
import { Fragment } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Btn, Empty, Explain, Find, I, IconBtn, Mark, MenuItem, Modal, Note, Pop, Progress } from '../kit.jsx';
import { Film, failed, isSound, jump, learnPos, learnSec, posOf, save, secOf, why } from '../parts.jsx';
import { api, go, prefs, toast, useData } from '../store.js';
import { Seen, Thumb } from '../thumb.jsx';
import { OldPlayer, VideoPlayer } from '../video.jsx';
import { cx, dDate, dur, durWords, filmName, fold, fsize, recorded } from '../util.js';
import { saveText } from './agenda.jsx';
import { lectures, setDone, useContents } from './content.jsx';

const stamp = (s, ms) => { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return [h, m].map((n) => String(n).padStart(2, '0')).join(':') + ':' + (ms ? x.toFixed(3).padStart(6, '0').replace('.', ms) : String(Math.floor(x)).padStart(2, '0')); };
export const FORMATS = {
  txt: ['Tekst', 'Leest als een document, zonder tijden', (t) => paragraphs(t.lines).map((p) => p.text).join('\n\n')],
  tijd: ['Tekst met tijden', 'Handig om iets terug te vinden in de opname', (t) => paragraphs(t.lines).map((p) => `[${stamp(p.a)}] ${p.text}`).join('\n\n')],
  srt: ['Ondertitels (.srt)', 'Voor een videospeler zoals VLC', (t) => t.lines.map((l, i) => `${i + 1}\n${stamp(l.a, ',')} --> ${stamp(l.b, ',')}\n${l.t}\n`).join('\n')],
  vtt: ['Ondertitels (.vtt)', 'Voor een video op het web', (t) => 'WEBVTT\n\n' + t.lines.map((l) => `${stamp(l.a, '.')} --> ${stamp(l.b, '.')}\n${l.t}\n`).join('\n')],
};
/** lines joined to paragraphs: a new one after a longer silence, or when it grows long and a sentence ends */
export function paragraphs(lines) {
  const out = [];
  (lines || []).forEach((l, i) => { const p = out[out.length - 1], prev = lines[i - 1]; if (!p || (prev && l.a - prev.b > 2.2) || (p.text.length > 420 && /[.?!]$/.test(p.text))) out.push({ a: l.a, b: l.b, text: l.t, from: i }); else { p.text += ' ' + l.t; p.b = l.b; } });
  return out;
}

/** every word of a paragraph with the moment it starts. A lecture that was written out before 0.6.5 has no moments per word: there
    the words of a line (8 seconds at most) share its time by their length. `z` is where the last word of a line ends. */
export function sung(lines, from, to) {
  return lines.slice(from, to).flatMap((l) => {
    const ws = l.t.split(' '), known = l.w && l.w.length === ws.length; let n = 0;
    return ws.map((t, i) => { const a = l.a + (known ? l.w[i] / 100 : ((l.b - l.a) * n) / (l.t.length + 1)); n += t.length + 1; return i < ws.length - 1 ? { t, a } : { t, a, z: l.b }; });
  });
}
/** which word is being said at a moment (-1: none yet), and whether it still is: in a silence nothing is */
export function wordAt(ws, t) {
  let a = 0, b = ws.length - 1, i = -1; while (a <= b) { const m = (a + b) >> 1; if (ws[m].a <= t) { i = m; a = m + 1; } else b = m - 1; }
  return { i, on: i >= 0 && (ws[i].z === undefined || t < ws[i].z) };
}

/** when exactly the words you search for are said in a paragraph */
export function moment(p, lines, q) {
  let i = fold(p.text).indexOf(fold(q.trim())), n = p.from; if (i < 0) return p.a;
  while (lines[n] && i > lines[n].t.length) { i -= lines[n].t.length + 1; n++; }
  return lines[n] ? lines[n].a : p.a;
}

/** the demo has no recording: a drawn slide and a clock stand in for it */
function slide(time) {
  const sh = 26 * Math.min(1, Math.max(0, (time % 60) / 30));
  return (
    <svg viewBox="0 0 960 540" aria-label="Voorbeeld van een weblecture">
        <rect width="960" height="540" fill="#fbfaf6" /><text x="64" y="86" font-size="34" font-weight="800" fill="#22333b">Een verschuiving van de vraag</text><text x="64" y="120" font-size="19" fill="#66777e">Het inkomen stijgt: bij elke prijs willen mensen meer kopen</text>
        <g transform="translate(6 18) scale(.86)"><g stroke="#22333b" stroke-width="3" fill="none"><path d="M120 160v300h400" /></g>
        <g fill="none" stroke-width="5" stroke-linecap="round"><path d="M150 430 480 190" stroke="#2f8f63" /><path d="M150 200 450 430" stroke="#1f6f8b" /><path d={`M${150 + sh * 2.6} ${200 - sh * 0.4} ${450 + sh * 2.6} ${430 - sh * 0.4}`} stroke="#1f6f8b" stroke-dasharray="10 11" opacity=".75" /></g>
        <circle cx="308" cy="320" r="8" fill="#22333b" /><circle cx={308 + sh * 1.36} cy={320 - sh * 0.98} r="8" fill="#c4732a" />
        <g font-size="19" font-weight="700" fill="#22333b"><text x="76" y="180">P</text><text x="526" y="482">Q</text></g><g font-size="19" font-weight="700"><text x="488" y="196" fill="#2f8f63">Aanbod</text><text x="456" y="440" fill="#1f6f8b">Vraag</text></g></g>
        <g font-size="21" fill="#22333b"><text x="610" y="220">1. De vraag schuift naar rechts</text><text x="610" y="264">2. De prijs stijgt</text><text x="610" y="308">3. Er wordt meer verkocht</text></g>
        <g transform="translate(-4 -66)"><rect x="764" y="390" width="164" height="118" rx="14" fill="#d9e8ed" /><circle cx="846" cy="436" r="22" fill="#8fb4c2" /><path d="M806 508c0-28 18-42 40-42s40 14 40 42z" fill="#8fb4c2" /></g>
      </svg>
  );
}
class Clock extends EventTarget {
  constructor(sec) { super(); Object.assign(this, { duration: sec, paused: true, playbackRate: 1, volume: 1, muted: false, readyState: 4, t: 0 }); }
  get currentTime() { return this.t; }
  set currentTime(t) { this.t = Math.min(this.duration, Math.max(0, t)); this.dispatchEvent(new Event('timeupdate')); }
  play() { if (this.paused) { this.paused = false; this.i = setInterval(() => { this.currentTime = this.t + this.playbackRate / 4; }, 250); this.dispatchEvent(new Event('play')); } return Promise.resolve(); }
  pause() { if (this.paused) return; this.paused = true; clearInterval(this.i); this.dispatchEvent(new Event('pause')); }
}

const SHARE = 'https://www.kuleuven.be/onderwijs/student/examens/toelichting-delen-van-leer-en-examenmateriaal';
const Own = () => <p class="pop-n">Voor eigen gebruik bij het studeren. Wat je wel en niet mag delen, lees je in de <a href={SHARE} target="_blank" rel="noopener">toelichting van KU Leuven</a>.</p>;
/** the file itself, in every quality KU Leuven keeps of it */
function DownloadBtn({ v, name }) {
  // a recording that is a file on Toledo comes in one quality
  if (v.file) return <Btn icon={I.Download} onClick={() => save({ ...v.file, name: name + '.' + v.file.ext }).then((ok) => { if (ok && !api.demo) toast('De download is gestart. Je vindt de opname bij je downloads in Chrome.'); })}>{isSound(v.file) ? 'Geluid' : 'Video'} downloaden</Btn>;
  return __STORE__ ? null : <Qualities v={v} name={name} />;
}
function Qualities({ v, name }) {
  const { data, err, reload } = useData('~vq:' + v.id, () => api.videoFiles(v), 30 * 6e4);
  const get = async (q, close) => { close(); if (api.demo) return toast('In dit voorbeeld wordt niets echt gedownload'); try { await api.downloadVideo(v, q, name); toast('De download is gestart. Je vindt de video bij je downloads in Chrome.'); } catch (e) { failed(e, 'Downloaden is niet gelukt. Probeer het nog eens.'); } return undefined; };
  return (
    <Pop width={330} button={({ toggle }) => <Btn kind="soft" icon={I.Download} onClick={toggle}>Video downloaden</Btn>}>
      {(close) => (
        <>
          {data && data.length ? data.map((q) => <MenuItem key={q.h} icon={I.Video} sub={[fsize(q.size), q.note].filter(Boolean).join(' · ')} onClick={() => get(q, close)}>{q.label}</MenuItem>)
            : err || data ? <div class="pop-n"><p>{err ? why(err) : 'Van deze video krijgt de extensie geen bestand.'}</p><Btn small icon={I.RefreshCw} onClick={reload}>Opnieuw zoeken</Btn></div> : <div class="mi-h"><i class="spin" /> De kwaliteiten worden opgezocht</div>}
          <Own />
        </>
      )}
    </Pop>
  );
}

const NOWHERE = { current: null };
/** The paragraph the lecturer is in, with the words coloured as they are said, like a song to sing along with. It looks at the
    clock of the video itself on every frame, because the video only tells the time four times a second. */
function Sung({ words, clock, box }) {
  const [at, setAt] = useState(() => wordAt(words, clock())), el = useRef(null), get = useRef(clock); get.current = clock;
  useEffect(() => {
    let id; const f = () => { const n = wordAt(words, get.current()); setAt((o) => (o.i === n.i && o.on === n.on ? o : n)); id = requestAnimationFrame(f); };
    f(); return () => cancelAnimationFrame(id);
  }, [words]);
  // in a small window the paragraph can be longer than what you see
  useEffect(() => {
    const w = el.current && el.current.children[at.i], b = box.current; if (!w || !b) return;
    const r = w.getBoundingClientRect(), v = b.getBoundingClientRect(); if (r.bottom > v.bottom - 12 && r.top - v.bottom < 80) b.scrollBy({ top: v.height / 2, behavior: 'smooth' });
  }, [at.i]);
  return <span class="sung" ref={el}>{words.map((w, i) => <Fragment key={i}><i class={i < at.i || (i === at.i && !at.on) ? 'was' : i === at.i ? 'now' : undefined}>{w.t}</i>{' '}</Fragment>)}</span>;
}

function Transcript({ sec, name, time, clock, seek, tr, start, stop }) {
  const [q, setQ] = useState('');
  const [follow, setFollow] = useState(true);
  const box = useRef(null);
  const ps = useMemo(() => paragraphs(tr && tr.lines), [tr && tr.lines && tr.lines.length]);
  const cur = ps.findIndex((p, i) => time >= p.a && (i === ps.length - 1 || time < ps[i + 1].a));
  useEffect(() => { if (!follow || q || !box.current || cur < 0 || time < 1) return; const e = box.current.querySelector('.cur'); if (e) box.current.scrollTo({ top: e.offsetTop - box.current.clientHeight / 3, behavior: 'smooth' }); }, [cur]);
  const words = useMemo(() => (ps[cur] ? sung(tr.lines, ps[cur].from, ps[cur + 1] ? ps[cur + 1].from : tr.lines.length) : []), [cur, ps]);
  const hits = q.trim().length > 1 ? ps.filter((p) => fold(p.text).includes(fold(q.trim()))) : ps;
  const est = sec / (api.speed ? api.speed() : 40);
  if (!tr || tr.state === 'none') {
    return (
      <div class="trs-0">
        <span class="empty-i"><I.Captions size={26} /></span><b>Laat deze les uitschrijven</b>
        <p>Je computer luistert naar de opname en typt mee.{sec ? ` Dat duurt ongeveer ${durWords(Math.max(60, est))} voor deze les van ${durWords(sec)}.` : ''} Je kan intussen gewoon verder werken.</p>
        <Btn kind="pri" icon={I.Captions} onClick={start}>Uitschrijven</Btn>
        <p class="small">De opname verlaat je computer niet. Automatische tekst bevat soms fouten, zeker bij namen en vaktermen.</p>
      </div>
    );
  }
  return (
    <div class="trs">
      {tr.state === 'busy' ? <div class="trs-b"><span><b>{tr.phase || 'Aan het uitschrijven'}</b><small>{tr.left ? (tr.left < 55 ? 'nog minder dan een minuut' : `nog ongeveer ${durWords(tr.left)}`) : ''}</small></span><Progress v={tr.p * 100} /><IconBtn icon={I.X} size={17} label="Stoppen" onClick={stop} /></div> : null}
      {tr.state === 'part' ? <Note icon={I.Captions} action={<Btn small onClick={start}>Verder</Btn>}>Het uitschrijven stopte halverwege. Wat er al staat, blijft bewaard.</Note> : null}
      {tr.state === 'error' ? <Note tone="warn" icon={I.TriangleAlert} action={<Btn small onClick={start}>Opnieuw</Btn>}>{tr.err || 'Uitschrijven is niet gelukt.'}</Note> : null}
      {ps.length ? <div class="trs-h"><div class="grow"><Find value={q} onInput={setQ} placeholder="Zoek in de tekst" /></div>
        <IconBtn icon={I.Copy} size={18} label="Tekst kopiëren" onClick={() => { navigator.clipboard.writeText(FORMATS.txt[2](tr)).then(() => toast('Tekst gekopieerd'), () => toast('Kopiëren lukt hier niet')); }} />
        <Pop width={300} button={({ toggle }) => <Btn kind="soft" small icon={I.Download} onClick={toggle}>Transcript</Btn>}>
          {(close) => <>{Object.entries(FORMATS).map(([k, [n, s, f]]) => <MenuItem key={k} icon={k === 'txt' || k === 'tijd' ? I.FileText : I.Captions} sub={s} onClick={() => { close(); saveText(`${name}${k === 'tijd' ? ' (met tijden)' : ''}.${k === 'tijd' ? 'txt' : k}`, f(tr)) && toast('Transcript gedownload'); }}>{n}</MenuItem>)}<Own /></>}
        </Pop>
      </div> : null}
      <div class="scroll trs-l" ref={box} onWheel={() => setFollow(false)}>
        {hits.map((p) => <button type="button" key={p.a} class={cx('tl', !q && ps[cur] === p && 'cur')} onClick={() => { seek(q ? moment(p, tr.lines, q) : p.a); setFollow(true); }}><small>{dur(p.a)}</small>{!q && ps[cur] === p && time > 0 ? <Sung words={words} clock={clock} box={follow ? box : NOWHERE} /> : <span><Mark text={p.text} q={q} whole /></span>}</button>)}
        {tr.state === 'busy' && !ps.length ? <p class="trs-w">Je kan intussen gewoon verder werken, ook op een andere pagina. Laat Chrome wel open en je computer aan.</p> : null}
        {tr.state === 'busy' ? <div class="tl wait"><small /><span><i /><i /><i /></span></div> : null}
        {q && !hits.length ? <p class="sub" style={{ padding: 16 }}>Dat woord komt niet voor in de tekst.</p> : null}
      </div>
      {!follow && !q && cur >= 0 && time > 1 ? <button type="button" class="trs-f" onClick={() => setFollow(true)}>Volg de video</button> : null}
    </div>
  );
}

/** the other recordings of the course, to go on without leaving */
function Others({ c, x }) {
  const { data } = useContents(c.pk), l = useMemo(() => lectures(data || []).sort((a, b) => b.d - a.d), [data]), el = useRef(null);
  useEffect(() => { const e = el.current && el.current.querySelector('.on'); if (e) el.current.scrollTop = e.offsetTop - el.current.offsetTop - 90; }, [l.length > 0]);
  return (
    <div class="scroll cine-l" ref={el}>
      {l.map((o) => (
        <button type="button" key={o.id} class={cx('cine-o', o.id === x.id && 'on')} aria-current={o.id === x.id ? 'true' : undefined} onClick={() => { if (o.id !== x.id) go(`/vak/${c.pk}/inhoud/${o.id}`, true); }}>
          <span class="thb"><Thumb v={o.v} code={o.id + o.t} color={c.color} w={320} /><Seen v={o.v} /></span>
          <span class="m"><b>{filmName(o.t, true)}</b><small>{[secOf(o.v) ? durWords(secOf(o.v)) : '', o.p].filter(Boolean).join(' · ')}</small></span>
          {o.done ? <I.CircleCheck size={16} /> : null}
        </button>
      ))}
    </div>
  );
}

/** a video has a screen of its own over the whole page, with the text and the other recordings next to it */
export function Player({ c, x, close }) {
  const v = x.video, T = api.transcript, rec = recorded(x.title);
  const [time, setTime] = useState(0), [ask, setAsk] = useState(false), [sec, setSec] = useState(secOf(v));
  const name = `${c.title} - ${x.title}`.replace(/(\d\d):(\d\d)/g, '$1.$2').replace(/[\\/:*?"<>|]+/g, ' ').replace(/ +/g, ' ').trim();
  const [tr, setTr] = useState(null);
  useEffect(() => (T ? T.watch(v, setTr) : undefined), [v.id]);
  // the moment you came for, or else where you were the last time
  const [from] = useState(() => { if (jump.id === v.id) { const t = jump.t; jump.id = ''; return { t, asked: true }; } return { t: posOf(v, secOf(v)) }; });
  const [back, setBack] = useState(!from.asked && !!from.t);
  const told = useRef(from.t), ctl = useRef(null), frame = useRef(null);
  const see = (t) => { setTime(t); if (t > 5 && Math.abs(t - told.current) >= 10) { told.current = t; learnPos(v, t); } };
  const known = (s) => { if (Number.isFinite(s) && s > 0) { setSec(Math.round(s)); learnSec(v, s); } };
  // where the files are: known at once for a file on Toledo, asked at the video service for the rest
  const [files, setFiles] = useState(() => (v.file ? [{ h: 0, url: v.file.url }] : null)), [old, setOld] = useState(null), [round, setRound] = useState(0);
  const find = (again) => api.video.sources(v, again).then((l) => { setFiles(l); }, (e) => { setOld(e); throw e; });
  useEffect(() => { if (!api.video || v.yt || v.file || api.demo) return; setOld(null); find(round > 0).catch(() => {}); }, [v.id, round]);
  const [stand] = useState(() => (api.demo ? { media: new Clock(secOf(v) || 3600), view: slide } : null));
  // Kaltura's own player, when ours could not play it
  useEffect(() => (old && !v.file && api.player ? api.player.listen(frame.current, (s) => { if (s.time != null) see(s.time); if (s.sec) known(s.sec); }, v.id) : undefined), [old]);
  const seek = (s) => { setBack(false); if (old) { setTime(s); if (api.player) api.player.seek(frame.current, s); } else if (ctl.current) ctl.current.seek(s); };
  const run = () => T.start({ ...v, sec }, name).catch((e) => failed(e));
  const start = () => { if (T.ready && !T.ready()) setAsk(true); else run(); };
  const text = !!T && !v.yt;
  const [tab, setTab] = useState(text ? prefs.get('v:tab') || 'tekst' : 'andere'), [side, setSide] = useState(prefs.get('v:side') !== false);
  const pick = (t) => { setTab(t); prefs.set('v:tab', t); }, flip = () => { setSide(!side); prefs.set('v:side', !side); };
  const el = useRef(null), out = useRef(null); out.current = close;
  // a place of its own at the end of the app: inside the page a part with its own scrollbar would hold it in
  const [host] = useState(() => document.createElement('div'));
  useLayoutEffect(() => { document.querySelector('.tmx').append(host); return () => host.remove(); }, []);
  useEffect(() => {
    el.current.focus({ preventScroll: true });
    // Escape goes one step back at a time: this looks first (capture), because a menu that closes itself is gone right after
    const f = (e) => {
      if (e.key !== 'Escape' || document.fullscreenElement || document.querySelector('.modal,.pal,.cine .pop,.cine .vp-pop,.cine .vp-keys')) return;
      const t = e.composedPath()[0]; e.preventDefault();
      if (/^(INPUT|TEXTAREA)$/.test(t.tagName) && t.type !== 'range') t.blur(); else out.current();
    };
    window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true);
  }, []);
  // after a click on a button the space bar is for the video again
  const free = (e) => { const a = document.activeElement; if (e.detail && a && a.tagName === 'BUTTON' && el.current.contains(a) && !a.closest('.modal')) el.current.focus({ preventScroll: true }); };
  const facts = [c.title, rec ? rec.room : '', sec ? durWords(sec) : '', !rec && x.date ? 'toegevoegd of gewijzigd op ' + dDate(x.date) : ''].filter(Boolean).join(' · ');
  return createPortal(
    <div class={cx('cine', !side && 'wide')} ref={el} onClick={free} tabIndex={-1} role="dialog" aria-label={filmName(x.title)}>
      <header class="cine-h">
        <IconBtn icon={I.X} label="Sluiten (Esc)" onClick={close} />
        <span class="m"><b>{filmName(x.title)}</b><small>{facts}</small></span>
        {x.mark && !x.part ? <button type="button" class={cx('done-b', x.state === 'done' && 'on')} onClick={() => setDone(c.pk, x, x.state !== 'done')} title="Zet er een vinkje bij, ook op Toledo zelf"><I.CircleCheck size={17} />{x.state === 'done' ? 'Afgewerkt' : 'Afgewerkt?'}</button> : null}
        {v.yt ? <Btn icon={I.ExternalLink} href={'https://www.youtube.com/watch?v=' + v.yt} newTab>Openen op YouTube</Btn> : <DownloadBtn v={{ ...v, sec }} name={name} />}
        <IconBtn icon={I.PanelRight} label={side ? 'Paneel verbergen' : 'Paneel tonen'} on={side} onClick={flip} />
      </header>
      <div class="cine-v"><div class="cine-f">
        {v.yt ? <Film src={v.src} title={x.title} /> : <>
        {old && v.file ? <div class="scr bad"><Empty icon={I.TriangleAlert} title="Deze opname speelt niet af in Chrome" action={<Btn icon={I.RefreshCw} onClick={() => { setOld(null); setRound(round + 1); }}>Opnieuw proberen</Btn>}>Download ze en open ze met een andere speler, zoals VLC.</Empty></div>
          : old ? <><OldPlayer src={v.src} title={x.title} frame={frame} /><Note icon={I.Info} action={<Btn small icon={I.RefreshCw} onClick={() => setRound(round + 1)}>Opnieuw</Btn>}>Onze speler kreeg deze opname niet geladen, dus je ziet nu die van KU Leuven zelf.</Note></>
          : <VideoPlayer key={v.id + ':' + round} id={v.id} files={files} stand={stand} poster={api.video ? api.video.shot(v, 1280) : ''} strip={api.video ? api.video.strip(v) : ''} shot={api.video && api.video.shot(v, 160) ? (t) => api.video.shot(v, 160, t) : null} sec={sec} from={from.t} lines={tr && tr.lines} sound={isSound(v.file)} title={filmName(x.title)} sub={c.title} ctl={ctl} onTime={see} onSec={known} again={v.file ? null : () => find(true)} broken={() => setOld(new Error('speelt niet'))} />}
        {back && !old ? <div class="pl-w"><I.Clock size={16} /><span>Je was gebleven bij {dur(from.t)}.</span><button type="button" class="lk" onClick={() => seek(0)}>Vanaf het begin</button></div> : null}
        </>}
        {x.note ? <p class="txt pl-n">{x.note}</p> : null}
      </div></div>
      {side ? <aside class="cine-s">
        {text ? <div class="seg" role="tablist" aria-label="Naast de video">{[['tekst', 'Tekst'], ['andere', 'Andere opnames']].map(([k, n]) => <button type="button" role="tab" key={k} aria-selected={tab === k} class={cx(tab === k && 'on')} onClick={() => pick(k)}>{n}</button>)}</div> : <h3>Andere opnames</h3>}
        {text && tab === 'tekst' ? <div class="pl-t"><Transcript sec={sec} name={name} time={time} clock={() => (!old && ctl.current ? ctl.current.now() : time)} seek={seek} tr={tr} start={start} stop={() => T.stop(v)} /></div> : <Others c={c} x={x} />}
      </aside> : null}
      {ask ? (
        <Modal title="Eenmalig: spraakherkenning ophalen" width={500} onClose={() => setAsk(false)} foot={<><Btn kind="ghost" onClick={() => setAsk(false)}>Nu niet</Btn><Btn kind="pri" onClick={() => { setAsk(false); run(); }}>Ophalen en uitschrijven</Btn></>}>
          <p style={{ marginBottom: 12 }}>Om te kunnen uitschrijven haalt de extensie één keer een open taalmodel op bij huggingface.co, ongeveer {fsize(T.modelSize())}. Daarna staat het op je computer en werkt het altijd meteen.</p>
          <Explain title="Wat gebeurt er met de opname?"><p>Niets: de opname en de tekst blijven op je eigen computer. Er is geen dienst of account bij betrokken.</p></Explain>
          <Explain title="Op welke computer werkt dit goed?"><p>Het vlotst op een recente computer met een goede grafische chip, zoals een Mac met een M-chip. Op een oudere computer duurt het langer. Na de eerste les weet de extensie hoe snel jouw computer is en klopt de schatting beter.</p></Explain>
        </Modal>
      ) : null}
    </div>, host);
}
