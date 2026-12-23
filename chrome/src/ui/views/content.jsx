/* Tab Inhoud: an outline on the left, reading on the right. Plus every file and every weblecture of the course in one list. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Avatar, Btn, Chip, Empty, Find, I, IconBtn, KindIcon, Mark, Note, Seg, Skel, Tag, extKind } from '../kit.jsx';
import { Seen, Thumb } from '../thumb.jsx';
import { DueRow, FileCard, Html, Oops, Room, Split, ToolCard, VideoCard, dueWhat, filmOf, isFilm, isPic, isSound, itemMeta, jump, kindOf, mailto, partHref, posOf, save, secOf, learnSecs } from '../parts.jsx';
import { useAgenda, useUpdates } from '../shell.jsx';
import { api, go, H, mutate, savePref, toast, useData, useS } from '../store.js';
import { DAY, agoIn, around, cap, cvars, cx, dDate, dur, durWords, filmName, fold, fsize, hm, left, matches, now, plural, recorded, relDay, say } from '../util.js';
import { openFile } from '../../data/file.js';
import { EXTRA } from './extra.jsx';
import { moment, paragraphs, Player } from './player.jsx';

export const useContents = (pk) => useData('cont:' + pk, () => api.contents(pk), 3 * 6e4);
const walk = (l, f, up = []) => { for (const x of l || []) { f(x, up); if (x.kids) walk(x.kids, f, [...up, x]); } };
export const flatten = (l) => { const o = []; walk(l, (x, up) => o.push({ x, up })); return o; };
/** the open or closed folders of a course; what you open stays open */
const useOpen = (pk) => { const st = useS(); const k = 'open:' + pk; return [st[k] || {}, (id, v) => savePref(k, { ...(st[k] || {}), [id]: v })]; };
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

async function setDone(pk, x, done) {
  const put = (st) => mutate('cont:' + pk, (l) => { const m = (y) => (y.id === x.id ? { ...y, state: st } : y.kids ? { ...y, kids: y.kids.map(m) } : y); return (l || []).map(m); });
  put(done ? 'done' : undefined);
  try { await api.complete(pk, x.id, done); } catch (e) { put(x.state); toast((e && e.nl) || 'Dat is niet gelukt. Probeer het nog eens.'); }
}
const State = ({ x }) => (x.state === 'done' ? <I.CircleCheck size={16} class="st-ok" aria-label="Afgewerkt" /> : x.isNew ? <i class="new" title="Nieuw" /> : null);

function Tree({ pk, list, id, q }) {
  const [open, setOpen] = useOpen(pk);
  const el = useRef(null);
  const hit = useMemo(() => { if (!q.trim()) return null; const s = new Set(); walk(list, (x, up) => { if (matches(x.title, q)) { s.add(x.id); up.forEach((u) => s.add(u.id)); } }); return s; }, [list, q]);
  const path = useMemo(() => { const p = new Set(); walk(list, (x, up) => { if (x.id === id) up.forEach((u) => p.add(u.id)); }); return p; }, [list, id]);
  const isOpen = (x) => (hit ? true : open[x.id] !== undefined ? open[x.id] : path.has(x.id) || (x.state === 'started'));
  useEffect(() => { const e = el.current && el.current.querySelector('.on'); if (e) e.scrollIntoView({ block: 'nearest' }); }, [id]);
  const key = (e) => {
    const all = [...el.current.querySelectorAll('a.tr')], i = all.indexOf(e.composedPath()[0]); if (i < 0) return;
    if (e.key === 'ArrowDown' && all[i + 1]) all[i + 1].focus(); else if (e.key === 'ArrowUp' && all[i - 1]) all[i - 1].focus(); else if (e.key === 'ArrowRight' && all[i].dataset.f) setOpen(all[i].dataset.f, true); else if (e.key === 'ArrowLeft' && all[i].dataset.f) setOpen(all[i].dataset.f, false); else return;
    e.preventDefault();
  };
  const Row = ({ x, d }) => {
    if (hit && !hit.has(x.id)) return null;
    const f = !isLeaf(x), o = f && isOpen(x), kids = x.kids || [];
    return (
      <>
        <a class={cx('tr', x.id === id && 'on', f && 'fold')} style={{ '--d': d }} href={H(`/vak/${pk}/inhoud/${x.id}`)} data-f={f ? x.id : undefined} onClick={(e) => { if (f && x.id === id && o) { e.preventDefault(); setOpen(x.id, false); } else if (f) setOpen(x.id, true); }} title={x.title}>
          {f ? <button type="button" class={cx('tw', o && 'o')} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(x.id, !o); }} aria-label={o ? 'Dichtklappen' : 'Openklappen'} tabIndex={-1}><I.ChevronRight size={16} /></button> : null}
          <KindIcon kind={kindOf(x)} size={26} />
          <span class="m"><b>{nameOf(x, true)}</b>{f ? null : <small>{itemMeta(x)}</small>}</span><State x={x} />
        </a>
        {o ? (kids.length ? kids.map((k) => <Row x={k} d={d + 1} key={k.id} />) : x.kids ? <span class="tr-0" style={{ '--d': d + 1 }}>Lege map</span> : null) : null}
      </>
    );
  };
  return <div class="tree" ref={el} onKeyDown={key}>{list.map((x) => <Row x={x} d={0} key={x.id} />)}{hit && !hit.size ? <p class="tr-0" style={{ '--d': 0 }}>Niets gevonden in dit vak</p> : null}</div>;
}

