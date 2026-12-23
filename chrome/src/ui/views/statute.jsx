/* Special statutes: your applications on the left, the one you are filling in or reading on the right. */
import { useEffect, useState } from 'preact/hooks';
import { Btn, Empty, Explain, I, Note, Seg, Skel, Switch, Opt, Tag } from '../kit.jsx';
import { Duo, Files, Item, Step, Sure, Tick } from '../apply.jsx';
import { Facts, Field } from '../form.jsx';
import { failed, Html, Oops } from '../parts.jsx';
import { api, H, refresh, toast, useData } from '../store.js';
import { dDate, dow, hm } from '../util.js';
import { loketUrl } from './loket.jsx';

/** the kinds of KU Loket, in plain words */
const KIND = {
  WS: ['Werkstudent', 'Je werkt minstens halftijds naast je studie', I.Briefcase], FB: ['Functiebeperking', 'Een ziekte, stoornis of beperking van langer dan een jaar, zoals dyslexie of een chronische ziekte', I.Accessibility], BI: ['Bijzondere individuele omstandigheden', 'Er gebeurde iets waardoor studeren nu moeilijk is, zoals een overlijden of een ziekte', I.HeartHandshake],
  SP: ['Topsport', 'Je sport op hoog niveau', I.Trophy], KU: ['Kunstenaar', 'Je bent actief als kunstenaar naast je studie', I.Palette], MZ: ['Mantelzorg', 'Je zorgt voor iemand in je omgeving', I.HandHeart], SO: ['Student-ondernemer', 'Je hebt een eigen zaak of start er een', I.Rocket],
}, INFO = 'https://www.kuleuven.be/onderwijs/doelgroepen/statuten';
const nameOf = (a) => (KIND[a.kind] || [a.t])[0], TONE = (a) => (/goed/i.test(a.say) ? 'green' : /afge|weiger|geannul/i.test(a.say) ? 'red' : a.st === 'VO' ? 'orange' : '');
const FAC = { GG: ['Goedgekeurd', 'green'], AG: ['Afgekeurd', 'red'], IB: ['In beraad', 'orange'] };

function Pick({ kinds, onDone }) {
  const [k, setK] = useState(''), [org, setOrg] = useState(''), [y, setY] = useState(''), [busy, setBusy] = useState(false), [twice, setTwice] = useState(false);
  const o = useData(k ? 'stat-org:' + k : '', () => api.statute.orgs(k), 36e5), at = org || ((o.data || []).find((x) => x.id === '50000050') || (o.data || [])[0] || {}).id || '', ys = useData(k && at ? `stat-jaar:${k}:${at}` : '', () => api.statute.years(k, at), 36e5), yr = y || ((ys.data || [])[0] || {}).id || '';
  const go = async (sure) => { setBusy(true); try { if (sure || !(await api.statute.running(k, at, yr))) onDone({ kind: k, org: at, y: yr, orgT: (o.data.find((x) => x.id === at) || {}).t, yT: (ys.data.find((x) => x.id === yr) || {}).t }); else setTwice(true); } catch (e) { failed(e); } setBusy(false); };
  return <>
    <h2 class="ap-h">Welk statuut vraag je aan?</h2><p class="sub">Met een statuut kan je faciliteiten krijgen, zoals je examens spreiden of minder studiepunten opnemen.</p>
    <div class="st-g" role="radiogroup" aria-label="Soort statuut">{kinds.map((x) => { const [t, s, Ic] = KIND[x.id] || [x.t, '', I.BadgeCheck]; return <button type="button" role="radio" aria-checked={k === x.id} key={x.id} class={k === x.id ? 'on' : ''} onClick={() => { setK(x.id); setOrg(''); setY(''); }}><Ic size={20} /><span class="m"><b>{t}</b><small>{s}</small></span></button>; })}</div>
    {k ? o.err || ys.err ? <Oops title="De keuzes laden niet" err={o.err || ys.err} reload={o.err ? o.reload : ys.reload} /> : !yr ? <Skel n={2} h={50} /> : <>
      <div class="form fm st-w">{o.data.length > 1 ? <Field f={{ k: 'org', t: 'Instelling', type: 'select', opts: o.data.map((x) => [x.id, x.t]) }} v={at} set={(v) => { setOrg(v); setY(''); }} /> : null}<label><span>Academiejaar</span><Seg label="Academiejaar" value={yr} onChange={setY} items={ys.data.map((x) => ({ id: x.id, label: x.t }))} /></label></div>
      <Btn kind="pri" busy={busy} onClick={() => go()}>Verder</Btn>
    </> : null}
    {twice ? <Sure title="Je hebt dit statuut al" button="Toch een nieuwe aanvraag" onClose={() => setTwice(false)} run={() => go(true)}><p>Voor dit academiejaar bestaat er al een statuut of een aanvraag van deze soort. Je vindt ze links.</p></Sure> : null}
  </>;
}

