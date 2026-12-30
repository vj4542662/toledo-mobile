/* Runs before Toledo's own page starts. A page we have a screen for is replaced; every other page stays Toledo's own,
   with a small way back (see guest.js). */
import css1 from '../ui/style.css';
import css2 from '../ui/views.css';
import css3 from '../ui/services.css';
import font from '../assets/manrope.woff2';
import icon from '../assets/icon.svg';
import { user } from '../data/portal.js';
import { me } from '../data/ultra.js';
import { mount } from '../ui/app.jsx';
import { go, keepFresh, S, set, setApi, setDisk, setNav, setPrefs, take, toast } from '../ui/store.js';
import { JOURNEY, PORTAL } from '../net.js';
import { api, leave, url } from './api.js';
import { data, flushDisk, forget, onOthers, openDisk, pref, prefs } from './disk.js';
import { guest } from './guest.js';
import { newer } from './version.js';
import { back, homeOf, toPath, toUrl, WANT } from './routes.js';
import { cameIn, HERE, leaving, watch } from './session.js';
import { safe } from '../ui/util.js';

const ss = { get: (k) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* private mode */ } } };
const DARK = 'tmx-dark'; // the look, readable at once: storage of the extension answers too late for the first paint
const isDark = () => { let t = 'auto'; try { t = localStorage.getItem(DARK) || 'auto'; } catch { /* default */ } return t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches); };
const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const k in a) e.setAttribute(k, a[k]); e.append(...kids); return e; };

function takeOver() {
  // a page that is only stopped halfway is never drawn by Chrome; opened and closed it is a finished, empty page
  document.open(); document.close();
  const root = document.documentElement || document.appendChild(document.createElement('html'));
  for (const a of [...root.attributes]) root.removeAttribute(a.name);
  const app = el('div', { id: 'app' });
  root.lang = 'nl';
  root.style.cssText = `height:100%;background:${isDark() ? '#0c1418' : '#e8f0f3'}`;
  root.replaceChildren(
    el('head', {}, el('meta', { charset: 'utf-8' }), el('meta', { name: 'viewport', content: 'width=device-width,initial-scale=1' }), el('title', {}, 'Toledo'), el('link', { rel: 'icon', type: 'image/svg+xml', href: 'data:image/svg+xml,' + encodeURIComponent(icon) })),
    el('body', { style: 'margin:0;height:100%' }, app),
  );
  const sheet = new CSSStyleSheet(); sheet.replaceSync(css1 + css2 + css3); document.adoptedStyleSheets = [sheet];
  try { document.fonts.add(new FontFace('TM Manrope', font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength), { weight: '200 800' })); } catch { /* the system font is fine too */ }
  // scripts of the page that were already on their way must not start any more
  new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeName === 'SCRIPT') n.remove(); }))).observe(root, { childList: true, subtree: true });
  // the frame of the app while the first data is on its way
  const w = el('div', { class: 'tmx wait' + (isDark() ? ' dark' : '') + (innerWidth <= 1120 ? ' mini' : '') }, el('main', { class: 'sheet' })); app.append(w);
  return app;
}

/** who is signed in. In a new tab we wait for the answer, so nobody ever sees a page of the student before them. */
let shown = false;
async function who() {
  const k = HERE === 'portal' ? 'pt' : 'bb', p = HERE === 'portal' ? await user() : await me(), id = p && p.id; if (!id) return;
  const w = pref.get('who') || {};
  const other = !!w[k] && w[k] !== id, late = other && shown && ss.get('tmx-who') !== id; if (other) await forget();
  pref.set('who', { ...(other ? {} : w), [k]: id }); ss.set('tmx-who', id);
  if (late) { flushDisk(); location.reload(); } // the page was already there, with what the student before had
}

/** the link of a course may take you through KU Leuven's sign-in, so where you are going is kept here as well */
const trip = (u) => { const [a, w] = u.split(WANT); if (w && a.startsWith(JOURNEY + '/')) { pref.set('want', { p: safe(w), ts: Date.now(), trip: true }); flushDisk(); } return u; };
/** this page was opened by KU Leuven's sign-in, so you are signed in there now */
const fromIdp = /^https:\/\/idp\.kuleuven\.be(\/|$)/.test(document.referrer) && (performance.getEntriesByType('navigation')[0] || {}).type === 'navigate';

