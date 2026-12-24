/* Tab Inhoud: the whole course on one page, with what counts now beside it. What you open comes over it, as large as it can be.
   Plus every file and every weblecture of the course in one list. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Avatar, Btn, Chip, Empty, Find, I, IconBtn, KindIcon, Mark, Note, Seg, Skel, Tag, extKind } from '../kit.jsx';
import { Seen, Thumb } from '../thumb.jsx';
import { FileCard, Html, Oops, Room, ToolCard, dueHref, VideoCard, filmOf, isFilm, isPic, isSound, itemMeta, jump, kindOf, mailto, partHref, posOf, save, secOf, learnSecs } from '../parts.jsx';
import { useAgenda, useExams, useUpdates } from '../shell.jsx';
import { api, go, H, mutate, S, savePref, set, toast, useData, useS } from '../store.js';
import { DAY, agoIn, around, cap, cvars, cx, dayDiff, dDate, dLong, dur, durWords, filmName, fold, fsize, hm, left, matches, now, plural, recorded, relDay, say } from '../util.js';
import { openFile } from '../../data/file.js';
import { EXTRA } from './extra.jsx';
import { moment, paragraphs, Player } from './player.jsx';
import { HandIn } from './submit.jsx';

export const useContents = (pk) => useData('cont:' + pk, () => api.contents(pk), 3 * 6e4);
const walk = (l, f, up = []) => { for (const x of l || []) { f(x, up); if (x.kids) walk(x.kids, f, [...up, x]); } };
export const flatten = (l) => { const o = []; walk(l, (x, up) => o.push({ x, up })); return o; };
/** the folders you opened. A course always starts closed (Jeremy, 24/12); while you are in it, what you open stays open. Course forgets them when you leave. */
const useOpen = () => { const m = useS().unfolded || {}; return [m, (x) => set({ unfolded: { ...S.unfolded, ...x } })]; };
const isLeaf = (x) => !(x.kind === 'folder' || x.kind === 'module');
/** a recording gets a name you can read, everything else keeps the one the teacher gave it */
const nameOf = (x, short) => (x.kind === 'video' ? filmName(x.title, short) : x.title);
/** the item behind an id. A file or a weblecture inside a page has the id of that page, with ~f0 or ~v0 after it. */
function locate(all, id) {
  const [a, b] = String(id || '').split('~'), i = all.findIndex((o) => o.x.id === a); if (i < 0) return null;
  const o = all[i], p = o.x, n = b ? Number(b.slice(1)) : 0;
  if (b && b[0] === 'f' && p.files && p.files[n]) return { i, up: [...o.up, p], x: { ...p.files[n], id, kind: 'file', date: p.date, part: 1 } };
  if (b && b[0] === 'v' && p.videos && p.videos[n]) return { i, up: [...o.up, p], x: { id, kind: 'video', title: p.videos[n].title || p.title, video: p.videos[n], date: p.date, part: 1 } };
  return { ...o, i };
}

export async function setDone(pk, x, done) {
  const put = (st) => mutate('cont:' + pk, (l) => { const m = (y) => (y.id === x.id ? { ...y, state: st } : y.kids ? { ...y, kids: y.kids.map(m) } : y); return (l || []).map(m); });
  put(done ? 'done' : undefined);
  try { await api.complete(pk, x.id, done); } catch (e) { put(x.state); toast((e && e.nl) || 'Dat is niet gelukt. Probeer het nog eens.'); }
}
const State = ({ x }) => (x.state === 'done' ? <I.CircleCheck size={16} class="st-ok" aria-label="Afgewerkt" /> : x.isNew ? <i class="new" title="Nieuw" /> : null);

