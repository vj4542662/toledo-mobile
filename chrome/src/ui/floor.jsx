/* A floor plan with the seats on it. Drag to move, scroll or pinch to zoom, click a seat to choose it. */
import { memo } from 'preact/compat';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { I, IconBtn } from './kit.jsx';
import { clamp, cx } from './util.js';

/** how far most seats are from the next one: decides how big a dot can be */
function gap(seats) {
  const d = seats.slice(0, 400).map((a) => seats.reduce((m, b) => (a === b ? m : Math.min(m, Math.hypot(a.x - b.x, a.y - b.y) || 1e9)), 1e9)).filter((x) => x < 1e9).sort((a, b) => a - b);
  return d.length ? d[Math.floor(d.length * 0.15)] : 60;
}
const Seats = memo(({ seats, w, h, need, sel, only, room, onPick }) => seats.map((s) => {
  const mine = s.id === (only || sel), ok = !only && s.free > 0;
  return <button type="button" key={s.id} data-id={s.id} tabIndex={ok || mine ? 0 : -1} aria-label={`${s.name}, ${ok ? `${s.free} uur vrij` : 'niet vrij'}`} aria-pressed={mine} title={only ? (mine ? s.name : undefined) : `${s.name}: ${ok ? `nog ${s.free} uur vrij` : 'niet vrij op dit uur'}`}
    class={cx('kp-st', mine ? 'me' : ok ? (s.free * 60 >= need ? 'ok' : 'part') : 'no')} style={{ left: `${(s.x / w) * 100}%`, top: `${(s.y / h) * 100}%` }} onClick={() => onPick && onPick(s)}>{ok || mine ? <i>{mine && only ? (room ? '' : s.no) : s.free || ''}</i> : null}</button>;
}));
/** only: the one seat to show ("where is my seat"), focus: a seat to bring into view */
export function Floor({ plan, seats, need = 0, sel, only, room, onPick, id }) {
  const box = useRef(null), layer = useRef(null), v = useRef({ s: 0, x: 0, y: 0 }), size = useRef([0, 0]);
  const [real, setReal] = useState(null), [bad, setBad] = useState(false);
  const w = plan.w || (real && real[0]) || 0, h = plan.h || (real && real[1]) || 0, near = useMemo(() => gap(seats), [seats]);
  const paint = (soft) => {
    const [bw, bh] = size.current, c = v.current, e = layer.current; if (!e || !w) return;
    const pw = w * c.s, ph = h * c.s, lim = (p, b, t) => (p <= b ? (b - p) / 2 : clamp(t, b - p, 0));
    c.x = lim(pw, bw, c.x); c.y = lim(ph, bh, c.y);
    e.classList.toggle('soft', !!soft);
    e.style.cssText = `width:${pw}px;height:${ph}px;transform:translate(${c.x}px,${c.y}px);--m:${clamp(near * c.s * 0.92, 7, 27).toFixed(1)}px`;
    e.classList.toggle('tiny', near * c.s * 0.92 < 14);
  };
  const least = () => Math.min(size.current[0] / w, size.current[1] / h);
  const zoom = (f, px, py, soft) => { const c = v.current, [bw, bh] = size.current, x = px ?? bw / 2, y = py ?? bh / 2, s = clamp(c.s * f, least(), Math.max(least() * 7, 2)); c.x = x - ((x - c.x) * s) / c.s; c.y = y - ((y - c.y) * s) / c.s; c.s = s; paint(soft); };
  const show = (sid) => { const t = seats.find((q) => q.id === sid); if (!t) return; const c = v.current, [bw, bh] = size.current; c.s = Math.max(least(), Math.min(26 / near / 0.92, least() * 3)); c.x = bw / 2 - t.x * c.s; c.y = bh / 2 - t.y * c.s; paint(); };
  useLayoutEffect(() => {
    if (!w) return undefined;
    const fitIn = (first) => { const r = box.current.getBoundingClientRect(), was = size.current; if (!r.width) return; size.current = [r.width, r.height]; const c = v.current; if (first || !c.s || c.s < least() || (was[0] && c.s <= Math.min(was[0] / w, was[1] / h) * 1.01)) c.s = least(); if (first && only) show(only); else paint(); };
    fitIn(true);
    const ro = new ResizeObserver(() => fitIn(false)); ro.observe(box.current);
    return () => ro.disconnect();
  }, [id, w, h, only]);
  useEffect(() => { paint(); }, [near]);
  useEffect(() => {
    const e = box.current;
    const wheel = (x) => {
      x.preventDefault(); const r = e.getBoundingClientRect(), mouse = !x.deltaX && x.wheelDeltaY && Math.abs(x.wheelDeltaY) % 120 === 0;
      if (x.ctrlKey || x.metaKey || mouse) zoom(Math.exp(-x.deltaY * (x.ctrlKey && !mouse ? 0.011 : 0.0022)), x.clientX - r.left, x.clientY - r.top);
      else { v.current.x -= x.deltaX; v.current.y -= x.deltaY; paint(); }
    };
    e.addEventListener('wheel', wheel, { passive: false }); return () => e.removeEventListener('wheel', wheel);
  });
  const down = (e) => {
    if (e.button || e.target.closest('.kp-zm')) return;
    const x0 = e.clientX, y0 = e.clientY, c = v.current, a = { x: c.x, y: c.y }, el = box.current; let on = false;
    const mv = (m) => { const dx = m.clientX - x0, dy = m.clientY - y0; if (!on && Math.hypot(dx, dy) < 5) return; if (!on) { on = true; el.classList.add('drag'); } c.x = a.x + dx; c.y = a.y + dy; paint(); };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); el.classList.remove('drag');
      if (on) { const no = (k) => { k.stopPropagation(); k.preventDefault(); }; el.addEventListener('click', no, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', no, true), 0); }
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  return (
    <div class="kp-floor" ref={box} onPointerDown={down}>
      <div class="kp-lay" ref={layer}>
        <img src={plan.url} alt="Plattegrond" draggable={false} onLoad={(e) => setReal([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} onError={() => setBad(true)} />
        {w ? <Seats seats={seats} w={w} h={h} need={need} sel={sel} only={only} room={room} onPick={onPick} /> : null}
      </div>
      {bad ? <p class="kp-bad">De tekening van deze zaal laadt niet. De plaatsen staan wel juist.</p> : null}
      <div class="kp-zm"><IconBtn icon={I.Plus} size={18} label="Inzoomen" onClick={() => zoom(1.5, null, null, true)} /><IconBtn icon={I.Minus} size={18} label="Uitzoomen" onClick={() => zoom(1 / 1.5, null, null, true)} /><IconBtn icon={I.Maximize2} size={16} label="Hele zaal tonen" onClick={() => { v.current.s = least(); paint(true); }} /></div>
    </div>
  );
}
