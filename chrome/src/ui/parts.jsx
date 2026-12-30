/* Pieces that several pages share. */
import { render } from 'preact';
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { openFile } from '../data/file.js';
import { clean } from './clean.js';
import { Cover } from './cover.jsx';
import { Btn, Dot, Empty, I, IconBtn, KindIcon, Note, Tag, extKind } from './kit.jsx';
import { Seen, Thumb } from './thumb.jsx';
import { api, H, mutate, prefs, S, savePref, toast, useKept, useS } from './store.js';
import { ago, clamp, cvars, cx, DAY, dayDiff, dayNum, dLong, durWords, filmName, fsize, hm, isMac, left, monthS, now, plural, recorded, relDay } from './util.js';

/** renders again now and then, so "over 12 min" stays right */
export function useTick(ms = 3e4) { const [, t] = useReducer((n) => n + 1, 0); useEffect(() => { const i = setInterval(t, ms); return () => clearInterval(i); }, [ms]); }

export function Page({ title, sub, acts, children, id, class: c, narrow }) {
  const el = useRef(null);
  useLayoutEffect(() => { if (el.current) el.current.scrollTop = keep.get(id || S.path) || 0; }, [id]);
  return (
    <div class="page" ref={el} onScroll={(e) => keep.set(id || S.path, e.currentTarget.scrollTop)}>
      <div class={cx('in', narrow && 'narrow', c)}>
        {title ? <header class="ph"><div class="t"><h1>{title}</h1>{sub ? <p>{sub}</p> : null}</div>{acts ? <div class="acts">{acts}</div> : null}</header> : null}
        {children}
      </div>
    </div>
  );
}
const keep = new Map();

export const Sec = ({ title, more, href, onMore, children, class: c }) => (
  <section class={c}><div class="sec"><h2>{title}</h2>{more ? (href ? <a class="more" href={href}>{more}</a> : <button type="button" class="more" onClick={onMore}>{more}</button>) : null}</div>{children}</section>
);

/* ---- when something does not load: what is wrong and what you can do */
const WHO = { portal: 'Toledo', ultra: 'Toledo', loket: 'KU Loket', valvas: 'Ad Valvas', zoeken: 'De zoekfunctie van Toledo', inschrijven: 'De inschrijflijst van Toledo', kurt: 'KURT', print: 'KU Leuven Print', sport: 'KU Leuven Sport' };
/** another service that wants you to sign in again: its page, or '' when it is Toledo itself */
const doorOf = (e) => (e && e.auth && api.door && api.door(e.at)) || '';
/** the page to sign in on in a tab, for when signing in from here was tried and didn't help */
const tabOf = (e) => (api.oneIn && !api.oneIn(e && e.at) ? doorOf(e) : '');
/** what is wrong. fix: the buttons of Fix are next to it */
export const why = (e, fix) => (e && e.nl) || (e && e.auth ? `${WHO[e.at] || 'Toledo'} vraagt dat je je opnieuw aanmeldt. ${(fix ? tabOf(e) : doorOf(e)) ? 'Doe dat in een nieuw tabblad en kom dan terug.' : 'Daarna kom je vanzelf terug op deze pagina.'}`
  : e && (e.status === 403 || e.status === 404) ? `${WHO[e.at] || 'Toledo'} geeft dit niet vrij voor jou.` : `${WHO[e && e.at] || 'Toledo'} antwoordt nu niet. Probeer het straks opnieuw.`);
