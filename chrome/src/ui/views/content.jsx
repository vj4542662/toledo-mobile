/* Tab Inhoud: an outline on the left, reading on the right. Plus every file and every weblecture of the course in one list. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Cover } from '../cover.jsx';
import { Avatar, Btn, Chip, Empty, Find, I, IconBtn, KindIcon, Note, Seg, Skel, Tag } from '../kit.jsx';
import { DueRow, FileCard, Html, Room, Split, itemMeta, kindOf, kindWord, mailto } from '../parts.jsx';
import { useAgenda, useUpdates } from '../shell.jsx';
import { api, go, H, mutate, savePref, toast, useData, useS } from '../store.js';
import { DAY, agoIn, cap, cvars, cx, dDate, dLong, durWords, fsize, hm, left, matches, now, plural, relDay } from '../util.js';
import { Player } from './player.jsx';

export const useContents = (pk) => useData('cont:' + pk, () => api.contents(pk), 3 * 6e4);
const walk = (l, f, up = []) => { for (const x of l || []) { f(x, up); if (x.kids) walk(x.kids, f, [...up, x]); } };
export const flatten = (l) => { const o = []; walk(l, (x, up) => o.push({ x, up })); return o; };
/** the open or closed folders of a course; what you open stays open */
const useOpen = (pk) => { const st = useS(); const k = 'open:' + pk; return [st[k] || {}, (id, v) => savePref(k, { ...(st[k] || {}), [id]: v })]; };
const isLeaf = (x) => !(x.kind === 'folder' || x.kind === 'module');

