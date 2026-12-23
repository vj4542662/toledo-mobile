/* The hours of one day as a bar: what is free, what is taken, and what you choose by dragging over it. */
import { useRef } from 'preact/hooks';
import { clock, ends, fit } from '../data/kurt.js';
import { clamp, cx } from './util.js';

/** the first and last hour that is open in any of these days */
export function span(list) {
  let a = 1440, b = 0;
  list.forEach((s) => s.l.forEach((x) => { if (!x.shut) { a = Math.min(a, x.m); b = Math.max(b, x.m + s.step); } }));
  return a < b ? [a, b] : [480, 1320];
}
/** s: the slots, sel: {from, to}. One click takes the length you were looking for, dragging takes exactly those hours. */
export function Bar({ s, lo, hi, sel, onSel, max = 960, len = 120, tall }) {
  const el = useRef(null), l = s.l.filter((x) => x.m >= lo && x.m < hi);
  const at = (e) => { const r = el.current.getBoundingClientRect(); return lo + clamp(Math.floor(((e.clientX - r.left) / r.width) * l.length), 0, l.length - 1) * s.step; };
  const down = (e) => {
    if (e.button || !onSel) return;
    const a = at(e); if (!(s.l.find((x) => x.m === a) || {}).free) return;
    e.preventDefault(); const box = e.currentTarget; box.setPointerCapture(e.pointerId); let moved = false;
    const take = (b) => {
      if (b >= a) { const o = ends(s, a, max).filter((m) => m <= b + s.step); onSel({ from: a, to: o[o.length - 1] || a + s.step }); return; }
      let f = a; while (f - s.step >= b && a + s.step - (f - s.step) <= max && s.l.find((x) => x.m === f - s.step && x.free)) f -= s.step;
      onSel({ from: f, to: a + s.step });
    };
    onSel(fit(s, a, a + len, max));
    const mv = (m) => { const b = at(m); if (b !== a) moved = true; if (moved) take(b); };
    const up = () => { box.removeEventListener('pointermove', mv); box.removeEventListener('pointerup', up); box.removeEventListener('pointercancel', up); };
    box.addEventListener('pointermove', mv); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  };
  const w = hi - lo;
  return (
    <div class={cx('hbar', tall && 'tall', onSel && 'act')} ref={el} onPointerDown={down} aria-hidden="true">
      {l.map((x) => <i key={x.m} class={cx(x.free ? 'f' : x.shut ? 'c' : 'b', x.mine && 'mine')} title={`${clock(x.m)} tot ${clock(x.m + s.step)}: ${x.free ? 'vrij' : x.shut ? 'gesloten' : 'niet vrij'}`} />)}
      {sel && sel.to > lo && sel.from < hi ? <em style={{ left: `${((sel.from - lo) / w) * 100}%`, width: `${((sel.to - sel.from) / w) * 100}%` }}>{tall && sel.to - sel.from >= 180 ? `${clock(sel.from)} tot ${clock(sel.to)}` : null}</em> : null}
    </div>
  );
}
export const Scale = ({ lo, hi, every = 1 }) => <div class="hscale" aria-hidden="true">{Array.from({ length: Math.round((hi - lo) / 60) }, (_, i) => <span>{i % every ? '' : lo / 60 + i}</span>)}</div>;
/** a drop-down of the computer itself, in our clothes */
export const Pick = ({ value, onChange, items, icon: Ic, label, wide }) => (
  <label class={cx('pick', wide && 'wide')}>{Ic ? <Ic size={16} /> : null}<select value={String(value)} aria-label={label} onChange={(e) => onChange(e.currentTarget.value)}>{items.map(([v, t]) => <option value={String(v)} key={v} selected={String(v) === String(value)}>{t}</option>)}</select></label>
);
/** from and until, limited to what is free */
export function FromTo({ s, sel, onSel, max, min, starts, disabled }) {
  const st = starts || s.l.filter((x) => x.free).map((x) => x.m), en = ends(s, sel.from, max, min);
  return (
    <div class="ftrow">
      <Pick label="Van" value={sel.from} disabled={disabled} items={st.map((m) => [m, clock(m)])} onChange={(v) => onSel(fit(s, +v, +v + (sel.to - sel.from), max))} />
      <span>tot</span>
      <Pick label="Tot" value={sel.to} items={en.map((m) => [m, clock(m)])} onChange={(v) => onSel({ from: sel.from, to: +v })} />
    </div>
  );
}