/** everything of the course under each other: a block per part of the course, with the files of a page right under it, so all of it is one click away */
function Board({ c, pk, list, id, q }) {
  const [open, setOpen] = useOpen();
  const el = useRef(null);
  const hit = useMemo(() => { if (!q.trim()) return null; const s = new Set(); walk(list, (x, up) => { if (matches(x.title, q) || (x.files || []).some((f) => matches(f.title, q))) { s.add(x.id); up.forEach((u) => { s.add(u.id); if (matches(u.title, q)) s.add(x.id); }); } else if (up.some((u) => matches(u.title, q))) s.add(x.id); }); return s; }, [list, q]);
  const isOpen = (x) => !!hit || !!open[x.id], fresh = (x) => !!x.isNew || (x.kids || []).some(fresh);
  // a folder has an address of its own: then it is open, and its block is the one you see
  useLayoutEffect(() => { if (id) walk(list, (x, up) => { if (x.id === id) setOpen(Object.fromEntries([x, ...up].map((u) => [u.id, true]))); }); }, [id]);
  useEffect(() => { if (!id) return; const e = el.current && el.current.querySelector(`[data-id="${CSS.escape(id)}"]`); if (e) e.scrollIntoView({ block: 'start' }); }, [id]);
  const rows = (l, d = 0) => <div class={cx('rows', d > 0 && 'in')}>{l.filter((x) => !hit || hit.has(x.id)).map((x) => (isLeaf(x) ? <Leaf x={x} pk={pk} key={x.id} /> : sub(x, d)))}{l.length ? null : <p class="sub nil">Deze map is leeg</p>}</div>;
  const sub = (x, d) => <div class="fold" data-id={x.id} key={x.id}><button type="button" class="rw" onClick={() => setOpen({ [x.id]: !isOpen(x) })} aria-expanded={isOpen(x)}><KindIcon kind={kindOf(x)} size={34} /><span class="m"><b>{x.title}</b><small>{itemMeta(x)}</small></span><span class="e"><State x={fresh(x) ? { isNew: true } : x} /><I.ChevronRight size={17} class={cx('chv', isOpen(x) && 'o')} /></span></button>{isOpen(x) ? rows(x.kids || [], d + 1) : null}</div>;
  // what stands between two folders belongs together
  const parts = []; list.filter((x) => !hit || hit.has(x.id)).forEach((x) => { const last = parts[parts.length - 1]; if (!isLeaf(x)) parts.push(x); else if (Array.isArray(last)) last.push(x); else parts.push([x]); });
  if (hit && !hit.size) return <Empty icon={I.Search} title={say(c, 'Niets gevonden in dit vak')}>Zoeken in de tekst van slides en pdf's kan met het zoekveld bovenaan.</Empty>;
  return (
    <div class="bd" ref={el}>
      {parts.map((x) => {
        if (Array.isArray(x)) return <section class="pc loose" key={x[0].id}>{rows(x)}</section>;
        const o = isOpen(x), all = flatten(x.kids || []).map((y) => y.x).filter((y) => isLeaf(y) && y.mark), done = all.filter((y) => y.state === 'done').length;
        return (
          <section class={cx('pc', o && 'o')} key={x.id} data-id={x.id}>
            <h3><button type="button" onClick={() => setOpen({ [x.id]: !o })} aria-expanded={o}><I.ChevronRight size={18} class={cx('chv', o && 'o')} /><span>{x.title}</span>{fresh(x) ? <em>Nieuw</em> : null}{all.length && done ? <small>{done === all.length ? <><I.CircleCheck size={15} />Afgewerkt</> : `${done} van ${all.length} afgewerkt`}</small> : <small>{itemMeta(x)}</small>}</button></h3>
            {o ? <>{x.sub ? <p class="sub pc-s">{x.sub}</p> : null}{rows(x.kids || [])}</> : null}
          </section>
        );
      })}
    </div>
  );
}
/** the files and weblectures on a page. A page that is nothing but one of them already is that file or weblecture. */
const inside = (x) => (x.kind === 'file' || x.kind === 'video' ? [[], []] : [x.files || [], x.videos || []]);
/** one thing of the course. A page shows its files and weblectures right here, so you don't have to open the page first. */
function Leaf({ x, pk }) {
  const [all, setAll] = useState(false);
  const [fs, films] = inside(x), files = fs.map((f, i) => ({ f, i })).filter((y) => !isPic(y.f.file.ext)), n = files.length + films.length, show = all ? 99 : 6;
  const parts = [...films.map((v, i) => ({ k: 'video', t: filmName(v.title || x.title, true), h: `~v${i}` })), ...files.map(({ f, i }) => ({ k: isFilm(f.file) ? 'video' : extKind(f.file.ext), t: f.title, h: `~f${i}` }))];
  return (
    <div class="lf1">
      <a class="rw" href={H(`/vak/${pk}/inhoud/${x.id}`)}>
        <KindIcon kind={kindOf(x)} size={34} />
        <span class="m"><b>{nameOf(x)}</b><small>{[itemMeta(x), x.date && (x.kind === 'file' || x.isNew) ? dDate(x.date) : ''].filter(Boolean).join(' · ')}</small></span>
        <span class="e"><State x={x} /></span>
      </a>
      {x.kind === 'file' ? <IconBtn icon={I.Download} size={17} label="Downloaden" onClick={() => save(x.file)} /> : null}
      {n ? <div class="fch">{parts.slice(0, show).map((p) => <a key={p.h} href={H(`/vak/${pk}/inhoud/${x.id}${p.h}`)} title={p.t}><KindIcon kind={p.k} size={24} /><b>{p.t}</b></a>)}{parts.length > show ? <button type="button" onClick={() => setAll(true)}>Nog {parts.length - show}</button> : null}</div> : null}
    </div>
  );
}

