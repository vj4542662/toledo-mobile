/* Where everything lives, what may be asked there, and one way to ask it.
   A page reads its own site directly. Every other site goes through the service worker, which checks the same list again. */
export const PORTAL = 'https://toledo.kuleuven.be';
export const ULTRA = 'https://ultra.edu.kuleuven.cloud';
export const LOKET = 'https://webwsp.aps.kuleuven.be';
export const JOURNEY = 'https://icts-p-toledo-journey.cloud.icts.kuleuven.be';
export const BIZZ = 'https://icts-p-toledo-bizz-ui.cloud.icts.kuleuven.be';
export const VALVAS = 'https://icts-p-toledo-valvas.cloud.icts.kuleuven.be';
export const SEARCH = 'https://icts-p-toledo-bbsearch.cloud.icts.kuleuven.be';
export const KALTURA = 'https://kaltura-kaf.edu.kuleuven.cloud';
export const MEDIA = 'https://cfvod.kaltura.com';
/** the course descriptions, open to everyone */
export const GUIDE = 'https://onderwijsaanbod.kuleuven.be';
export const KURT = 'https://kurt3.ghum.kuleuven.be';
export const PRINT = 'https://print.kuleuven.be';
export const ALMA = 'https://www.alma.be';
export const SPORT = 'https://backbone-web-api.production.leuven.delcom.nl';
/** sites that show everyone the same: asked without your cookies */
const PUBLIC = [ALMA, SPORT];

