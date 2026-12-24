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
/** where you sign in for it. What is public about Sport needs no sign-in */
export const USC = 'https://usc.kuleuven.cloud';
/** sites that show everyone the same: asked without your cookies */
const PUBLIC = [ALMA, SPORT];

const C = String.raw`courses\/_\d+_\d+`, ID = String.raw`_\d+_\d+`;
/** KU Loket, by service: [what may be read, what may be changed, what that changes]. Read are the sets of a service: a function there may
    change something although it is a GET (SubmitISP hands in your ISP), so those that only look something up are named one by one. */
const SETS = String.raw`\w+Set`;
const SAP = {
  ZC_ISP_ST_OPO_SRV: [SETS, 'ComRemarkSet', 'bericht over je ISP'],
  ZC_IER_SRV: [SETS, 'EvaluationSet', 'examenmoment'],
  ZC_ES_SVD_HOME_SRV: ['StudySet'], ZC_ES_SVD_AW_SRV: ['StudySet'], ZL_RE_LOK_FICHE_SRV: ['roomSet'],
  ZC_EP_SCHEDULE_SRV: ['Users|Events|EventLocations|EventTeachers|Programs|AcademicCals|Pdf'],
  ZC_ST_ATTESTEN_SRV: ['AttestationRequestSet', 'AttestationRequestSet', 'attest aanvragen'],
  ZC_MI_LOOPBAAN_SRV: [SETS],
  ZC_HERINSCHRIJVING_SRV: [SETS + '|isEducatiefGraduaat|getPhaseAmount|getPeriodType|getBlockActiveFeecat|getSwitchOpenSearch', SETS, 'herinschrijving'],
  ZC_ST_VRIJ_AANVRAAG_SRV: [SETS, SETS, 'vrijstelling aanvragen'],
  ZC_CI_UPLOAD_SRV: [SETS + '|thesises|attachments|supervisors|coSupervisors|evaluators|files', SETS + '|thesises|attachments|supervisors|coSupervisors|evaluators|files', 'masterproef'],
  ZA_ALG_PERS_SRCH_SRV: ['PersoonSet'],
  ZF_STUDIEFINANCIERING_SRV: [SETS + '|controleCampus|checkToelageStudent|controleRekening|controleTelnr|ophalenInfo|checkTussenkomsten|controleBijlagen', SETS, 'aanvraag bij Stuvo'],
  ZC_STATUUT_SRV: [SETS + '|ReadApplicationSettings|CheckChangeStatuteApplication|CheckAutorisatie|LopendeStatuutAanvragen', SETS, 'statuut aanvragen'],
  ZC_FAC_INZ_SRV: [SETS + '|GeattesteerdeFaciliteiten|InzetbareMomenten|NietInzetbareMomenten|InzetbareBoekingen', SETS, 'faciliteit inzetten'],
  ZC_MOBIB_SRV: [SETS],
  ZC_MI_ADRES_SRV: [SETS, SETS, 'je gegevens'],
  ZA_ADDRESS_SRV: [SETS + '|hasDataCollection|hasRegions|validate[A-Z][a-z]+'],
  ZC_MY_FIN_SRV: [SETS, SETS + '|RegistreerDerdeBetaler', 'je financiële gegevens'],
  ZC_INSCH_STUDENT_SRV: [SETS, 'PrivacySet', 'je privacykeuzes'],
  ZC_EP_ICAL_SRV: ['StudentSet', 'StudentSet', 'agenda koppelen'],
  ZL_RE_LOK_BEZ_SRV: [SETS, SETS, 'lokaal aanvragen'],
  ZL_PM_MELDING_SRV: ['prefBuildings|notifs|attachments|contactPersons|funcLocations|spaces|configs|messages', 'notifs|attachments|contactPersons', 'defect melden'],
  ZL_VGM_STUDENT_SRV: ['types|diplomas|documents|pdfs', 'documents', 'medisch attest'],
  ZL_BIG_ETIKET_SI_SRV: ['products|nodes|subNodes|productDatas|labels|labelUnits|hPhrases|pPhrases|dangerSymbols|definitions|productPdfs|synonyms|labelPdfs|product_Hphrases|product_Pphrases|product_DangerSymbols', 'link_Phrases', 'etiket'],
  ZC_EO_STUDEVAL_SRV: ['QuestionnaireMasters|Courses|Formats|Teachers|QuestionnaireDetails|QuestionsFixed|AnswerOptions|QuestionsVariable|Activities|Answers|VariableTexts|AnswerContents', 'Answers|AnswerContents|QuestionnaireMasters|QuestionnaireDetails', 'bevraging invullen'],
  ZC_TIJDSCHRIJVEN_SRV: [SETS, SETS, 'StudyTracker'],
};
const ODATA = String.raw`^/sap/opu/odata/sap/`;
/** what several changes at once may hold: series and courses of your own ISP, and nothing else */
const ISP = (body) => { const l = String(body || '').match(/^(GET|HEAD|POST|PUT|PATCH|MERGE|DELETE) .*$/gm) || []; return !!l.length && l.every((x) => /^((PUT|MERGE) (rkEventSet\(eventId='\d+',moduleId='\d+'\)|IndividualStudyProgrammeSet\([^)/?]+\))|POST IndividualStudyProgrammeSet)(\?[\w=&-]*)? HTTP\/1\.1\s*$/.test(x)); };
/** [method, site, path, what it changes, query, body]. Reading is wide where a site only shows your own data; writing is one line per action. */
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
  ['POST', ULTRA, new RegExp(`^/learn/api/v1/${C}/contents$`), 'discussie starten', null, (b) => /"contentHandler":"resource\/x-bb-forumlink"/.test(b || '')],
  ['PUT', ULTRA, new RegExp(`^/learn/api/public/v2/${C}/groups/${ID}/users/${ID}$`), 'groep kiezen'],
  ['POST', ULTRA, new RegExp(`^/learn/api/v1/${C}/conversations(/${ID}/messages)?$`), 'bericht'],
  ['PUT', ULTRA, new RegExp(`^/learn/api/v1/${C}/announcements/${ID}/status$`), 'gelezen'],
  ['POST', ULTRA, /^\/learn\/api\/v1\/files$/, 'bestand bij een opdracht'],
  ['POST', ULTRA, new RegExp(`^/learn/api/v1/${C}/gradebook/columns/${ID}/attempts$`), 'opdracht'],
  ['PATCH', ULTRA, new RegExp(`^/learn/api/v1/${C}/gradebook/attempts/${ID}$`), 'opdracht indienen'],
  ['POST', ULTRA, /^\/learn\/api\/public\/v1\/calendars\/items$/, 'agenda'],
  ['PATCH', ULTRA, /^\/learn\/api\/public\/v1\/calendars\/items\/Personal\/[\w.-]+$/, 'agenda'],
  ['DELETE', ULTRA, /^\/learn\/api\/public\/v1\/calendars\/items\/Personal\/[\w.-]+$/, 'agenda'],
  // KU Loket: a change goes out as a POST that says itself which kind it is, as KU Loket's own screens do
  ...Object.entries(SAP).flatMap(([k, [get, put, what]]) => [
    ['GET', LOKET, new RegExp(`${ODATA}${k}/(${get})(\\(|$|/)`)],
    ...(put ? [['HEAD', LOKET, new RegExp(`${ODATA}${k}/$`)], ['POST', LOKET, new RegExp(`${ODATA}${k}/(${put})(\\([^/]*\\))?(/\\w+)?$`), what]] : []),
  ]),
  ['POST', LOKET, new RegExp(ODATA + String.raw`ZC_ISP_ST_OPO_SRV/\$batch$`), 'ISP', null, ISP],
  ['GET', LOKET, new RegExp(ODATA + 'ZC_ISP_ST_OPO_SRV/SubmitISP$'), 'ISP indienen'],
  ['HEAD', LOKET, new RegExp(ODATA + '(ZC_FAC_INZ_SRV|ZC_MOBIB_SRV)/$')],
  ['GET', LOKET, new RegExp(ODATA + 'ZC_FAC_INZ_SRV/AnnuleerFaciliteitInzetAanvraag$'), 'faciliteit annuleren'],
  ['GET', LOKET, new RegExp(ODATA + 'ZC_MOBIB_SRV/RegistreerMobibnummer$'), 'MOBIB'],
  ['GET', LOKET, new RegExp(ODATA + 'ZF_STUDIEFINANCIERING_SRV/(verwijderAanvraag|versturenMail)$'), 'aanvraag bij Stuvo'],
  ['GET', LOKET, new RegExp(ODATA + 'ZC_CI_UPLOAD_SRV/CreateZip$'), 'masterproef'],
  ['GET', LOKET, /^\/sap\/bc\/ui2\/start_up$/],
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
  // your own part of Sport: the service worker puts your key on these
  ['GET', SPORT, /^\/(participations|subscribers)$/],
  ['POST', SPORT, /^\/participations$/, 'inschrijven voor een sportsessie'],
  ['DELETE', SPORT, /^\/participations\/\d+$/, 'uitschrijven voor een sportsessie'],
  // KU Leuven Print has everything on one address, so what is asked there decides
  ['GET', PRINT, /^\/app$/, '', /^\?service=page\/User(Summary|ReleaseJobs|PrintLogs|Transactions|Transfer|TopUpCards)$/],
  ['GET', PRINT, /^\/app$/, '', /^\?service=action\/1\/UserWebPrint\/0\/\$ActionLink$/],
  ['GET', PRINT, /^\/app$/, 'uit de wachtrij', /^\?service=[^&]*ReleaseStationJobs\.cancel(&sp=\w+)+$/],
  ['GET', PRINT, /^\/rpc\/web-print\/job-status\/[\w-]+\.json$/],
  ['POST', PRINT, /^\/app$/, 'printen of saldo'],
  ['POST', PRINT, /^\/upload\/[\w-]+$/, 'printen'],
];
const unq = (q) => { try { return decodeURIComponent(q); } catch { return q; } };
const rule = (method, url) => { let u; try { u = new URL(url); } catch { return null; } return RULES.find((r) => r[0] === method && r[1] === u.origin && r[2].test(u.pathname) && (!r[4] || r[4].test(unq(u.search)))) || null; };
export const allowed = (method, url) => !!rule(method, url);
/** asks something that is yours at KU Leuven Sport */
export const keyed = (url) => url.startsWith(SPORT) && /^\/(participations|subscribers)(\/|$)/.test(new URL(url).pathname);
/** what an action changes on the account, or '' when it only reads */
export const changes = (method, url) => (rule(method, url) || [])[3] || '';