const need = (t = 'Vul dit in.') => (v) => (String(v || '').trim() ? '' : t), num = (v) => (!v || /^\d{1,3}$/.test(v) ? '' : 'Schrijf dit als een getal.');
/** the questions that only one kind of statute has */
function fieldsOf(a, v) {
  const p = a.pick, opts = (l, t = 'Kies') => [['', t], ...(l || []).filter((x) => x[0])];
  if (a.kind === 'WS') return [{ k: 'LaborerPeriodModality', t: 'Wanneer werk je?', type: 'select', opts: opts(a.hours), bad: need('Kies wanneer je werkt.'), put: (x) => ({ LaborerPeriodModality: x, LabModDescription: (a.hours.find((h) => h[0] === x) || [])[1] || '' }) }];
  if (a.kind === 'SO') return [{ k: 'Gsm', t: 'Gsm-nummer', type: 'tel', half: true }, { k: 'Email', t: 'E-mailadres', type: 'email', half: true }];
  if (a.kind === 'BI') return [{ k: 'BiReason', t: 'Wat is er aan de hand?', type: 'area', rows: 7, hint: 'Alleen wie je aanvraag behandelt, leest dit.' }];
  if (a.kind === 'FB') { const l = ['Fbtype', 'Fbtype2', 'Fbtype3', 'Fbtype4', 'Fbtype5'], n = Math.min(5, l.filter((k) => v[k]).length + 1); return l.slice(0, n).map((k, i) => ({ k, t: i ? 'Nog een functiebeperking' : 'Welke functiebeperking heb je?', opt: !!i, type: 'select', opts: opts(p.fb) })); }
  if (a.kind === 'SP') return [
    { k: 'SoortSport', t: 'Sport', half: true, ph: 'Bijvoorbeeld: roeien' }, { k: 'TypeSport', t: 'Alleen of in een team?', half: true, type: 'select', opts: opts(p.type), put: (x) => ({ TypeSport: x, Discipline: '', LevelIndiv: '', BestResult: '', Trainingsuren: '', SexTeam: '', CoreTeam: '', NatSelTeam: '', LevelTeam: '' }) },
    ...(v.TypeSport === 'I' ? [{ k: 'Discipline', t: 'Discipline', half: true }, { k: 'LevelIndiv', t: 'Niveau', half: true, type: 'select', opts: opts(p.solo) }, { k: 'BestResult', t: 'Beste prestatie van het voorbije jaar' }] : v.TypeSport === 'T' ? [{ k: 'LevelTeam', t: 'Niveau', half: true, type: 'select', opts: opts(p.team) }, { k: 'SexTeam', t: 'Ploeg', half: true, type: 'select', opts: opts(p.sex) }, { k: 'CoreTeam', t: 'Kern', half: true, type: 'select', opts: opts(p.core) }, { k: 'NatSelTeam', t: 'Nationale selectie', half: true, opt: true }] : []),
    ...(v.TypeSport ? [{ k: 'Trainingsuren', t: 'Uren training per week', half: true, bad: num }] : []),
  ];
  return [];
}
const MORE = { WS: 'Je werk', SO: 'Hoe bereiken we je?', BI: 'Je situatie', FB: 'Je functiebeperking', SP: 'Je sport' };

