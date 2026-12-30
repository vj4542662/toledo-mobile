/* Our short paths (/vak/_1_1/cijfers) and the real addresses of Toledo and Blackboard. Pure, so it can be tested.
   Every screen of ours sits on the address where the original shows the same thing: turning the extension off keeps you where you are. */
import { JOURNEY, PORTAL, ULTRA } from '../net.js';
import { safe } from '../ui/util.js';

const PK = /^_\d+_\d+$/;
const TAB = { inhoud: 'outline', kalender: 'calendar', aankondigingen: 'announcements', discussies: 'engagement', cijfers: 'grades', berichten: 'messages', groepen: 'groups' };
const BACK = Object.fromEntries(Object.entries(TAB).map(([a, b]) => [b, a]));
const PORTAL_ROUTES = new Set(['agenda', 'updates', 'vakken', 'inschrijven', 'isp', 'examens', 'studie', 'loket', 'zoek', 'instellingen', 'meldingen', 'profiel', 'lokaal', 'studieplek', 'printen', 'alma', 'sport', 'attesten', 'vragen']);
export const ultraLink = (lu) => `${JOURNEY}/learningUnits/ultraLink?batchUid=${encodeURIComponent(lu)}`;
/** where a wanted page travels along through a sign-in: everything after # survives it */
export const WANT = '#tmx=';

/** x.lu(pk) gives the learning unit of a course, x.fresh() says whether Blackboard answered not long ago */
export function toUrl(path, x = {}) {
  const [, a = '', b = '', c = '', ...d] = String(path || '/').split('/');
  const last = [c, ...d].filter(Boolean).join('/');
  if (a === 'vak') {
    const tab = [c, ...d][0] || 'inhoud', id = d.join('/');
    if (!PK.test(b)) return ultraLink(b) + WANT + encodeURIComponent(`/vak/~/${tab}${id ? '/' + id : ''}`);
    const lu = x.lu && !(x.fresh && x.fresh()) ? x.lu(b) : '';
    return lu ? ultraLink(lu) + WANT + encodeURIComponent(path) : `${ULTRA}/ultra/courses/${b}/${TAB[tab] || 'outline'}${id ? '#' + id : ''}`;
  }
  const viaUltra = (u) => { const lu = x.any && !(x.fresh && x.fresh()) ? x.any() : ''; return lu ? ultraLink(lu) + WANT + encodeURIComponent(path) : u; };
  if (a === 'berichten') return viaUltra(`${ULTRA}/ultra/messages${b ? '#' + [b, last].filter(Boolean).join('/') : ''}`);
  if (a === 'cijfers') return viaUltra(`${ULTRA}/ultra/grades`);
  if (a === 'groepen') return viaUltra(`${ULTRA}/ultra/course#groepen`);
  return `${PORTAL}/portal/#/${a ? String(path).slice(1) : 'home'}`;
}

