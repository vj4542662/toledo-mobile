/* The frame around every page: sidebar, top bar, app launcher, search, profile. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { APPS, FAVS, LOKET, appById, loketTo } from './apps.js';
import { Avatar, IconBtn, I, KindIcon, Logo, Mark, MenuItem, Pop, Tag, extKind } from './kit.jsx';
import { ispState } from './notices.js';
import { isNew, mailLink } from './parts.jsx';
import { api, go, H, mutate, peek, S, savePref, set, toast, useData, useKept, useS } from './store.js';
import { newer } from '../ext/version.js';
import { QUESTIONS } from './views/faq.jsx';
import { cvars, cx, fold, matches, modKey, words } from './util.js';

export const useCourses = () => useData('courses', () => api.courses(), 5 * 6e4);
/** one question to all your open courses together: ask(pk) gives rows with their pk. A course that does not answer keeps what it had, and is
    named in miss: [{c, old}], old when you still see what it had. It is only an error when you are signed out or when none of them answers. */
export function useAll(k, ask, ttl, kinds = ['vak']) {
  const { data: courses, err: no, reload: again } = useCourses(), open = useMemo(() => (courses || []).filter((c) => c.open && kinds.includes(c.kind)), [courses]);
  const { data, err, reload } = useData(open.length ? k : null, async () => {
    let bad = null, n = 0; const miss = [];
    const l = await Promise.all(open.map((c) => ask(c.pk).then((r) => { n++; if (api.old && api.old(`${k}:${c.pk}`)) miss.push({ pk: c.pk, old: true }); return r; }, (e) => {
      if (e.status === 403 || e.status === 404) { n++; return []; } // this course doesn't use it
      if (!bad || e.auth) bad = e;
      const was = (peek(k) || []).filter((x) => x.pk === c.pk); miss.push({ pk: c.pk, old: was.length > 0 }); return was;
    })));
    if (bad && (bad.auth || !n)) throw bad;
    mutate('miss:' + k, miss);
    return l.flat();
  }, ttl), miss = useKept('miss:' + k);
  const got = data || (courses && !open.length ? [] : undefined);
  return { data: got, open, courses, miss: (miss || []).flatMap((m) => { const c = open.find((x) => x.pk === m.pk); return c ? [{ c, old: m.old }] : []; }), loading: !got && !err && !no, err: got ? null : err || no, reload: no || !open.length ? again : reload };
}
export const useMe = () => useData('me', () => api.me(), 36e5);
export const useUpdates = () => useData('updates', () => api.updates(), 6e4);
export const useIsp = () => useData('isp', () => api.isp(), 15 * 6e4);
export const useExams = () => useData('exams', () => api.exams(), 15 * 6e4);
export const useAgenda = () => useData('agenda', () => api.agenda(), 5 * 6e4);

const at = (path, p) => (p === '/' ? path === '/' : path === p || path.startsWith(p + '/'));