/** the buttons that belong to it. Signed in over there in another tab? Then this page tries again as soon as you are back. */
export function Fix({ err, reload, small }) {
  const door = doorOf(err), tab = tabOf(err);
  useEffect(() => {
    if (!door || !reload) return undefined;
    const f = () => { if (document.visibilityState === 'visible') reload(); };
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f);
  }, [door, reload]);
  if (err && err.auth && !tab) return <Btn small={small} kind="pri" onClick={() => (api.signIn ? api.signIn(err.at) : location.reload())}>Aanmelden</Btn>;
  return <>{tab ? <Btn small={small} kind="pri" icon={I.ExternalLink} href={tab} newTab>Aanmelden</Btn> : null}{reload ? <Btn small={small} icon={I.RefreshCw} onClick={() => { if (tab) api.retry(err.at); reload(); }}>Opnieuw proberen</Btn> : null}</>;
}
export const Oops = ({ title, err, reload, icon = I.TriangleAlert }) => <Empty icon={icon} title={title} action={<div class="oops"><Fix err={err} reload={reload} /></div>}>{why(err, true)}</Empty>;
const LACK = { les: 'Je lessen', examen: 'Je examens', deadline: 'Je deadlines en eigen items' };
/** says when a part of the agenda is missing, or is an old copy because the service doesn't answer */
export function Lacks({ reload, what }) {
  const l = (useKept('lacks') || []).filter((x) => !what || what.includes(x.what)), none = l.filter((x) => !x.ts), old = l.filter((x) => x.ts && now() - x.ts > DAY / 2), s = none.length ? none : old;
  if (!s.length) return null;
  const n = s.map((x, i) => (i ? LACK[x.what].toLowerCase() : LACK[x.what])).join(' en ');
  return <Note tone="warn" icon={I.TriangleAlert} action={<Fix small err={s[0].err} reload={reload} />}><b>{none.length ? `${n} staan hier nu niet bij.` : `${n} zijn van ${relDay(s[0].ts)} om ${hm(s[0].ts)}.`}</b> {why(s[0].err, true)}</Note>;
}
/** says which courses are not in a list of all courses together, because they don't answer. what: "De berichten" */
export function Missing({ what, miss, reload }) {
  if (!miss || !miss.length) return null;
  const n = miss.map((m) => m.c.title), l = n.length > 3 ? [...n.slice(0, 2), `nog ${n.length - 2} andere`] : n, old = miss.filter((m) => m.old).length;
  return <Note tone="warn" icon={I.TriangleAlert} action={<Btn small icon={I.RefreshCw} onClick={reload}>Opnieuw proberen</Btn>}><b>{what} van {l.length > 1 ? `${l.slice(0, -1).join(', ')} en ${l[l.length - 1]}` : l[0]} laden nu niet.</b> {old === n.length ? 'Je ziet wat er de vorige keer stond.' : old ? 'Je ziet wat er de vorige keer stond, of ze ontbreken hier.' : 'Ze staan hier dus niet bij.'}</Note>;
}
export const failed = (e, t) => toast((e && e.nl) || t || 'Dat is niet gelukt. Probeer het nog eens.');