export class NetError extends Error { constructor(m, x) { super(m); this.name = 'NetError'; Object.assign(this, x); } }

/** a page that changes nothing and needs you to be signed in, to find out why something else failed */
const CALM = { [PORTAL]: PORTAL + '/portal/api/user', [BIZZ]: BIZZ + '/learningUnits/unenroll', [SEARCH]: SEARCH + '/', [KURT]: KURT + '/api/information', [LOKET]: LOKET + '/sap/bc/ui2/start_up' };
/** KU Loket puts its remarks on what you chose in headers of the answer */
const said = (h) => Object.fromEntries([...h].filter(([k]) => /^(validation|sequentiality|sap-message)/.test(k)));
/** the request itself, used on the page for its own site and in the service worker for the others */
export async function direct({ url, method = 'GET', headers, body, limit = 3e4 }) {
  if (!allowed(method, url)) return { status: 0, err: 'niet op de lijst' };
  const [, , , change, , fits] = rule(method, url);
  if (fits && !fits(body)) return { status: 0, err: 'niet op de lijst' };
  if (__READONLY__ && change) return { status: 0, err: 'alleen lezen' };
  const at = new URL(url).origin, stop = new AbortController(), t = setTimeout(() => stop.abort(), limit);
  try {
    const r = await fetch(url, { method, headers, body, credentials: PUBLIC.includes(at) ? 'omit' : 'include', signal: stop.signal, cache: 'no-store', redirect: at === PRINT ? 'manual' : 'follow' });
    // without a session Print sends you on to an address that signs you out everywhere: never go there
    if (r.type === 'opaqueredirect') return { status: 401 };
    return { status: r.status, url: r.url, type: r.headers.get('content-type') || '', text: r.status === 204 || method === 'HEAD' ? '' : await r.text(), ...(method === 'HEAD' ? { token: r.headers.get('x-csrf-token') || '' } : {}), ...(at === LOKET ? { said: said(r.headers) } : {}) };
  } catch (e) {
    // without a session a site sends you to the sign-in page of KU Leuven. A script can't follow there and only hears that it failed
    const again = stop.signal.aborted || PUBLIC.includes(at) ? '' : method === 'GET' && !change ? url : CALM[at];
    const r = again && await fetch(again, { credentials: 'include', redirect: 'manual', cache: 'no-store' }).catch(() => null);
    return r && r.type === 'opaqueredirect' ? { status: 401 } : { status: 0, err: String((e && e.message) || e) };
  } finally { clearTimeout(t); }
}