function Item({ p, icon: Ic, children, n, hot, color }) {
  const on = at(S.path, p);
  return <a class={cx('ni', on && 'on')} href={H(p)} title={typeof children === 'string' ? children : undefined} aria-current={on ? 'page' : undefined}>{color != null ? <i class="sq" style={cvars(color)} /> : <Ic />}<span>{children}</span>{n ? <em class={hot ? 'hot' : ''}>{n > 99 ? '99+' : n}</em> : null}</a>;
}
export const sideCourses = (list) => {
  const open = (list || []).filter((c) => c.open), fav = open.filter((c) => c.fav), year = open.reduce((y, c) => (c.year > y ? c.year : y), '');
  return (fav.length ? fav : open.filter((c) => c.kind === 'vak' && (!c.year || c.year === year))).slice(0, 12);
};
export function Side() {
  const { data: courses } = useCourses();
  const { data: ups } = useUpdates();
  const { data: isp } = useIsp();
  const unread = (ups || []).filter(isNew);
  const per = {}; unread.forEach((u) => { if (u.pk) per[u.pk] = (per[u.pk] || 0) + 1; });
  const st = ispState(isp);
  const { data: msgs } = useData(api.unread ? 'unread' : null, () => api.unread(), 3 * 6e4);
  return (
    <aside class="side">
      <div class="brand"><a href={H('/')} title="Naar de startpagina"><Logo size={34} /><span>Toledo</span></a><IconBtn icon={I.PanelLeft} label="Zijbalk smaller maken" size={18} onClick={() => savePref('mini', true)} /></div>
      <nav aria-label="Hoofdmenu">
        <Item p="/" icon={I.House}>Vandaag</Item>
        <Item p="/agenda" icon={I.CalendarDays}>Agenda</Item>
        <Item p="/updates" icon={I.Bell} n={unread.length}>Updates</Item>
        <Item p="/berichten" icon={I.MessageCircle} n={msgs}>Berichten</Item>
        <Item p="/cijfers" icon={I.Award} n={unread.filter((u) => u.kind === 'gradebook').length}>Cijfers</Item>
        <div class="nh"><span>Mijn vakken</span><IconBtn icon={I.Plus} label="Inschrijven voor een cursus of community" onClick={() => go('/inschrijven')} /></div>
        {sideCourses(courses).map((c) => <Item p={`/vak/${c.pk}`} color={c.color} n={per[c.pk]}>{c.title}</Item>)}
        <Item p="/vakken" icon={I.Layers}>Alle vakken</Item>
        <div class="nh"><span>Mijn studie</span></div>
        <Item p="/isp" icon={I.IdCard} n={st && st.open && isp.status === 'NI' ? (st.n <= 0 ? 'vandaag' : `${st.n} d`) : 0} hot>ISP</Item>
        <Item p="/examens" icon={I.GraduationCap}>Examens</Item>
        <Item p="/studie" icon={I.TrendingUp}>Studievoortgang</Item>
        <Item p="/loket" icon={I.LayoutGrid}>KU Loket</Item>
      </nav>
      <div class="side-foot"><Item p="/vragen" icon={I.HelpCircle}>Vragen</Item><Item p="/instellingen" icon={I.Settings} n={api.up && newer((S.up || {}).v, api.version) ? 'nieuw' : 0}>Instellingen</Item>{api.demo ? <p class="side-d">Niet-officieel voorbeeld. Alle gegevens zijn verzonnen.</p> : null}</div>
    </aside>
  );
}

export const AppIcon = ({ a }) => <i class="ai" style={{ '--a': a.c }}><a.i /></i>;
/** where an app opens: a page of ours, or the address Toledo's own menu has for it. '' when that menu doesn't give you this one: then it isn't shown */
export function useAppTo() { const { data: l } = useData(api.links ? '~links' : null, () => api.links(), 36e5); return (a) => (a.p ? H(a.p) : (l || {})[a.link] || a.url || ''); }

