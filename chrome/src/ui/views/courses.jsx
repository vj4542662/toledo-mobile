/* Alle vakken, and enrolling in plain steps. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { Cover } from '../cover.jsx';
import { Btn, Chip, Empty, Explain, Find, I, IconBtn, Modal, Note, Pop, Seg, Skel, Tag } from '../kit.jsx';
import { CourseTile, Fix, Oops, Page, Source, failed, isNew, why } from '../parts.jsx';
import { SOURCES } from '../notices.js';
import { useCourses, useUpdates } from '../shell.jsx';
import { api, H, refresh, savePref, toast, useData, useS } from '../store.js';
import { cvars, cx, matches, plural, say } from '../util.js';
import { ColorPick, toggleFav } from './course.jsx';

const semName = (s) => (s === 1 ? 'Eerste semester' : s === 2 ? 'Tweede semester' : 'Hele jaar');
export function Courses() {
  const { data, loading, err, reload } = useCourses();
  const { data: ups } = useUpdates();
  const st = useS();
  const [q, setQ] = useState('');
  const years = [...new Set((data || []).map((c) => c.year).filter(Boolean))].sort().reverse();
  const [yr, setYr] = useState('');
  const y = yr || years[0], view = st.cView || 'tegels';
  const list = (data || []).filter((c) => (c.kind === 'community' || !c.year || c.year === y) && matches(c.title + ' ' + c.code + ' ' + (c.staff || []).map((s) => s.name).join(' '), q));
  const per = {}; (ups || []).forEach((u) => { if (isNew(u) && u.pk) per[u.pk] = (per[u.pk] || 0) + 1; });
  const G = [...[1, 2, 0].map((s) => [semName(s), list.filter((c) => c.kind === 'vak' && c.sem === s)]), ['Communities', list.filter((c) => c.kind === 'community')]].filter((g) => g[1].length);
  const Row = ({ c }) => (
    <div class={cx('cr', !c.open && 'off')} style={cvars(c.color)}>
      {c.open ? <a class="cr-m" href={H('/vak/' + c.pk)}><Cover code={c.code || c.title} color={c.color} src={c.img} /><span class="m"><b>{c.title}</b><small>{[c.code, (c.staff || []).slice(0, 2).map((s) => s.name).join(', ')].filter(Boolean).join(' · ')}</small></span></a> : <span class="cr-m"><Cover code={c.code || c.title} color={c.color} /><span class="m"><b>{c.title}</b><small>{[c.code, say(c, 'nog niet geopend door de docent')].filter(Boolean).join(' · ')}</small></span></span>}
      <span class="cr-e">{per[c.pk] ? <Tag tone="blue">{per[c.pk]} nieuw</Tag> : null}<span class="sub">{c.sp ? `${c.sp} studiepunten` : ''}</span>
        <Pop width={262} button={({ toggle }) => <button type="button" class="ib" title="Kleur kiezen" aria-label="Kleur kiezen" onClick={toggle}><i class="sqr" /></button>}><div class="mi-h">Kleur van dit vak</div><ColorPick c={c} /></Pop>
        <IconBtn icon={I.Star} label={c.fav ? 'Uit favorieten halen' : 'Bij je favorieten zetten'} on={c.fav} onClick={() => toggleFav(c)} />
      </span>
    </div>
  );
  return (
    <Page title="Alle vakken" sub="Vakken met een ster staan links in je menu" acts={<Btn kind="pri" icon={I.Plus} href={H('/inschrijven')}>Inschrijven</Btn>}>
      <div class="bar"><div style={{ width: 300 }}><Find value={q} onInput={setQ} placeholder="Zoek op naam, code of docent" /></div>{years.length > 1 ? <div class="chips">{years.slice(0, 5).map((v) => <Chip key={v} on={v === y} onClick={() => setYr(v)}>{v}-{Number(v) + 1}</Chip>)}</div> : null}<span class="sp" /><Seg label="Weergave" value={view} onChange={(v) => savePref('cView', v)} items={[{ id: 'tegels', label: 'Tegels', icon: I.LayoutGrid }, { id: 'lijst', label: 'Lijst', icon: I.List }]} /></div>
      {loading ? <Skel n={4} h={150} /> : err ? <Oops title="Je vakken laden niet" err={err} reload={reload} /> : G.length ? G.map(([t, l]) => <section key={t}><div class="sec"><h2>{t}</h2><span class="sub small">{plural(l.length, t === 'Communities' ? 'community' : 'vak', t === 'Communities' ? 'communities' : 'vakken')}</span></div>{view === 'tegels' ? <div class="cts four">{l.map((c) => (c.open ? <CourseTile c={c} n={per[c.pk]} key={c.pk} /> : <div class="ct off" style={cvars(c.color)} key={c.pk}><Cover code={c.code || c.title} color={c.color} /><span class="ct-b"><b>{c.title}</b><small>{say(c, 'Nog niet geopend door de docent')}</small></span></div>))}</div> : <div class="crl">{l.map((c) => <Row c={c} key={c.pk} />)}</div>}</section>) : <Empty icon={I.Search} title="Geen vak gevonden">Zoek je een vak waar je nog niet voor ingeschreven bent? <a class="lk" href={H('/inschrijven')}>Ga naar inschrijven</a>.</Empty>}
      {!q && list.some((c) => !c.open) ? <div style={{ maxWidth: 720, marginTop: 30 }}><Explain title="Waarom kan ik een grijs vak niet openen?"><p>De docent heeft het nog niet opengezet. Een vak kan op Toledo ook uit meerdere cursussen bestaan, waarvan de docent er maar één gebruikt. De andere blijven dan het hele jaar dicht.</p><p>Wil je toch toegang, contacteer dan de docent.</p></Explain><Source href={SOURCES.closed}>studentenhandleiding Toledo, veelgestelde vragen</Source></div> : null}
    </Page>
  );
}

const KIND = { vak: 'Cursus', bvak: 'B-cursus', community: 'Community' };
export function Enroll() {
  const { data: mine } = useCourses();
  const [q, setQ] = useState(''), [dq, setDq] = useState(''), [kind, setKind] = useState(''), [pages, setPages] = useState(1), [old, setOld] = useState(false), [ask, setAsk] = useState(null), [busy, setBusy] = useState(false);
  useEffect(() => { const t = setTimeout(() => { setDq(q.trim()); setPages(1); }, 350); return () => clearTimeout(t); }, [q]);
  const on = dq.length > 2, { data, loading, err, reload } = useData(on ? `~enr:${dq.toLowerCase()}:${kind}:${old ? 1 : 0}:${pages}` : null, () => api.enrollable(dq, { kind, pages, ...(old ? { year: '' } : {}) }), 5 * 6e4);
  // "more" keeps what was there on the screen while it asks
  const last = useRef(null); if (data) last.current = data; const got = data || (pages > 1 ? last.current : null), list = (got && got.list) || [];
  // Toledo's own page says what you may leave; everything from the ISP or the administration is locked there
  const { data: all, loading: l2, err: e2, reload: r2 } = useData('enrolled', () => api.enrolled(), 5 * 6e4);
  const have = new Set([...(mine || []), ...(all || [])].map((c) => c.lu)), own = (all || []).filter((c) => c.open), col = new Map((mine || []).map((c) => [c.lu, c.color]));
  const run = async () => {
    setBusy(true);
    try { if (ask.leave) await (api.unenroll ? api.unenroll(ask.x) : Promise.resolve()); else await (api.enroll ? api.enroll(ask.x) : Promise.resolve()); toast(ask.leave ? 'Je bent uitgeschreven' : 'Je bent ingeschreven. Het kan even duren voor je het in je lijst ziet.'); setAsk(null); refresh('courses', () => api.courses()); r2(); } catch (e) { failed(e); }
    setBusy(false);
  };
  return (
    <Page title="Inschrijven" sub="Meestal hoef je hier niets te doen: de vakken uit je ISP komen vanzelf op Toledo." narrow>
      <div class="two">
        <div class="ch-c"><span class="ki" style={{ '--k': '#12998f', width: 44, height: 44 }}><I.IdCard size={23} /></span><b>Een vak van je opleiding</b><p>Dat kies je in je ISP. Een dag nadat je het daar bewaart, staat het op Toledo.</p><Btn href={H('/isp')}>Naar mijn ISP</Btn></div>
        <div class="ch-c"><span class="ki" style={{ '--k': '#1f6f8b', width: 44, height: 44 }}><I.UserPlus size={23} /></span><b>Iets buiten je ISP</b><p>Een community, of een cursus waarvan je alleen het materiaal wil zien. Zoek hieronder en schrijf je in.</p><Btn onClick={(e) => { const i = e.currentTarget.closest('.in').querySelector('.enr input'); if (i) i.focus(); }}>Zoeken</Btn></div>
      </div>
      <Note icon={I.TriangleAlert} tone="warn">Inschrijven op Toledo is geen officiële inschrijving. Wil je examen afleggen of studiepunten krijgen, zet het vak dan in je <a class="lk" href={H('/isp')}>ISP</a>.</Note>
      <section class="enr"><div class="sec"><h2>Zoek een cursus of community</h2></div>
        <div class="bar"><div style={{ flex: 1, maxWidth: 440 }}><Find value={q} onInput={setQ} placeholder="Typ een titel of een code" /></div><div class="chips">{[['', 'Alles'], ['vak', 'Cursussen'], ['community', 'Communities']].map(([k, l]) => <Chip key={k} on={kind === k} onClick={() => { setKind(k); setPages(1); }}>{l}</Chip>)}</div></div>
        {loading && !got ? <Skel n={3} /> : err ? <Note tone="warn" icon={I.TriangleAlert} action={<Fix small err={err} reload={reload} />}>{why(err)}</Note> : on ? <>{list.length ? <div class="rows">{list.map((x) => (
          <div class="rw" key={x.id}><span class="ki" style={{ '--k': x.kind === 'community' ? '#8a63b8' : '#1f6f8b', width: 36, height: 36 }}>{x.kind === 'community' ? <I.Users size={19} /> : <I.Book size={19} />}</span><span class="m"><b>{x.title}</b><small>{[KIND[x.kind], x.code, x.school, x.year && old ? `${x.year}-${Number(x.year) + 1}` : '', x.shut ? 'nog niet geopend' : ''].filter(Boolean).join(' · ')}</small></span>
            <span class="e">{x.mine || have.has(x.lu) ? <Tag tone="green" icon={I.Check}>Ingeschreven</Tag> : x.open ? <Btn small kind="pri" onClick={() => setAsk({ x })}>Inschrijven</Btn> : <Tag icon={I.Lock}>Gesloten</Tag>}</span></div>
        ))}</div> : <Empty icon={I.Search} title={`Niets gevonden voor "${dq}"`}>Probeer de code van het vak, die staat in de ECTS-fiche.</Empty>}<div class="go">{got && got.more ? <Btn icon={I.ChevronDown} busy={loading} onClick={() => setPages(pages + 1)}>Meer tonen</Btn> : null}<Btn kind="ghost" onClick={() => { setOld(!old); setPages(1); }}>{old ? 'Alleen dit academiejaar' : 'Ook vorige academiejaren'}</Btn></div></> : <p class="sub">Typ minstens drie letters van de titel, of de code. "Gesloten" betekent dat je jezelf niet kan inschrijven. Vraag het dan aan de docent.</p>}
      </section>
      <section><div class="sec"><h2>Uitschrijven</h2></div>
        {l2 ? <Skel n={3} /> : e2 ? <Note tone="warn" icon={I.TriangleAlert} action={<Fix small err={e2} reload={r2} />}>{why(e2)}</Note> : !own.length ? <p class="sub" style={{ marginBottom: 14 }}>Er is nu niets waaruit je jezelf kan uitschrijven.</p> : null}
        {own.length ? <div class="rows" style={{ marginBottom: 14 }}>{own.map((c) => <div class="rw" key={c.id}><i class="sqr" style={cvars(col.get(c.lu) || 0)} /><span class="m"><b>{c.title}</b><small>{KIND[c.kind]}</small></span><span class="e"><Btn small kind="line" onClick={() => setAsk({ x: c, leave: true })}>Uitschrijven</Btn></span></div>)}</div> : null}
        <Explain title="Waarom staan de vakken van mijn ISP hier niet bij?"><p>Die inschrijving komt automatisch uit je ISP of van je administratie. Uitschrijven kan daar ook alleen via: haal het vak uit je ISP zolang dat open is, of vraag het aan je studentenadministratie.</p></Explain>
      </section>
      <Source href={SOURCES.enroll}>studentenhandleiding Toledo, in- en uitschrijven</Source>
      {ask ? <Modal title={ask.leave ? 'Uitschrijven?' : 'Inschrijven?'} width={440} onClose={() => setAsk(null)} foot={<><Btn kind="ghost" onClick={() => setAsk(null)}>Annuleren</Btn><Btn kind="pri" busy={busy} onClick={run}>{ask.leave ? 'Uitschrijven' : 'Inschrijven'}</Btn></>}><p><b>{ask.x.title}</b></p><p class="sub" style={{ marginTop: 6 }}>{ask.leave ? 'Je ziet de inhoud en de aankondigingen daarna niet meer. Opnieuw inschrijven kan zolang de inschrijving open is.' : 'Je ziet daarna de inhoud en krijgt de aankondigingen.'}</p></Modal> : null}
    </Page>
  );
}