/** sends a file to the site you are on, and tells how much of it is there (0 to 1). There is no time limit, so a big file may take its time */
export function sendFile(url, form, headers, tell = () => {}) {
  if (!allowed('POST', url) || new URL(url).origin !== location.origin) return Promise.reject(new NetError('niet op de lijst'));
  if (__READONLY__) return Promise.reject(new NetError('alleen lezen', { nl: 'In deze testversie wordt niets bewaard of verstuurd.' }));
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest(); x.open('POST', url); Object.entries({ Accept: 'application/json', ...headers }).forEach(([k, v]) => x.setRequestHeader(k, v));
    x.upload.onprogress = (e) => { if (e.lengthComputable && e.total) tell(e.loaded / e.total); };
    x.onerror = () => no(new NetError('geen verbinding', { status: 0 })); x.onabort = x.onerror;
    x.onload = () => { let j = null; try { j = JSON.parse(x.responseText); } catch { /* not what we expect */ } if (x.status >= 200 && x.status < 300 && j) ok(j); else no(new NetError((j && j.message) || 'HTTP ' + x.status, { status: x.status, auth: x.status === 401 })); };
    x.send(form);
  });
}

export const site = (u) => ({ [PORTAL]: 'portal', [ULTRA]: 'ultra', [LOKET]: 'loket', [VALVAS]: 'valvas', [BIZZ]: 'inschrijven', [JOURNEY]: 'inschrijven', [SEARCH]: 'zoeken', [KURT]: 'kurt', [PRINT]: 'print', [ALMA]: 'alma', [SPORT]: 'sport' })[new URL(u).origin] || '';
/** who you are at KU Leuven Sport, or that you have to sign in there. A core from before 0.22.0 doesn't know the question */
export async function sportMe() {
  const r = await chrome.runtime.sendMessage({ op: 'sportme' }).catch(() => null);
  if (!r || r.id === undefined) throw new NetError('oude kern', { at: 'sport', old: true });
  if (!r.id) throw new NetError('aanmelden nodig', { auth: true, status: 401, at: 'sport' });
  return r.id;
}
const heard = new Set();
/** called with (site, 'ok' | 'auth' | 'fail') after every request */
export const onNet = (f) => { heard.add(f); return () => heard.delete(f); };