/** like the dots at the top right of Google: your favourites first, then everything else */
function Launcher() {
  const { favs } = useS();
  const list = favs || FAVS;
  const [edit, setEdit] = useState(false);
  const [drag, setDrag] = useState(null);
  const { data: mail } = useData('mail', () => api.mail(), 3 * 6e4), to = useAppTo();
  const save = (l) => savePref('favs', l);
  const App = ({ a, fav }) => {
    const body = <><AppIcon a={a} />{a.n}{edit ? <span class={cx('st', fav && 'on')}>{fav ? <I.Check /> : <I.Plus />}</span> : null}</>;
    if (edit) {
      return <button type="button" class={cx('ap', drag === a.id && 'drag')} draggable={fav} onDragStart={() => setDrag(a.id)} onDragEnd={() => setDrag(null)}
        onDragOver={(e) => { if (!fav || !drag || drag === a.id) return; e.preventDefault(); const l = list.filter((x) => x !== drag); l.splice(list.indexOf(a.id), 0, drag); if (l.join() !== list.join()) save(l); }}
        onClick={() => save(fav ? list.filter((x) => x !== a.id) : [...list, a.id])} aria-pressed={!!fav}>{body}</button>;
    }
    return <a class="ap" {...(a.id === 'mail' ? mailLink() : a.p ? { href: H(a.p) } : { href: to(a), target: '_blank', rel: 'noopener' })}>{body}{a.badge === 'mail' && mail && mail.unread ? <b class="bdg-a">{mail.unread > 99 ? '99+' : mail.unread}</b> : null}</a>;
  };
  const rest = APPS.filter((a) => !list.includes(a.id) && to(a));
  return (
    <Pop class="apps-p" button={({ open, toggle }) => <IconBtn icon={I.Grip} label="Apps" size={22} on={open} onClick={() => { setEdit(false); toggle(); }} />}>
      {(close) => (
        <div class="apps-x" onClick={(e) => { if (!edit && e.target.closest('a')) close(); }}>
          <div class="apps-c">
            <div class="apps-h"><span>{edit ? 'Kies en versleep je favorieten' : 'Jouw favorieten'}</span><IconBtn icon={edit ? I.Check : I.Pencil} size={17} label={edit ? 'Klaar' : 'Favorieten aanpassen'} onClick={() => setEdit(!edit)} /></div>
            <div class="apps-g">{list.map(appById).filter((a) => a && to(a)).map((a) => <App key={a.id} a={a} fav />)}</div>
          </div>
          {rest.length ? <div class="apps-c"><div class="apps-h"><span>Meer apps</span></div><div class="apps-g">{rest.map((a) => <App key={a.id} a={a} />)}</div></div> : null}
        </div>
      )}
    </Pop>
  );
}

/** you: the photo of your student card, or your initials when there is none or you don't want it here */
export function Face({ size }) { const { data: me } = useMe(), { face } = useS(); return <Avatar name={me ? me.name : ''} src={face === false ? '' : me && me.img} size={size} me />; }

function Profile() {
  const { data: me } = useMe();
  const { theme } = useS();
  const T = [['auto', 'Automatisch', I.SunMoon], ['light', 'Licht', I.Sun], ['dark', 'Donker', I.Moon]];
  const next = T[(T.findIndex((t) => t[0] === theme) + 1) % 3] || T[0];
  const cur = T.find((t) => t[0] === theme) || T[0];
  return (
    <Pop width={312} button={({ toggle }) => <button type="button" class="me-b" onClick={toggle} aria-label="Profiel en instellingen"><Face size={36} /></button>}>
      {(close) => (
        <>
          <div class="pf"><Face size={48} /><div><b>{me ? me.name : ''}</b>{me && me.email ? <small>{me.email}</small> : null}{me && me.nr ? <small>{me.nr}</small> : null}</div></div>
          <hr />
          <MenuItem icon={I.CircleUser} href={H('/profiel')} onClick={close}>Mijn profiel</MenuItem>
          <MenuItem icon={I.Bell} href={H('/meldingen')} onClick={close}>Meldingen instellen</MenuItem>
          <MenuItem icon={cur[2]} sub={cur[1]} onClick={() => savePref('theme', next[0])}>Weergave</MenuItem>
          <MenuItem icon={I.Settings} href={H('/instellingen')} onClick={close}>Instellingen</MenuItem>
          <hr />
          <MenuItem icon={I.Undo2} sub="Zet de extensie uit" onClick={() => { close(); if (api.off) api.off(); else toast('In de extensie ga je hiermee terug naar de gewone Toledo.'); }}>Naar de originele Toledo</MenuItem>
          <MenuItem icon={I.LogOut} onClick={() => { close(); if (api.logout) api.logout(); else toast('In de extensie meld je je hiermee af bij Toledo.'); }} danger>Afmelden</MenuItem>
        </>
      )}
    </Pop>
  );
}

export function Top() {
  const { mini } = useS();
  const { data: mail } = useData('mail', () => api.mail(), 3 * 6e4);
  return (
    <div class="topb">
      {mini ? <IconBtn icon={I.PanelLeft} label="Zijbalk tonen" onClick={() => savePref('mini', false)} /> : null}
      <button type="button" class="gs" onClick={() => set({ pal: true })}><I.Search size={18} /><span>Zoek een vak, bestand, weblecture of scherm</span><i class="kbd">{modKey} K</i></button>
      <span class="sp" />{api.demo ? <Tag>Voorbeeld</Tag> : null}
      <IconBtn icon={I.Mail} label="Mail" badge={mail && mail.unread} {...mailLink()} />
      <Launcher />
      <Profile />
    </div>
  );
}

