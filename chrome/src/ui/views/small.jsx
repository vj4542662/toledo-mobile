/* Small screens of KU Loket: the bus pass on your MOBIB card, and the medical examination. */
import { useState } from 'preact/hooks';
import { ofDeLijn } from '../../data/small.js';
import { Btn, Empty, I, Modal, Note, Skel, Tag } from '../kit.jsx';
import { ToLoket } from '../form.jsx';
import { failed, Oops, Page } from '../parts.jsx';
import { api, mutate, toast, useData } from '../store.js';

/** who to ask for a bus pass when you did not do so when you enrolled, as KU Loket has it */
const ASK = [['KU Leuven, campus Leuven of Kortrijk', 'Formulier invullen', 'https://www.kuleuven.be/inschrijvingen/contact-aanvragen/attesten-nl/buspasaanvraag.html'], ['LUCA, campus Lemmens of C-Mine', 'inschrijvingen@luca-arts.be', 'mailto:inschrijvingen@luca-arts.be'], ['UCLL', 'Formulier invullen', 'https://ucll.topdesk.net/tas/public/ssp/content/serviceflow?unid=e60a91a001e345599eeb91b07f2e1f9c&from=20648565-3904-4f6d-900b-890c832fbd48&openedFromService=true'], ['VIVES', 'Mail met je studentennummer', 'mailto:studentenadministratie.kortrijk@vives.be']];
const cut = (v) => v.replace(/\D/g, '').slice(0, 19), show = (v) => cut(v).replace(/^(\d{4})(\d{0,10})(\d{0,4})(\d{0,1})$/, (_, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' '));

export function Mobib() {
  const { data, loading, err, reload } = useData('mobib', () => api.small.mobib(), 6e5), [no, setNo] = useState(''), [tried, setTried] = useState(false), [other, setOther] = useState(false), [busy, setBusy] = useState(false), raw = cut(no);
  const save = async () => { setOther(false); setBusy(true); try { const d = await api.small.setMobib(raw); mutate('mobib', d); toast('Je nummer is doorgegeven'); } catch (e) { failed(e, 'KU Loket nam je nummer niet over.'); reload(); } setBusy(false); };
  const go = (e) => { e.preventDefault(); setTried(true); if (raw.length !== 19) return; if (ofDeLijn(raw)) save(); else setOther(true); };
  return (
    <Page title="MOBIB" sub="Je buspas van De Lijn op je MOBIB-kaart" narrow acts={<ToLoket />}>
      {loading ? <Skel n={3} h={90} /> : err ? <Oops icon={I.Bus} title="Je buspas laadt niet" err={err} reload={reload} /> : data.state === '1' ? (
        <Empty icon={I.Bus} title="Je aanvraag is bij De Lijn" action={<Btn icon={I.ExternalLink} href="https://help.delijn.be/hc/nl" newTab>Contact met De Lijn</Btn>}>Het kan tot twee weken duren voor je buspas op je MOBIB-kaart staat. Heb je daarna nog vragen, dan helpt De Lijn je verder.</Empty>
      ) : data.state === '2' ? <>
        <Note icon={I.TriangleAlert} tone="warn"><b>Je buspas is nog niet in orde.</b> KU Leuven kent het nummer van je MOBIB-kaart nog niet.</Note>
        <section><div class="sec"><h2>{data.list.length > 1 ? 'Je aangevraagde buspassen' : 'Je aangevraagde buspas'}</h2></div><div class="rows">{data.list.map((x) => <div class="rw" key={x.t + x.y}><span class="ki" style={{ '--k': 'var(--accent)', width: 38, height: 38 }}><I.Bus size={19} /></span><span class="m"><b>Buspas {x.t}</b><small>Academiejaar {x.y}-{x.y + 1}, via {x.at}</small></span>{x.no ? <Tag tone="green">{x.no}</Tag> : null}</div>)}</div></section>
        <section class="box"><h3>Geef je MOBIB-nummer door</h3>
          <form class="form fm mb-f" onSubmit={go}><label class={tried && raw.length !== 19 ? 'bad' : ''}><span>Nummer van 19 cijfers</span><input inputmode="numeric" autocomplete="off" value={show(no)} onInput={(e) => setNo(e.currentTarget.value)} placeholder="6298 5200 …" />{tried && raw.length !== 19 ? <small class="fm-e">Dit zijn {raw.length} cijfers. Op je kaart staan er 19.</small> : <small>Het staat op je kaart. Is ze niet van De Lijn maar van NMBS, MIVB of TEC, laat ze dan eerst één keer registreren in een Lijnwinkel.</small>}</label><Btn kind="pri" busy={busy} onClick={go}>Doorgeven</Btn></form>
          <p class="sub small">Je nummer, studentennummer, naam, studentenmail en rijksregisternummer gaan dan naar De Lijn. Nog geen kaart? Haal er eerst een in een Lijnwinkel.</p></section>
      </> : data.state === '3' ? <Empty icon={I.Bus} title="Geen buspas via je instelling">Je instelling biedt geen buspas aan via KU Loket.</Empty> : <>
        <Note icon={I.Bus}><b>Je vroeg geen buspas aan toen je inschreef.</b> Wil je er toch een, vraag hem dan aan bij je instelling. Daarna kan je hier het nummer van je MOBIB-kaart doorgeven.</Note>
        <section><div class="sec"><h2>Waar vraag je een buspas aan?</h2></div><div class="rows">{ASK.map(([t, s, u]) => <a class="rw" key={t} href={u} {...(/^http/.test(u) ? { target: '_blank', rel: 'noopener' } : {})}><span class="m"><b>{t}</b><small>{s}</small></span>{/^mailto/.test(u) ? <I.Mail size={17} /> : <I.ExternalLink size={16} />}</a>)}</div></section>
      </>}
      {other ? <Modal title="Is je kaart geregistreerd bij De Lijn?" width={460} onClose={() => setOther(false)} foot={<><Btn kind="ghost" onClick={() => setOther(false)}>Ik ga eerst naar een Lijnwinkel</Btn><Btn kind="pri" onClick={save}>Ja, ze is geregistreerd</Btn></>}><p>Dit nummer is niet van een kaart van De Lijn. Je kan ze gebruiken, maar dan moet je ze eerst één keer laten registreren in een Lijnwinkel. Anders komt je buspas er niet op.</p></Modal> : null}
    </Page>
  );
}