/* ---- text a teacher or a student wrote, cleaned. With "at" ({pk, id, files, videos}) the files, weblectures and buttons in it stand where they were put. */
export const isPic = (ext) => /^(png|jpe?g|gif|webp|svg|bmp)$/i.test(ext || '');
export const Film = ({ src, title }) => <iframe class="emb-v" src={src} title={title || 'Video'} loading="lazy" allow="autoplay *; fullscreen *; encrypted-media *; picture-in-picture *" />;
export const ToolCard = ({ t, s, url, icon: Ic = I.Puzzle, k = '#6a7f35' }) => <a class="fc" href={url} target="_blank" rel="noopener"><span class="fc-m"><span class="ki" style={{ '--k': k, width: 38, height: 38 }}><Ic size={20} /></span><span class="m"><b>{t}</b><small>{s}</small></span></span><I.ExternalLink size={17} class="fc-x" /></a>;
export const VideoCard = ({ v, href, title }) => <a class="fc fv" href={href}><span class="fc-m"><span class="thb"><Thumb v={v} w={320} /><i class="pl"><I.Play size={15} /></i><Seen v={v} /></span><span class="m"><b>{filmName(title)}</b><small>{['Weblecture', (recorded(title) || {}).room, secOf(v) ? durWords(secOf(v)) : ''].filter(Boolean).join(' · ')}</small></span></span><I.ChevronRight size={18} class="fc-x" /></a>;
/** a piece of web page a teacher put in a page. Blackboard serves it from a site of its own, so it can't reach your account, and it says how high it is. */
function Block({ url }) {
  const el = useRef(null);
  const [at, setAt] = useState(null), [h, setH] = useState(120); // low at first: a page never says that it is lower than its frame
  useEffect(() => { let on = true; const put = (u, own) => { if (on) setAt({ u, own }); }; openFile(url).then((r) => put(r.url, new URL(r.url).origin !== location.origin)).catch(() => put(url, false)); return () => { on = false; }; }, [url]);
  useEffect(() => { const f = (e) => { if (el.current && e.source === el.current.contentWindow && e.data && e.data.type === 'bb-auto-resize' && e.data.height > 0) setH(clamp(Math.ceil(e.data.height), 60, 12000)); }; window.addEventListener('message', f); return () => window.removeEventListener('message', f); }, []);
  useEffect(() => { if (!at) return undefined; const t = setTimeout(() => setH((v) => (v === 120 ? 480 : v)), 4000); return () => clearTimeout(t); }, [at]);
  return at ? <iframe ref={el} class="emb-h" src={at.u} title="Onderdeel van deze pagina" style={{ height: h }} sandbox={`allow-scripts allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox${at.own ? ' allow-same-origin' : ''}`} allow="fullscreen *; autoplay *; encrypted-media *" /> : <div class="emb-h wait" />;
}
/** the place of a file or a weblecture that sits inside a page, or '' */
export const partHref = (at, k, i) => (at && at.id && i >= 0 ? H(`/vak/${at.pk}/inhoud/${at.id}~${k}${i}`) : '');
const find = (l, f) => (l || []).findIndex(f);
function inside(n, at, put) {
  if (n.tagName === 'IFRAME') {
    const src = n.getAttribute('src') || '', yt = /youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/.exec(src);
    if (yt) return put(<Film src={`https://www.youtube-nocookie.com/embed/${yt[1]}`} title={n.title} />);
    if (/^https:\/\/(player\.vimeo\.com\/video\/|([\w-]+\.)*kaltura\.com\/|kaltura-kaf\.edu\.kuleuven\.cloud\/)/.test(src)) return put(<Film src={src} title={n.title} />);
    return /^https:\/\//.test(src) ? put(<ToolCard t={n.title || new URL(src).hostname} s="Opent in een nieuw tabblad" url={src} icon={I.Globe} k="#4a86a8" />) : null;
  }
  if (n.tagName !== 'A') return undefined;
  const e = api.embed(n, at); if (!e) return undefined;
  if (e.line) return document.createElement('hr');
  if (e.html) return put(<Block url={e.html} />);
  if (e.file) {
    if (e.file.inline && isPic(e.file.ext)) { const i = document.createElement('img'); i.src = e.file.url; i.alt = n.getAttribute('alt') || ''; i.loading = 'lazy'; return i; }
    return put(<FileCard f={e.file} href={partHref(at, 'f', find(at.files, (x) => x.file.url === e.file.url))} />);
  }
  if (e.video) { const h = e.video.yt ? '' : partHref(at, 'v', find(at.videos, (v) => v.id === e.video.id)); return put(h ? <VideoCard v={e.video} href={h} title={e.video.title || 'Weblecture'} /> : <Film src={e.video.src} title={e.video.title} />); }
  return put(e.tool ? <ToolCard t={e.tool.title} s="Opent in een nieuw tabblad" url={e.tool.url} /> : <ToolCard t="Ingebed onderdeel" s="Dit toont alleen de originele Toledo" url={api.original(at.pk)} />);
}
export function Html({ html, class: c, at }) {
  const el = useRef(null);
  useLayoutEffect(() => {
    const made = [], put = (v) => { const d = document.createElement('div'); d.className = 'emb'; render(v, d); made.push(d); return d; };
    if (el.current) el.current.replaceChildren(clean(html, { base: api.base, link: api.toOwn, same: api.isOwn, embed: at && api.embed ? (n) => inside(n, at, put) : undefined }));
    return () => made.forEach((d) => render(null, d));
  }, [html, at && at.id, at && at.files && at.files.length]);
  return <div class={cx('txt', c)} ref={el} />;
}
/** how long a weblecture is; Toledo does not say it, the player does once it was open */
export const secOf = (v) => (v && (v.sec || (prefs.get('secs') || {})[v.id])) || 0;
export function learnSec(v, sec) { const m = prefs.get('secs') || {}; if (!v || !sec || m[v.id] === Math.round(sec)) return; const k = Object.keys(m); if (k.length > 600) k.slice(0, 200).forEach((x) => delete m[x]); prefs.set('secs', { ...m, [v.id]: Math.round(sec) }); }
export function learnSecs(o) { const m = prefs.get('secs') || {}, n = { ...m }; let more = false; for (const k in o) if (n[k] !== Math.round(o[k])) { n[k] = Math.round(o[k]); more = true; } if (more) savePref('secs', n); }
/** where you stopped in a video, so you can go on from there: only worth keeping when it is somewhere in the middle */
export const posOf = (v, sec) => { const p = v ? (prefs.get('pos') || {})[v.id] || 0 : 0; return p > 60 && !(sec && p > sec - 45) ? p : 0; };
/** a moment in a recording you are on your way to */
export const jump = { id: '', t: 0 };
export function learnPos(v, t) { const m = prefs.get('pos') || {}, k = Object.keys(m); if (k.length > 300) k.slice(0, 100).forEach((x) => delete m[x]); prefs.set('pos', { ...m, [v.id]: Math.round(t) }); }
/** a recording that a teacher put on Toledo as a file plays and downloads like every other weblecture */
export const isFilm = (f) => !!f && /^(mp4|m4v|webm|mov)$/i.test(f.ext || ''), isSound = (f) => !!f && /^(mp3|m4a|wav|ogg|aac)$/i.test(f.ext || '');
export const filmOf = (f, title) => ({ id: 'f:' + String(f.url || '').split('?')[0].replace(/^https?:\/\/[^/]+/, '').slice(-90), title: title || f.name, file: f });
/** saves a file; says so when it did not work */
export async function save(f, dir) { if (api.demo) { toast('In dit voorbeeld wordt niets echt gedownload'); return true; } try { await api.download(f, dir); return true; } catch (e) { failed(e, 'Downloaden is niet gelukt. Probeer het nog eens.'); return false; } }