function Talk({ a, reload }) {
  const [t, setT] = useState(''), [busy, setBusy] = useState(false);
  const send = async (e) => { e.preventDefault(); if (!t.trim()) return; setBusy(true); try { await api.statute.say(a.id, t.trim()); setT(''); toast('Je bericht is verstuurd'); await reload(); } catch (x) { failed(x, 'Je bericht is niet verstuurd.'); } setBusy(false); };
  return <Step t="Berichten">{a.talk.text ? <Explain title="Wie leest dit?"><Html html={a.talk.text} /></Explain> : null}{a.talk.list.length ? <ol class="itk">{a.talk.list.map((m, i) => <li key={i}><div><b>{m.who || 'Bericht'}</b><time>{m.at ? `${dow(m.at)} ${dDate(m.at)}, ${hm(m.at)}` : ''}</time></div><p>{m.text}</p></li>)}</ol> : <p class="sub">Er zijn nog geen berichten.</p>}
    <form class="form itk-f" onSubmit={send}><label><span>Je bericht</span><textarea rows={3} value={t} onInput={(e) => setT(e.currentTarget.value)} /></label><div><Btn type="submit" busy={busy} disabled={!t.trim()}>Versturen</Btn></div></form></Step>;
}

function Form({ a0, after }) {
  const { data: a, loading, err, reload } = useData(a0.id ? '~stat:' + a0.id : `~stat:nieuw:${a0.kind}:${a0.org}:${a0.y}`, () => api.statute.form(a0), 3e4), [v, setV] = useState({}), [on, setOn] = useState(null), [fresh, setFresh] = useState([]), [busy, setBusy] = useState(''), [tried, setTried] = useState(false), [ask, setAsk] = useState('');
  useEffect(() => { if (a && !on) setOn(a.facilities.filter((x) => x.on).map((x) => x.id)); }, [a]);
  if (loading || (a && !on)) return <Skel n={5} h={70} />; if (err) return <Oops title="Deze aanvraag laadt niet" err={err} reload={reload} />;
  const r = { ...a.raw, ...v }, study = r.Programme || (a.studies.length === 1 ? a.studies[0].id : ''), fields = fieldsOf(a, r), wrong = Object.fromEntries(fields.filter((f) => f.bad).map((f) => [f.k, f.bad(r[f.k])]).filter((x) => x[1])), bio = a.kind === 'BI' && +a.y >= 2026, why = !study ? 'Kies je opleiding.' : Object.values(wrong)[0] || '';
  const see = (k) => a.show[k] !== false, facs = a.facilities.filter((x) => a.edit || x.on || x.st), part = (n) => (a.edit ? n : 0), steps = [see('showregistratie') && 'study', fields.length && 'more', see('Faciliteiten') && (facs.length || a.text.facilities) && 'fac', see('showUpload') && 'files'].filter(Boolean), nr = (k) => part(steps.indexOf(k) + 1);
  const set = (f, x) => setV((o) => ({ ...o, ...(f.put ? f.put(x) : { [f.k]: x }) }));
  const save = async (state) => {
    setTried(true); if (why && state !== 'AN') { toast(why); return false; }
    if (state === 'ID' && bio && !on.length && !r.BioStudyGrantCertificateRequired) { toast('Duid een faciliteit aan, of dat je het attest voor je studietoelage nodig hebt.'); return false; }
    setBusy(state); let id = '';
    try { id = await api.statute.save(a, { ...v, Programme: study, ProgrammeDescription: (a.studies.find((x) => x.id === study) || {}).t || '' }, on, fresh.length && !a.id && state === 'ID' ? 'VO' : state); } catch (e) { setBusy(''); if (ask) throw e; failed(e, 'Bewaren is niet gelukt.'); return false; }
    const left = []; for (const f of fresh) { try { await api.loketFile(...api.statute.slot(id), f.file, `${f.file.name}|${f.kind}`); } catch { left.push(f); } }
    // the documents go before the application is handed in, so that it never goes without them
    if (!left.length && fresh.length && !a.id && state === 'ID') { try { const n = await api.statute.form({ id }); await api.statute.save(n, {}, on, 'ID'); } catch (e) { failed(e, 'Je aanvraag is bewaard, maar nog niet ingediend. Probeer het nog eens.'); setBusy(''); await after(id); return true; } }
    toast(left.length ? `Bewaard, maar ${left.map((f) => f.file.name).join(', ')} is niet opgeladen. Voeg dat opnieuw toe en dien dan in.` : { VO: 'Je aanvraag is bewaard', ID: 'Je aanvraag is ingediend', AN: 'Je aanvraag is geannuleerd' }[state]);
    setV({}); setFresh([]); setBusy(''); await refresh('~stat:' + id, () => api.statute.form({ id })); await after(id, state === 'AN'); return true;
  };
  return <>
    <div class="ap-t"><h2>{nameOf(a)}</h2>{a.id ? <Tag tone={TONE(a)}>{a.say || 'Bewaard'}</Tag> : null}</div>
    <p class="sub">{[a.orgT || a0.orgT, a.yT || a0.yT].filter(Boolean).join(', academiejaar ')}</p>
    {a.text.general ? <Html html={a.text.general} /> : null}{a.text.intro ? <Explain title="Wat is een functiebeperking?" open={!a.id}><Html html={a.text.intro} /></Explain> : null}
    {a.edit ? null : <Facts list={[['Opleiding', a.study], ['Geldig tot', a.to && a.to !== '00000000' ? a.to : ''], ...fields.map((f) => [f.t, f.opts ? (f.opts.find((x) => x[0] === r[f.k]) || [])[0] ? f.opts.find((x) => x[0] === r[f.k])[1] : '' : r[f.k]])]} />}
    {a.edit && see('showregistratie') ? <Step n={nr('study')} t="Voor welke opleiding?" need={tried && !study && 'Kies je opleiding.'}>{a.studies.length ? a.studies.map((x) => <Tick key={x.id} t={x.t} on={study === x.id} onClick={() => setV((o) => ({ ...o, Programme: x.id }))} />) : <p class="sub">KU Loket vindt geen inschrijving voor dit academiejaar.</p>}<p class="sub small ap-q">Staat je opleiding er niet bij? Dan kan je ze alleen <a href={loketUrl('zr_0187')} target="_blank" rel="noopener">in KU Loket zelf</a> opzoeken.</p></Step> : null}
    {a.edit && fields.length ? <Step n={nr('more')} t={MORE[a.kind]}><div class="form fm">{fields.map((f) => <Field key={f.k} f={f} v={r[f.k] || ''} bad={tried && wrong[f.k]} set={(x) => set(f, x)} />)}</div>{bio ? <Opt t="Ik heb een attest nodig voor mijn studietoelage" s="Omdat ik door mijn situatie minder dan 54 studiepunten opneem"><Switch on={!!r.BioStudyGrantCertificateRequired} label="Attest voor studietoelage" onChange={(x) => setV((o) => ({ ...o, BioStudyGrantCertificateRequired: x }))} /></Opt> : null}</Step> : null}
    {steps.includes('fac') ? <Step n={nr('fac')} t={a.edit ? 'Welke faciliteiten wil je?' : 'Je faciliteiten'}>{a.text.facilities ? <Explain title="Wat kan je aanvragen, en tot wanneer?"><Html html={a.text.facilities} /></Explain> : null}
      {facs.length ? facs.map((x) => (a.edit ? <Tick key={x.id} many t={x.t} s={[x.may ? '' : 'Kan je nu niet aanvragen', x.when, x.say].filter(Boolean).join(' · ')} on={on.includes(x.id)} off={!x.may} onClick={() => setOn(on.includes(x.id) ? on.filter((y) => y !== x.id) : [...on, x.id])} /> : <div class="ap-l" key={x.id}><span class="m"><b>{x.t}</b><small>{[x.when, x.say].filter(Boolean).join(' · ')}</small></span>{FAC[x.st] ? <Tag tone={FAC[x.st][1]}>{FAC[x.st][0]}</Tag> : null}</div>)) : <p class="sub">{a.kind === 'FB' ? 'Je bespreekt je faciliteiten met je zorgcoördinator nadat je statuut goedgekeurd is. Daarna staan ze hier.' : 'Er zijn hier geen faciliteiten.'}</p>}</Step> : null}
    {steps.includes('files') && a.st !== 'AN' ? <Step n={nr('files')} t="Bewijsstukken">{a.text.files ? <Html html={a.text.files} /> : null}<Files list={a.files} fresh={fresh} setFresh={setFresh} kinds={a.pick.files.length ? a.pick.files : [['ANDERE', 'Andere']]} href={(f) => f.url} onRemove={a.edit ? async (f) => { await api.statute.dropFile(a.id, f.id); await reload(); } : undefined} />{!a.edit && fresh.length ? <Btn kind="pri" busy={busy === 'bij'} onClick={async () => { setBusy('bij'); const left = []; for (const f of fresh) { try { await api.loketFile(...api.statute.slot(a.id), f.file, `${f.file.name}|${f.kind}`); } catch { left.push(f); } } setFresh(left); toast(left.length ? `${left.map((f) => f.file.name).join(', ')} is niet opgeladen` : 'Je documenten zijn opgeladen'); setBusy(''); reload(); }}>Documenten opladen</Btn> : null}</Step> : null}
    {a.talk ? <Talk a={a} reload={reload} /> : null}
    {a.edit ? <div class="ap-z st-b">{a.id ? <Btn kind="ghost" icon={I.Trash2} onClick={() => setAsk('AN')} disabled={!!busy}>Aanvraag annuleren</Btn> : null}<span class="sp" /><Btn busy={busy === 'VO'} disabled={!!busy} onClick={() => save('VO')}>Bewaren voor later</Btn>{a.send ? <Btn kind="pri" icon={I.Send} busy={busy === 'ID'} disabled={!!busy} onClick={() => { setTried(true); if (why) toast(why); else setAsk('ID'); }}>Indienen</Btn> : null}</div> : null}
    {ask ? <Sure title={ask === 'AN' ? 'Aanvraag annuleren?' : 'Aanvraag indienen?'} button={ask === 'AN' ? 'Ja, annuleer ze' : 'Ja, dien in'} back={ask === 'AN' ? 'Nee, laat staan' : 'Nog niet'} onClose={() => setAsk('')} run={() => save(ask)}>{ask === 'AN' ? <p>Je aanvraag voor het statuut {nameOf(a).toLowerCase()} wordt niet behandeld.</p> : <><p>Je vraagt het statuut <b>{nameOf(a).toLowerCase()}</b> aan. Daarna kan je je antwoorden niet meer wijzigen.</p>{a.files.length || fresh.length ? null : <Note icon={I.TriangleAlert} tone="warn">Je voegde nog geen bewijsstuk toe.</Note>}</>}</Sure> : null}
  </>;
}

