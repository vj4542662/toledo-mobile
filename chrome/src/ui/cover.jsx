/* A quiet drawing per course, made from its code: the same course always gets the same one. */
import { useState } from 'preact/hooks';
import { cvars } from './util.js';

const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const G = [
  // rings from the corner
  () => [150, 118, 86, 54, 24].map((r, i) => <circle cx="252" cy="128" r={r} fill="var(--c)" fill-opacity={0.13 + i * 0.05} />),
  // hills
  () => <><path d="M0 104c40-34 72-34 112 0s80 30 168-26v82H0z" fill="var(--c)" fill-opacity=".18" /><path d="M0 130c56-30 92-22 132 0s94 14 148-22v52H0z" fill="var(--c)" fill-opacity=".3" /><circle cx="222" cy="40" r="19" fill="var(--c)" fill-opacity=".34" /></>,
  // bars
  () => [34, 58, 46, 82, 70, 104].map((h, i) => <rect x={124 + i * 25} y={140 - h} width="17" height={h + 20} rx="8.5" fill="var(--c)" fill-opacity={0.16 + i * 0.05} />),
  // overlapping discs
  () => [[170, 58, 46], [222, 92, 58], [150, 124, 34]].map(([x, y, r], i) => <circle cx={x} cy={y} r={r} fill="var(--c)" fill-opacity={0.2 + i * 0.06} />),
  // a dotted grid that grows
  () => Array.from({ length: 40 }, (_, k) => { const x = k % 10, y = Math.floor(k / 10); return <circle cx={104 + x * 19} cy={26 + y * 32} r={1.6 + x * 0.78} fill="var(--c)" fill-opacity={0.2 + x * 0.03} />; }),
  // ribbons
  () => [0, 1, 2, 3].map((i) => <path d={`M${96 + i * 34} 168C${120 + i * 34} 104 ${176 + i * 34} 92 ${214 + i * 34} -10`} fill="none" stroke="var(--c)" stroke-width="15" stroke-linecap="round" stroke-opacity={0.15 + i * 0.07} />),
  // steps
  () => [0, 1, 2, 3].map((i) => <rect x={112 + i * 46} y={118 - i * 32} width="190" height="190" rx="16" fill="var(--c)" fill-opacity={0.13 + i * 0.05} />),
  // half circles in a row
  () => [0, 1, 2, 3, 4].map((i) => <path d={`M${96 + i * 42} ${i % 2 ? 34 : 82}a28 28 0 0 1 56 0v90h-56z`} fill="var(--c)" fill-opacity={0.14 + i * 0.05} />),
  // leaves of paper
  () => [0, 1, 2].map((i) => <rect x={150 + i * 24} y={22 + i * 17} width="76" height="104" rx="12" fill="var(--c)" fill-opacity={0.16 + i * 0.09} transform={`rotate(${10 - i * 7} ${188 + i * 24} ${74 + i * 17})`} />),
];
export function Cover({ code, color, class: c, src }) {
  const [bad, setBad] = useState('');
  return (
    <div class={'cov ' + (c || '')} style={cvars(color)} aria-hidden="true">
      {src && bad !== src ? <img src={src} alt="" loading="lazy" onError={() => setBad(src)} /> : <svg viewBox="0 0 280 150" preserveAspectRatio="xMaxYMid slice">{G[(hash(code) >>> 7) % G.length]()}</svg>}
    </div>
  );
}
