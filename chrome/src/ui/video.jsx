/* Our own video player, for weblectures at Kaltura and for recordings that are a file on Toledo. It fits any width.
   It remembers speed, volume, quality and subtitles, and it tries again by itself when a recording stops loading. */
import { Captions, CaptionsOff, Gauge, Keyboard, Maximize, Minimize, Pause, PictureInPicture2, Play, RotateCcw, RotateCw, Settings, Volume1, Volume2, VolumeX } from 'lucide-preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { STRIP } from '../data/films.js';
import { prefs } from './store.js';
import { clamp, cx, dur } from './util.js';

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];
export const speedText = (r) => String(r).replace('.', ',') + '×';
/** the next speed up or down, also from one that is not in the list */
export const nextSpeed = (r, d) => (d > 0 ? SPEEDS.find((x) => x > r + 0.01) : [...SPEEDS].reverse().find((x) => x < r - 0.01)) || r;
/** the subtitle at a moment: the last line that started, unless it is over */
export function lineAt(lines, t) {
  let a = 0, b = (lines || []).length - 1, i = -1;
  while (a <= b) { const m = (a + b) >> 1; if (lines[m].a <= t) { i = m; a = m + 1; } else b = m - 1; }
  return i >= 0 && t < Math.max(lines[i].b, lines[i].a + 1) + 0.4 ? lines[i] : null;
}
/** which file to play: the quality you chose before, or the nearest under it */
export const pickOf = (l, h) => { const i = h ? l.findIndex((f) => f.h <= h) : 0; return i < 0 ? l.length - 1 : i; };
/** what a key does, or '' */
export function keyOf(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return '';
  const k = e.key;
  if (/^[0-9]$/.test(k)) return 'part:' + k;
  return { ' ': 'play', k: 'play', K: 'play', ArrowLeft: 'back', ArrowRight: 'on', j: 'back', J: 'back', l: 'on', L: 'on', ArrowUp: 'loud', ArrowDown: 'soft', m: 'mute', M: 'mute', f: 'full', F: 'full', c: 'cc', C: 'cc', p: 'pip', P: 'pip', '<': 'slow', '>': 'fast', ',': 'slow', '.': 'fast', '?': 'keys' }[k] || '';
}
const KEYS = [['Spatie of K', 'Afspelen en pauzeren'], ['← en →', '10 seconden terug of verder'], ['↑ en ↓', 'Luider of stiller'], ['< en >', 'Trager of sneller'], ['0 tot 9', 'Naar een deel van de opname'], ['F', 'Volledig scherm'], ['C', 'Ondertitels'], ['M', 'Geluid uit'], ['P', 'Klein venster dat boven alles blijft']];
const typing = (e) => { const t = e.composedPath()[0]; return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };

function Menu({ icon: Ic, label, text, open, setOpen, id, children }) {
  return (
    <span class="vp-m">
      <button type="button" class={cx('vp-i', text && 'tx')} title={label} aria-label={label} aria-expanded={open === id} onClick={() => setOpen(open === id ? '' : id)}>{text || <Ic size={20} />}</button>
      {open === id ? <div class="vp-pop" role="menu">{children}</div> : null}
    </span>
  );
}
const Pick = ({ on, children, sub, onClick }) => <button type="button" role="menuitemradio" aria-checked={!!on} class={cx('vp-o', on && 'on')} onClick={onClick}><span>{children}</span>{sub ? <small>{sub}</small> : null}</button>;

/** files: [{h, url}] best first, or null while they are looked up. ctl.current gets { seek(t) }.
    broken(): the player gives up. stand: for the demo, something that behaves like a <video>, and what it shows. */
