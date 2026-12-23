/* Something is broken in a building of KU Leuven: say where and what, with a photo. */
import { useEffect, useState } from 'preact/hooks';
import { label, roomOf } from '../../data/defect.js';
import { Btn, Chip, Empty, I, IconBtn, Note, Skel } from '../kit.jsx';
import { Files, Step } from '../apply.jsx';
import { Combo, Field, ToLoket } from '../form.jsx';
import { failed, Oops, Page, why } from '../parts.jsx';
import { useAgenda } from '../shell.jsx';
import { api, toast, useData } from '../store.js';
import { matches, now } from '../util.js';
import { loketUrl } from './loket.jsx';

const Mine = ({ kind }) => <Btn kind={kind} icon={I.ExternalLink} href={loketUrl('zr_0424')} newTab>Mijn meldingen</Btn>;
/** what you chose, with a cross to choose again */
const Got = ({ t, s, off }) => <div class="ap-d df-g"><I.MapPin size={19} /><span class="m"><b>{t}</b>{s ? <small>{s}</small> : null}</span><IconBtn icon={I.X} size={17} label={`${t}: andere kiezen`} onClick={off} /></div>;

export function Defect({ tab }) {
  const s = useData('~defect', () => api.defect.start(), 6e5), { data: agenda } = useAgenda(), [at, setAt] = useState(null), [no, setNo] = useState(''), [room, setRoom] = useState(null), [look, setLook] = useState(''), [v, setV] = useState({ what: '', more: '' }), [fresh, setFresh] = useState([]), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [done, setDone] = useState(null);
  const l = useData(at && at.rooms ? 'defect-lokalen:' + at.id : '', () => api.defect.rooms(at.id), 864e5), set = (k, max) => (x) => setV({ ...v, [k]: x.slice(0, max) }), types = (s.data || {}).types || [];
  const mine = [...new Map((agenda || []).filter((x) => x.room && x.room.id && Math.abs(x.start - now()) < 14 * 864e5).sort((a, b) => Math.abs(a.start - now()) - Math.abs(b.start - now())).map((x) => [x.room.id, x.room])).values()].slice(0, 5);
  /** some buildings are not looked after through KU Loket: it says so when you ask for one */
  const choose = async (id, t) => { setLook(id); setNo(''); setAt(null); setRoom(null); try { setAt(await api.defect.building(id)); } catch (e) { if (e.nl) setNo(`${t}: ${e.nl}`); else failed(e); } setLook(''); };
  /** a room of your timetable, or the one you came from */
  const here = async (id) => {
    setLook(id); let r = null; try { r = await api.room(id); if (!r.b) throw new Error('geen gebouw'); } catch (e) { setLook(''); failed(e, 'Dit gebouw staat niet in de lijst. Zoek het hieronder.'); return; }
    await choose(r.b, r.building); const x = roomOf(await api.defect.rooms(r.b).catch(() => []), r.sign);
    if (x) setRoom(x); else setV((o) => ({ ...o, more: o.more || `Lokaal ${r.code}` }));
  };
  useEffect(() => { if (tab && /^\d{6,10}$/.test(tab)) here(tab); }, [tab]);
  const send = async () => {
    setTried(true); if (!at || !v.what.trim()) { toast(at ? 'Schrijf kort wat er stuk is' : 'Kies eerst waar het is'); return; } setBusy(true);
    try {
      const n = await api.defect.send(s.data, { at, room, what: v.what.trim(), more: v.more.trim(), files: fresh.length }), bad = []; let i = 0;
      for (const f of fresh) { try { await api.loketFile(...api.defect.slot(), f.file, label(n, i++, f.file.name)); } catch { bad.push(f.file.name); } } setDone({ no: n, bad });
    } catch (e) { failed(e, 'Je melding is niet verstuurd.'); } setBusy(false);
  };
  const again = () => { setDone(null); setRoom(null); setV({ what: '', more: '' }); setFresh([]); setTried(false); };
  if (done) return <Page title="Technisch defect melden" narrow acts={<ToLoket />}><Empty icon={I.CircleCheck} title={`Melding ${done.no.replace(/^0+/, '')} is verstuurd`} action={<div class="chips"><Btn icon={I.Plus} onClick={again}>Nog iets melden</Btn><Mine kind="ghost" /></div>}>Je krijgt een mail als bevestiging.</Empty>{done.bad.length ? <Note tone="warn" icon={I.TriangleAlert}><b>{done.bad.join(', ')} is niet toegevoegd.</b> Mail dit naar <a href={`mailto:centraledispatch@kuleuven.be?subject=${encodeURIComponent('Bijlage bij melding ' + done.no)}`}>centraledispatch@kuleuven.be</a> en zet er je meldingsnummer {done.no} bij.</Note> : null}</Page>;
  return (
    <Page title="Technisch defect melden" sub="Een kapotte lamp, deur, kraan of beamer in een gebouw van KU Leuven" narrow acts={<><Mine kind="ghost" /><ToLoket /></>}>
      {s.loading ? <Skel n={4} h={90} /> : s.err ? <Oops title="Het formulier laadt niet" err={s.err} reload={s.reload} /> : <div class="apf df">
        <Note icon={I.TriangleAlert} tone="warn"><b>Is er gevaar, zoals brand, een gaslek of iemand die gewond is?</b> Bel dan 112 en wacht niet op dit formulier.</Note>
        <Step n={1} t="Waar is het?" need={tried && !at && 'Kies een gebouw.'}>
          {at ? <Got t={at.t} s={at.at} off={() => { setAt(null); setRoom(null); }} /> : <>
            {mine.length ? <div class="chips df-m" aria-label="Lokalen van je lessen">{mine.map((r) => <Chip key={r.id} on={look === r.id} onClick={() => here(r.id)}>{r.code || r.name}</Chip>)}</div> : null}
            <Combo value="" min={2} look={api.defect.places} show={(x) => `${x.t}, ${x.at}`} onPick={(x) => choose(x.id, x.t)} placeholder="Zoek een gebouw, terrein of parking op naam of straat" none="Geen gebouw gevonden" />
            {look ? <p class="sub"><i class="spin" /> Even kijken</p> : null}{no ? <Note tone="bad" icon={I.TriangleAlert}>{no} Meld het aan het onthaal of het secretariaat daar.</Note> : null}
          </>}
          {at && at.rooms ? room ? <Got t={room.t} s={[room.id, room.kind].filter(Boolean).join(' · ')} off={() => setRoom(null)} /> : l.loading || look ? <Skel n={1} h={44} /> : <><Combo value="" min={1} look={async (t) => (l.data || []).filter((x) => matches(`${x.id} ${x.t} ${x.kind}`, t)).slice(0, 60)} show={(x) => (x.t.includes(x.id) ? x.t : `${x.t} (${x.id})`)} onPick={setRoom} placeholder="Zoek het lokaal (hoeft niet)" none="Geen lokaal gevonden. Schrijf hieronder waar het is." />{l.err ? <p class="sub">De lokalen laden niet: {why(l.err)} Schrijf hieronder waar het is.</p> : null}</> : null}
        </Step>
        <Step n={2} t="Wat is er stuk?"><div class="form fm">
          <Field f={{ t: 'In het kort', ph: 'Bijvoorbeeld: beamer gaat niet aan', hint: v.what.length > 25 ? `${v.what.length} van 40 tekens` : '' }} v={v.what} bad={tried && !v.what.trim() ? 'Vul dit in.' : ''} set={set('what', 40)} />
          <Field f={{ t: 'Meer uitleg', opt: true, type: 'area', rows: 5, ph: at && !room ? 'Beschrijf ook de plek, zoals de verdieping of de gang' : 'Sinds wanneer, en wat gebeurt er precies?' }} v={v.more} set={set('more', 1e4)} />
        </div></Step>
        <Step n={3} t="Foto erbij?"><Files fresh={fresh} setFresh={setFresh} kinds={[]} types={new RegExp(`\\.(${types.length ? types.join('|') : 'jpe?g|pdf'})$`, 'i')} longest={55} hint={`Dat hoeft niet, maar helpt vaak. ${types.length ? types.map((t) => t.toUpperCase()).join(', ') : 'Jpg of pdf'}, hoogstens 10 MB.`} /></Step>
        <div class="ap-z st-b"><p class="sub small">Je meldt dit als {s.data.name || 'jezelf'}. KU Leuven kan je er vragen over stellen.</p><Btn kind="pri" icon={I.Send} busy={busy} onClick={send}>Melding versturen</Btn></div>
      </div>}
    </Page>
  );
}