const C = String.raw`courses\/_\d+_\d+`, ID = String.raw`_\d+_\d+`;
const SAP = 'ZC_EP_SCHEDULE_SRV/Events|ZC_IER_SRV/EvaluationSet|ZC_ES_SVD_HOME_SRV/StudySet|ZC_ES_SVD_AW_SRV/StudySet|ZC_ISP_ST_OPO_SRV/(RegistrationSet|IndividualStudyProgrammeSet|[A-Za-z]*(Module|Rk|Series)[A-Za-z]*Set)|ZL_RE_LOK_FICHE_SRV/roomSet|ZC_ST_ATTESTEN_SRV/AttestationRequestSet'.replace(/\//g, '\\/');
/** [method, site, path, what it changes, query]. Reading is wide where a site only shows your own data; writing is one line per action. */
const RULES = [
  ['GET', PORTAL, /^\/portal\/api\/(user|enrollments|events|links|info|activities|emails\/unread|enrollments\/[\w-]+\/nl)$/],
  ['PATCH', PORTAL, /^\/portal\/api\/batch\/events$/, 'updates gelezen'],
  ['PATCH', PORTAL, /^\/portal\/api\/enrollments\/[\w-]+$/, 'favoriet of kleur'],
  ['GET', ULTRA, /^\/learn\/api\/(v1|public\/v[1-3])\//],
  ['GET', ULTRA, /^\/ultra\/(course|stream)$/],
  ['GET', ULTRA, /^\/bbcswebdav\//],
  ['PATCH', ULTRA, new RegExp(`^/learn/api/public/v1/${C}/contents/${ID}/users/${ID}/reviewStatus$`), 'afgewerkt'],
  ['POST', ULTRA, new RegExp(`^/learn/api/v1/${C}/discussionboards/default/forums/${ID}/messages(/${ID}/replies)?$`), 'discussie'],
  ['PATCH', ULTRA, new RegExp(`^/learn/api/v1/${C}/discussionboards/default/forums/${ID}/messages/${ID}/states$`), 'discussie gelezen'],
  ['POST', ULTRA, new RegExp(`^/learn/api/v1/${C}/conversations(/${ID}/messages)?$`), 'bericht'],
  ['PUT', ULTRA, new RegExp(`^/learn/api/v1/${C}/announcements/${ID}/status$`), 'gelezen'],
  ['POST', ULTRA, /^\/learn\/api\/public\/v1\/calendars\/items$/, 'agenda'],
  ['PATCH', ULTRA, /^\/learn\/api\/public\/v1\/calendars\/items\/Personal\/[\w.-]+$/, 'agenda'],
  ['DELETE', ULTRA, /^\/learn\/api\/public\/v1\/calendars\/items\/Personal\/[\w.-]+$/, 'agenda'],
  // KU Loket is read here, and it can mail you an attest. Changing the ISP or an exam moment happens in KU Loket's own screen.
  ['HEAD', LOKET, /^\/sap\/opu\/odata\/sap\/ZC_ST_ATTESTEN_SRV\/$/],
  ['POST', LOKET, /^\/sap\/opu\/odata\/sap\/ZC_ST_ATTESTEN_SRV\/AttestationRequestSet\('[\w%~.-]+'\)$/, 'attest aanvragen'],
  ['GET', LOKET, new RegExp(`^\\/sap\\/opu\\/odata\\/sap\\/(${SAP})(\\(|$|\\/)`)],
  ['GET', LOKET, /^\/sap\/bc\/ui2\/start_up$/],
  ['GET', LOKET, /^\/sap\/opu\/odata\/sap\/ZC_MI_ADRES_SRV\/StudentFotoSet\('0'\)\/\$value$/],
  ['GET', GUIDE, /^\/\d{4}\/syllabi\/[ne]\/[A-Z0-9]{5,8}[NE]\.htm$/],
  ['GET', VALVAS, /^\/student\/messages(\/\d+)?$/],
  ['GET', BIZZ, /^\/learningUnits\/(enroll|unenroll)$/],
  ['GET', JOURNEY, /^\/learningUnits\/(enroll|unenroll)$/],
  ['POST', BIZZ, /^\/learningUnits\/(enroll|unenroll)$/, 'in- of uitschrijven'],
  ['POST', SEARCH, /^\/index\/_search$/],
  ['GET', KALTURA, /^\/browseandembed\/index\/media-redirect\/entryid\/[01]_\w+\//],
  ['GET', KURT, /^\/api\/(information|tiles|resourcetypes|parameters|zoneavailabilities|resourceavailabilities|resourcetypeavailabilities|reservations|(locations|occupancies|resources)\/\d+|(reservations|participants)\/[^/]+)$/],
  ['POST', KURT, /^\/api\/reservations\/$/, 'reserveren'],
  ['PUT', KURT, /^\/api\/reservations\/$/, 'reservatie aanpassen'],
  ['DELETE', KURT, /^\/api\/reservations\/[^/]+\/$/, 'reservatie verwijderen'],
  ['POST', KURT, /^\/api\/validations\/$/, 'in- of uitchecken'],
  ['GET', ALMA, /^\/nl\/restaurants(\/[a-z0-9-]+)?$/],
  ['GET', SPORT, /^\/(bookings(\/schedule-bookings)?|public\/tags|tags\/query\/availableActivityTagsAndProductIds|products(\/bookable-slots)?)$/],
  // KU Leuven Print has everything on one address, so what is asked there decides
  ['GET', PRINT, /^\/app$/, '', /^\?service=page\/User(Summary|ReleaseJobs|PrintLogs|Transactions|Transfer|TopUpCards)$/],
  ['GET', PRINT, /^\/app$/, '', /^\?service=action\/1\/UserWebPrint\/0\/\$ActionLink$/],
  ['GET', PRINT, /^\/app$/, 'uit de wachtrij', /^\?service=[^&]*ReleaseStationJobs\.cancel(&sp=\w+)+$/],
  ['GET', PRINT, /^\/rpc\/web-print\/job-status\/[\w-]+\.json$/],
  ['POST', PRINT, /^\/app$/, 'printen of saldo'],
  ['POST', PRINT, /^\/upload\/[\w-]+$/, 'printen'],
];
const unq = (q) => { try { return decodeURIComponent(q); } catch { return q; } };
const rule = (method, url) => { let u; try { u = new URL(url); } catch { return null; } return /submit/i.test(u.pathname) ? null : RULES.find((r) => r[0] === method && r[1] === u.origin && r[2].test(u.pathname) && (!r[4] || r[4].test(unq(u.search)))) || null; };
export const allowed = (method, url) => !!rule(method, url);
/** what an action changes on the account, or '' when it only reads */
export const changes = (method, url) => (rule(method, url) || [])[3] || '';

export class NetError extends Error { constructor(m, x) { super(m); this.name = 'NetError'; Object.assign(this, x); } }

/** a page that changes nothing and needs you to be signed in, to find out why something else failed */
const CALM = { [PORTAL]: PORTAL + '/portal/api/user', [BIZZ]: BIZZ + '/learningUnits/unenroll', [SEARCH]: SEARCH + '/', [KURT]: KURT + '/api/information' };
/** the request itself, used on the page for its own site and in the service worker for the others */
export async function direct({ url, method = 'GET', headers, body, limit = 3e4 }) {
  if (!allowed(method, url)) return { status: 0, err: 'niet op de lijst' };
  if (__READONLY__ && changes(method, url)) return { status: 0, err: 'alleen lezen' };
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), limit);
  try {
    const r = await fetch(url, { method, headers, body, credentials: PUBLIC.includes(new URL(url).origin) ? 'omit' : 'include', signal: stop.signal, cache: 'no-store', redirect: new URL(url).origin === PRINT ? 'manual' : 'follow' });
    // without a session Print sends you on to an address that signs you out everywhere: never go there
    if (r.type === 'opaqueredirect') return { status: 401 };
    return { status: r.status, url: r.url, type: r.headers.get('content-type') || '', text: r.status === 204 || method === 'HEAD' ? '' : await r.text(), ...(method === 'HEAD' ? { token: r.headers.get('x-csrf-token') || '' } : {}) };
  } catch (e) {
    // without a session a site sends you to the sign-in page of KU Leuven. A script can't follow there and only hears that it failed
    const again = stop.signal.aborted || PUBLIC.includes(new URL(url).origin) ? '' : method === 'GET' ? url : CALM[new URL(url).origin];
    const r = again && await fetch(again, { credentials: 'include', redirect: 'manual', cache: 'no-store' }).catch(() => null);
    return r && r.type === 'opaqueredirect' ? { status: 401 } : { status: 0, err: String((e && e.message) || e) };
  } finally { clearTimeout(t); }
}

export const site = (u) => ({ [PORTAL]: 'portal', [ULTRA]: 'ultra', [LOKET]: 'loket', [VALVAS]: 'valvas', [BIZZ]: 'inschrijven', [JOURNEY]: 'inschrijven', [SEARCH]: 'zoeken', [KURT]: 'kurt', [PRINT]: 'print', [ALMA]: 'alma', [SPORT]: 'sport' })[new URL(u).origin] || '';
const heard = new Set();
/** called with (site, 'ok' | 'auth' | 'fail') after every request */
export const onNet = (f) => { heard.add(f); return () => heard.delete(f); };

export async function ask(url, { method = 'GET', headers, json, form, as = 'json' } = {}) {
  const h = { Accept: as === 'json' ? 'application/json' : 'text/html,*/*', ...headers };
  let body;
  if (json !== undefined) { body = JSON.stringify(json); h['Content-Type'] = 'application/json'; }
  if (form) { body = new URLSearchParams(form).toString(); h['Content-Type'] = 'application/x-www-form-urlencoded'; }
  const q = { url, method, headers: h, body };
  let r;
  if (new URL(url).origin === location.origin) r = await direct(q);
  else {
    try { r = await chrome.runtime.sendMessage({ op: 'net', ...q }); } catch (e) { r = { status: 0, err: String((e && e.message) || e), gone: true }; }
    if (!r) r = { status: 0, err: 'geen antwoord' };
  }
  const at = site(url), tell = (s) => heard.forEach((f) => f(at, s));
  const html = /text\/html/.test(r.type || ''), away = r.url && new URL(r.url).origin !== new URL(url).origin && !/files\.blackboard\.com$|bizz-ui/.test(new URL(r.url).host);
  if (r.status === 401 || away || (as === 'json' && html && r.status < 400 && r.status !== 204)) { tell('auth'); throw new NetError('aanmelden nodig', { auth: true, status: r.status, at }); }
  if (r.status < 200 || r.status >= 300) {
    tell('fail');
    let why = ''; try { why = JSON.parse(r.text).message || ''; } catch { /* no reason given */ }
    throw new NetError(r.err || why || 'HTTP ' + r.status, { status: r.status, at, nl: r.gone && /invalidated/i.test(r.err) ? 'De extensie is net bijgewerkt. Herlaad deze pagina.' : r.err === 'alleen lezen' ? 'In deze testversie wordt niets bewaard of verstuurd.' : undefined });
  }
  tell('ok');
  if (as === 'token') return r.token || '';
  if (as !== 'json') return r.text;
  if (!r.text) return null;
  try { return JSON.parse(r.text); } catch { throw new NetError('onverwacht antwoord', { status: r.status, at }); }
}

/** a small question to KU Loket that just says no when you are not signed in. Every other address there answers with the sign-in page and
    leaves a cookie behind each time; after twenty of those KU Loket refuses everything with "Bad Request" (seen on 23/12/2026) */
export const LOKET_IN = LOKET + '/sap/bc/ui2/start_up?so=zr_0442&action=display&sap-language=NL';

/** the page of a service that signs you in without a question, as long as you are signed in at KU Leuven itself */
export const DOOR = { loket: LOKET + '/sap/opu/odata/sap/ZC_ISP_ST_OPO_SRV/$metadata?sap-client=200', zoeken: SEARCH + '/', valvas: VALVAS + '/student/messages', inschrijven: BIZZ + '/learningUnits/unenroll', kurt: KURT + '/login?returnUrl=%2F', print: PRINT + '/' };

/** at most n at the same time */
export function pool(n) {
  let busy = 0; const wait = [];
  const next = () => { if (busy >= n || !wait.length) return; busy++; const [f, ok, no] = wait.shift(); f().then(ok, no).finally(() => { busy--; next(); }); };
  return (f) => new Promise((ok, no) => { wait.push([f, ok, no]); next(); });
}
