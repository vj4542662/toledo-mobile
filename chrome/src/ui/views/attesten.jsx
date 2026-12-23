/* Attesten: what KU Loket can mail you, in one click. */
import { useState } from 'preact/hooks';
import { Btn, Empty, I, Modal, Note, Seg, Skel } from '../kit.jsx';
import { failed, Html, Oops, Page } from '../parts.jsx';
import { api, H, prefs, savePref, useData, useS } from '../store.js';
import { cx, now, relDay } from '../util.js';
import { loketUrl } from './loket.jsx';

const text = (o) => [o.year, o.prog].filter(Boolean).join(', ');
function Ask({ g, onClose }) {
  const [id, setId] = useState(g.opts[0].id), [en, setEn] = useState(false), [busy, setBusy] = useState(false), [done, setDone] = useState(false), o = g.opts.find((x) => x.id === id);
  const send = async () => { setBusy(true); try { await api.attest.send(o, en && o.en); savePref('last:attest', { ...prefs.get('last:attest'), [g.kind]: now() }); setDone(true); } catch (e) { failed(e, 'Aanvragen lukte niet.'); } setBusy(false); };
  if (done) return <Modal title="Aangevraagd" onClose={onClose} width={460} foot={<><Btn kind="ghost" icon={I.Mail} href="https://outlook.office.com/mail/" newTab>Mail openen</Btn><Btn kind="pri" onClick={onClose}>Klaar</Btn></>}><Note icon={I.CircleCheck}><b>{g.title}</b> komt als pdf naar je studentenmail. Meestal is dat binnen vijf minuten. Zie je niets, kijk dan bij ongewenste e-mail.</Note></Modal>;
  return (
    <Modal title={g.title} onClose={onClose} width={500} foot={<><Btn kind="ghost" onClick={onClose}>Annuleren</Btn><Btn kind="pri" icon={I.Mail} busy={busy} onClick={send}>Mail naar mij</Btn></>}>
      {g.info ? <Html html={g.info} class="sub at-i" /> : g.hint ? <p class="sub at-i">{g.hint}.</p> : null}
      {g.opts.length > 1 ? <div class="at-os" role="radiogroup" aria-label="Welk jaar of welke opleiding?">{g.opts.map((x) => <button type="button" role="radio" aria-checked={x.id === id} class={cx(x.id === id && 'on')} key={x.id} onClick={() => setId(x.id)}><i /><span class="m"><b>{x.year || x.prog || 'Algemeen'}</b>{x.year && x.prog ? <small>{x.prog}</small> : null}</span></button>)}</div> : text(o) ? <p class="at-1">{text(o)}</p> : null}
      {o.en ? <div class="prt-o"><span>Taal</span><Seg label="Taal" value={en ? 'en' : 'nl'} onChange={(v) => setEn(v === 'en')} items={[{ id: 'nl', label: 'Nederlands' }, { id: 'en', label: 'Engels' }]} /></div> : null}
    </Modal>
  );
}
export function Attesten() {
  const { data, err, reload } = useData('attesten', () => api.attest.list(), 36e5), [g, setG] = useState(null), last = useS()['last:attest'] || prefs.get('last:attest') || {};
  const Part = ({ t, l }) => (l.length ? <section><div class="sec"><h2>{t}</h2></div><div class="at-g">{l.map((x) => <button type="button" class="at-c" key={x.kind} onClick={() => setG(x)}><I.BadgeCheck size={20} /><span class="m"><b>{x.title}</b><small>{last[x.kind] ? `Aangevraagd ${relDay(last[x.kind]).toLowerCase()}` : x.hint || text(x.opts[0])}</small></span><I.Mail size={17} /></button>)}</div></section> : null);
  return (
    <Page title="Attesten" sub="Kies een attest. KU Loket mailt het als pdf naar je studentenmail.">
      {err ? <Oops icon={I.BadgeCheck} title="Je attesten laden niet" err={err} reload={reload} /> : !data ? <Skel n={5} h={66} /> : !data.length ? <Empty icon={I.BadgeCheck} title="Geen attesten">KU Loket biedt je nu geen attesten aan.</Empty> : <><Part t="Inschrijving" l={data.filter((x) => !x.results)} /><Part t="Resultaten en diploma's" l={data.filter((x) => x.results)} /></>}
      <p class="src">Bron: <a href={loketUrl('zr_0202')} target="_blank" rel="noopener">Attesten in KU Loket</a></p>
      {g ? <Ask g={g} onClose={() => setG(null)} /> : null}
    </Page>
  );
}
