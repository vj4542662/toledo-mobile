/* The picture of a video in a list. Kaltura and YouTube have one ready; of a file on Toledo we show a moment of the film itself. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Cover } from './cover.jsx';
import { posOf, secOf } from './parts.jsx';
import { api } from './store.js';

// a film is only opened when its picture comes into view, two at a time
let busy = 0; const line = [];
const next = () => { while (busy < 2 && line.length) { const f = line.shift(); if (f.off) continue; busy++; f(); } };
function Still({ url }) {
  const el = useRef(null), [on, setOn] = useState(false), [ok, setOk] = useState(false), free = useRef(() => {});
  useEffect(() => {
    let mine = false, t = 0; const start = () => { mine = true; t = setTimeout(() => free.current(), 15e3); setOn(true); };
    free.current = () => { if (mine) { mine = false; clearTimeout(t); busy--; next(); } };
    const o = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) { o.disconnect(); line.push(start); next(); } }, { rootMargin: '150px' }); o.observe(el.current);
    return () => { o.disconnect(); start.off = true; free.current(); };
  }, [url]);
  return <span ref={el} class="th-v">{on ? <video src={url} muted playsInline preload="metadata" tabIndex={-1} class={ok ? 'ok' : ''} onLoadedMetadata={(e) => { const v = e.currentTarget; v.currentTime = Math.min(60, (v.duration || 0) * 0.1); }} onSeeked={() => { setOk(true); free.current(); }} onError={() => { setOn(false); free.current(); }} /> : null}</span>;
}
/** the drawing of the course stays behind it, for a video without a picture */
export function Thumb({ v, code, color, w = 480 }) {
  const src = v.yt ? `https://i.ytimg.com/vi/${v.yt}/mqdefault.jpg` : api.video ? api.video.shot(v, w) : '';
  return <><Cover code={code || v.id} color={color} src={src} />{v.file && !api.demo ? <Still url={v.file.url} /> : null}</>;
}
/** how far you are in it */
export function Seen({ v }) { const p = posOf(v, secOf(v)), s = secOf(v); return p && s ? <span class="th-p"><i style={{ width: Math.min(100, (p / s) * 100) + '%' }} /></span> : null; }
