/* A label for a bottle with a dangerous substance, in real millimetres: on the screen as well as on paper.
   Its looks stand on the elements themselves, because the paper is a page of its own without our style sheet. */
import { render } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { pages } from '../../data/substance.js';
import { GHS } from '../ghs.js';

export const Sign = ({ k, size = 52 }) => (GHS[k] ? <i class="hz-g" role="img" title={GHS[k][0]} aria-label={GHS[k][0]} style={{ display: 'block', flex: 'none', width: size, height: size }} dangerouslySetInnerHTML={{ __html: GHS[k][1] }} /> : null);
const mm = (n) => `${n}mm`, BIG = 2.9, LEAST = 1.3;
/** onTight(true) = the text only fits when it is too small to read well */
export function Label({ x, size, onTight }) {
  const el = useRef(null), big = size.w > 80, k = big ? 1.35 : 1, long = [...x.h, ...x.p].reduce((n, s) => n + s.t.length, x.free.length) > 260, sign = Math.min((long ? 12 : 17) * k, (size.w - 8) / Math.max(1, x.ghs.length) - 1);
  useLayoutEffect(() => { const e = el.current; if (!e) return; let s = BIG * (big ? 1.2 : 1); do { e.style.fontSize = mm(s); s -= 0.1; } while (e.scrollHeight > e.clientHeight + 1 && s > LEAST); if (onTight) onTight(s < 1.5); });
  return (
    <div style={{ boxSizing: 'border-box', width: mm(size.w), height: mm(size.h), padding: `${mm(2.6)} ${mm(3.4)}`, display: 'flex', flexDirection: 'column', gap: mm(1), overflow: 'hidden', background: '#fff', color: '#000', fontFamily: 'Arial, Helvetica, sans-serif', fontWeight: 400, lineHeight: 1.22, letterSpacing: 0, textAlign: 'left' }}>
      <div style={{ flex: 'none' }}><div style={{ fontSize: mm((x.name.length > 34 ? 3.3 : 4.4) * k), fontWeight: 700, lineHeight: 1.12, overflowWrap: 'anywhere' }}>{x.name || 'Naam'}</div>
        {x.cas || x.formula ? <div style={{ marginTop: mm(0.5), fontSize: mm(2.5 * k) }}>{[x.formula, x.cas && `CAS ${x.cas}`].filter(Boolean).join(' · ')}</div> : null}</div>
      {x.ghs.length || x.word ? <div style={{ flex: 'none', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: mm(1) }}>{x.ghs.map((g) => <Sign key={g} k={g} size={mm(sign)} />)}{x.word ? <b style={{ marginLeft: mm(1), fontSize: mm(3.6 * k), fontWeight: 700 }}>{x.word}</b> : null}</div> : null}
      <div ref={el} style={{ flex: '1 1 0', minHeight: 0, overflow: 'hidden' }}>{[...x.h, ...x.p].map((s) => <span key={s.c + s.t}><b style={{ fontWeight: 700 }}>{s.c}</b> {s.t} </span>)}{x.free ? <div style={{ marginTop: '.4em', whiteSpace: 'pre-line', fontWeight: 700 }}>{x.free}</div> : null}</div>
    </div>
  );
}
/** the sheets, on a page of their own that only the printer sees */
export function printLabels(list, size) {
  const f = document.createElement('iframe'); Object.assign(f.style, { position: 'fixed', left: '-9999px', top: '0', width: '210mm', height: '297mm', border: '0' }); f.setAttribute('aria-hidden', 'true'); document.body.appendChild(f);
  const w = f.contentWindow, d = f.contentDocument, css = new w.CSSStyleSheet(); css.replaceSync('@page{size:A4;margin:0}html,body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}'); d.adoptedStyleSheets = [css]; d.title = 'Etiketten';
  render(<>{pages(list, size).map((l, i) => <div key={i} style={{ boxSizing: 'border-box', width: '210mm', height: '296.9mm', paddingTop: mm((297 - size.h * size.rows) / 2), overflow: 'hidden', breakAfter: 'page', display: 'grid', gridTemplateColumns: `repeat(${size.cols}, ${mm(size.w)})`, gridAutoRows: mm(size.h), alignContent: 'start' }}>{l.map((x, k) => <Label key={k} x={x} size={size} />)}</div>)}</>, d.body);
  let gone = false; const off = () => { if (!gone) { gone = true; setTimeout(() => { render(null, d.body); f.remove(); }, 500); } };
  w.addEventListener('afterprint', off); setTimeout(off, 10 * 6e4); w.focus(); w.print();
}
