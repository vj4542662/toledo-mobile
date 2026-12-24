/* Start page: what must not be missed, today and tomorrow, what is new, what is due, and your courses. */
import { CourseTile, DueRow, Lacks, Oops, Page, Room, Sec, UpdateRow, isNew, readAll, useTick } from '../parts.jsx';
import { Btn, Empty, I, IconBtn, Skel } from '../kit.jsx';
import { notices } from '../notices.js';
import { sideCourses, useAgenda, useCourses, useExams, useIsp, useUpdates } from '../shell.jsx';
import { plain } from '../clean.js';
import { api, H, savePref, set, useData, useKept, useS } from '../store.js';
import { upNotices } from '../update.jsx';
import { addDays, cap, cvars, cx, dLong, dayDiff, durWords, hm, now, plural, sod } from '../util.js';

/** one or two sentences about the day, the way you would say it */
export function daySentence(items, t) {
  const today = items.filter((x) => !x.full && x.start < addDays(sod(t), 1) && x.end > sod(t) && (x.kind === 'les' || x.kind === 'examen'));
  const next = today.filter((x) => x.start > t)[0], cur = today.find((x) => x.start <= t && x.end > t), rest = today.filter((x) => x.end > t);
  if (!today.length) {
    const n = items.find((x) => x.start > t && !x.full && (x.kind === 'les' || x.kind === 'examen')); if (!n) return 'Geen les vandaag.';
    const d = dayDiff(n.start, t), ex = n.kind === 'examen';
    return `Geen les vandaag. ${ex ? 'Je volgende examen' : 'De volgende'} is ${d === 1 ? 'morgen' : dLong(n.start)}${n.allDay ? '' : ` om ${hm(n.start)}`}${ex && d > 1 ? `, over ${d} dagen` : ''}.`;
  }
  const exam = today.find((x) => x.kind === 'examen' && x.start > t);
  if (exam && !cur) return `Vandaag heb je examen: ${exam.title}${exam.allDay ? '' : ` om ${hm(exam.start)}`}${exam.room ? ' in ' + (exam.room.name || exam.room.code) : ''}. Veel succes!`;
  if (cur) return `Je hebt nu ${cur.title}${cur.noEnd || cur.allDay ? '' : `, tot ${hm(cur.end)}`}.${next ? ` Daarna om ${hm(next.start)} ${next.title}.` : ' Daarna ben je klaar voor vandaag.'}`;
  if (next) return `Nog ${plural(rest.length, 'les', 'lessen')} vandaag: ${next.title} om ${hm(next.start)}${next.room ? ' in ' + (next.room.name && /^(aula|auditorium)/i.test(next.room.name) ? next.room.name : next.room.code) : ''}.`;
  return 'Je lessen voor vandaag zitten erop.';
}

export function Notices({ limit = 3 }) {
  const { data: isp } = useIsp();
  const { data: exams } = useExams();
  const { data: info } = useData(api.info ? 'info' : null, () => api.info(), 30 * 6e4);
  const st = useS(), { gone } = st;
  // what Toledo itself has to say, such as planned maintenance, comes first
  const own = (info || []).map((x) => ({ id: 'info-' + x.id, tone: 'calm', icon: I.Info, title: x.title || 'Bericht van Toledo', text: plain(x.text).slice(0, 280), act: x.url ? { t: 'Meer lezen', url: x.url } : null }));
  const hello = { id: 'welkom', tone: 'calm', icon: I.BookOpen, title: 'Dit is Toledo Desktop', text: 'Wil je even de gewone Toledo terug? Klik dan rechtsboven in Chrome op het icoon van de extensie. Zie je het niet? Klik op het puzzelstukje en daarna op de speld naast Toledo Desktop.' };
  const list = [...own, ...notices({ isp, exams: exams || [] }), ...upNotices(st), ...(api.demo ? [] : [hello])].filter((n) => !(gone || []).includes(n.id));
  if (!list.length) return null;
  return (
    <div class="nots">
      {list.slice(0, limit).map((n, i) => (
        <div class={cx('nt', n.tone, i && 'slim')} key={n.id}>
          <span class="nt-i"><n.icon size={i ? 18 : 22} /></span>
          <div class="m"><b>{n.title}</b><p>{n.text}</p></div>
          {n.act ? <Btn kind={i ? 'line' : 'pri'} small={!!i} {...(n.act.run ? { onClick: n.act.run, busy: n.act.busy } : { href: n.act.url || H(n.act.p), newTab: !!n.act.url })}>{n.act.t}</Btn> : null}
          {n.tone === 'calm' ? <IconBtn icon={I.X} size={16} label="Verbergen" onClick={() => savePref('gone', [...(gone || []).slice(-30), n.id])} /> : null}
        </div>
      ))}
    </div>
  );
}

