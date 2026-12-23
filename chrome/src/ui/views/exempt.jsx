/* Exemptions: your requests of one study on the left, the one you are making or reading on the right. */
import { useEffect, useState } from 'preact/hooks';
import { Btn, Empty, Explain, I, IconBtn, Note, Seg, Skel, Tag } from '../kit.jsx';
import { Duo, Files, Item, Step, Sure, Tick } from '../apply.jsx';
import { Combo, Facts, SaveBar } from '../form.jsx';
import { failed, Html, Oops, why } from '../parts.jsx';
import { api, toast, useData } from '../store.js';
import { now, plural } from '../util.js';

const RULES = 'https://www.kuleuven.be/onderwijs/traject/vrijstelling/instructies';
const ST = { NI: ['Nog niet ingediend', 'orange'], EX: ['Meer uitleg gevraagd', 'orange'], IG: ['Ingediend', ''], IB: ['In behandeling', ''], VG: ['Toegekend', 'green'], NV: ['Geweigerd', 'red'] }, sp = (n) => String(n).replace('.', ','), edit = (r) => r.st === 'NI' || r.st === 'EX';
const FIELD = [['at', 'Instelling', 'Bijvoorbeeld: Odisee'], ['study', 'Opleiding', 'Bijvoorbeeld: bachelor bedrijfsmanagement'], ['y', 'Academiejaar', '2024-2025'], ['t', 'Naam van het vak', ''], ['code', 'Vakcode', ''], ['sp', 'Studiepunten', '']];
const blank = { id: '', code: '', t: '', sp: 0, st: '', all: [], parts: [], whole: true, credits: [], files: [], y: '' };
const span = (y) => (/^\d{4}$/.test(y) ? `${y}-${+y + 1}` : y), okYear = (y) => { const m = /^\d{4}/.exec(y); return !!m && +m[0] > 1950 && +m[0] <= new Date(now()).getFullYear(); };

/** one thing you studied before, on which the request leans */
function Credit({ c, must, tried, set, drop }) {
  const known = !!c.src && c.src !== 'STU', ask = FIELD.filter(([k]) => must[k] === 'V' || must[k] === 'O');
  return (
    <div class="xm-c"><header><b>{[c.study, c.at].filter(Boolean).join(', ') || 'Andere opleiding'}</b><IconBtn icon={I.Trash2} size={17} label="Weghalen" onClick={drop} /></header>
      <div class="form fm">{ask.map(([k, t, ph]) => { const lock = known && (k === 'at' || k === 'study' || k === 'y'), miss = tried && ((must[k] === 'V' && !String(c[k]).trim()) || (k === 'y' && c.y && !okYear(c.y)) || (k === 'sp' && c.sp && !/^\d+([.,]\d+)?$/.test(c.sp))); return lock ? null : <label key={k} class={['y', 'code', 'sp'].includes(k) ? `fm-h${miss ? ' bad' : ''}` : miss ? 'bad' : ''}><span>{t}{must[k] === 'O' ? <em> (hoeft niet)</em> : null}</span><input value={c[k]} placeholder={ph} onInput={(e) => set({ ...c, [k]: e.currentTarget.value })} />{miss ? <small class="fm-e">{k === 'y' ? 'Schrijf het jaar zoals 2024-2025.' : k === 'sp' && c.sp ? 'Dit moet een getal zijn.' : 'Vul dit in.'}</small> : null}</label>; })}</div>
    </div>
  );
}