export const roomText = (r) => (r ? [r.code, r.name].filter(Boolean).join(', ') : '');
/** more rooms: an exam can be spread over several */
export const Room = ({ r, icon = true }) => (r && r.code ? (r.id ? <a class="room" href={H('/lokaal/' + r.id)} title="Waar is dit lokaal?" onClick={(e) => e.stopPropagation()}>{icon ? <I.MapPin size={14} /> : null}{roomText(r)}</a> : <span class="room">{icon ? <I.MapPin size={14} /> : null}{roomText(r)}</span>) : null);

/** a floating card next to what was clicked, kept inside the window */
export function Float({ at, onClose, children, width = 340 }) {
  const el = useRef(null);
  const [p, set] = useState(null);
  useLayoutEffect(() => {
    const h = el.current.offsetHeight, m = 12, w = Math.min(width, innerWidth - 2 * m);
    let x = at.right + 10; if (x + w > innerWidth - m) x = at.left - w - 10; if (x < m) x = clamp(at.left, m, innerWidth - w - m);
    set({ left: x, top: clamp(at.top - 8, m, Math.max(m, innerHeight - h - m)), width: w });
  }, [at]);
  useEffect(() => {
    const off = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !e.composedPath().includes(el.current)) onClose(); };
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', off, true);
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', off, true); };
  }, []);
  return <div class="float" ref={el} style={p || { visibility: 'hidden', left: 0, top: 0, width }} role="dialog">{children}</div>;
}