function DayItem({ x, t }) {
  const past = x.end <= t, cur = x.start <= t && x.end > t;
  const soon = !past && !cur && x.start - t < 2 * 36e5;
  return (
    <div class={cx('dl', past && 'past', cur && 'cur', x.kind)} style={cvars(x.kind === 'plek' || x.kind === 'sport' ? 13 : x.color)}>
      <span class="dl-t">{x.allDay ? <small>{x.full ? 'Hele dag' : 'Uur volgt'}</small> : hm(x.start)}{x.noEnd || x.allDay ? null : <small>{hm(x.end)}</small>}</span>
      <div class="dl-c">
        <a class="dl-a" href={H(x.pk ? '/vak/' + x.pk : x.kind === 'plek' ? '/studieplek' : x.kind === 'sport' ? '/sport/mijn' : '/agenda')} onClick={x.bk ? () => set({ kbk: x.bk }) : undefined}><b>{x.title}</b></a>
        <span class="dl-m">{x.form}{x.room ? <Room r={x.room} /> : x.place ? <span class="room"><I.MapPin size={14} />{x.place}</span> : null}{x.more && x.more.length ? <span>en {plural(x.more.length, 'lokaal', 'lokalen')} meer</span> : null}</span>
        {x.noEnd || x.allDay ? null : cur ? <span class="dl-now">nog {durWords((x.end - t) / 1e3)}<i style={{ width: `${((t - x.start) / (x.end - x.start)) * 100}%` }} /></span> : soon ? <span class="dl-s">over {durWords((x.start - t) / 1e3)}</span> : null}
      </div>
    </div>
  );
}
function DayCol({ day, items, t, label, miss }) {
  const list = items.filter((x) => x.kind !== 'deadline' && x.start < addDays(day, 1) && x.end > day);
  const out = [];
  list.forEach((x, i) => {
    const p = list[i - 1];
    if (p && x.start - p.end >= 60 * 6e4) out.push(<div class={cx('dl-gap', x.start <= t && 'past')} key={'g' + x.id}><span>{durWords((x.start - p.end) / 1e3)} vrij</span></div>);
    out.push(<DayItem x={x} t={t} key={x.id} />);
  });
  return (
    <div class="day">
      <a class="day-h" href={H('/agenda/dag')}><b>{label}</b><span>{dLong(day)}</span></a>
      {out.length ? out : <div class="day-0">{miss ? <I.TriangleAlert size={19} /> : <I.Sun size={20} />}{miss ? 'Je lessen staan er nog niet bij' : dayDiff(day, t) === 0 ? 'Niets gepland vandaag' : 'Niets gepland'}</div>}
    </div>
  );
}

export function Home() {
  useTick(3e4);
  const t = now();
  const { data: agenda, loading: l1, err: e1, reload: r1 } = useAgenda();
  const { data: courses, loading: l2 } = useCourses();
  const { data: ups, loading: l3, err: e3, reload: r3 } = useUpdates();
  const items = agenda || [], lacks = useKept('~lacks') || [], lack = (k) => lacks.find((x) => x.what === k && !x.ts), miss = lack('les'), noDue = lack('deadline');
  const day = sod(t);
  // the second column is the next day with something in it, not an empty weekend
  const nx = items.find((x) => x.kind !== 'deadline' && x.start >= addDays(day, 1)), d2 = nx ? sod(nx.start) : addDays(day, 1), far = dayDiff(d2, t);
  // what is due in the next two months; something much later only shows when nothing is closer
  const open = items.filter((x) => x.kind === 'deadline' && x.end > t), near = open.filter((x) => dayDiff(x.end, t) <= 60), due = (near.length ? near : open.slice(0, 1)).slice(0, 5);
  const name = (x) => ({ ...x, course: ((courses || []).find((c) => c.pk === x.pk) || {}).title });
  const news = (ups || []).filter(isNew), show = [...news, ...(ups || []).filter((u) => !isNew(u))].slice(0, 6);
  const per = {}; news.forEach((u) => { if (u.pk) per[u.pk] = (per[u.pk] || 0) + 1; });
  return (
    <Page title={cap(dLong(t))} sub={agenda && !miss ? daySentence(items, t) : ' '} id="home" class="home">
      <Notices />
      <div class="home-g">
        <div class="home-c">
          <Sec title="Je dagen" more="Hele agenda" href={H('/agenda')} class="o1">
            {l1 ? <Skel n={4} h={74} /> : e1 ? <Oops title="Je agenda laadt niet" err={e1} reload={r1} /> : <><Lacks reload={r1} what={['les', 'examen']} /><div class="days"><DayCol day={day} items={items} t={t} label="Vandaag" miss={miss} /><DayCol day={d2} items={items} t={t} label={far === 1 ? 'Morgen' : far < 7 ? cap(dLong(d2).split(' ')[0]) : 'Eerstvolgende'} miss={miss} /></div></>}
          </Sec>
          <Sec title="Je vakken" more="Alle vakken" href={H('/vakken')} class="o3">
            {l2 ? <Skel n={2} h={150} /> : <div class="cts">{sideCourses(courses).slice(0, 6).map((c) => <CourseTile c={c} n={per[c.pk]} key={c.pk} />)}</div>}
          </Sec>
        </div>
        <div class="home-c">
          <Sec title="Nieuw voor jou" class="o2" more={news.length > 1 ? 'Alles gelezen' : ''} onMore={() => readAll(ups)}>
            {l3 ? <Skel n={5} /> : e3 ? <Oops title="Je updates laden niet" err={e3} reload={r3} /> : show.length ? <div class="rows tight">{show.map((u) => <UpdateRow u={u} key={u.id} />)}</div> : <Empty icon={I.CheckCheck} title="Je bent helemaal bij" />}
          </Sec>
          <Sec title="Af te werken" more="Alle deadlines" href={H('/agenda/lijst')} class="o4">
            {l1 ? <Skel n={4} /> : due.length ? <><Lacks reload={r1} what={['deadline']} /><div class="rows tight">{due.map((d) => <DueRow d={name(d)} key={d.id} />)}</div></> : e1 || noDue ? <Oops title="Je deadlines laden niet" err={e1 || noDue.err} reload={r1} /> : <Empty icon={I.CircleCheck} title="Geen open deadlines" />}
          </Sec>
        </div>
      </div>
    </Page>
  );
}