/* ---- reading */
const Mini = ({ href, k, t, s, red }) => <a class="mn" href={href}><KindIcon kind={k} size={30} /><span class="m"><b>{t}</b><small class={cx(red && 'c-red')}>{s}</small></span></a>;
/** what counts now in this course: the next lesson, the exam, what you still have to do and what is new */
function Beside({ c, list }) {
  const { data: agenda } = useAgenda();
  const { data: exams } = useExams();
  const { data: ups } = useUpdates();
  const { data: anns } = useData('ann:' + c.pk, () => api.announcements(c.pk), 2 * 6e4);
  const t = now(), mine = (agenda || []).filter((x) => x.pk === c.pk), code = String(c.code || '').toLowerCase();
  const next = mine.find((x) => x.kind === 'les' && x.end > t);
  const ex = [...(exams || []).filter((x) => !x.gone).filter((x) => (code && String(x.code).toLowerCase() === code) || x.pk === c.pk), ...mine.filter((x) => x.kind === 'examen')].filter((x) => !x.start || (x.end || x.start) > t).sort((a, b) => (a.start || Infinity) - (b.start || Infinity))[0];
  const due = mine.filter((x) => x.kind === 'deadline' && x.end > t && !x.done).slice(0, 4);
  const flat = flatten(list), all = flat.map((o) => o.x).filter(isLeaf), was = useS()['at:' + c.pk], last = was && (locate(flat, was.id) || {}).x, stop = last && posOf(last.video || (isFilm(last.file) && filmOf(last.file)), secOf(last.video));
  const fresh = all.filter((x) => x.isNew || (x.date && x.date > t - 8 * DAY && x.date <= t)).sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || (b.date || 0) - (a.date || 0)).slice(0, 4);
  const an = anns ? anns.slice().sort((a, b) => b.date - a.date)[0] : (ups || []).find((u) => u.pk === c.pk && u.kind === 'announcement');
  return (
    <aside class="bs">
      {next || c.code ? <a class="bs-c next" href={H(`/vak/${c.pk}/kalender`)}>
        <small>{next && next.extra ? 'In de kalender' : 'Volgende les'}</small>
        {next ? <><b>{cap(relDay(next.start))}{next.allDay ? '' : ` om ${hm(next.start)}`}</b><span>{next.extra ? next.title : next.form}{next.room ? <Room r={next.room} /> : null}</span></> : <><b>Geen lessen gepland</b><span>Bekijk de kalender van dit vak</span></>}
      </a> : null}
      {ex ? <a class="bs-c exam" href={H('/examens')}>
        <small>Je examen</small>
        {ex.start ? <><b>{cap(dLong(ex.start))}</b><span>{ex.allDay ? 'Het uur staat er nog niet bij' : `Om ${hm(ex.start)}`}{ex.room ? <Room r={ex.room} /> : null}</span><em>{dayDiff(ex.start, t) > 0 ? `nog ${plural(dayDiff(ex.start, t), 'dag', 'dagen')}` : 'vandaag'}</em></> : <><b>{ex.choose ? 'Kies nog een examenmoment' : 'De datum is nog niet bekend'}</b><span>{ex.choose ? `Dat kan tot en met ${dLong(ex.choose.until)}` : 'KU Loket toont ze zodra ze vastligt'}</span></>}
      </a> : null}
      {due.length ? <section><h4>Af te werken</h4>{due.map((d) => <Mini key={d.id} href={dueHref(d)} k={d.what === 'quiz' ? 'quiz' : d.what === 'event' ? 'due' : 'task'} t={d.title} s={cap(left(d.end))} red={d.end - t < 2 * DAY} />)}</section> : null}
      {last && isLeaf(last) ? <section><h4>Verder waar je was</h4><Mini href={H(`/vak/${c.pk}/inhoud/${last.id}`)} k={kindOf(last)} t={nameOf(last, true)} s={stop ? `Vanaf ${dur(stop)}` : itemMeta(last)} /></section> : null}
      {an ? <section><h4>Laatste aankondiging</h4><a class="mn" href={H(`/vak/${c.pk}/aankondigingen${anns ? '/' + an.id : ''}`)}><span class="m"><b class="two-l">{an.title}</b><small>{cap(agoIn(an.date))}{an.read ? '' : ', nog niet gelezen'}</small></span></a></section> : null}
      {fresh.length ? <section><h4>Nieuw of gewijzigd</h4>{fresh.map((x) => <Mini key={x.id} href={H(`/vak/${c.pk}/inhoud/${x.id}`)} k={kindOf(x)} t={nameOf(x, true)} s={x.date ? cap(agoIn(x.date)) : itemMeta(x)} />)}</section> : null}
      {(c.staff || []).length ? <section><h4>{say(c, 'Lesgevers')}<a class="more" href={H(`/vak/${c.pk}/inhoud/deelnemers`)}>Iedereen</a></h4>{c.staff.slice(0, 5).map((s) => { const b = <><Avatar name={s.name} size={32} color={c.color} /><span class="m"><b>{s.name}</b><small>{say(c, s.role)}</small></span>{s.email ? <I.Mail size={16} /> : null}</>; return s.email ? <a key={s.name} class="mn" href={mailto([s], c.title)} target="_blank" rel="noopener" title={'Mail ' + s.name}>{b}</a> : <div class="mn" key={s.name}>{b}</div>; })}</section> : null}
    </aside>
  );
}
export function ItemRow({ x, pk, sub }) {
  return (
    <a class="rw" href={H(`/vak/${pk}/inhoud/${x.id}`)}>
      <KindIcon kind={kindOf(x)} size={36} />
      <span class="m"><b>{nameOf(x)}</b><small>{sub || [itemMeta(x), x.date && isLeaf(x) ? dDate(x.date) : ''].filter(Boolean).join(' · ')}</small></span>
      <span class="e"><State x={x} /></span>
    </a>
  );
}
/** a pdf in Chrome's own viewer. The file is fetched first, because Toledo offers it as a download. */
function PdfView({ f, title }) {
  const [u, setU] = useState(''), [bad, setBad] = useState(false);
  useEffect(() => {
    if (api.demo) return undefined;
    let mine = '', on = true; setU(''); setBad(false);
    openFile(f.url).then((r) => r.blob()).then((b) => { if (!on) return; mine = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); setU(mine); }).catch(() => { if (on) setBad(true); });
    return () => { on = false; if (mine) URL.revokeObjectURL(mine); };
  }, [f.url]);
  if (api.demo) return <div class="pdf">{[0, 1].map((p) => <div class="pdf-p" key={p}>{p === 0 ? <><b>{title}</b><i style={{ width: '46%' }} /></> : null}{Array.from({ length: p ? 13 : 9 }, (_, i) => <i key={i} style={{ width: `${[96, 91, 98, 88, 94, 62, 0, 95, 90, 97, 84, 93, 55][i]}%` }} />)}</div>)}</div>;
  if (bad && f.view) return <iframe class="pdf-f" src={f.view} title={title} />;
  if (bad) return <div class="nof"><KindIcon kind="pdf" size={64} /><b>Dit bestand opent hier niet</b><p>Download het, of open het in een nieuw tabblad.</p></div>;
  return u ? <iframe class="pdf-f" src={u + '#view=FitH&navpanes=0'} title={title} /> : <div class="pdf-f wait"><i class="spin" />Het bestand wordt geopend</div>;
}
const isText = (e, f) => /^(txt|csv|md|tex|bib|json|xml|py|r|rmd|do|sas|sql|m|java|js|c|cpp|cs|dat)$/.test(e) && f.size < 4e5;
function TextView({ f }) {
  const { data, loading } = useData('~txt:' + f.url, () => openFile(f.url).then((r) => r.text()), 36e5);
  return loading ? <Skel n={8} h={16} /> : data == null ? <p class="sub">Dit bestand opent hier niet. Je kan het wel downloaden.</p> : <pre class="txtf">{data}</pre>;
}
function FileView({ x }) {
  const f = x.file, e = String(f.ext || '').toLowerCase();
  return (
    <>
      {e === 'pdf' ? <PdfView f={f} title={x.title} /> : isPic(e) ? <img class="pic" src={f.url} alt={x.title} />
        : isText(e, f) && !api.demo ? <TextView f={f} /> : f.view && !api.demo ? <iframe class="pdf-f" src={f.view} title={x.title} />
          : <div class="nof"><KindIcon kind={extKind(e)} size={64} /><b>{f.name}</b><p>Chrome toont {e ? `een ${e.toUpperCase()}-bestand` : 'dit bestand'} niet zelf. Download het en open het in het juiste programma.</p></div>}
    </>
  );
}
/** a page the teacher wrote: text, files, weblectures and questions in the order they were put */
function Doc({ c, x }) {
  const at = { pk: c.pk, id: x.id, files: x.files, videos: x.videos }, P = x.parts || [];
  if (!P.length) return <Empty icon={I.FileText} title="Deze pagina is leeg">{say(c, 'De docent zette er nog niets op.')}</Empty>;
  return P.map((p, i) => {
    if (p.html) return <Html key={i} html={p.html} at={at} />;
    const y = p.item, idx = (l, f) => (l || []).findIndex(f);
    return (
      <div class="emb" key={y.id}>{
        y.kind === 'file' ? (isPic(y.file.ext) ? <img class="pic" src={y.file.url} alt={y.title} loading="lazy" /> : <FileCard f={y.file} title={y.title} href={partHref(at, 'f', idx(at.files, (f) => f.file.url === y.file.url))} />)
          : y.kind === 'video' ? <VideoCard v={y.video} title={y.title} href={partHref(at, 'v', idx(at.videos, (v) => v.id === y.video.id))} />
            : y.kind === 'link' ? <ToolCard t={y.title} s={y.url} url={y.url} icon={I.Link} k="#4a86a8" />
              : <ToolCard t={y.title === 'Zonder titel' ? 'Vraag op deze pagina' : y.title} s="Beantwoorden kan in de originele Toledo" url={api.original(c.pk)} icon={I.ListChecks} k="#8a63b8" />
      }</div>
    );
  });
}
/** a page that was not read yet is read now, before its turn */
function Later({ c, x }) {
  const [err, setErr] = useState(null);
  const get = () => { setErr(null); Promise.resolve(api.page(c.pk, x)).catch((e) => setErr(e || new Error('?'))); };
  useEffect(() => { get(); }, [x.id]);
  return err ? <Oops title="Deze pagina laadt niet" err={err} reload={get} /> : <Skel n={6} h={18} />;
}
function Task({ c, x }) {
  const { data: d, loading } = useData(api.task ? `task:${c.pk}:${x.id}` : null, () => api.task(c.pk, x.id), 2 * 6e4);
  const t = { ...(x.task || {}), ...(d || {}) }, due = t.due || x.due, late = due && due < now(), sent = t.sent || x.state === 'done', quiz = x.kind === 'quiz', busy = !sent && t.used > 0, w = loading ? '...' : '';
  const there = (text) => (
    <div class="go">
      <Btn kind="pri" icon={I.PenLine} href={api.taskUrl ? api.taskUrl(c.pk, x) : undefined} onClick={api.taskUrl ? undefined : () => toast('In de extensie opent hier het invulscherm van Toledo zelf.')}>{quiz ? (sent ? 'Je pogingen bekijken' : busy ? 'Verder met de test' : 'Test openen') : sent ? 'Je indiening bekijken' : busy ? 'Verder met je opdracht' : 'Opdracht openen'}</Btn>
      <span class="sub small">{text || 'Invullen en indienen gebeurt in het scherm van Toledo zelf, zodat er niets mis kan gaan met je antwoorden.'}</span>
    </div>);
  return (
    <>
      <div class="facts">
        <span><small>Deadline</small><b class={cx(due && !late && !sent && due - now() < 2 * DAY && 'c-red')}>{due ? `${cap(relDay(due))}, ${hm(due)}` : w || 'Geen'}</b>{due ? <em>{late ? 'voorbij' : left(due)}</em> : null}</span>
        <span><small>Punten</small><b>{t.points ? 'Op ' + t.points : w || 'Geen punten'}</b></span>
        <span><small>Pogingen</small><b>{t.tries ? (t.tries === 'Onbeperkt' ? 'Onbeperkt' : `${t.used || 0} van ${t.tries}`) : w || 'Niet bekend'}</b>{t.tries === 'Onbeperkt' && t.used ? <em>{plural(t.used, 'keer', 'keer')} gedaan</em> : null}</span>
        <span><small>Status</small><b>{sent ? 'Ingediend' : busy ? 'Bezig, nog niet ingediend' : w || 'Nog niet gestart'}</b>{sent && t.on ? <em>{dDate(t.on)}, {hm(t.on)}</em> : null}</span>
      </div>
      {t.group ? <Note icon={I.Users}>Dit is een groepsopdracht: één indiening telt voor je hele groep. <a class="lk" href={H(`/vak/${c.pk}/groepen`)}>Bekijk je groep</a>.</Note> : null}
      {t.time ? <Note icon={I.Timer}>Zodra je begint, heb je {plural(t.time, 'minuut', 'minuten')} tijd.</Note> : null}
      {t.text ? <Html html={t.text} at={{ pk: c.pk }} /> : null}
      {!t.text && (t.files || []).length ? <div class="fcs">{t.files.map((f) => <FileCard f={f.file || f} title={f.title} key={f.id || f.name} />)}</div> : null}
      {!quiz && t.col && api.assignment ? <HandIn c={c} x={x} t={t} there={there} /> : loading ? null : there()}
    </>
  );
}
function Body({ c, x }) {
  if (x.lazy) return <Later c={c} x={x} />;
  if (x.kind === 'doc') return <Doc c={c} x={x} />;
  if (x.kind === 'file') return <FileView x={x} />;
  if (x.kind === 'quiz' || x.kind === 'task') return <Task c={c} x={x} />;
  const sub = x.sub ? <p class="txt" style={{ marginBottom: 14 }}>{x.sub}</p> : null;
  if (!isLeaf(x)) return x.kids && x.kids.length ? <>{sub}<div class="rows">{x.kids.map((k) => <ItemRow x={k} pk={c.pk} key={k.id} />)}</div></> : <>{sub}<Empty icon={I.FolderOpen} title="Deze map is leeg" /></>;
  if (x.kind === 'link') return <>{sub}<p class="sub ell">{x.url}</p><div class="go"><Btn kind="pri" icon={I.ExternalLink} href={x.url} newTab>Website openen</Btn></div></>;
  if (x.kind === 'forum') return <>{sub}<div class="go"><Btn kind="pri" icon={I.MessagesSquare} href={H(`/vak/${c.pk}/discussies${x.fid ? '/' + x.fid : ''}`)}>Naar de discussie</Btn></div></>;
  if (x.kind === 'lti') return <>{sub}<div class="go"><Btn kind="pri" icon={I.ExternalLink} href={x.url} newTab>Openen</Btn><span class="sub small">Dit is een oefenplatform of tool buiten Toledo. Je wordt vanzelf aangemeld.</span></div></>;
  return <>{sub}<div class="go"><Btn kind="pri" icon={I.ExternalLink} href={api.original(c.pk)} newTab>Openen in de originele Toledo</Btn></div></>;
}