export function Statute() {
  const { data, loading, err, reload } = useData('~statuten', () => api.statute.home(), 6e4), [cur, setCur] = useState(null), [n, setN] = useState(0);
  const after = async (id, gone) => { await reload(); setCur(gone ? null : { id }); setN((x) => x + 1); }, list = (data || {}).list || [], show = cur || (list.length ? { id: list[0].id } : { pick: true });
  const left = <>{loading ? <Skel n={2} h={56} /> : err ? null : <>
    <Btn kind="pri" icon={I.Plus} onClick={() => setCur({ pick: true })}>Nieuwe aanvraag</Btn>
    <h3>Je aanvragen</h3>{list.map((a) => <Item key={a.id} t={nameOf(a)} s={[a.yT || a.y, a.orgT].filter(Boolean).join(' · ')} on={show.id === a.id} onClick={() => setCur({ id: a.id })}><Tag tone={TONE(a)}>{a.say}</Tag></Item>)}{list.length ? null : <p class="sub">Je vroeg nog geen statuut aan.</p>}
    <Note>Heb je een statuut met examenfaciliteiten? Dan kies je elke examenperiode zelf bij welke examens je ze gebruikt. <a href={H('/loket/zr_0358')}>Faciliteiten inzetten</a></Note>
  </>}</>;
  return <Duo title="Statuut aanvragen" sub="Werkstudent, functiebeperking, topsport en meer" acts={<Btn kind="ghost" small icon={I.ExternalLink} href={INFO} newTab>Alles over statuten</Btn>} left={left}>
    {loading ? <Skel n={4} h={70} /> : err ? <Oops title="Je statuten laden niet" err={err} reload={reload} /> : show.pick ? data.kinds.length ? <Pick kinds={data.kinds} onDone={(a) => setCur(a)} /> : <Empty icon={I.BadgeCheck} title="Geen statuten om aan te vragen" /> : <Form key={(show.id || show.kind + show.org + show.y) + n} a0={show} after={after} />}
  </Duo>;
}