async function setDone(pk, x, done) {
  const put = (st) => mutate('cont:' + pk, (l) => { const m = (y) => (y.id === x.id ? { ...y, state: st } : y.kids ? { ...y, kids: y.kids.map(m) } : y); return (l || []).map(m); });
  put(done ? 'done' : undefined);
  try { await api.complete(pk, x.id, done); } catch { put(x.state); toast('Dat is niet gelukt. Probeer het nog eens.'); }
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
          <KindIcon kind={kindOf(x)} size={f ? 26 : 26} />
          <span class="m"><b>{x.title}</b>{f ? null : <small>{itemMeta(x)}</small>}</span><State x={x} />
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
  const t = now(), mine = (agenda || []).filter((x) => x.pk === c.pk);
  const next = mine.find((x) => (x.kind === 'les' || x.kind === 'examen') && x.end > t);
  const due = mine.filter((x) => x.kind === 'deadline' && x.end > t && !x.done).slice(0, 3);
  const all = flatten(list).map((o) => o.x).filter(isLeaf);
  const go1 = all.filter((x) => x.state === 'started').slice(0, 2);
  const fresh = all.filter((x) => x.isNew || (x.date && x.date > t - 8 * DAY && x.date <= t)).sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0) || (b.date || 0) - (a.date || 0)).slice(0, 5);
  const an = (ups || []).filter((u) => u.pk === c.pk && u.kind === 'announcement')[0];
  return (
    <div class="rd ov">
      <div class="ov-g">
        <a class="ov-c next" href={H(`/vak/${c.pk}/kalender`)} style={cvars(c.color)}>
          <small>{next ? (next.kind === 'examen' ? 'Je examen' : 'Volgende les') : 'Volgende les'}</small>
          {next ? <><b>{cap(relDay(next.start))} om {hm(next.start)}</b><span>{next.form}{next.room ? <Room r={next.room} /> : null}</span></> : <><b>Geen lessen gepland</b><span>Kijk in je agenda voor de rest</span></>}
        </a>
        {an ? <a class="ov-c" href={H(`/vak/${c.pk}/aankondigingen`)}><small>Laatste aankondiging, {agoIn(an.date)}</small><b>{an.title}</b><span>{an.read ? 'Gelezen' : 'Nog niet gelezen'}</span></a> : null}
      </div>
      {due.length ? <section><div class="sec"><h2>Af te werken</h2></div><div class="rows">{due.map((d) => <DueRow d={{ ...d, sub: d.what === 'quiz' ? 'Test' : 'Opdracht' }} key={d.id} />)}</div></section> : null}
      {go1.length ? <section><div class="sec"><h2>Verder waar je was</h2></div><div class="rows">{go1.map((x) => <ItemRow x={x} pk={c.pk} key={x.id} />)}</div></section> : null}
      {fresh.length ? <section><div class="sec"><h2>Nieuw in dit vak</h2></div><div class="rows">{fresh.map((x) => <ItemRow x={x} pk={c.pk} key={x.id} />)}</div></section> : null}
      {(c.staff || []).length ? <section><div class="sec"><h2>Lesgevers</h2></div><div class="ppl">{c.staff.map((s) => <a key={s.name} class="pp" href={mailto([s], c.title)} target="_blank" rel="noopener" title={'Mail ' + s.name}><Avatar name={s.name} size={38} color={c.color} /><span class="m"><b>{s.name}</b><small>{s.role}</small></span><I.Mail size={17} /></a>)}</div></section> : null}
    </div>
  );
}
export function ItemRow({ x, pk, sub }) {
  return (
    <a class="rw" href={H(`/vak/${pk}/inhoud/${x.id}`)}>
      <KindIcon kind={kindOf(x)} size={36} />
      <span class="m"><b>{x.title}</b><small>{sub || [itemMeta(x), x.date && isLeaf(x) ? dDate(x.date) : ''].filter(Boolean).join(' · ')}</small></span>
      <span class="e"><State x={x} /></span>
    </a>
  );
}
function PdfView({ f, title }) {
  if (api.demo) return <div class="pdf">{[0, 1].map((p) => <div class="pdf-p" key={p}>{p === 0 ? <><b>{title}</b><i style={{ width: '46%' }} /></> : null}{Array.from({ length: p ? 13 : 9 }, (_, i) => <i key={i} style={{ width: `${[96, 91, 98, 88, 94, 62, 0, 95, 90, 97, 84, 93, 55][i]}%` }} />)}</div>)}</div>;
  return <iframe class="pdf-f" src={f.view || f.url} title={title} />;
}
function Task({ c, x }) {
  const t = x.task || {}, late = x.due && x.due < now();
  return (
    <>
      <div class="facts">
        <span><small>Deadline</small><b class={cx(x.due && !late && x.due - now() < 2 * DAY && 'c-red')}>{x.due ? `${cap(relDay(x.due))}, ${hm(x.due)}` : 'Geen'}</b>{x.due ? <em>{late ? 'voorbij' : left(x.due)}</em> : null}</span>
        <span><small>Punten</small><b>{t.points ? 'Op ' + t.points : 'Telt niet mee'}</b></span>
        <span><small>Pogingen</small><b>{t.tries ? (t.tries === 'Onbeperkt' ? 'Onbeperkt' : `${t.used || 0} van ${t.tries}`) : '1'}</b></span>
        <span><small>Status</small><b>{x.state === 'done' ? 'Ingediend' : t.used ? 'Bezig' : 'Nog niet gestart'}</b></span>
      </div>
      {t.text ? <Html html={t.text} /> : null}
      {(t.files || []).length ? <div class="fcs">{t.files.map((f) => <FileCard f={f.file || f} title={f.title} key={f.id || f.name} />)}</div> : null}
      <div class="go">
        <Btn kind="pri" icon={I.PenLine} href={api.taskUrl ? api.taskUrl(c.pk, x) : undefined} onClick={api.taskUrl ? undefined : () => toast('In de extensie opent hier het invulscherm van Toledo zelf.')}>{x.kind === 'quiz' ? (t.used ? 'Verder met de test' : 'Test openen') : x.state === 'done' ? 'Je indiening bekijken' : 'Opdracht openen'}</Btn>
        <span class="sub small">Invullen en indienen gebeurt in het scherm van Toledo zelf, zodat er niets mis kan gaan met je antwoorden.</span>
      </div>
    </>
  );
}
const extra = {
  deelnemers: ['Deelnemers', ({ c }) => { const { data, loading } = useData('ppl:' + c.pk, () => api.people(c.pk), 6e5); const [q, setQ] = useState(''); if (loading) return <Skel n={6} />; return <><div style={{ maxWidth: 340, marginBottom: 14 }}><Find value={q} onInput={setQ} placeholder="Zoek een naam" /></div><div class="ppl">{(data || []).filter((p) => matches(p.name, q)).map((p) => <a class="pp" key={p.name} href={mailto([p])} target="_blank" rel="noopener"><Avatar name={p.name} size={38} color={p.staff ? c.color : 0} /><span class="m"><b>{p.name}</b><small>{p.role || 'Student'}</small></span><I.Mail size={17} /></a>)}</div></>; }],
};

