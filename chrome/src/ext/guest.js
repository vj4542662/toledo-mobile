/* Pages that stay Toledo's own: tests and assignments, choosing a group, settings, and the original when you asked for it.
   We add one small button to go back, and nothing during an attempt. */
import { toPath, toUrl } from './routes.js';
import { ULTRA } from '../net.js';

const css = `:host{all:initial}
div{position:fixed;left:18px;bottom:18px;z-index:2147483000;display:flex;align-items:center;gap:2px;padding:4px;border-radius:99px;background:#fff;box-shadow:0 0 0 1px rgba(24,37,43,.08),0 10px 30px rgba(24,37,43,.2);font:700 14px/1 "TM Manrope",-apple-system,"Segoe UI",system-ui,sans-serif}
button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;height:38px;padding:0 16px 0 12px;border-radius:99px;color:#1f6f8b;cursor:pointer}
button:hover{background:#e9f2f5}button:focus-visible{outline:2px solid #1f6f8b}
button.x{width:34px;padding:0;justify-content:center;color:#5b6e76}
svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
@media (prefers-color-scheme:dark){div{background:#152026;box-shadow:0 0 0 1px rgba(255,255,255,.1),0 10px 30px rgba(0,0,0,.5)}button{color:#6bbcd6}button:hover{background:#1c2e36}button.x{color:#98aab1}}`;
const ns = 'http://www.w3.org/2000/svg';
const icon = (d) => { const s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', d); s.append(p); return s; };
/** while you are answering questions nothing of ours may be in the way */
const busy = () => /\/attempt\b|\/assessment\/[^/]+\/(edit|take|submission)/.test(location.pathname);

export function guest(kind, back) {
  let host = null, hidden = false, last = location.href, due = 0;
  const course = () => (/\/ultra\/courses\/(_\d+_\d+)/.exec(location.pathname) || [])[1];
  const home = back || (() => { const pk = course(); location.assign(pk ? toUrl(`/vak/${pk}/inhoud`) : location.origin === ULTRA ? toUrl('/vakken') : toUrl('/')); });
  const draw = () => {
    const show = !hidden && !busy() && document.body;
    if (!show) { if (host) { host.remove(); host = null; } return; }
    if (host && host.isConnected) return;
    host = document.createElement('tmx-back'); const root = host.attachShadow({ mode: 'closed' }), sheet = new CSSStyleSheet(); sheet.replaceSync(css); root.adoptedStyleSheets = [sheet];
    const box = document.createElement('div'), a = document.createElement('button'), x = document.createElement('button');
    a.append(icon('M19 12H5M12 19l-7-7 7-7'), kind === 'orig' ? 'Nieuwe weergave' : course() ? 'Terug naar je vak' : 'Terug'); a.onclick = home;
    x.className = 'x'; x.title = 'Verbergen'; x.setAttribute('aria-label', 'Verbergen'); x.append(icon('M18 6 6 18M6 6l12 12')); x.onclick = () => { hidden = true; draw(); };
    box.append(a, x); root.append(box); document.body.append(host);
  };
  // Blackboard goes from page to page without loading one: when it leaves the test for the course, our screen takes over again
  const look = () => {
    if (location.href !== last) { last = location.href; due = 0; }
    if (kind === 'tool' && !busy() && toPath(location.href) !== null) { if (!due) due = Date.now() + 1200; else if (Date.now() > due) { clearInterval(timer); location.reload(); return; } } else due = 0;
    draw();
  };
  const timer = setInterval(look, 400);
  document.addEventListener('DOMContentLoaded', draw);
}