export function VideoPlayer({ id, files, poster, strip, shot, sec: s0, lines, from = 0, sound, title, sub, ctl, onTime, onPlaying, onSec, again, broken, stand }) {
  const box = useRef(null), el = useRef(null), bar = useRef(null);
  const [time, setTime] = useState(from), [sec, setSec] = useState(s0 || 0), [playing, setPlaying] = useState(false), [wait, setWait] = useState(false), [buf, setBuf] = useState(0);
  const [started, setStarted] = useState(false), [open, setOpen] = useState(''), [idle, setIdle] = useState(false), [full, setFull] = useState(false), [tip, setTip] = useState(null), [flash, setFlash] = useState(null), [keys, setKeys] = useState(false);
  const [rate, setRate] = useState(prefs.get('v:rate') || 1), [vol, setVol] = useState(prefs.get('v:vol') ?? 1), [mute, setMute] = useState(false), [cc, setCc] = useState(!!prefs.get('v:cc')), [h, setH] = useState(prefs.get('v:h') || 0);
  const [cells, setCells] = useState(false), [low, setLow] = useState(0);
  const want = useRef({ t: from, play: false, tries: 0, ok: 0 }), last = useRef(0), drag = useRef(false), hide = useRef(0), blink = useRef(0);
  const at = files && files.length ? Math.min(files.length - 1, pickOf(files, h) + low) : -1, src = at >= 0 ? files[at].url : '', total = sec || s0 || 0;
  const say = (t) => { clearTimeout(blink.current); setFlash(t); blink.current = setTimeout(() => setFlash(null), 750); };

  // another file (a quality, or a new try) goes on where the old one was
  useEffect(() => {
    const v = el.current; if (!v || !src || stand) return;
    if (v.src && v.readyState > 0) want.current.t = v.currentTime;
    v.src = src; v.load(); if (want.current.play) v.play().catch(() => {});
  }, [src]);
  useEffect(() => { const v = el.current; if (v) { v.playbackRate = rate; v.defaultPlaybackRate = rate; } }, [rate, src]);
  useEffect(() => { const v = el.current; if (v) { v.volume = vol; v.muted = mute; } }, [vol, mute, src]);

  const go = (t, play) => {
    const v = el.current, x = clamp(t, 0, total ? total - 0.2 : t); want.current.t = x; setTime(x);
    if (play) { want.current.play = true; setStarted(true); }
    if (v && (v.readyState > 0 || stand)) { v.currentTime = x; if (play) v.play().catch(() => {}); }
  };
  const toggle = () => {
    const v = el.current; setStarted(true); setOpen('');
    if (!src && !stand) { want.current.play = !want.current.play; setWait(want.current.play); return; } // it starts as soon as the files are known
    if (v.paused) { want.current.play = true; v.play().catch(() => {}); } else { want.current.play = false; v.pause(); }
  };
  const step = (d) => { go((el.current && el.current.readyState > 0 ? el.current.currentTime : want.current.t) + d); say(d < 0 ? '10 s terug' : '10 s verder'); };
  const speed = (r) => { setRate(r); prefs.set('v:rate', r); };
  const loud = (x) => { const n = clamp(Math.round(x * 20) / 20, 0, 1); setVol(n); setMute(false); prefs.set('v:vol', n); return n; };
  const subs = !!(lines && lines.length), setSubs = (on) => { setCc(on); prefs.set('v:cc', on); };
  const screen = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (box.current.requestFullscreen) box.current.requestFullscreen().catch(() => {}); };
  const pip = () => { const v = el.current; if (document.pictureInPictureElement) document.exitPictureInPicture(); else if (v && v.requestPictureInPicture) v.requestPictureInPicture().catch(() => {}); };
  if (ctl) ctl.current = { seek: (t) => go(t, true), now: () => (el.current && el.current.readyState && !drag.current ? el.current.currentTime : time) };

  /** something went wrong while loading: once more, then in a lower quality, then with new addresses, and then it is up to the page */
  const failed = () => {
    const w = want.current, v = el.current; if (!src || w.busy) return;
    if (v.currentTime > 0) w.t = v.currentTime;
    if (Date.now() - w.ok > 6e4) w.tries = 0;
    w.ok = Date.now(); w.tries++; setWait(true); w.busy = true; // a moment of rest, for a connection that comes back
    setTimeout(() => { w.busy = false; if (el.current) retry(); }, w.tries * 1200 - 900);
  };
  const retry = () => {
    const w = want.current, v = el.current;
    if (w.tries === 1) { v.src = src; v.load(); if (w.play) v.play().catch(() => {}); } else if (w.tries === 2 && at < files.length - 1) setLow(low + 1); else if (w.tries <= 3 && again) { w.busy = true; Promise.resolve(again()).catch(() => {}).finally(() => { w.busy = false; if (el.current) { el.current.src = src; el.current.load(); if (w.play) el.current.play().catch(() => {}); } }); } else { setWait(false); broken && broken(); }
  };
  const stuck = useRef(null); stuck.current = failed;
  useEffect(() => { if (!wait || !src) return undefined; const t = setTimeout(() => stuck.current(), 2e4); return () => clearTimeout(t); }, [wait, src, time]);

  const wake = () => { setIdle(false); clearTimeout(hide.current); hide.current = setTimeout(() => setIdle(true), 2600); };
  const act = useRef(null);
  act.current = (what) => {
    wake();
    if (what.startsWith('part:')) { if (total) go((total * Number(what.slice(5))) / 10); return; }
    ({
      play: toggle, back: () => step(-10), on: () => step(10), loud: () => say('Volume ' + Math.round(loud(vol + 0.05) * 100) + '%'), soft: () => say('Volume ' + Math.round(loud(vol - 0.05) * 100) + '%'), mute: () => { setMute(!mute); say(mute ? 'Geluid aan' : 'Geluid uit'); },
      full: screen, pip, cc: () => { if (subs) { setSubs(!cc); say(cc ? 'Ondertitels uit' : 'Ondertitels aan'); } }, slow: () => { const r = nextSpeed(rate, -1); speed(r); say(speedText(r)); }, fast: () => { const r = nextSpeed(rate, 1); speed(r); say(speedText(r)); }, keys: () => setKeys(!keys),
    })[what]();
  };
  // the keys work on the whole page, as long as you are not typing or on a button somewhere else
  useEffect(() => {
    const on = (e) => {
      const what = keyOf(e), t = e.composedPath()[0], mine = box.current && e.composedPath().includes(box.current);
      if (e.key === 'Escape') { setOpen(''); setKeys(false); return; }
      if (!what || e.defaultPrevented || typing(e) || document.querySelector('.modal')) return;
      if (!mine && e.key === ' ' && t.closest && t.closest('a,button') && t.matches(':focus-visible')) return;
      if (mine && e.key === ' ' && t.tagName === 'BUTTON' && t.matches(':focus-visible') && !t.classList.contains('vp-hit')) return;
      e.preventDefault(); act.current(what);
    };
    const f = () => setFull(document.fullscreenElement === box.current), off = (e) => { if (box.current && !e.composedPath().some((n) => n.classList && n.classList.contains('vp-m'))) setOpen(''); };
    document.addEventListener('keydown', on); document.addEventListener('fullscreenchange', f); document.addEventListener('pointerdown', off);
    return () => { document.removeEventListener('keydown', on); document.removeEventListener('fullscreenchange', f); document.removeEventListener('pointerdown', off); clearTimeout(hide.current); clearTimeout(blink.current); };
  }, []);
  // the media keys of the keyboard and the window of Chrome that shows what is playing
  useEffect(() => {
    const m = navigator.mediaSession; if (!m || !started || stand) return undefined;
    const set = (k, f) => { try { m.setActionHandler(k, f); } catch { /* unknown here */ } }, A = { play: () => act.current('play'), pause: () => act.current('play'), seekbackward: () => act.current('back'), seekforward: () => act.current('on'), seekto: (d) => go(d.seekTime) };
    try { m.metadata = new MediaMetadata({ title: title || '', artist: sub || '', artwork: poster ? [{ src: poster }] : [] }); } catch { /* only for show */ }
    for (const k in A) set(k, A[k]); return () => { for (const k in A) set(k, null); try { m.metadata = null; } catch { /* idem */ } };
  }, [started, title]);
  // small pictures for the timeline, once you are really watching
  useEffect(() => { if (!strip || !started) return undefined; const i = new Image(); i.onload = () => setCells(true); i.src = strip; return () => { i.onload = null; }; }, [strip, started]);
  // the demo has something that behaves like a video
  useEffect(() => { if (!stand) return undefined; el.current = stand.media; const E = ['timeupdate', 'play', 'pause'], f = (e) => EV[e.type](); E.forEach((n) => stand.media.addEventListener(n, f)); if (from) stand.media.currentTime = from; return () => { E.forEach((n) => stand.media.removeEventListener(n, f)); stand.media.pause(); }; }, []);

  const EV = {
    timeupdate: () => { if (!el.current) return; const t = el.current.currentTime; if (drag.current || (!t && want.current.t > 1)) return; if (Math.abs(t - last.current) >= 0.2) { last.current = t; setTime(t); onTime && onTime(t); } if (t > want.current.t + 5) want.current.t = t; },
    play: () => { want.current.play = true; setStarted(true); setPlaying(true); wake(); onPlaying && onPlaying(true); },
    pause: () => { setPlaying(false); if (el.current && !el.current.ended && el.current.readyState > 2) want.current.play = false; onPlaying && onPlaying(false); },
  };
  const ready = () => { const v = el.current; if (Number.isFinite(v.duration) && v.duration > 0) { setSec(v.duration); onSec && onSec(v.duration); } if (want.current.t > 1 && Math.abs(v.currentTime - want.current.t) > 1) v.currentTime = Math.min(want.current.t, Math.max(0, (v.duration || Infinity) - 1)); v.playbackRate = rate; };
  const buffered = () => { const v = el.current, b = v && v.buffered; if (!b) return; for (let i = 0; i < b.length; i++) if (b.start(i) <= v.currentTime + 0.5 && b.end(i) >= v.currentTime) { setBuf(b.end(i)); return; } };

  /* the timeline */
  const where = (e) => { const r = bar.current.getBoundingClientRect(), f = clamp((e.clientX - r.left) / r.width, 0, 1); return { t: f * total, x: clamp(f * r.width, 84, Math.max(84, r.width - 84)), w: r.width }; };
  const move = (e) => { if (!total) return; const w = where(e); setTip(w); if (drag.current) setTime(w.t); };
  const down = (e) => { if (!total || e.button) return; drag.current = true; bar.current.setPointerCapture(e.pointerId); const w = where(e); setTip(w); setTime(w.t); };
  const up = (e) => { if (!drag.current) return; drag.current = false; const w = where(e); go(w.t, started ? want.current.play : true); if (e.pointerType !== 'mouse') setTip(null); };
  const cell = tip ? Math.min(STRIP.n - 1, Math.floor((tip.t / total) * STRIP.n)) : 0;
  const [still, setStill] = useState(''); // one picture at a time, until the row of pictures is there
  useEffect(() => { if (!tip || cells || !shot) return undefined; const t = setTimeout(() => setStill(shot(Math.round(tip.t / 30) * 30)), 250); return () => clearTimeout(t); }, [tip && Math.round(tip.t / 30), cells]);
  const line = useMemo(() => (cc && subs ? lineAt(lines, time) : null), [cc, subs, time, lines]);
  const busy = wait || (started && !src && !stand), quiet = playing && idle && !open && !tip && !keys, Vol = mute || !vol ? VolumeX : vol < 0.5 ? Volume1 : Volume2, noFocus = (e) => { if (e.target.closest('button')) e.preventDefault(); };
  const M = sound ? 'audio' : 'video';
  return (
    <div class={cx('vp', sound && 'vp-snd', quiet && 'vp-quiet', full && 'vp-full')} ref={box} onPointerMove={wake} onPointerLeave={() => { if (playing) setIdle(true); }} onMouseDown={noFocus} role="region" aria-label="Videospeler">
      {stand ? <div class="vp-v">{stand.view(time)}</div> : <M ref={el} class="vp-v" preload="metadata" playsInline onTimeUpdate={EV.timeupdate} onPlay={EV.play} onPause={EV.pause} onLoadedMetadata={ready} onWaiting={() => setWait(true)} onPlaying={() => setWait(false)} onCanPlay={() => setWait(false)} onSeeked={() => setWait(false)} onProgress={buffered} onError={failed} onEnded={() => { want.current.play = false; setIdle(false); }} />}
      {!started && poster && !sound ? <img class="vp-poster" src={poster} alt="" onError={(e) => { e.currentTarget.hidden = true; }} /> : null}
      {sound ? null : <button type="button" class="vp-hit" tabIndex={-1} onClick={toggle} onDblClick={screen} aria-label={playing ? 'Pauzeren' : 'Afspelen'}>{busy ? <i class="vp-spin" /> : !playing ? <i class="vp-big"><Play size={30} /></i> : null}</button>}
      {flash ? <span class="vp-fl" role="status">{flash}</span> : null}
      {line ? <div class="vp-cc"><span>{line.t}</span></div> : null}
      {keys ? <div class="vp-keys" onClick={() => setKeys(false)}><div><b>Sneltoetsen</b>{KEYS.map(([k, t]) => <p key={k}><kbd>{k}</kbd><span>{t}</span></p>)}</div></div> : null}
      <div class="vp-c">
        <div class="vp-t" ref={bar} role="slider" tabIndex={0} aria-label="Plaats in de opname" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(time)} aria-valuetext={dur(time)} onPointerMove={move} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { drag.current = false; setTip(null); }} onPointerLeave={() => { if (!drag.current) setTip(null); }}>
          <span class="vp-r"><i class="b" style={{ width: total ? (buf / total) * 100 + '%' : 0 }} /><i class="p" style={{ width: total ? (time / total) * 100 + '%' : 0 }} /></span><i class="vp-k" style={{ left: total ? (time / total) * 100 + '%' : 0 }} />
          {tip ? <span class="vp-tip" style={{ left: tip.x }}>{cells ? <i style={{ backgroundImage: `url("${strip}")`, backgroundPositionX: -cell * STRIP.w }} /> : still ? <img src={still} alt="" key={still} onError={(e) => { e.currentTarget.hidden = true; }} /> : null}<b>{dur(tip.t)}</b></span> : null}
        </div>
        <div class="vp-b">
          <button type="button" class="vp-i" title={playing ? 'Pauzeren (spatie)' : 'Afspelen (spatie)'} aria-label={playing ? 'Pauzeren' : 'Afspelen'} onClick={toggle}>{playing ? <Pause size={22} class="fill" /> : <Play size={22} class="fill" />}</button>
          <button type="button" class="vp-i" title="10 seconden terug (←)" aria-label="10 seconden terug" onClick={() => step(-10)}><RotateCcw size={20} /></button>
          <button type="button" class="vp-i" title="10 seconden verder (→)" aria-label="10 seconden verder" onClick={() => step(10)}><RotateCw size={20} /></button>
          <span class="vp-vol"><button type="button" class="vp-i" title={mute ? 'Geluid aan (M)' : 'Geluid uit (M)'} aria-label={mute ? 'Geluid aan' : 'Geluid uit'} onClick={() => setMute(!mute)}><Vol size={20} /></button><input type="range" min="0" max="1" step="0.05" value={mute ? 0 : vol} aria-label="Volume" style={{ '--v': (mute ? 0 : vol) * 100 + '%' }} onInput={(e) => loud(Number(e.currentTarget.value))} onChange={(e) => e.currentTarget.blur()} /></span>
          <span class="vp-n"><b>{dur(time)}</b> / {dur(total)}{rate !== 1 && total ? <small> · nog {dur((total - time) / rate)}</small> : null}</span>
          <span class="sp" />
          {subs ? <button type="button" class={cx('vp-i', cc && 'on')} title={cc ? 'Ondertitels uit (C)' : 'Ondertitels aan (C)'} aria-label="Ondertitels" aria-pressed={cc} onClick={() => setSubs(!cc)}>{cc ? <Captions size={21} /> : <CaptionsOff size={21} />}</button> : null}
          <Menu id="rate" icon={Gauge} label="Snelheid (< en >)" text={speedText(rate)} open={open} setOpen={setOpen}>{SPEEDS.map((r) => <Pick key={r} on={r === rate} onClick={() => { speed(r); setOpen(''); }}>{r === 1 ? 'Gewoon' : speedText(r)}</Pick>)}</Menu>
          <Menu id="set" icon={Settings} label="Kwaliteit en sneltoetsen" open={open} setOpen={setOpen}>
            {files && files.length > 1 ? files.map((f, i) => <Pick key={f.h} on={i === at} sub={i === 0 ? 'scherpst' : i === files.length - 1 ? 'voor traag internet' : ''} onClick={() => { setLow(0); setH(f.h); prefs.set('v:h', i === 0 ? 0 : f.h); setOpen(''); }}>{f.h}p</Pick>) : null}
            <button type="button" class="vp-o" onClick={() => { setOpen(''); setKeys(true); }}><Keyboard size={16} /><span>Sneltoetsen</span></button>
          </Menu>
          {sound || stand || !document.pictureInPictureEnabled ? null : <button type="button" class="vp-i pip" title="Klein venster (P)" aria-label="Klein venster" onClick={pip}><PictureInPicture2 size={20} /></button>}
          {sound ? null : <button type="button" class="vp-i" title={full ? 'Volledig scherm verlaten (F)' : 'Volledig scherm (F)'} aria-label="Volledig scherm" onClick={screen}>{full ? <Minimize size={20} /> : <Maximize size={20} />}</button>}
        </div>
      </div>
    </div>
  );
}

/** Kaltura's own player, for when ours can't play a recording. It draws at the size in its link, so it is made to fit. */
export function OldPlayer({ src, title, frame }) {
  const box = useRef(null), [w, setW] = useState(0);
  const [, a, b] = (/playerSize\/(\d+)x(\d+)/.exec((() => { try { return decodeURIComponent(src); } catch { return src; } })()) || [0, 960, 540]).map(Number);
  useEffect(() => { const o = new ResizeObserver(() => setW(box.current ? box.current.clientWidth : 0)); o.observe(box.current); return () => o.disconnect(); }, []);
  return <div class="scr" ref={box} style={{ aspectRatio: `${a}/${b}` }}><iframe ref={frame} src={src} title={title} style={{ border: 0, width: a, height: b, transformOrigin: '0 0', transform: `scale(${w / a || 1})` }} allow="autoplay *; fullscreen *; encrypted-media *; picture-in-picture *" /></div>;
}