function Make({ d, r0, after }) {
  const s = d.s, [r, setR] = useState(null), [err, setErr] = useState(null), [fresh, setFresh] = useState([]), [busy, setBusy] = useState(''), [tried, setTried] = useState(false), [no, setNo] = useState(''), [changed, setChanged] = useState(false);
  const all = useData('~vakken:' + s.id, () => api.exempt.courses(s), 36e5), prior = useData('~vooropl:' + s.id, () => api.exempt.before(s), 36e5), put = (x) => { setChanged(true); setR((o) => ({ ...o, ...x })); };
  const load = async () => { setErr(null); if (!r0) { setR(blank); return; } try { const [x, p] = await Promise.all([api.exempt.one(s, r0), api.exempt.parts(s, r0.code, false)]); setR({ ...x, all: p.list, whole: !x.parts.length, credits: x.credits.map((c) => ({ ...c, y: span(c.y) })) }); } catch (e) { setErr(e); } };
  useEffect(() => { load(); }, []);
  if (err) return <Oops title="Deze aanvraag laadt niet" err={err} reload={load} />; if (!r) return <Skel n={5} h={70} />;
  const pick = async (c) => {
    setNo(''); if (d.list.some((x) => x.code === c.code)) { setNo('Voor dit vak heb je al een aanvraag. Je vindt ze links.'); return; }
    setBusy('vak'); try { const p = await api.exempt.parts(s, c.code, true); put({ id: p.id, code: p.code, t: c.t, sp: c.sp, all: p.list, parts: [], whole: !s.credit }); } catch (e) { setNo(why(e)); } setBusy('');
  };
  const typed = async (t) => { setBusy('vak'); setNo(''); try { await pick(await api.exempt.byCode(s, t)); } catch (e) { setNo(why(e)); } setBusy(''); };
  const look = async (t) => { const w = t.toLowerCase().split(/\s+/), l = (all.data || []).filter((c) => w.every((x) => `${c.code} ${c.t}`.toLowerCase().includes(x))).slice(0, 40); return l.length || !/^[a-z]\w{4,6}$/i.test(t) ? l : [{ code: t.toUpperCase(), t: '' }]; };
  const parts = r.all.length > 1, lack = { vak: !r.id && 'Kies een vak.', deel: r.id && parts && !r.whole && (!r.parts.length ? 'Duid minstens één deel aan.' : r.parts.length >= r.all.length ? 'Alles aangeduid? Vraag dan het hele vak aan.' : ''), op: r.credits.some((c) => FIELD.some(([k]) => (d.must[k] === 'V' && !String(c[k]).trim()) || (k === 'y' && c.y && !okYear(c.y)) || (k === 'sp' && c.sp && !/^\d+([.,]\d+)?$/.test(c.sp)))) && 'Vul de rode vakjes in.' };
  const kinds = [...r.files.map((f) => f.kind), ...fresh.map((f) => f.kind)], later = [!r.credits.length && 'waarop je je aanvraag steunt', ...d.kinds.filter(([k]) => d.docs[k] && !kinds.includes(k)).map(([, t]) => `de bijlage “${t.toLowerCase()}”`)].filter(Boolean), old = d.files.filter((f) => !r.files.some((x) => x.id === f.id));
  const save = async () => {
    setTried(true); if (lack.vak || lack.deel || lack.op) { toast('Er ontbreekt nog iets. Kijk bij de rode tekst.'); return; } setBusy('save'); let n = 0;
    try {
      const got = await api.exempt.save(s, { ...r, parts: r.whole ? [] : r.parts, credits: r.credits.map((c) => ({ ...c, y: String(c.y).slice(0, 4) })) });
      try { for (const f of fresh) { await api.loketFile(...api.exempt.slot(s, got), f.file, `${f.file.name}|${f.kind}`); n++; } } catch (e) { failed(e); toast(`Je aanvraag is bewaard, maar ${fresh[n].file.name} is niet opgeladen. Voeg dat bestand opnieuw toe.`); after(got); return; }
      toast('Je aanvraag is bewaard. Dien daarna je dossier in.'); after(got);
    } catch (e) { failed(e, 'Bewaren is niet gelukt.'); setBusy(''); }
  };
  return <>
    <div class="ap-t"><h2>{r.id ? `${r.code} ${r.t}` : 'Nieuwe aanvraag'}</h2>{r0 ? <Tag tone={(ST[r0.st] || [])[1]}>{(ST[r0.st] || [r0.say])[0]}</Tag> : null}</div>
    {r0 && r0.st === 'EX' ? <Note icon={I.TriangleAlert} tone="warn"><b>Je faculteit vraagt meer uitleg.</b> {r0.words || 'Vul je aanvraag aan en dien je dossier opnieuw in.'}</Note> : null}
    <Step n={1} t="Voor welk vak?" need={tried && lack.vak}>
      {r0 ? <p class="sub">{r.t}, {sp(r.sp)} studiepunten</p> : <><Combo value={r.id ? `${r.code} ${r.t}` : ''} min={2} placeholder="Typ de naam of de code van het vak" look={look} show={(c) => (c.t ? `${c.code} ${c.t} (${sp(c.sp)} sp)` : `Zoek ${c.code} bij alle vakken`)} onPick={(c) => (c.t ? pick(c) : typed(c.code))} none={all.loading ? 'De vakken laden nog' : 'Geen vak gevonden. Typ de volledige vakcode voor een vak buiten je programma.'} />
        {busy === 'vak' ? <p class="sub ap-w"><i class="spin" />Even kijken bij KU Loket</p> : no ? <p class="fm-e">{no}</p> : r.id ? <p class="sub small">{sp(r.sp)} studiepunten</p> : null}</>}
    </Step>
    {r.id && parts ? <Step n={2} t="Voor het hele vak?" need={tried && lack.deel}>
      {s.credit ? <p class="sub">Met een creditcontract vraag je een vrijstelling voor een deel van het vak.</p> : <Seg label="Het hele vak" value={r.whole ? 'a' : 'b'} onChange={(v) => put({ whole: v === 'a', parts: [] })} items={[{ id: 'a', label: 'Het hele vak' }, { id: 'b', label: 'Een deel ervan' }]} />}
      {r.whole ? null : <div class="ap-k">{r.all.map((p) => <Tick key={p.id} many on={r.parts.includes(p.id)} off={p.off} t={p.t} s={p.off ? 'Je droeg al een resultaat over voor dit deel' : `${sp(p.sp)} studiepunten`} onClick={() => put({ parts: r.parts.includes(p.id) ? r.parts.filter((x) => x !== p.id) : [...r.parts, p.id] })} />)}</div>}
    </Step> : null}
    <Step n={r.id && parts ? 3 : 2} t="Waarop steunt je aanvraag?" need={tried && lack.op}>
      <p class="sub">Voeg toe wat je vroeger volgde en waarvoor je geslaagd bent.</p>
      {r.credits.map((c, i) => <Credit key={i} c={c} must={d.must} tried={tried} set={(x) => put({ credits: r.credits.map((y, k) => (k === i ? x : y)) })} drop={() => put({ credits: r.credits.filter((y, k) => k !== i) })} />)}
      <div class="chips">{(prior.data || []).map((p) => <button type="button" class="chip" key={p.at + p.study + p.y} onClick={() => put({ credits: [...r.credits, { ...p, y: span(p.y), code: '', t: '', sp: '' }] })}><I.Plus size={14} />{p.study || p.at}{p.y ? `, ${span(p.y)}` : ''}</button>)}<button type="button" class="chip" onClick={() => put({ credits: [...r.credits, { src: 'STU', at: '', study: '', y: '', code: '', t: '', sp: '' }] })}><I.Plus size={14} />Andere opleiding</button></div>
    </Step>
    <Step n={r.id && parts ? 4 : 3} t="Bijlagen">
      <p class="sub">{d.kinds.filter(([k]) => d.docs[k]).length ? `Verplicht: ${d.kinds.filter(([k]) => d.docs[k]).map(([, t]) => t.toLowerCase()).join(' en ')}.` : 'Kijk bij de instructies van je faculteit welke bijlagen nodig zijn, zoals je resultaten en de beschrijving van het vak.'}</p>
      <Files list={r.files} fresh={fresh} setFresh={(x) => { setChanged(true); setFresh(x); }} kinds={d.kinds} onRemove={async (f) => put({ files: r.files.filter((x) => x !== f) })} types={/\.(pdf|docx|xlsx?|jpe?g|png|gif)$/i} />
      {old.length ? <><p class="sub small ap-q">Eerder opgeladen, tik om het ook hier bij te voegen:</p><div class="chips">{old.map((f) => <button type="button" class="chip" key={f.id} onClick={() => put({ files: [...r.files, f] })}><I.Paperclip size={14} />{f.name}</button>)}</div></> : null}
    </Step>
    {later.length ? <Note icon={I.Info}>Voor je je dossier indient, ontbreekt nog {later.join(' en ')}. Bewaren kan al.</Note> : null}
    {changed || fresh.length ? <SaveBar title={r0 ? 'Je wijzigde deze aanvraag' : 'Nieuwe aanvraag'} sub="Nog niet bewaard" undo="Weggooien" busy={busy === 'save'} off={!!busy} onUndo={() => after(null)} onSave={save} /> : null}
  </>;
}