function Reader({ c, list, id, focus, setFocus }) {
  const all = useMemo(() => flatten(list), [list]);
  const at = all.findIndex((o) => o.x.id === id);
  if (extra[id]) { const [t, V] = extra[id]; return <div class="rd"><h2 class="rd-t">{t}</h2><V c={c} /></div>; }
  if (id && ['collaborate', 'aanwezigheid', 'tools'].includes(id)) { const n = { collaborate: ['Class Collaborate', 'De online lessen en vergaderingen van dit vak.'], aanwezigheid: ['Aanwezigheden', 'Hoe vaak je aanwezig was, als de docent dat bijhoudt.'], tools: ['Boeken en tools', 'Extra leermiddelen die de docent aan dit vak koppelde.'] }[id]; return <div class="rd"><h2 class="rd-t">{n[0]}</h2><p class="sub">{n[1]}</p><div class="go"><Btn kind="pri" icon={I.ExternalLink} href={api.toolUrl ? api.toolUrl(c.pk, id) : undefined} newTab>Openen</Btn></div></div>; }
  if (at < 0) return id ? <Empty icon={I.FileText} title="Dit onderdeel staat niet meer in het vak" action={<Btn href={H(`/vak/${c.pk}/inhoud`)}>Naar het overzicht</Btn>} /> : <Overview c={c} list={list} />;
  const { x, up } = all[at];
  const leaf = all.filter((o) => isLeaf(o.x)), li = leaf.findIndex((o) => o.x.id === id), prev = li > 0 ? leaf[li - 1].x : null, next = li >= 0 ? leaf[li + 1] && leaf[li + 1].x : null;
  const wide = x.kind === 'video' || (x.kind === 'file' && x.file.ext === 'pdf');
  return (
    <div class={cx('rd', wide && 'wide')} key={x.id}>
      <div class="rd-h">
        <div class="crumb"><a href={H(`/vak/${c.pk}/inhoud`)}>Inhoud</a>{up.map((u) => <span key={u.id}><I.ChevronRight size={13} /><a href={H(`/vak/${c.pk}/inhoud/${u.id}`)}>{u.title}</a></span>)}</div>
        <span class="rd-x">
          <IconBtn icon={focus ? I.PanelLeft : I.Maximize2} size={17} label={focus ? 'Overzicht tonen' : 'Breder lezen'} on={focus} onClick={() => setFocus(!focus)} />
        </span>
      </div>
      <div class="rd-tt"><h2 class="rd-t">{x.title}</h2>
        {isLeaf(x) ? <button type="button" class={cx('done-b', x.state === 'done' && 'on')} onClick={() => setDone(c.pk, x, x.state !== 'done')}><I.CircleCheck size={17} />{x.state === 'done' ? 'Afgewerkt' : 'Afgewerkt?'}</button> : null}
      </div>
      {x.kind === 'doc' ? <><Html html={x.body} />{(x.files || []).length ? <div class="fcs">{x.files.map((f) => <FileCard f={f.file} title={f.title} key={f.id} />)}</div> : null}</>
        : x.kind === 'video' ? <Player c={c} x={x} />
          : x.kind === 'file' ? <><div class="fbar"><span class="sub">{[String(x.file.ext).toUpperCase(), fsize(x.file.size), x.date ? 'toegevoegd op ' + dDate(x.date) : ''].filter(Boolean).join(' · ')}</span><Btn kind="pri" small icon={I.Download} onClick={() => (api.download ? api.download(x.file) : toast('Bestand gedownload'))}>Downloaden</Btn><Btn small icon={I.ExternalLink} href={x.file.url} newTab>Nieuw tabblad</Btn></div>{x.file.ext === 'pdf' ? <PdfView f={x.file} title={x.title} /> : <div class="nof"><KindIcon kind={kindOf(x)} size={64} /><b>{x.file.name}</b><p>Een {kindWord(x)}-bestand toont Chrome niet zelf. Download het en open het in het juiste programma.</p></div>}</>
            : x.kind === 'link' ? <><p class="sub">{x.url}</p><div class="go"><Btn kind="pri" icon={I.ExternalLink} href={x.url} newTab>Website openen</Btn></div></>
              : x.kind === 'quiz' || x.kind === 'task' ? <Task c={c} x={x} />
                : !isLeaf(x) ? (x.kids && x.kids.length ? <>{x.sub ? <p class="sub" style={{ marginBottom: 14 }}>{x.sub}</p> : null}<div class="rows">{x.kids.map((k) => <ItemRow x={k} pk={c.pk} key={k.id} />)}</div></> : <Empty icon={I.FolderOpen} title="Deze map is leeg" />)
                  : <div class="go"><Btn kind="pri" icon={I.ExternalLink} href={x.url} newTab>Openen</Btn></div>}
      {isLeaf(x) ? <div class="pn">{prev ? <a href={H(`/vak/${c.pk}/inhoud/${prev.id}`)}><I.ArrowLeft size={17} /><span><small>Vorige</small><b>{prev.title}</b></span></a> : <i />}{next ? <a class="n" href={H(`/vak/${c.pk}/inhoud/${next.id}`)}><span><small>Volgende</small><b>{next.title}</b></span><I.ArrowRight size={17} /></a> : <i />}</div> : null}
    </div>
  );
}