/* ---- reading */
function Overview({ c, list }) {
  const { data: agenda } = useAgenda();
  const { data: ups } = useUpdates();
  const { data: anns } = useData('ann:' + c.pk, () => api.announcements(c.pk), 2 * 6e4);
  const t = now(), mine = (agenda || []).filter((x) => x.pk === c.pk);
  const next = mine.find((x) => (x.kind === 'les' || x.kind === 'examen') && x.end > t);
  const due = mine.filter((x) => x.kind === 'deadline' && x.end > t && !x.done).slice(0, 3);
  const flat = flatten(list), all = flat.map((o) => o.x).filter(isLeaf), was = useS()['at:' + c.pk], last = was && (locate(flat, was.id) || {}).x, stop = last && posOf(last.video || (isFilm(last.file) && filmOf(last.file)), secOf(last.video));
  const fresh = all.filter((x) => x.isNew || (x.date && x.date > t - 8 * DAY && x.date <= t)).sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || (b.date || 0) - (a.date || 0)).slice(0, 5);
  const an = anns ? anns.slice().sort((a, b) => b.date - a.date)[0] : (ups || []).find((u) => u.pk === c.pk && u.kind === 'announcement');
  return (
    <div class="rd ov">
      <div class="ov-g">
        {next || c.code ? <a class="ov-c next" href={H(`/vak/${c.pk}/kalender`)} style={cvars(c.color)}>
          <small>{next && next.kind === 'examen' ? 'Je examen' : next && next.extra ? 'In de kalender' : 'Volgende les'}</small>
          {next ? <><b>{cap(relDay(next.start))}{next.allDay ? '' : ` om ${hm(next.start)}`}</b><span>{next.extra ? next.title : next.form}{next.room ? <Room r={next.room} /> : null}</span></> : <><b>Geen lessen gepland</b><span>Bekijk de kalender van dit vak</span></>}
        </a> : null}
        {an ? <a class="ov-c" href={H(`/vak/${c.pk}/aankondigingen${anns ? '/' + an.id : ''}`)}><small>Laatste aankondiging, {agoIn(an.date)}</small><b class="two-l">{an.title}</b><span>{an.read ? 'Gelezen' : 'Nog niet gelezen'}</span></a> : null}
      </div>
      {due.length ? <section><div class="sec"><h2>Af te werken</h2></div><div class="rows">{due.map((d) => <DueRow d={{ ...d, sub: dueWhat(d) }} key={d.id} />)}</div></section> : null}
      {last && isLeaf(last) ? <section><div class="sec"><h2>Verder waar je was</h2></div><div class="rows"><ItemRow x={last} pk={c.pk} sub={stop ? `Verder kijken vanaf ${dur(stop)}` : ''} /></div></section> : null}
      {fresh.length ? <section><div class="sec"><h2>Nieuw of gewijzigd</h2></div><div class="rows">{fresh.map((x) => <ItemRow x={x} pk={c.pk} key={x.id} />)}</div></section> : null}
      {(c.staff || []).length ? <section><div class="sec"><h2>{say(c, 'Lesgevers')}</h2><a class="more" href={H(`/vak/${c.pk}/inhoud/deelnemers`)}>Alle deelnemers</a></div><div class="ppl">{c.staff.slice(0, 8).map((s) => { const b = <><Avatar name={s.name} size={38} color={c.color} /><span class="m"><b>{s.name}</b><small>{say(c, s.role)}</small></span>{s.email ? <I.Mail size={17} /> : null}</>; return s.email ? <a key={s.name} class="pp" href={mailto([s], c.title)} target="_blank" rel="noopener" title={'Mail ' + s.name}>{b}</a> : <div class="pp" key={s.name}>{b}</div>; })}</div></section> : null}
    </div>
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
      <div class="fbar"><span class="sub">{[e.toUpperCase(), fsize(f.size), x.date ? 'gewijzigd op ' + dDate(x.date) : ''].filter(Boolean).join(' · ')}</span><Btn kind="pri" small icon={I.Download} onClick={() => save(f)}>Downloaden</Btn><Btn small icon={I.ExternalLink} href={f.url} newTab>Nieuw tabblad</Btn></div>
      {x.note ? <p class="txt" style={{ marginBottom: 16 }}>{x.note}</p> : null}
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
      <div class="go">
        <Btn kind="pri" icon={I.PenLine} href={api.taskUrl ? api.taskUrl(c.pk, x) : undefined} onClick={api.taskUrl ? undefined : () => toast('In de extensie opent hier het invulscherm van Toledo zelf.')}>{quiz ? (sent ? 'Je pogingen bekijken' : busy ? 'Verder met de test' : 'Test openen') : sent ? 'Je indiening bekijken' : busy ? 'Verder met je opdracht' : 'Opdracht openen'}</Btn>
        <span class="sub small">Invullen en indienen gebeurt in het scherm van Toledo zelf, zodat er niets mis kan gaan met je antwoorden.</span>
      </div>
    </>
  );
}
function Body({ c, x, widen }) {
  if (x.lazy) return <Later c={c} x={x} />;
  if (x.kind === 'doc') return <Doc c={c} x={x} />;
  if (x.kind === 'video') return <Player c={c} x={x} widen={widen} />;
  if (x.kind === 'file') return isFilm(x.file) || isSound(x.file) ? <Player c={c} x={{ ...x, video: filmOf(x.file, x.title) }} widen={widen} /> : <FileView x={x} />;
  if (x.kind === 'quiz' || x.kind === 'task') return <Task c={c} x={x} />;
  const sub = x.sub ? <p class="txt" style={{ marginBottom: 14 }}>{x.sub}</p> : null;
  if (!isLeaf(x)) return x.kids && x.kids.length ? <>{sub}<div class="rows">{x.kids.map((k) => <ItemRow x={k} pk={c.pk} key={k.id} />)}</div></> : <>{sub}<Empty icon={I.FolderOpen} title="Deze map is leeg" /></>;
  if (x.kind === 'link') return <>{sub}<p class="sub ell">{x.url}</p><div class="go"><Btn kind="pri" icon={I.ExternalLink} href={x.url} newTab>Website openen</Btn></div></>;
  if (x.kind === 'forum') return <>{sub}<div class="go"><Btn kind="pri" icon={I.MessagesSquare} href={H(`/vak/${c.pk}/discussies${x.fid ? '/' + x.fid : ''}`)}>Naar de discussie</Btn></div></>;
  if (x.kind === 'lti') return <>{sub}<div class="go"><Btn kind="pri" icon={I.ExternalLink} href={x.url} newTab>Openen</Btn><span class="sub small">Dit is een oefenplatform of tool buiten Toledo. Je wordt vanzelf aangemeld.</span></div></>;
  return <>{sub}<div class="go"><Btn kind="pri" icon={I.ExternalLink} href={api.original(c.pk)} newTab>Openen in de originele Toledo</Btn></div></>;
}