/** a request that is on its way or decided */
function Read({ d, r0 }) {
  const { data, loading, err, reload } = useData(`~vrij1:${r0.id}:${r0.y}`, () => api.exempt.one(d.s, r0), 6e4), [t, tone] = ST[r0.st] || [r0.say, ''];
  return <>
    <div class="ap-t"><h2>{r0.code} {r0.t}</h2><Tag tone={tone}>{t}</Tag></div>
    {r0.st === 'NV' ? <Note icon={I.TriangleAlert} tone="bad"><b>Je krijgt geen vrijstelling.</b> {[r0.reason, r0.words].filter(Boolean).join(': ') || 'KU Loket geeft geen reden. Vraag ernaar bij je faculteit.'}</Note> : r0.st === 'VG' ? <Note icon={I.CheckCheck} tone="good"><b>Je bent vrijgesteld{r0.part && r0.free ? ` voor ${sp(r0.free)} studiepunten` : ''}.</b> {d.text.yes && !/^Vrijstelling toegekend$/i.test(d.text.yes) ? <Html html={d.text.yes} /> : null}</Note> : <Note>Je faculteit bekijkt je aanvraag. Je kan ze nu niet meer wijzigen.</Note>}
    <Facts list={[['Vak', `${r0.t}, ${sp(r0.sp)} studiepunten`], ['Vrijstelling', r0.free ? `${sp(r0.free)} studiepunten` : ''], ['Vanaf', span(r0.y)]]} />
    {loading ? <Skel n={2} h={60} /> : err ? <Oops title="De rest laadt niet" err={err} reload={reload} /> : <>
      {data.credits.length ? <Step t="Waarop je aanvraag steunt">{data.credits.map((c, i) => <div class="ap-l" key={i}><span class="m"><b>{[c.code, c.t].filter(Boolean).join(' ') || c.study}</b><small>{[c.t ? c.study : '', c.at, span(c.y), c.sp ? `${sp(c.sp)} studiepunten` : ''].filter(Boolean).join(' · ')}</small></span></div>)}</Step> : null}
      {data.files.length ? <Step t="Bijlagen"><Files list={data.files} fresh={[]} kinds={d.kinds} href={(f) => api.exempt.fileUrl(d.s, r0, f)} locked /></Step> : null}
    </>}
  </>;
}