async function start(p0) {
  const app = takeOver();
  gone(); document.addEventListener('visibilitychange', gone); // not earlier: document.open() throws every listener away
  await openDisk();
  let p = p0;
  // the way through the sign-in page forgets where you were going
  const want = pref.get('want'), to = back(want, p, { portal: HERE === 'portal', hash: location.hash }); if (want) pref.set('want', null);
  if (fromIdp || (to && want.trip && HERE === 'ultra')) cameIn();
  if (to) { if (HERE === 'ultra' || homeOf(to) !== location.origin) { flushDisk(); location.replace(toUrl(to)); return; } p = to; }
  if (homeOf(p) !== location.origin) { location.replace(trip(url(p))); return; }
  history.replaceState(history.state, '', toUrl(p));
  const st = prefs(); try { localStorage.setItem(DARK, st.theme || 'auto'); } catch { /* only for the first paint */ }
  setApi(api); setDisk(data); setPrefs(pref); set({ theme: 'auto', ...st });
  setNav({
    url, path: toPath, out: trip,
    push(u, replace) {
      const x = new URL(u, location.href), q = toPath(x.href); if (q === null) { trip(x.href); return false; }
      if (x.origin !== location.origin || homeOf(q) !== location.origin) { pref.set('want', { p: q, ts: Date.now() }); flushDisk(); return false; }
      history[replace ? 'replaceState' : 'pushState'](null, '', toUrl(q)); return true;
    },
  });
  onOthers((kind, k, v) => (kind === 'data' ? take(k, v) : set({ [k]: v })));
  watch(() => S.path, () => set({ out: true }));
  const seen = ss.get('tmx-who'), first = who();
  if (!seen) await Promise.race([first.catch(() => {}), new Promise((r) => setTimeout(r, 6e3))]);
  else first.catch(() => {});
  if (leaving) { alive(); return; }
  app.replaceChildren(); shown = true; mount(app); keepFresh(); alive();
  const old = pref.get('seen'), told = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', told); toast(`Bijgewerkt naar versie ${api.version}`, { t: 'Wat is er nieuw?', run: () => go('/instellingen/nieuw') }); } };
  if (old !== api.version) { pref.set('seen', api.version); if (old && newer(api.version, old)) { document.addEventListener('visibilitychange', told); setTimeout(told, 900); } }
}
/** our page does not start at all: rather Toledo's own page than an empty one */
function stuck() {
  const b = (t, f) => { const x = el('button', { type: 'button', style: 'font:inherit;margin:16px 8px 0 0;padding:9px 16px;border:1px solid #8aa;border-radius:10px;background:#fff;color:#123;cursor:pointer' }, t); x.addEventListener('click', f); return x; };
  document.body.replaceChildren(el('div', { style: 'max-width:440px;margin:18vh auto;padding:28px;border-radius:16px;background:#fff;color:#123;font:16px/1.5 system-ui' }, el('b', {}, 'Dit scherm start niet'), el('div', {}, 'Probeer het nog eens, of gebruik even de gewone Toledo.'),
    b('Opnieuw proberen', () => location.reload()), b('Gewone Toledo', () => { ss.set('tmx-orig', '1'); location.reload(); })));
}
/** Can this page be loaded again without anyone noticing? Only when you have been somewhere else for a while, nothing is typed and nothing plays. */
let away = 0;
const gone = () => { away = document.hidden ? Date.now() : 0; };
const calm = () => !!away && Date.now() - away > 5 * 6e4 && !document.querySelector('iframe,.modal,.vp') && ![...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea,[contenteditable]')].some((e) => (e.value || e.textContent || '').trim());

chrome.runtime.onMessage.addListener((m, s, answer) => {
  if (s.id !== chrome.runtime.id || !m) return undefined;
  if (m.op === 'where') answer({ mode, calm: mode === 'app' && calm(), v: api.version }); else if (m.op === 'leave') { answer({ ok: 1 }); if (mode === 'app') leave(); else location.reload(); } else if (m.op === 'enter') { answer({ ok: 1 }); ss.set('tmx-orig', null); location.reload(); }
  return undefined;
});
const alive = () => { if (chrome.alive) chrome.alive(); }; // tells shim.js that these screens work
let mode = 'app';
if (window.top === window) {
  const u = new URL(location.href);
  // ?tmx=0 shows the original in this tab, until you ask for our screen again
  if (u.searchParams.get('tmx') === '0') { ss.set('tmx-orig', '1'); u.searchParams.delete('tmx'); history.replaceState(history.state, '', u.href); }
  const p = toPath(location.href);
  if (u.origin === PORTAL && u.pathname.startsWith('/portal/Shibboleth.sso/')) { mode = 'tool'; alive(); } // on the way to or from the sign-in page: hands off
  else if (ss.get('tmx-orig')) { mode = 'orig'; guest('orig', () => { ss.set('tmx-orig', null); location.reload(); }); alive(); } else if (p === null) { mode = 'tool'; guest('tool'); alive(); } else start(p).catch((e) => { console.error('Toledo Desktop', e); stuck(); });
}