/** list on the left, reading on the right; the line between them can be dragged */
const NARROW = typeof matchMedia === 'function' ? matchMedia('(max-width:900px)') : null;
/** a narrow window, for example half a screen next to a document */
export function useNarrow() {
  const [n, set] = useState(!!NARROW && NARROW.matches);
  useEffect(() => { if (!NARROW) return undefined; const f = () => set(NARROW.matches); NARROW.addEventListener('change', f); return () => NARROW.removeEventListener('change', f); }, []);
  return n;
}
/** list on the left, reading on the right. In a narrow window one at a time: "sel" says that something is chosen, "back" is [address, label] of the list. */
export function Split({ list, children, id = 'split', width = 348, hide, sel, back }) {
  const st = useS();
  const nar = useNarrow();
  const w = clamp(st[id] || width, 260, 520);
  const drag = (e) => {
    e.preventDefault(); const x0 = e.clientX; const el = e.currentTarget.parentNode; let v = w;
    const mv = (m) => { v = clamp(w + m.clientX - x0, 260, 520); el.style.setProperty('--sw', v + 'px'); };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); savePref(id, v); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };
  if (nar && back) return <div class="split solo nar">{sel ? <div class="sp-r"><a class="sp-b" href={back[0]}><I.ChevronLeft size={17} />{back[1]}</a>{children}</div> : <div class="sp-l">{list}</div>}</div>;
  return <div class={cx('split', hide && 'solo')} style={{ '--sw': w + 'px' }}>{hide ? null : <div class="sp-l">{list}</div>}{hide ? null : <div class="sp-h" onPointerDown={drag} onDblClick={() => savePref(id, width)} title="Sleep om breder te maken" />}<div class="sp-r">{children}</div></div>;
}

/* ---- rows and tiles */
const UP = { announcement: 'Aankondiging', content: 'Nieuwe inhoud', gradebook: 'Resultaat', due: 'Deadline', advalvas: 'Ad Valvas', course: 'Vak', other: 'Melding' };
export const upKind = (k) => UP[k] || UP.other;
export const upHref = (u) => u.url || (u.kind === 'advalvas' ? H('/updates/' + u.id) : u.pk ? H(`/vak/${u.pk}/${u.kind === 'announcement' ? 'aankondigingen' + (u.aid ? '/' + u.aid : '') : u.kind === 'gradebook' ? 'cijfers' : 'inhoud' + (u.cid ? '/' + u.cid : '')}`) : H('/updates/' + u.id));
/** marks updates as read, on Toledo as well */
export function readAll(l) { const ids = (l || []).filter((u) => !u.read).map((u) => u.id), s = new Set(ids); if (!ids.length) return; mutate('updates', (v) => (v || []).map((x) => (s.has(x.id) ? { ...x, read: true } : x))); api.markRead(ids).catch(() => {}); }
export const readUpdate = (u) => readAll([u]);
/** what still counts as new in the numbers: not read, and from the last seven days */
export const isNew = (u) => !u.read && u.date > now() - 7 * DAY;
export const UpdateRow = ({ u }) => (
  <a class={cx('rw', !u.read && 'un')} href={upHref(u)} onClick={() => readUpdate(u)}>
    <KindIcon kind={u.kind} size={36} />
    <span class="m"><b>{u.title}</b><small>{u.color ? <Dot c={u.color} /> : null}{u.source}</small></span>
    <span class="e">{ago(u.date)}{u.read ? null : <i class="new" title="Nieuw" />}</span>
  </a>
);

export const DateBlock = ({ t, tone }) => <span class={cx('db', tone)}><b>{dayNum(t)}</b><small>{monthS(t)}</small></span>;
/** a deadline Toledo gives no page for opens with the results of its course */
export const dueHref = (d) => H(d.pk ? `/vak/${d.pk}/${d.cid ? 'inhoud/' + d.cid : d.what === 'event' ? 'kalender' : 'cijfers'}` : '/agenda');
export const dueWhat = (d) => ({ quiz: 'Test', event: 'Activiteit' })[d.what] || 'Opdracht';
export function DueRow({ d }) {
  const n = dayDiff(d.start, now());
  return (
    <a class={cx('rw', d.done && 'dim')} href={dueHref(d)}>
      <DateBlock t={d.start} tone={d.done ? '' : n <= 1 ? 'red' : n <= 3 ? 'orange' : ''} />
      <span class="m"><b>{d.title}</b><small><Dot c={d.color} />{d.course || d.sub || d.code}</small></span>
      <span class="e">{d.done ? <Tag tone="green" icon={I.Check}>Ingediend</Tag> : <span class={cx(n <= 1 && 'c-red', n > 1 && n <= 3 && 'c-orange')} title={`${dLong(d.start)}, ${hm(d.start)}`}>{n <= 1 ? `${relDay(d.start)} ${hm(d.start)}` : left(d.start)}</span>}</span>
    </a>
  );
}