export async function ask(url, { method = 'GET', headers, json, form, raw, as = 'json' } = {}) {
  const h = { Accept: as === 'json' ? 'application/json' : 'text/html,*/*', ...headers };
  let body = raw;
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
    let why = '', code = ''; try { const j = JSON.parse(r.text); code = String((j && j.code) || ''); why = (typeof j.message === 'string' && j.message) || (j.error && ((j.error.message || {}).value || j.error.message)) || ''; } catch { /* no reason given */ }
    throw new NetError(r.err || why || 'HTTP ' + r.status, { status: r.status, at, nl: r.gone && /invalidated/i.test(r.err) ? 'De extensie is net bijgewerkt. Herlaad deze pagina.' : r.err === 'alleen lezen' ? 'In deze testversie wordt niets bewaard of verstuurd.' : undefined, why, code, text: at === 'loket' ? r.text : undefined });
  }
  tell('ok');
  if (as === 'token') return r.token || '';
  if (as === 'all') return r;
  if (as !== 'json') return r.text;
  if (!r.text) return null;
  try { return JSON.parse(r.text); } catch { throw new NetError('onverwacht antwoord', { status: r.status, at }); }
}

/** a small question to KU Loket that just says no when you are not signed in. Every other address there answers with the sign-in page and
    leaves a cookie behind each time; after twenty of those KU Loket refuses everything with "Bad Request" (seen on 23/12/2026) */
export const LOKET_IN = LOKET + '/sap/bc/ui2/start_up?so=zr_0442&action=display&sap-language=NL';

/** where the portal signs you in, and sends you back to itself. The portal's own address won't do: it answers with a page that is a form for
    KU Leuven, and that is the address where our screens take over, so the form never went out */
export const ENTER = PORTAL + '/portal/Shibboleth.sso/Login?target=' + encodeURIComponent(PORTAL + '/portal/');

/** the page of a service that signs you in without a question, as long as you are signed in at KU Leuven itself. For KU Loket that is its own
    start page: when signing in fails, its data services (/odata/) make Chrome ask for a name and a password, which nobody has there */
export const DOOR = { loket: LOKET + '/sap/bc/ui2/flp/index.html?sap-client=200&sap-language=NL', zoeken: SEARCH + '/', valvas: VALVAS + '/student/messages', inschrijven: BIZZ + '/learningUnits/unenroll', kurt: KURT + '/login?returnUrl=%2F', print: PRINT + '/', sport: USC + '/' };

/** at most n at the same time */
export function pool(n) {
  let busy = 0; const wait = [];
  const next = () => { if (busy >= n || !wait.length) return; busy++; const [f, ok, no] = wait.shift(); f().then(ok, no).finally(() => { busy--; next(); }); };
  return (f) => new Promise((ok, no) => { wait.push([f, ok, no]); next(); });
}
