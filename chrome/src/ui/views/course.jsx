/* A course: its header, the seven tabs of Blackboard, and per tab a screen made for reading and working. */
import { useEffect } from 'preact/hooks';
import { Cover } from '../cover.jsx';
import { Btn, Empty, I, MenuItem, Pop, Skel } from '../kit.jsx';
import { failed, isNew, mailto, Oops, readAll } from '../parts.jsx';
import { useCourses, useUpdates } from '../shell.jsx';
import { api, go, H, mutate, savePref, set, useData, useKept } from '../store.js';
import { COLORS, cvars, cx, say } from '../util.js';
import { AgendaView } from './agenda.jsx';
import { Announcements } from './announcements.jsx';
import { Content } from './content.jsx';
import { Discussions } from './discussions.jsx';
import { CourseGrades } from './grades.jsx';
import { Groups } from './groups.jsx';
import { Messages } from './messages.jsx';

export const TABS = [
  ['inhoud', 'Inhoud', I.Layers], ['kalender', 'Kalender', I.CalendarDays], ['aankondigingen', 'Aankondigingen', I.Megaphone], ['discussies', 'Discussies', I.MessagesSquare], ['cijfers', 'Cijfers', I.Award], ['berichten', 'Berichten', I.MessageCircle], ['groepen', 'Groepen', I.Users],
];

export async function toggleFav(c) {
  mutate('courses', (l) => (l || []).map((x) => (x.pk === c.pk ? { ...x, fav: !c.fav } : x)));
  try { await api.fav(c, !c.fav); } catch (e) { mutate('courses', (l) => (l || []).map((x) => (x.pk === c.pk ? { ...x, fav: c.fav } : x))); failed(e); }
}
export async function setColor(c, color) {
  mutate('courses', (l) => (l || []).map((x) => (x.pk === c.pk ? { ...x, color } : x)));
  try { await api.color(c, color); } catch (e) { mutate('courses', (l) => (l || []).map((x) => (x.pk === c.pk ? { ...x, color: c.color } : x))); failed(e, 'De kleur bewaren is niet gelukt.'); }
}
export const ColorPick = ({ c }) => <div class="cpick" role="group" aria-label="Kleur van dit vak">{COLORS.map((i) => <button type="button" key={i} style={cvars(i)} class={cx(i === c.color && 'on')} onClick={() => setColor(c, i)} aria-label={'Kleur ' + i}>{i === c.color ? <I.Check size={13} /> : null}</button>)}</div>;

const Gold = (p) => <I.Star {...p} fill="#eab54a" color="#eab54a" />;