export function CourseTile({ c, n }) {
  return (
    <a class="ct" href={H('/vak/' + c.pk)} style={cvars(c.color)}>
      <Cover code={c.code || c.title} color={c.color} />
      <span class="ct-b"><b>{c.title}</b><small>{[c.code, c.staff && c.staff[0] && c.staff[0].name].filter(Boolean).join(' · ')}</small></span>
      {n ? <em class="ct-n">{n} nieuw</em> : null}
    </a>
  );
}

/** a file as a card: open it, or save it */
export const FileCard = ({ f, title, href }) => (
  <div class="fc act">
    <a class="fc-m" href={href || f.url} {...(href ? {} : { target: '_blank', rel: 'noopener' })}><KindIcon kind={extKind(f.ext)} size={38} /><span class="m"><b>{title || f.name}</b><small>{[String(f.ext || '').toUpperCase(), fsize(f.size)].filter(Boolean).join(' · ')}</small></span></a>
    <IconBtn icon={I.Download} size={18} label="Downloaden" onClick={() => save(f)} />
  </div>
);
export const kindOf = (x) => (x.kind === 'file' && x.file ? extKind(x.file.ext) : x.kind);
export const kindWord = (x) => ({ folder: 'Map', module: 'Module', doc: 'Pagina', video: 'Weblecture', link: 'Website', quiz: 'Test', task: 'Opdracht', forum: 'Discussie', lti: 'Tool', file: x.file ? String(x.file.ext || '').toUpperCase() || 'Bestand' : 'Bestand' })[x.kind] || '';
export const itemMeta = (x) => (x.kind === 'video' ? [(recorded(x.title) || {}).room, secOf(x.video) ? durWords(secOf(x.video)) : x.video.yt ? 'Video' : 'Weblecture'].filter(Boolean).join(' · ') : x.kind === 'file' ? [String(x.file.ext || '').toUpperCase(), fsize(x.file.size)].filter(Boolean).join(' · ') : x.due ? `Tegen ${relDay(x.due)}` : (x.kind === 'folder' || x.kind === 'module') && x.kids ? (x.kids.length ? plural(x.kids.length, 'onderdeel', 'onderdelen') : 'Leeg') : kindWord(x));

/** your mail opens in the browser, or in the Outlook app when you chose that in Instellingen: there you stay signed in, while KU Leuven asks to sign in again on the web */
/** where the Outlook app comes from: the Mac App Store, or Microsoft's own page on Windows */
export const OUTLOOK = isMac ? 'https://apps.apple.com/app/microsoft-outlook/id985367838' : 'https://www.microsoft.com/microsoft-365/outlook/outlook-for-windows';
// without the app Chrome does nothing at all and says nothing. With it, Chrome asks first or the app comes to the front: either way this page loses the keyboard.
function noApp() {
  const stop = () => { clearTimeout(t); removeEventListener('blur', stop); };
  const t = setTimeout(() => { stop(); if (document.hasFocus()) toast('Opende er niets? Dan staat de Outlook-app niet op je computer.', { t: 'App ophalen', run: () => window.open(OUTLOOK, '_blank', 'noopener') }); }, 2500);
  addEventListener('blur', stop);
}
export const mailLink = () => (S.mail === 'app' ? { href: 'ms-outlook://emails', onClick: noApp } : { href: 'https://outlook.office.com/mail/', target: '_blank', rel: 'noopener' });
export const mailto = (list, subject) => { const to = list.map((p) => p.email).filter(Boolean), s = subject ? '&subject=' + encodeURIComponent(subject) : ''; return S.mail === 'app' ? `mailto:${to.map(encodeURIComponent).join(',')}${s.replace('&', '?')}` : `https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(to.join(';'))}${s}`; };
export const Source = ({ href, children }) => <p class="src">Bron: <a href={href} target="_blank" rel="noopener">{children || 'KU Leuven'}</a></p>;