function Reader({ c, list, id, focus, setFocus, widen }) {
  const all = useMemo(() => flatten(list), [list]);
  const o = EXTRA[id] ? null : locate(all, id), open = o && isLeaf(o.x) ? o.x.id : '';
  useEffect(() => { if (open) savePref('at:' + c.pk, { id: open, t: now() }); }, [open]); // to go on from here the next time
  if (EXTRA[id]) { const [t, s, V] = EXTRA[id]; return <div class="rd"><h2 class="rd-t">{t}</h2><p class="sub" style={{ margin: '2px 0 20px' }}>{say(c, s)}</p><V c={c} /></div>; }
  if (!o) return id ? <Empty icon={I.FileText} title={say(c, 'Dit onderdeel staat niet meer in het vak')} action={<Btn href={H(`/vak/${c.pk}/inhoud`)}>Naar het overzicht</Btn>}>{say(c, 'De docent heeft het weggehaald of verborgen.')}</Empty> : <Overview c={c} list={list} />;
  const { x, up, i: at } = o;
  const leaf = all.filter((y) => isLeaf(y.x)), li = leaf.findIndex((y) => y.x.id === all[at].x.id), prev = li > 0 ? leaf[li - 1].x : null, next = li >= 0 && leaf[li + 1] ? leaf[li + 1].x : null;
  const wide = x.kind === 'video' || (x.kind === 'file' && (x.file.ext === 'pdf' || isFilm(x.file)));
  return (
    <div class={cx('rd', wide && 'wide')} key={x.id}>
      <div class="rd-h">
        <div class="crumb"><a href={H(`/vak/${c.pk}/inhoud`)}>Inhoud</a>{up.map((u) => <span key={u.id}><I.ChevronRight size={13} /><a href={H(`/vak/${c.pk}/inhoud/${u.id}`)}>{u.title}</a></span>)}</div>
        <span class="rd-x">
          <IconBtn icon={focus ? I.PanelLeft : I.Maximize2} size={17} label={focus ? 'Overzicht tonen' : 'Breder lezen'} on={focus} onClick={() => setFocus(!focus)} />
        </span>
      </div>
      <div class="rd-tt"><h2 class="rd-t">{nameOf(x)}</h2>
        {isLeaf(x) && x.mark && !x.part ? <button type="button" class={cx('done-b', x.state === 'done' && 'on')} onClick={() => setDone(c.pk, x, x.state !== 'done')} title={x.state === 'done' ? 'Klik om dit weer open te zetten' : 'Zet er een vinkje bij, ook op Toledo zelf'}><I.CircleCheck size={17} />{x.state === 'done' ? 'Afgewerkt' : 'Afgewerkt?'}</button> : null}
      </div>
      <Body c={c} x={x} widen={widen} />
      {isLeaf(x) ? <div class="pn">{prev ? <a href={H(`/vak/${c.pk}/inhoud/${prev.id}`)}><I.ArrowLeft size={17} /><span><small>Vorige</small><b>{nameOf(prev, true)}</b></span></a> : <i />}{next ? <a class="n" href={H(`/vak/${c.pk}/inhoud/${next.id}`)}><span><small>Volgende</small><b>{nameOf(next, true)}</b></span><I.ArrowRight size={17} /></a> : <i />}</div> : null}
    </div>
  );
}