/** what you opened, over the course: a file gets all the room, everything else reads as a page */
function Sheet({ c, list, id, close }) {
  const all = useMemo(() => flatten(list), [list]), el = useRef(null);
  const ex = EXTRA[id], o = ex ? null : locate(all, id), open = o && isLeaf(o.x) ? o.x.id : '';
  const st = useS(), big = !!st.focus;
  useEffect(() => { if (open) savePref('at:' + c.pk, { id: open, t: now() }); }, [open]); // to go on from here the next time
  useEffect(() => { if (el.current) el.current.focus({ preventScroll: true }); }, [id]);
  const x = o && o.x;
  const f = x && x.kind === 'file' ? x.file : null, film = x && (x.kind === 'video' || (f && (isFilm(f) || isSound(f)))), full = f && (String(f.ext).toLowerCase() === 'pdf' || (f.view && !isPic(f.ext))) && !api.nofull;
  useEffect(() => { const f = (e) => { if (e.key === 'Escape' && !film && !e.defaultPrevented && !document.fullscreenElement && !S.pal) { e.preventDefault(); close(); } }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [close]);
  // a click in a pdf gives the keyboard to Chrome's own reader, and then Esc never gets here. On our bar it is ours again; only there,
  // because without the keyboard that reader can't copy what you selected in it
  const mine = () => { const r = el.current, a = r && r.getRootNode().activeElement; if (a && a.tagName === 'IFRAME' && r.contains(a)) r.focus({ preventScroll: true }); };
  const leaf = all.filter((y) => isLeaf(y.x));
  // a page with several files: the arrows go through those first
  const row = leaf.flatMap(({ x: y }) => [y.id, ...inside(y)[1].map((v, i) => `${y.id}~v${i}`), ...inside(y)[0].map((f, i) => (isPic(f.file.ext) ? '' : `${y.id}~f${i}`))]).filter(Boolean), at = row.indexOf(String(id)), prev = at > 0 ? row[at - 1] : '', next = at >= 0 && row[at + 1] ? row[at + 1] : '';
  const where = o ? o.up.map((u) => u.title).join(' / ') : '', arrow = (to, Ic, label) => (to ? <a class="ib" href={H(`/vak/${c.pk}/inhoud/${to}`)} title={`${label}: ${nameOf(locate(all, to).x, true)}`} aria-label={label}><Ic size={18} /></a> : <span class="ib off"><Ic size={18} /></span>);
  if (film) return <Player key={x.id} c={c} x={f ? { ...x, video: filmOf(f, x.title) } : x} close={close} />; // a screen of its own
  return (
    <div class={cx('sh', big && 'big')} onPointerDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div class="sh-b" role="dialog" aria-label={ex ? ex[0] : x ? nameOf(x) : 'Onderdeel'} tabIndex={-1} ref={el}>
        <header class="sh-h" onPointerMove={mine}>
          {x ? <KindIcon kind={kindOf(x)} size={34} /> : null}
          <span class="m"><h2 title={x ? nameOf(x) : undefined}>{ex ? ex[0] : x ? nameOf(x) : 'Niet gevonden'}</h2><small>{ex ? say(c, ex[1]) : x ? [f ? [String(f.ext || '').toUpperCase(), fsize(f.size)].filter(Boolean).join(', ') : '', where || c.title].filter(Boolean).join(' · ') : c.title}</small></span>
          {x ? <span class="sh-n">{arrow(prev, I.ChevronLeft, 'Vorige')}{arrow(next, I.ChevronRight, 'Volgende')}</span> : null}
          {x && isLeaf(x) && x.mark && !x.part ? <button type="button" class={cx('done-b', x.state === 'done' && 'on')} onClick={() => setDone(c.pk, x, x.state !== 'done')} title={x.state === 'done' ? 'Klik om dit weer open te zetten' : 'Zet er een vinkje bij, ook op Toledo zelf'}><I.CircleCheck size={17} />{x.state === 'done' ? 'Afgewerkt' : 'Afgewerkt?'}</button> : null}
          {f ? <><Btn small icon={I.ExternalLink} title="Openen in een nieuw tabblad" href={f.url} newTab /><Btn kind="pri" small icon={I.Download} onClick={() => save(f)}>Downloaden</Btn></> : null}
          <IconBtn icon={big ? I.Minimize2 : I.Maximize2} size={17} label={big ? 'Kleiner' : 'Volledig venster'} onClick={() => savePref('focus', !big)} class="sh-x" />
          <IconBtn icon={I.X} label="Sluiten (Esc)" onClick={close} />
        </header>
        {full ? <div class="sh-f" key={x.id}>{x.note ? <p class="txt nt1">{x.note}</p> : null}<FileView x={x} /></div> : (
          <div class="scroll sh-s" key={id}><div class={cx('rd', ex && id !== 'ects' && 'wide')}>
            {ex ? (() => { const V = ex[2]; return <V c={c} />; })() : !x ? <Empty icon={I.FileText} title={say(c, 'Dit onderdeel staat niet meer in het vak')} action={<Btn onClick={close}>Naar het vak</Btn>}>{say(c, 'De docent heeft het weggehaald of verborgen.')}</Empty> : <Body c={c} x={x} />}
          </div></div>)}
      </div>
    </div>
  );
}

/* ---- all files, all weblectures */
const Reading = ({ n }) => (n ? <span class="sub small rdg"><i class="spin" />Nog {plural(n, 'pagina', "pagina's")} aan het nakijken</span> : null);
const group = (e) => ({ pdf: 'PDF', ppt: 'Slides', pptx: 'Slides', doc: 'Word', docx: 'Word', xls: 'Excel', xlsx: 'Excel', png: 'Afbeeldingen', jpg: 'Afbeeldingen', jpeg: 'Afbeeldingen', gif: 'Afbeeldingen', mp4: 'Video', m4v: 'Video', mov: 'Video', webm: 'Video' })[e] || 'Andere';
function Files({ c, list }) {
  const [q, setQ] = useState(''), [sel, setSel] = useState(new Set()), [k, setK] = useState(''), [by, setBy] = useState(['date', -1]);
  const all = useMemo(() => {
    const o = [], seen = new Set(), put = (y) => { if (y.f.url !== '#' && seen.has(y.f.url)) return; seen.add(y.f.url); o.push({ ...y, k: `${y.id} ${o.length}` }); }; // a task may have several files
    walk(list, (x, up) => {
      const p = up.map((u) => u.title).join(' / ');
      if (x.kind === 'file') put({ id: x.id, t: x.title, f: x.file, d: x.date || 0, p });
      else [...(x.files || []), ...((x.task && x.task.files) || [])].forEach((f) => put({ id: /~f\d+$/.test(f.id) ? f.id : x.id, t: f.title, f: f.file, d: x.date || 0, p: [p, x.title].filter(Boolean).join(' / ') }));
    });
    return o;
  }, [list]);
  const kinds = [...new Set(all.map((x) => group(x.f.ext)))], lazy = flatten(list).filter((o) => o.x.lazy).length;
  const show = all.filter((x) => (!k || group(x.f.ext) === k) && matches(x.t + ' ' + x.p, q)).sort((a, b) => { const v = { t: [a.t.toLowerCase(), b.t.toLowerCase()], date: [a.d, b.d], size: [a.f.size || 0, b.f.size || 0] }[by[0]]; return (v[0] > v[1] ? 1 : v[0] < v[1] ? -1 : 0) * by[1]; });
  const tog = (id) => { const s = new Set(sel); if (s.has(id)) s.delete(id); else s.add(id); setSel(s); };
  const pick = show.filter((x) => sel.has(x.k)), size = pick.reduce((s, x) => s + (x.f.size || 0), 0);
  const many = async (l) => { setSel(new Set()); toast(`${plural(l.length, 'bestand wordt', 'bestanden worden')} gedownload, in een map "${c.title}" bij je downloads`); for (const x of l) if (!(await save(x.f, c.title))) break; };
  const Th = ({ id, children }) => <button type="button" class={cx('th', by[0] === id && 'on')} onClick={() => setBy([id, by[0] === id ? -by[1] : id === 't' ? 1 : -1])}>{children}{by[0] === id ? (by[1] > 0 ? <I.ChevronUp size={14} /> : <I.ChevronDown size={14} />) : null}</button>;
  if (!all.length) return lazy ? <div class="tabp"><Reading n={lazy} /><Skel n={6} h={46} /></div> : <Empty icon={I.FolderOpen} title={say(c, 'Nog geen bestanden in dit vak')} />;
  return (
    <div class="tabp">
      <div class="bar"><div style={{ width: 280 }}><Find value={q} onInput={setQ} placeholder="Zoek in de bestanden" /></div><div class="chips"><Chip on={!k} onClick={() => setK('')}>Alles</Chip>{kinds.length > 1 ? kinds.map((x) => <Chip on={k === x} onClick={() => setK(k === x ? '' : x)} key={x}>{x}</Chip>) : null}</div><Reading n={lazy} /><span class="sp" />
        {pick.length ? <><span class="sub">{plural(pick.length, 'bestand', 'bestanden')}, {fsize(size)}</span><Btn kind="pri" icon={I.Download} onClick={() => many(pick)}>Downloaden</Btn></> : <Btn icon={I.Download} disabled={!show.length} onClick={() => many(show)}>Alles downloaden</Btn>}
      </div>
      <div class="tb files" role="table">
        <div class="tb-h"><label class="cb"><input type="checkbox" checked={pick.length > 0 && pick.length === show.length} onChange={(e) => setSel(e.currentTarget.checked ? new Set(show.map((x) => x.k)) : new Set())} aria-label="Alles kiezen" /><i><I.Check size={13} /></i></label><Th id="t">Naam</Th><span class="th">Waar in het vak</span><Th id="date">Gewijzigd</Th><Th id="size">Grootte</Th><span /></div>
        {show.map((x) => (
          <div class={cx('tb-r', sel.has(x.k) && 'on')} key={x.k}>
            <label class="cb"><input type="checkbox" checked={sel.has(x.k)} onChange={() => tog(x.k)} aria-label={'Kies ' + x.t} /><i><I.Check size={13} /></i></label>
            <a class="tb-n" href={H(`/vak/${c.pk}/inhoud/${x.id}`)}><KindIcon kind={extKind(x.f.ext)} size={32} /><b>{x.t}</b></a>
            <span class="sub ell" title={x.p}>{x.p || 'Bovenaan'}</span><span class="sub">{x.d ? dDate(x.d) : ''}</span><span class="sub num">{fsize(x.f.size)}</span>
            <IconBtn icon={I.Download} size={17} label="Downloaden" onClick={() => save(x.f)} />
          </div>
        ))}
        {!show.length ? <p class="sub" style={{ padding: 24 }}>Geen bestanden met deze zoekwoorden.</p> : null}
      </div>
    </div>
  );
}
/** every weblecture: on its own, inside a page, or put on Toledo as an ordinary film file */
export const lectures = (list) => flatten(list).flatMap(({ x, up }) => {
  const one = (id, t, v, p) => ({ id, t, v, rec: recorded(t), d: (recorded(t) || {}).at || x.date || 0, p, done: x.state === 'done' }), top = up.length ? up[up.length - 1].title : '';
  if (x.kind === 'video') return [one(x.id, x.title, x.video, top)];
  if (x.kind === 'file') return isFilm(x.file) ? [one(x.id, x.title, filmOf(x.file, x.title), top)] : [];
  return [...(x.videos || []).map((v, i) => one(`${x.id}~v${i}`, v.title || x.title, v, x.title)), ...(x.files || []).flatMap((f, i) => (isFilm(f.file) ? [one(`${x.id}~f${i}`, f.title, filmOf(f.file, f.title), x.title)] : []))];
});
function Videos({ c, list }) {
  const all = useMemo(() => lectures(list).sort((a, b) => b.d - a.d), [list]), lazy = flatten(list).filter((o) => o.x.lazy).length;
  const { data: have } = useData(api.transcript && api.transcripts ? '~trs' : null, () => api.transcripts(), 3e4);
  const [q, setQ] = useState(''), [wide, setWide] = useState('');
  // how long they are: asked once for all of them together
  const unknown = api.video ? all.filter((x) => !x.v.yt && !x.v.file && !secOf(x.v)).map((x) => x.v) : [];
  const { data: lens } = useData(unknown.length ? '~len:' + c.pk : null, () => api.video.lengths(unknown), 6 * 36e5);
  useEffect(() => { if (lens) learnSecs(lens); }, [lens]);
  const mine = useMemo(() => all.filter((x) => (have || []).includes(x.v.id)), [all, have]), deep = mine.length > 0 && q.trim().length > 2;
  const { data: texts } = useData(deep ? `~said:${c.pk}:${mine.length}` : null, () => api.said(mine.map((x) => x.v.id)), 6e4);
  const said = useMemo(() => (deep && texts ? mine.map((x) => ({ x, l: paragraphs(texts[x.v.id]).filter((p) => fold(p.text).includes(fold(q.trim()))).map((p) => ({ text: p.text, a: moment(p, texts[x.v.id], q) })) })).filter((h) => h.l.length) : []), [q, texts, mine]);
  if (!all.length) return lazy ? <div class="tabp"><Reading n={lazy} /><Skel n={3} h={150} /></div> : <Empty icon={I.Video} title={say(c, 'Nog geen weblectures in dit vak')}>Zodra een opname in het vak staat, vind je ze hier terug.</Empty>;
  const show = all.filter((x) => matches(x.t + ' ' + x.p, q)), to = (x, t) => { jump.id = x.v.id; jump.t = t; go(`/vak/${c.pk}/inhoud/${x.id}`); };
  return (
    <div class="tabp">
      {all.length > 8 || mine.length || lazy ? <div class="bar">{all.length > 8 || mine.length ? <div style={{ width: mine.length ? 380 : 280 }}><Find value={q} onInput={setQ} placeholder={mine.length ? 'Zoek een weblecture of iets dat gezegd is' : 'Zoek een weblecture'} /></div> : null}<Reading n={lazy} /></div> : null}
      {q.trim() ? null : <Note icon={__STORE__ ? I.Captions : I.Download}>{api.transcript ? `Je kan elke weblecture ${__STORE__ ? '' : 'downloaden en '}laten uitschrijven. Uitschrijven ` + 'gebeurt op je eigen computer, niemand anders krijgt de opname.' : __STORE__ ? 'Open een weblecture om ze te bekijken.' : 'Open een weblecture om ze te bekijken of te downloaden.'}</Note>}
      {q.trim() && !show.length && !said.length ? <Empty icon={I.Search} title="Niets gevonden">{mine.length ? 'We zochten in de titels en in de lessen die uitgeschreven zijn.' : 'Laat een weblecture uitschrijven, dan kan je hier ook zoeken in wat er gezegd is.'}</Empty> : null}
      {said.length ? <div class="said"><h3>Gezegd in de les</h3>{said.map(({ x, l }) => (
        <div key={x.id} class="said-l"><b>{filmName(x.t)}</b><small>{plural(l.length, 'keer', 'keer')}</small>
          {(wide === x.id ? l : l.slice(0, 3)).map((p) => <button type="button" class="tl" key={p.a} onClick={() => to(x, p.a)}><small>{dur(p.a)}</small><span><Mark text={around(p.text, q.trim())} q={q} whole /></span></button>)}
          {l.length > 3 && wide !== x.id ? <button type="button" class="lk" onClick={() => setWide(x.id)}>Alle {l.length} tonen</button> : null}
        </div>))}</div> : null}
      <div class="vids">
        {show.map((x) => (
          <a class="vid" href={H(`/vak/${c.pk}/inhoud/${x.id}`)} key={x.id} style={cvars(c.color)}>
            <span class="vid-p"><Thumb v={x.v} code={x.id + x.t} color={c.color} /><i class="pl"><I.Play size={20} /></i>{secOf(x.v) ? <em>{durWords(secOf(x.v))}</em> : null}<Seen v={x.v} /></span>
            <span class="vid-t"><b>{filmName(x.t)}</b><small>{[x.rec ? x.rec.room : '', x.p, x.d && !x.rec ? dDate(x.d) : ''].filter(Boolean).join(' · ')}</small>{(have || []).includes(x.v.id) ? <Tag tone="green" icon={I.Captions}>Transcript klaar</Tag> : x.done ? <Tag icon={I.Check}>Afgewerkt</Tag> : null}</span>
          </a>
        ))}
      </div>
    </div>
  );
}

const LISTS = ['bestanden', 'weblectures'];
export function Content({ c, pk, id }) {
  const { data, loading, err, reload } = useContents(pk);
  const [q, setQ] = useState('');
  const list = data || [], all = useMemo(() => flatten(list), [data]);
  const o = id && !LISTS.includes(id) && !EXTRA[id] ? locate(all, id) : null, folder = o && !isLeaf(o.x) ? o.x.id : '';
  const cur = id && !LISTS.includes(id) && !folder ? id : ''; // what is open over the course
  const [under, setUnder] = useState(LISTS.includes(id) ? id : '');  // and what is under it
  useEffect(() => { if (!cur) setUnder(LISTS.includes(id) ? id : ''); }, [id]);
  const view = cur ? under : LISTS.includes(id) ? id : '', base = `/vak/${pk}/inhoud${view ? '/' + view : ''}`, close = () => go(base);
  if (err && !EXTRA[id]) return <Oops title="De inhoud laadt niet" err={err} reload={reload} />;
  const nv = lectures(list).length;
  return (
    <>
      <div class="scroll bd-s">
        <div class="bd-h">
          <Seg label="Weergave" value={view || 'inhoud'} onChange={(v) => go(`/vak/${pk}/inhoud${v === 'inhoud' ? '' : '/' + v}`)} items={[{ id: 'inhoud', label: 'Alles' }, { id: 'bestanden', label: 'Bestanden' }, { id: 'weblectures', label: 'Weblectures', n: nv || 0 }]} />
          {view || !list.length ? null : <Find value={q} onInput={setQ} placeholder={say(c, 'Zoek in dit vak')} />}
        </div>
        {loading && !data ? <div class="bd-g"><Skel n={6} h={64} /></div> : view === 'bestanden' ? <Files c={c} list={list} /> : view === 'weblectures' ? <Videos c={c} list={list} />
          : <div class="bd-g">{list.length ? <Board c={c} pk={pk} list={list} id={folder} q={q} /> : <Empty icon={I.Layers} title={say(c, 'Dit vak heeft nog geen inhoud')}>{say(c, 'Zodra de docent iets plaatst, verschijnt het hier.')}</Empty>}<Beside c={c} list={list} /></div>}
      </div>
      {cur ? loading && !data && !EXTRA[cur] ? <div class="sh"><div class="sh-b"><div class="rd"><Skel n={6} h={30} /></div></div></div> : <Sheet c={c} list={list} id={cur} close={close} /> : null}
    </>
  );
}