/* ---- search: screens and courses at once, files and pages from Toledo's own search while you type */
const SCREENS = [
  ['Vandaag', '/', I.House, 'start home'], ['Agenda', '/agenda', I.CalendarDays, 'rooster uurrooster lessen kalender'], ['Updates', '/updates', I.Bell, 'meldingen aankondigingen nieuw'], ['Berichten', '/berichten', I.MessageCircle, 'messages chat'], ['Cijfers', '/cijfers', I.Award, 'punten resultaten gradebook'],
  ['Alle vakken', '/vakken', I.Layers, 'cursussen communities'], ['Inschrijven voor een cursus of community', '/inschrijven', I.UserPlus, 'enroll toevoegen'], ['Mijn ISP', '/isp', I.IdCard, 'studieprogramma vakkenpakket deadline'], ['Examens', '/examens', I.GraduationCap, 'ier examenrooster'], ['Studievoortgang', '/studie', I.TrendingUp, 'punten studiepunten resultaten'], ['Groepswerken', '/groepen', I.Users, 'groep'], ['Studieplek reserveren', '/studieplek', I.Armchair, 'kurt bibliotheek agora plaats stoel zetel blokken'], ['Groepsruimte reserveren', '/studieplek/groep', I.Users, 'kurt groepslokaal lokaal bibliotheek'], ['Printen', '/printen', I.Printer, 'afdrukken print saldo opladen kopie'],
  ['Alma', '/alma', I.Utensils, 'eten menu restaurant resto lunch middagmaal'], ['Sport', '/sport', I.Dumbbell, 'sportkaart sessies padel fitness usc'], ['Attesten', '/attesten', I.BadgeCheck, 'inschrijvingsbewijs bewijs transcript nmbs'], ['Veelgestelde vragen', '/vragen', I.HelpCircle, 'faq hulp help uitleg'], ['Instellingen', '/instellingen', I.Settings, 'donker thema uitzetten versie bijwerken update'],
];
export function Palette() {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const [dq, setDq] = useState('');
  const inp = useRef(null), lst = useRef(null);
  const { data: courses } = useCourses(), to = useAppTo();
  useEffect(() => { inp.current.focus(); }, []);
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 220); return () => clearTimeout(t); }, [q]);
  const { data: hits, busy, err } = useData(dq.length > 1 ? 'zoek:' + fold(dq) : null, () => api.search(dq), 5 * 6e4);
  const items = useMemo(() => {
    const out = [];
    const add = (g, l) => l.forEach((x, n) => out.push({ ...x, g: n ? '' : g }));
    const cs = (courses || []).filter((c) => c.open);
    if (!q.trim()) {
      add('Mijn vakken', sideCourses(courses).slice(0, 5).map((c) => ({ t: c.title, s: c.code, h: H(`/vak/${c.pk}`), col: c.color })));
      add('Snel naar', SCREENS.slice(1, 6).map(([t, p, ic]) => ({ t, h: H(p), ic })));
      return out;
    }
    const rank = (t) => (fold(t).startsWith(words(q)[0]) ? 0 : 1);
    add('Vakken', cs.filter((c) => matches(c.title + ' ' + c.code, q)).sort((a, b) => rank(a.title) - rank(b.title)).slice(0, 5).map((c) => ({ t: c.title, s: c.code || 'Community', h: H(`/vak/${c.pk}`), col: c.color })));
    const scr = SCREENS.filter((s) => matches(s[0] + ' ' + s[3], q)).map(([t, p, ic]) => ({ t, h: H(p), ic }));
    const lk = LOKET.flatMap((g) => g.items).filter((x) => matches(x.n + ' ' + x.d, q)).map((x) => ({ t: x.n, s: x.d, h: loketTo(x, H).href, ic: x.i, ext: !!x.web }));
    const ap = APPS.filter((a) => !a.p && to(a) && matches(a.n, q)).map((a) => ({ t: a.n, h: to(a), app: a, ext: true }));
    add('Schermen en apps', [...scr, ...ap, ...lk.filter((l) => !scr.some((s) => s.h === l.h))].slice(0, 5));
    add('Veelgestelde vragen', QUESTIONS.filter((x) => matches(x.q + ' ' + x.more, q)).slice(0, 3).map((x) => ({ t: x.q, h: H(x.p), ic: x.icon })));
    add('In je vakken', (hits && dq === q.trim() ? hits : []).slice(0, 8).map((x) => ({ t: x.title, s: [x.course, x.path].filter(Boolean).join(' · '), h: x.url || H(x.p || `/vak/${x.pk}/inhoud/${x.cid}`), ext: !!x.url, kind: x.kind, k2: x.ext })));
    return out;
  }, [q, courses, hits, dq]);
  useEffect(() => { setI(0); }, [q]);
  useEffect(() => { const el = lst.current && lst.current.querySelector('.on'); if (el) el.scrollIntoView({ block: 'nearest' }); }, [i]);
  const close = () => set({ pal: false });
  const key = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); setI(Math.min(items.length - 1, i + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setI(Math.max(0, i - 1)); }
    if (e.key === 'Enter') { e.preventDefault(); const el = lst.current.querySelector('.on'); if (el) el.click(); else if (q.trim()) go('/zoek/' + encodeURIComponent(q.trim())); }
  };
  return (
    <div class="pal-bg" onPointerDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div class="pal" role="dialog" aria-label="Zoeken" onKeyDown={key}>
        <div class="pal-i">{busy ? <i class="spin" /> : <I.Search size={21} />}<input ref={inp} value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder="Waar ben je naar op zoek?" spellcheck={false} aria-label="Zoeken" /><i class="kbd">Esc</i></div>
        <div class="pal-l" ref={lst}>
          {items.map((x, n) => (
            <>
              {x.g ? <div class="pal-h">{x.g}</div> : null}
              <a class={cx('pal-r', n === i && 'on')} href={x.h} onMouseMove={() => { if (n !== i) setI(n); }} onClick={() => setTimeout(close, 0)} {...(x.ext ? { target: '_blank', rel: 'noopener' } : {})}>
                {x.app ? <AppIcon a={x.app} /> : x.kind ? <KindIcon kind={x.kind === 'file' ? extKind(x.k2) : x.kind} /> : x.col != null ? <span class="ki" style={{ ...cvars(x.col), '--k': 'var(--c)', width: 34, height: 34 }}><I.Book size={18} /></span> : <span class="ki" style={{ '--k': 'var(--accent)', width: 34, height: 34 }}><x.ic size={18} /></span>}
                <span class="m"><b><Mark text={x.t} q={q} /></b>{x.s ? <small>{x.s}</small> : null}</span>{n === i ? <I.ArrowRight size={17} /> : null}
              </a>
            </>
          ))}
          {err && dq === q.trim() ? <p class="pal-h">Zoeken in de inhoud van je vakken lukt nu niet. Vakken, schermen en apps vind je wel.</p> : null}
          {!items.length && q.trim() && !busy && !err && dq === q.trim() ? <div class="empty" style={{ padding: '34px 20px' }}><b>Niets gevonden voor "{q}"</b><p>Probeer een ander woord, of een deel van de titel.</p></div> : null}
        </div>
        <div class="pal-f"><span><i class="kbd">↑ ↓</i>kiezen</span><span><i class="kbd">↵</i>openen</span>{q.trim() ? <a class="lk" style={{ marginLeft: 'auto' }} href={H('/zoek/' + encodeURIComponent(q.trim()))}>Alle resultaten met filters</a> : null}</div>
      </div>
    </div>
  );
}
export function Toast() {
  const { toast: t } = useS();
  return t ? <div class="toast" role="status">{t.text}{t.action ? <button type="button" onClick={t.action.run}>{t.action.t}</button> : null}</div> : null;
}