export function Course({ pk, tab = 'inhoud', id }) {
  const { data: list, loading, err: e1, reload: r1 } = useCourses();
  const { data: ups } = useUpdates();
  const mine = (list || []).find((x) => x.pk === pk);
  // not in the list: just enrolled, or a course you may only look at. Blackboard says which, and also when it is just not answering
  const { data: other, loading: l2, err: e2, reload: r2 } = useData(list && !mine && api.course ? '~is:' + pk : null, () => api.course(pk));
  const c = mine || other;
  // Blackboard counts for us; a list that is already here knows better, because it follows what you just read
  const { data: cnt } = useData(c && api.counts ? 'n:' + pk : null, () => api.counts(pk), 6e4);
  const disc = useKept('disc:' + pk), conv = useKept('conv:' + pk), anns = useKept('ann:' + pk), sum = (l) => l.reduce((s, d) => s + (d.unread || 0), 0), N = cnt || {};
  useEffect(() => { savePref('last:' + pk, tab); }, [pk, tab]);
  useEffect(() => () => set({ unfolded: null }), [pk]); // the next time its folders are closed again
  useEffect(() => { if (c) document.title = `${c.title}${tab === 'inhoud' ? '' : ', ' + ((TABS.find((t) => t[0] === tab) || [])[1] || '').toLowerCase()} - Toledo`; }, [c && c.title, tab]);
  // what you look at here no longer counts as new in your updates
  const seen = (ups || []).filter((u) => u.pk === pk && !u.read && (tab === 'cijfers' ? u.kind === 'gradebook' : tab === 'inhoud' && !!id && u.kind === 'content' && u.cid === String(id).split('~')[0]));
  useEffect(() => { if (!seen.length) return undefined; const t = setTimeout(() => readAll(seen), 1200); return () => clearTimeout(t); }, [tab, id, seen.length]);
  if (!c) return loading || l2 ? <div class="in"><Skel n={6} h={70} /></div> : (e1 || e2) && ![403, 404].includes((e1 || e2).status) ? <Oops title="Dit vak laadt niet" err={e1 || e2} reload={() => { r1(); r2(); }} /> : <Empty icon={I.Lock} title="Je hebt geen toegang tot dit vak" action={<Btn href={H('/vakken')}>Alle vakken</Btn>}>Misschien ben je er niet voor ingeschreven, of is het nog niet geopend.</Empty>;
  const n = {
    inhoud: (ups || []).filter((u) => u.pk === pk && u.kind === 'content' && isNew(u)).length, aankondigingen: anns ? anns.filter((a) => !a.read).length : N.ann,
    discussies: disc ? sum(disc) : N.disc, berichten: conv ? sum(conv) : N.conv, cijfers: (ups || []).filter((u) => u.pk === pk && u.kind === 'gradebook' && isNew(u)).length,
  };
  const V = { inhoud: Content, aankondigingen: Announcements, discussies: Discussions, cijfers: CourseGrades, berichten: Messages, groepen: Groups }[tab];
  return (
    <div class="crs" style={cvars(c.color)}>
      <header class="crs-h">
        <Cover class="crs-c" code={c.code || c.title} color={c.color} />
        <div class="crs-t">
          <h1>{c.title}</h1>
          <p>{c.code ? <span>{c.code}</span> : <span>Community</span>}{(c.staff || []).length ? <span>{c.staff.slice(0, 2).map((s) => s.name).join(', ')}{c.staff.length > 2 ? ` en ${c.staff.length - 2} anderen` : ''}</span> : null}{c.sp ? <span>{c.sp} studiepunten</span> : null}</p>
        </div>
        <div class="crs-a">
          <Pop width={290} button={({ toggle }) => <Btn kind="card" icon={I.EllipsisVertical} title={say(c, 'Meer over dit vak')} onClick={toggle} />}>
            {(close) => (
              <>
                <MenuItem icon={c.fav ? Gold : I.Star} onClick={() => { close(); toggleFav(c); }}>{c.fav ? 'Uit favorieten halen' : 'Bij je favorieten zetten'}</MenuItem>
                {(c.staff || []).length ? <MenuItem icon={I.Mail} href={mailto(c.staff, c.title)} newTab onClick={close}>{say(c, 'Mail docent')}</MenuItem> : null}
                {c.code ? <MenuItem icon={I.ScrollText} onClick={() => { close(); go(`/vak/${pk}/inhoud/ects`); }}>ECTS-fiche</MenuItem> : null}
                <hr />
                <MenuItem icon={I.Video} sub="Online les of vergadering" onClick={() => { close(); go(`/vak/${pk}/inhoud/collaborate`); }}>Class Collaborate</MenuItem>
                <MenuItem icon={I.ListChecks} onClick={() => { close(); go(`/vak/${pk}/inhoud/aanwezigheid`); }}>Aanwezigheden</MenuItem>
                <MenuItem icon={I.Puzzle} onClick={() => { close(); go(`/vak/${pk}/inhoud/tools`); }}>Boeken en tools</MenuItem>
                <MenuItem icon={I.Users} onClick={() => { close(); go(`/vak/${pk}/inhoud/deelnemers`); }}>Deelnemers</MenuItem>
                <hr />
                <div class="mi-h">Kleur</div><ColorPick c={c} />
                <hr />
                <MenuItem icon={I.ExternalLink} href={api.original ? api.original(pk) : '#'} newTab onClick={close}>Openen in de originele Toledo</MenuItem>
              </>
            )}
          </Pop>
        </div>
        <nav class="tabs" aria-label={say(c, 'Onderdelen van dit vak')}>{TABS.map(([k, l]) => <a key={k} href={H(`/vak/${pk}/${k}`)} class={cx(k === tab && 'on')} aria-current={k === tab ? 'page' : undefined}>{l}{n[k] ? <em>{n[k]}</em> : null}</a>)}</nav>
      </header>
      <div class="crs-b" key={pk + tab}>{tab === 'kalender' ? <AgendaView pk={pk} /> : V ? <V c={c} pk={pk} id={id} /> : <Empty title="Dit onderdeel bestaat niet" />}</div>
    </div>
  );
}
