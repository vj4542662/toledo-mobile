/* The interface on invented data, as one page that needs nothing else. */
import css1 from './ui/style.css';
import css2 from './ui/views.css';
import font from './assets/manrope.woff2';
import { mock } from './data/mock.js';
import { demoTranscript } from './data/mock-transcript.js';
import { mount } from './ui/app.jsx';
import { set, setApi, setNav, setPrefs } from './ui/store.js';

setApi({ ...mock, transcript: demoTranscript });
const store = {};
setPrefs({ get: (k) => store[k], set: (k, v) => { store[k] = v; } });
const f = new FontFace('TM Manrope', `url(${font})`, { weight: '200 800' });
f.load().then((x) => document.fonts.add(x), () => {});
const st = document.createElement('style'); st.textContent = css1 + css2; document.head.appendChild(st);
const q = new URLSearchParams(location.search);
set({ theme: q.get('theme') || 'auto' });
// the path is kept here and not only in the address, because a page inside another page may not always change it
let at = location.hash.slice(1) || '/';
window.addEventListener('popstate', (e) => { at = (e.state && e.state.at) || location.hash.slice(1) || '/'; }, true);
setNav({
  url: (p) => '#' + p,
  path: (h) => (h === location.href ? at : String(h).includes('#/') ? decodeURI(h.slice(h.indexOf('#') + 1)) : null),
  push: (u, replace) => { at = decodeURI(u.slice(u.indexOf('#') + 1)) || '/'; try { history[replace ? 'replaceState' : 'pushState']({ at }, '', u); } catch { /* the address stays as it was */ } return true; },
});
mount(document.getElementById('app'));