/** the path of ours that belongs to an address, or null when the original page stays */
export function toPath(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const h = safe(u.hash.slice(1));
  if (u.origin === PORTAL) {
    if (!/^\/portal\/?$/.test(u.pathname)) return null;
    if (/^#\/zoek\//.test(u.hash)) return u.hash.slice(1); // what you look for may hold a / ? or %, so the page decodes it itself
    const p = h.replace(/^\/?/, '/').replace(/[?].*$/, ''), a = p.split('/')[1];
    return PORTAL_ROUTES.has(a) ? p : '/';
  }
  if (u.origin !== ULTRA || !u.pathname.startsWith('/ultra')) return null;
  if (u.hash.startsWith(WANT)) { const w = safe(u.hash.slice(WANT.length)), pk = (/^\/ultra\/(?:courses|organizations)\/(_\d+_\d+)/.exec(u.pathname) || [])[1]; if (/^\/[a-z]/.test(w)) return pk ? w.replace('/vak/~/', `/vak/${pk}/`) : w.includes('/vak/~/') ? null : w; }
  const p = u.pathname.replace(/\/+$/, ''), m = /^\/ultra\/(?:courses|organizations)\/(_\d+_\d+)\/(.+)$/.exec(p), q = (k) => { const v = u.searchParams.get(k) || ''; return PK.test(v) ? v : ''; };
  if (m) {
    const [, pk, r] = m;
    if (BACK[r]) return `/vak/${pk}/${BACK[r]}${h && !/^[!/?]/.test(h) ? '/' + h : ''}`;
    let k = /^(?:outline\/(?:edit\/)?)?document\/(_\d+_\d+)/.exec(r) || /^outline\/file\/(_\d+_\d+)/.exec(r); if (k) return `/vak/${pk}/inhoud/${k[1]}`;
    k = /^(?:outline\/|engagement\/)?discussion\/(_\d+_\d+)/.exec(r); if (k) return `/vak/${pk}/discussies/${k[1]}`;
    k = /^messages\/edit\/(_\d+_\d+)/.exec(r); if (k) return `/vak/${pk}/berichten/${k[1]}`;
    if (/^announcements\/announcement-detail/.test(r)) return `/vak/${pk}/aankondigingen${q('announcementId') ? '/' + q('announcementId') : ''}`;
    return null;
  }
  if (p === '/ultra/redirect') { const c = q('courseId'), i = q('contentId'); return c ? `/vak/${c}/inhoud${i ? '/' + i : ''}` : null; }
  if (/^\/ultra\/(?:courses|organizations)\/_\d+_\d+$/.test(p)) return `/vak/${p.split('/')[3]}/inhoud`;
  if (p === '/ultra/messages') return '/berichten' + (h ? '/' + h : '');
  if (p === '/ultra/grades') return '/cijfers';
  if (p === '/ultra/course') return h === 'groepen' ? '/groepen' : '/vakken';
  if (p === '/ultra/stream' || p === '/ultra' || p === '/ultra/institution-page') return '/';
  if (p === '/ultra/calendar') return '/agenda';
  return null;
}
/** the site a path of ours lives on */
export const homeOf = (path) => (/^\/(vak|berichten|cijfers|groepen)(\/|$)/.test(path) ? ULTRA : PORTAL);

/** Where you wanted to be, or '' when you are there. KU Leuven's sign-in forgets what stands after # (seen on 30/12/2026), and it ends on the start page of
    the portal, or on Blackboard in the course whose link was used. want: {p, ts, trip}, trip when the way there may go through a sign-in; p: where you arrived */
export function back(want, p, { portal, hash }) {
  if (!want || !(Date.now() - want.ts < 6e5)) return '';
  const land = want.trip && /^\/vak\/(_\d+_\d+)\/inhoud$/.exec(p); if (portal ? hash || p !== '/' : p !== '/' && !land) return '';
  const to = (land ? want.p.replace('/vak/~/', `/vak/${land[1]}/`) : want.p).replace(/^\/vak\/[^/]+$/, '$&/inhoud');
  return to === p || to.includes('/~/') || (!want.trip && homeOf(to) !== (portal ? PORTAL : ULTRA)) ? '' : to;
}

/** the original page that shows the same as one of our paths */
export function original(path) {
  const [, a, b, c, d] = String(path || '/').split('/'), o = (p) => ULTRA + '/ultra/' + p;
  if (a === 'vak' && PK.test(b)) {
    if (c === 'discussies' && PK.test(d || '')) return o(`courses/${b}/discussion/${d}?view=discussions`);
    if (c === 'aankondigingen' && PK.test(d || '')) return o(`courses/${b}/announcements/announcement-detail?courseId=${b}&announcementId=${d}`);
    if (c === 'berichten' && PK.test(d || '')) return o(`courses/${b}/messages/edit/${d}?courseId=${b}`);
    return o(`courses/${b}/${TAB[c] || 'outline'}`);
  }
  return { berichten: o('messages'), cijfers: o('grades'), groepen: o('course'), vakken: o('course'), agenda: o('calendar'), updates: o('stream'), inschrijven: JOURNEY + '/learningUnits/enroll' }[a] || PORTAL + '/portal/#/home';
}