/* ---- all files, all weblectures */
function Files({ c, list }) {
  const [q, setQ] = useState(''), [sel, setSel] = useState(new Set()), [k, setK] = useState('');
  const [by, setBy] = useState(['date', -1]);
  const all = useMemo(() => { const o = []; walk(list, (x, up) => { const p = up.map((u) => u.title).join(' / '); if (x.kind === 'file') o.push({ id: x.id, t: x.title, f: x.file, d: x.date || 0, p, open: x.id }); (x.files || []).concat((x.task && x.task.files) || []).forEach((f) => o.push({ id: f.id, t: f.title, f: f.file, d: f.date || x.date || 0, p: [p, x.title].filter(Boolean).join(' / '), open: x.id })); }); return o; }, [list]);
  const group = (e) => ({ pdf: 'PDF', ppt: 'Slides', pptx: 'Slides', doc: 'Word', docx: 'Word', xls: 'Excel', xlsx: 'Excel' })[e] || 'Andere';
  const kinds = [...new Set(all.map((x) => group(x.f.ext)))];
  const show = all.filter((x) => (!k || group(x.f.ext) === k) && matches(x.t + ' ' + x.p, q)).sort((a, b) => { const v = { t: [a.t, b.t], date: [a.d, b.d], size: [a.f.size || 0, b.f.size || 0] }[by[0]]; return (v[0] > v[1] ? 1 : v[0] < v[1] ? -1 : 0) * by[1]; });
  const tog = (id) => { const s = new Set(sel); if (s.has(id)) s.delete(id); else s.add(id); setSel(s); };
  const pick = show.filter((x) => sel.has(x.id)), size = pick.reduce((s, x) => s + (x.f.size || 0), 0);
  const save = (l) => { l.forEach((x) => api.download && api.download(x.f)); toast(`${plural(l.length, 'bestand wordt', 'bestanden worden')} gedownload`); setSel(new Set()); };
  const Th = ({ id, children }) => <button type="button" class={cx('th', by[0] === id && 'on')} onClick={() => setBy([id, by[0] === id ? -by[1] : id === 't' ? 1 : -1])}>{children}{by[0] === id ? (by[1] > 0 ? <I.ChevronUp size={14} /> : <I.ChevronDown size={14} />) : null}</button>;
  if (!all.length) return <Empty icon={I.FolderOpen} title="Nog geen bestanden in dit vak" />;
  return (
    <div class="scroll tabp">
      <div class="bar"><div style={{ width: 280 }}><Find value={q} onInput={setQ} placeholder="Zoek in de bestanden" /></div><div class="chips"><Chip on={!k} onClick={() => setK('')}>Alles</Chip>{kinds.map((x) => <Chip on={k === x} onClick={() => setK(k === x ? '' : x)} key={x}>{x}</Chip>)}</div><span class="sp" />
        {pick.length ? <><span class="sub">{plural(pick.length, 'bestand', 'bestanden')}, {fsize(size)}</span><Btn kind="pri" icon={I.Download} onClick={() => save(pick)}>Downloaden</Btn></> : <Btn icon={I.Download} disabled={!show.length} onClick={() => save(show)}>Alles downloaden</Btn>}
      </div>
      <div class="tb files" role="table">
        <div class="tb-h"><label class="cb"><input type="checkbox" checked={pick.length > 0 && pick.length === show.length} onChange={(e) => setSel(e.currentTarget.checked ? new Set(show.map((x) => x.id)) : new Set())} aria-label="Alles kiezen" /><i><I.Check size={13} /></i></label><Th id="t">Naam</Th><span class="th">Waar in het vak</span><Th id="date">Datum</Th><Th id="size">Grootte</Th><span /></div>
        {show.map((x) => (
          <div class={cx('tb-r', sel.has(x.id) && 'on')} key={x.id}>
            <label class="cb"><input type="checkbox" checked={sel.has(x.id)} onChange={() => tog(x.id)} aria-label={'Kies ' + x.t} /><i><I.Check size={13} /></i></label>
            <a class="tb-n" href={H(`/vak/${c.pk}/inhoud/${x.open}`)}><KindIcon kind={kindOf({ kind: 'file', file: x.f })} size={32} /><b>{x.t}</b></a>
            <span class="sub ell" title={x.p}>{x.p || 'Bovenaan'}</span><span class="sub">{x.d ? dDate(x.d) : ''}</span><span class="sub num">{fsize(x.f.size)}</span>
            <IconBtn icon={I.Download} size={17} label="Downloaden" onClick={() => (api.download ? api.download(x.f) : toast('Bestand gedownload'))} />
          </div>
        ))}
        {!show.length ? <p class="sub" style={{ padding: 24 }}>Geen bestanden met deze zoekwoorden.</p> : null}
      </div>
    </div>
  );
}
function Videos({ c, list }) {
  const all = useMemo(() => flatten(list).filter((o) => o.x.kind === 'video').sort((a, b) => (b.x.date || 0) - (a.x.date || 0)), [list]);
  const { data: have } = useData('trs', () => (api.transcripts ? api.transcripts() : []), 3e4);
  if (!all.length) return <Empty icon={I.Video} title="Nog geen weblectures in dit vak">Zodra een opname in het vak staat, vind je ze hier terug.</Empty>;
  return (
    <div class="scroll tabp">
      <Note icon={I.Captions}>Je kan elke weblecture downloaden en laten uitschrijven. Uitschrijven gebeurt op je eigen computer, niemand anders krijgt de opname.</Note>
      <div class="vids">
        {all.map(({ x, up }) => (
          <a class="vid" href={H(`/vak/${c.pk}/inhoud/${x.id}`)} key={x.id} style={cvars(c.color)}>
            <span class="vid-p">{x.video.thumb ? <img src={x.video.thumb} alt="" loading="lazy" /> : <Cover code={x.id + x.title} color={c.color} />}<i class="pl"><I.Play size={20} /></i><em>{durWords(x.video.sec)}</em></span>
            <span class="vid-t"><b>{x.title}</b><small>{[x.date ? cap(dLong(x.date)) : '', up.length ? up[up.length - 1].title : ''].filter(Boolean).join(' · ')}</small>{(have || []).includes(x.video.id) ? <Tag tone="green" icon={I.Captions}>Transcript klaar</Tag> : x.state === 'done' ? <Tag icon={I.Check}>Bekeken</Tag> : null}</span>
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
  const focus = !!st.focus;
  const cur = view === 'inhoud' ? id : '';
  if (loading) return <div class="tabp"><Skel n={8} h={46} /></div>;
  if (err) return <Empty icon={I.TriangleAlert} title="De inhoud laadt niet" action={<Btn icon={I.RefreshCw} onClick={reload}>Opnieuw proberen</Btn>}>Misschien ben je afgemeld, of is Toledo even niet bereikbaar.</Empty>;
  const list = data || [], all = flatten(list), nv = all.filter((o) => o.x.kind === 'video').length;
  const seg = <Seg label="Weergave" value={view} onChange={(v) => go(`/vak/${pk}/inhoud${v === 'inhoud' ? '' : '/' + v}`)} items={[{ id: 'inhoud', label: 'Inhoud' }, { id: 'bestanden', label: 'Bestanden' }, { id: 'weblectures', label: 'Weblectures', n: nv || 0 }]} />;
  if (view !== 'inhoud') return <div class="tabv"><div class="tabv-h">{seg}</div>{view === 'bestanden' ? <Files c={c} list={list} /> : <Videos c={c} list={list} />}</div>;
  if (!list.length) return <Empty icon={I.Layers} title="Dit vak heeft nog geen inhoud">Zodra de docent iets plaatst, verschijnt het hier.</Empty>;
  return (
    <Split id="outline" width={352} hide={focus && !!cur} sel={!!cur} back={[H(`/vak/${pk}/inhoud`), 'Inhoud van dit vak']} list={(
      <>
        <div class="ol-h">{seg}<Find value={q} onInput={setQ} placeholder="Zoek in dit vak" /></div>
        <div class="scroll ol">{!q ? <a class={cx('tr', 'top', !cur && 'on')} style={{ '--d': 0 }} href={H(`/vak/${pk}/inhoud`)}><span class="ki" style={{ '--k': 'var(--accent)', width: 26, height: 26 }}><I.House size={14} /></span><span class="m"><b>Overzicht</b></span></a> : null}<Tree pk={pk} list={list} id={cur} q={q} /></div>
      </>
    )}>
      <div class="scroll rd-s" key={cur || 'top'}><Reader c={c} list={list} id={cur} focus={focus} setFocus={(v) => savePref('focus', v)} /></div>
    </Split>
  );
}
