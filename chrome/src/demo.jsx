/* The interface on invented data, as one page that needs nothing else. */
import css1 from './ui/style.css';
import css2 from './ui/views.css';
import css3 from './ui/services.css';
import font from './assets/manrope.woff2';
import { mock } from './data/mock.js';
import { demoTranscript } from './data/mock-transcript.js';
import * as AL from './data/alma.js';
import * as AT from './data/attest.js';
import * as MI from './data/mine.js';
import * as RM from './data/rooms.js';
import * as SM from './data/small.js';
import * as TK from './data/tracker.js';
import * as FA from './data/facil.js';
import * as EX from './data/exempt.js';
import * as ST from './data/statute.js';
import * as SV from './data/stuvo.js';
import * as DE from './data/defect.js';
import * as SU from './data/substance.js';
import * as EO from './data/survey.js';
import * as BP from './data/thesis.js';
import * as RE from './data/reenrol.js';
import { odata } from './data/pretend-loket.js';
import { card } from './data/pretend-rooms.js';
import * as SP from './data/sport.js';
import * as KU from './data/kurt.js';
import { pretend } from './data/pretend.js';
import * as PR from './data/print.js';
import { mount } from './ui/app.jsx';
import { set, setApi, setNav, setPrefs } from './ui/store.js';

// KURT and Print run their real code here, on invented answers
globalThis.chrome = { ...globalThis.chrome, runtime: { sendMessage: async (m) => pretend(m) } };
const { balance, held, history: printed, payments, drop, give, redeem } = PR;
const send = async (to, file, f) => { f(0.4); await pretend({ op: 'upload', url: to, name: file.name }); f(1); };
const loketFile = async (svc, set, file, slug) => { odata('POST', `${svc}/${set}`, { 'X-CSRF-Token': 'pretend', ...(typeof slug === 'string' ? { slug } : slug) }, null); };
setApi({ ...mock, transcript: demoTranscript, kurt: { ...KU, libs: (first, more) => KU.libs(null, first, more) }, alma: AL, sport: SP, attest: AT, rooms: RM, small: SM, tracker: TK, facil: FA, exempt: EX, statute: ST, stuvo: SV, defect: DE, stof: SU, survey: EO, thesis: BP, again: RE, loketFile, room: async (id) => card(id) || mock.room(id), mine: { ...MI, saveFace: async () => {} }, printer: { balance, held, history: printed, payments, drop, give, redeem, print: (files, o, step) => PR.print(files, o, send, step) } });
const store = {};
setPrefs({ get: (k) => store[k], set: (k, v) => { store[k] = v; } });
const f = new FontFace('TM Manrope', `url(${font})`, { weight: '200 800' });
f.load().then((x) => document.fonts.add(x), () => {});
const st = document.createElement('style'); st.textContent = css1 + css2 + css3; document.head.appendChild(st);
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