function Dossier({ s0, pick }) {
  const key = '~vrij:' + s0.id, { data: d, loading, err, reload } = useData(key, () => api.exempt.dossier(s0), 6e4), [cur, setCur] = useState(''), [ask, setAsk] = useState(null), [n, setN] = useState(0);
  const nm = (r) => `${r.id}/${r.y}`, r = d && d.list.find((x) => nm(x) === cur), todo = d ? d.list.filter(edit).length : 0, after = async (got) => { await reload(); setCur(got && got.id ? nm(got) : ''); setN((x) => x + 1); };
  const left = <>{pick}{loading ? <Skel n={3} h={56} /> : err ? null : <>
    {d.s.state ? <Note icon={I.ClipboardList}><b>Je dossier:</b> {d.s.state}</Note> : null}
    <h3>Je aanvragen</h3>{d.list.map((x) => <Item key={nm(x)} t={x.t} s={`${x.code} · ${sp(x.sp)} sp`} on={x === r} onClick={() => setCur(nm(x))}><Tag tone={(ST[x.st] || [])[1]}>{(ST[x.st] || [x.say])[0]}</Tag></Item>)}{d.list.length ? null : <p class="sub">Je vroeg nog geen vrijstelling aan voor deze opleiding.</p>}
    {d.add ? <Btn icon={I.Plus} onClick={() => { setCur('nieuw'); setN(n + 1); }}>Nieuwe aanvraag</Btn> : null}
    {d.s.may && todo ? <div class="ap-z"><Btn kind="pri" icon={I.Send} onClick={() => setAsk('in')}>Dossier indienen</Btn><p class="sub small">Pas als je je dossier indient, ziet je faculteit je {plural(todo, 'aanvraag', 'aanvragen')}. Daarna kan je er geen meer bij maken.</p></div> : null}
    {d.s.may ? null : <Note>KU Loket laat je op dit moment geen nieuwe aanvraag maken voor deze opleiding. Wanneer dat wel kan, staat in de instructies van je faculteit.</Note>}
  </>}</>;
  return <Duo title="Vrijstellingen" sub={s0.t} acts={<Btn kind="ghost" small icon={I.ExternalLink} href={RULES} newTab>Instructies van je faculteit</Btn>} left={left}>
    {loading ? <Skel n={4} h={70} /> : err ? <Oops title="Je vrijstellingen laden niet" err={err} reload={reload} /> : cur === 'nieuw' && d.add ? <Make key={'nieuw' + n} d={d} after={after} /> : r && edit(r) && d.s.may ? <><Make key={cur + n} d={d} r0={r} after={after} />{r.st === 'NI' ? <div class="ap-z"><Btn kind="ghost" icon={I.Trash2} onClick={() => setAsk(r)}>Deze aanvraag verwijderen</Btn></div> : null}</> : r ? <Read key={cur} d={d} r0={r} /> : <>
      <h2 class="ap-h">Hoe werkt het?</h2><p class="sub">Volgde je vroeger al een vak dat op een vak van je opleiding lijkt? Dan kan je vragen om dat vak niet meer te moeten volgen.</p>
      <ol class="cl-s"><li><span>Lees de <a href={RULES} target="_blank" rel="noopener">instructies van je faculteit</a>. Daar staat tot wanneer je kan aanvragen en welke bijlagen je nodig hebt.</span></li><li><span>Maak per vak één aanvraag: het vak, waarop je steunt en je bijlagen.</span></li><li><span>Dien je dossier in als al je aanvragen klaar zijn. Eerder ziet je faculteit niets.</span></li></ol>
      {d.add ? <Btn kind="pri" icon={I.Plus} onClick={() => setCur('nieuw')}>Nieuwe aanvraag</Btn> : null}
      {d.text.course ? <Explain title="Uitleg van KU Leuven"><Html html={d.text.course} />{d.text.files ? <Html html={d.text.files} /> : null}</Explain> : null}
    </>}
    {ask === 'in' ? <Sure title="Je dossier indienen?" button="Ja, dien in" back="Nog niet" onClose={() => setAsk(null)} run={async () => { await api.exempt.handIn(d.s); toast('Je dossier is ingediend'); await reload(); setCur(''); }}><p>Je dient {plural(todo, 'aanvraag', 'aanvragen')} in:</p><ul class="ap-ul">{d.list.filter(edit).map((x) => <li key={nm(x)}>{x.code} {x.t}</li>)}</ul><p><b>Daarna kan je geen nieuwe aanvragen meer maken.</b> Kijk dus na of alles erin staat.</p></Sure> : ask ? <Sure title="Aanvraag verwijderen?" button="Verwijderen" onClose={() => setAsk(null)} run={async () => { await api.exempt.remove(d.s, ask); toast('Je aanvraag is verwijderd'); setCur(''); await reload(); }}><p>Je aanvraag voor {ask.code} {ask.t} is dan weg, met alles wat je erin invulde.</p></Sure> : null}
  </Duo>;
}

export function Exempt() {
  const { data, loading, err, reload } = useData('~vrijstudies', () => api.exempt.studies(), 6e5), [id, setId] = useState(''), s = (data || []).find((x) => x.id === id) || (data || [])[0];
  const pick = data && data.length > 1 ? <><h3>Opleiding</h3>{data.map((x) => <Item key={x.id} t={x.t} s={x.on ? x.at : `${x.at}, vroeger`} on={x === s} onClick={() => setId(x.id)} />)}</> : null;
  if (s) return <Dossier key={s.id} s0={s} pick={pick} />;
  return <Duo title="Vrijstellingen" sub="Een vak niet meer moeten volgen" left={null}>{loading ? <Skel n={4} h={70} /> : err ? <Oops title="Je vrijstellingen laden niet" err={err} reload={reload} /> : <Empty icon={I.BadgeCheck} title="Geen opleiding gevonden">KU Loket vindt geen opleiding waarvoor je een vrijstelling kan aanvragen.</Empty>}</Duo>;
}