const IDEWE = [['KU Leuven, UCLL en LUCA', 'secr.k.u.leuven'], ['Antwerpen', 'antwerpen'], ['Brussel', 'brussel'], ['Brugge en Kulak, Vives', 'roeselare'], ['Diepenbeek en Genk, UCLL Limburg', 'hasselt'], ['Geel, TM Kempen', 'turnhout'], ['Gent en Aalst', 'gent'], ['Sint-Katelijne-Waver en Mechelen, TM', 'mechelen']];
export function Medical() {
  const { data, loading, err, reload } = useData('~medisch', () => api.small.medical(), 6e5);
  return (
    <Page title="Medisch onderzoek" sub="Je formulieren van de arbeidsgeneeskundige dienst" narrow acts={<ToLoket />}>
      {loading ? <Skel n={2} h={110} /> : err ? <Oops icon={I.Stethoscope} title="Je formulieren laden niet" err={err} reload={reload} /> : <>
        {data.map((x) => <section class="box" key={x.id}><h3>{x.t}</h3>{x.list.length ? <div class="rows">{x.list.map((d) => <a class="rw" key={d.url} href={d.url} target="_blank" rel="noopener"><I.FileText size={19} /><span class="m"><b>{d.t}</b></span><I.ExternalLink size={16} /></a>)}</div> : <p class="sub">Er is nog geen formulier voor jou.</p>}</section>)}
        <Note icon={I.Stethoscope}>Voor sommige stages, practica en onderzoek is een medisch onderzoek nodig. Of dat voor jou zo is, staat als preventiemaatregel in het VGM-dossier van je opleiding. Je krijgt op tijd bericht. Is alles opgevolgd, dan vind je hier een formulier voor gezondheidsbeoordeling of je inentingskaart. Je stageplaats kan daarnaar vragen.</Note>
        <section><div class="sec"><h2>Lukt het downloaden niet?</h2></div><p class="sub">Probeer het later opnieuw, of mail IDEWE, de dienst die de onderzoeken doet:</p><div class="rows">{IDEWE.map(([t, m]) => <a class="rw" key={m} href={`mailto:${m}@idewe.be`}><span class="m"><b>{t}</b><small>{m}@idewe.be</small></span><I.Mail size={17} /></a>)}</div></section>
      </>}
    </Page>
  );
}