/* ---- all files, all weblectures */
const Reading = ({ n }) => (n ? <span class="sub small rdg"><i class="spin" />Nog {plural(n, 'pagina', "pagina's")} aan het nakijken</span> : null);
const group = (e) => ({ pdf: 'PDF', ppt: 'Slides', pptx: 'Slides', doc: 'Word', docx: 'Word', xls: 'Excel', xlsx: 'Excel', png: 'Afbeeldingen', jpg: 'Afbeeldingen', jpeg: 'Afbeeldingen', gif: 'Afbeeldingen', mp4: 'Video', m4v: 'Video', mov: 'Video', webm: 'Video' })[e] || 'Andere';
function Files({ c, list }) {
  const [q, setQ] = useState(''), [sel, setSel] = useState(new Set()), [k, setK] = useState(''), [by, setBy] = useState(['date', -1]);
  const all = useMemo(() => {
    const o = [], seen = new Set(), put = (y) => { if (y.f.url !== '#' && seen.has(y.f.url)) return; seen.add(y.f.url); o.push(y); };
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
  const pick = show.filter((x) => sel.has(x.id)), size = pick.reduce((s, x) => s + (x.f.size || 0), 0);
  const many = async (l) => { setSel(new Set()); toast(`${plural(l.length, 'bestand wordt', 'bestanden worden')} gedownload, in een map "${c.title}" bij je downloads`); for (const x of l) if (!(await save(x.f, c.title))) break; };
  const Th = ({ id, children }) => <button type="button" class={cx('th', by[0] === id && 'on')} onClick={() => setBy([id, by[0] === id ? -by[1] : id === 't' ? 1 : -1])}>{children}{by[0] === id ? (by[1] > 0 ? <I.ChevronUp size={14} /> : <I.ChevronDown size={14} />) : null}</button>;
  if (!all.length) return lazy ? <div class="tabp"><Reading n={lazy} /><Skel n={6} h={46} /></div> : <Empty icon={I.FolderOpen} title={say(c, 'Nog geen bestanden in dit vak')} />;
  return (
    <div class="scroll tabp">
      <div class="bar"><div style={{ width: 280 }}><Find value={q} onInput={setQ} placeholder="Zoek in de bestanden" /></div><div class="chips"><Chip on={!k} onClick={() => setK('')}>Alles</Chip>{kinds.length > 1 ? kinds.map((x) => <Chip on={k === x} onClick={() => setK(k === x ? '' : x)} key={x}>{x}</Chip>) : null}</div><Reading n={lazy} /><span class="sp" />
        {pick.length ? <><span class="sub">{plural(pick.length, 'bestand', 'bestanden')}, {fsize(size)}</span><Btn kind="pri" icon={I.Download} onClick={() => many(pick)}>Downloaden</Btn></> : <Btn icon={I.Download} disabled={!show.length} onClick={() => many(show)}>Alles downloaden</Btn>}
      </div>
      <div class="tb files" role="table">
        <div class="tb-h"><label class="cb"><input type="checkbox" checked={pick.length > 0 && pick.length === show.length} onChange={(e) => setSel(e.currentTarget.checked ? new Set(show.map((x) => x.id)) : new Set())} aria-label="Alles kiezen" /><i><I.Check size={13} /></i></label><Th id="t">Naam</Th><span class="th">Waar in het vak</span><Th id="date">Gewijzigd</Th><Th id="size">Grootte</Th><span /></div>
        {show.map((x) => (
          <div class={cx('tb-r', sel.has(x.id) && 'on')} key={x.id}>
            <label class="cb"><input type="checkbox" checked={sel.has(x.id)} onChange={() => tog(x.id)} aria-label={'Kies ' + x.t} /><i><I.Check size={13} /></i></label>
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
    <div class="scroll tabp">
      {all.length > 8 || mine.length || lazy ? <div class="bar">{all.length > 8 || mine.length ? <div style={{ width: mine.length ? 380 : 280 }}><Find value={q} onInput={setQ} placeholder={mine.length ? 'Zoek een weblecture of iets dat gezegd is' : 'Zoek een weblecture'} /></div> : null}<Reading n={lazy} /></div> : null}
      {q.trim() ? null : <Note icon={I.Download}>{api.transcript ? 'Je kan elke weblecture downloaden en laten uitschrijven. Uitschrijven gebeurt op je eigen computer, niemand anders krijgt de opname.' : 'Open een weblecture om ze te bekijken of te downloaden.'}</Note>}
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

export function Content({ c, pk, id }) {
  const { data, loading, err, reload } = useContents(pk);
  const st = useS();
  const [q, setQ] = useState('');
  const view = id === 'bestanden' ? 'bestanden' : id === 'weblectures' ? 'weblectures' : 'inhoud';
  const cur = view === 'inhoud' ? id : '';
  const [beside, setBeside] = useState(''); // the weblecture that has the room of the outline, for the text next to it
  const focus = !!st.focus || (!!cur && beside === cur);
  if (loading && !EXTRA[id]) return <div class="tabp"><Skel n={8} h={46} /></div>;
  if (err && !EXTRA[id]) return <Oops title="De inhoud laadt niet" err={err} reload={reload} />;
  const list = data || [], nv = lectures(list).length;
  const seg = <Seg label="Weergave" value={view} onChange={(v) => go(`/vak/${pk}/inhoud${v === 'inhoud' ? '' : '/' + v}`)} items={[{ id: 'inhoud', label: 'Inhoud' }, { id: 'bestanden', label: 'Bestanden' }, { id: 'weblectures', label: 'Weblectures', n: nv || 0 }]} />;
  if (view !== 'inhoud') return <div class="tabv"><div class="tabv-h">{seg}</div>{view === 'bestanden' ? <Files c={c} list={list} /> : <Videos c={c} list={list} />}</div>;
  if (!list.length && !EXTRA[id]) return <Empty icon={I.Layers} title={say(c, 'Dit vak heeft nog geen inhoud')}>{say(c, 'Zodra de docent iets plaatst, verschijnt het hier.')}</Empty>;
  return (
    <Split id="outline" width={352} hide={focus && !!cur} sel={!!cur} back={[H(`/vak/${pk}/inhoud`), say(c, 'Inhoud van dit vak')]} list={(
      <>
        <div class="ol-h">{seg}<Find value={q} onInput={setQ} placeholder={say(c, 'Zoek in dit vak')} /></div>
        <div class="scroll ol">{!q ? <a class={cx('tr', 'top', !cur && 'on')} style={{ '--d': 0 }} href={H(`/vak/${pk}/inhoud`)}><span class="ki" style={{ '--k': 'var(--accent)', width: 26, height: 26 }}><I.House size={14} /></span><span class="m"><b>Overzicht</b></span></a> : null}<Tree pk={pk} list={list} id={String(cur || '').split('~')[0]} q={q} /></div>
      </>
    )}>
      <div class="scroll rd-s" key={cur || 'top'}><Reader c={c} list={list} id={cur} focus={focus} setFocus={(v) => { setBeside(''); if (v !== !!st.focus) savePref('focus', v); }} widen={() => setBeside(cur)} /></div>
    </Split>
  );
}
