/* Veelgestelde vragen: every question in one place, by subject. Other pages only link to the part they are about (Ask).
   Rules and wording follow KU Leuven's own pages; the source stands under each subject. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Chip, Empty, Explain, Find, I } from '../kit.jsx';
import { Page, Source } from '../parts.jsx';
import { SOURCES } from '../notices.js';
import { go, H, useKept } from '../store.js';
import { cx, dDate, matches } from '../util.js';

const Go = ({ to, children }) => <a class="lk" href={H(to)}>{children}</a>;
const Who = () => <>Dat kan bij <Go to="/loket/zr_0442/communicatie">Contact in KU Loket</Go>.</>;

/** [id, title, icon, questions, sources], a question is [id, question, answer, other words you may search for] */
const FAQ = [
  ['isp', 'ISP', I.IdCard, [
    ['wat', 'Wat is een ISP?', () => <><p>Je individueel studieprogramma: de lijst van vakken die je dit jaar volgt. Zodra je ze bewaart, zie je je uurrooster. Een dag later staan de vakken vanzelf op Toledo.</p><p>Volg je twee opleidingen, dan vul je er per opleiding een in.</p></>, 'studieprogramma vakkenpakket uitleg'],
    ['indienen', 'Waarom kan ik nog niet indienen?', () => <><p>Misschien moet je nog een verplichte lesreeks of een examenmoment kiezen. KU Loket zegt dan wat er ontbreekt.</p><p>In de eerste week dat het ISP open is, kunnen alleen studenten met enkel plichtvakken al indienen. Vanaf midden september kan iedereen.</p></>, 'doorsturen fout melding'],
    ['wijzigen', 'Kan ik nog iets wijzigen na het indienen?', () => <p>Nee, een ingediend ISP is definitief. Klopt er iets niet, contacteer dan je ISP-verantwoordelijke. <Who /></p>, 'aanpassen veranderen fout vergeten'],
    ['later', 'Kan ik later nog wisselen?', ({ isp }) => <p>Ja, {isp && isp.opens2 ? <>van <b>{dDate(isp.opens2)}</b> tot en met <b>{dDate(isp.closes2)}</b></> : 'bij KU Leuven opent het ISP opnieuw in februari'}. Dan kan je enkel nog vakken van het tweede semester wijzigen. Vakken van het eerste semester en jaarvakken liggen dan vast.</p>, 'tweede semester februari opnieuw open aanpassen'],
    ['te-laat', 'Wat als ik te laat ben?', () => <p>Na de deadline kan je zelf niets meer wijzigen. Alleen je ISP-verantwoordelijke kan dat dan nog. Contacteer die zo snel mogelijk. <Who /></p>, 'deadline gemist voorbij'],
    ['goedgekeurd', 'Wanneer is het goedgekeurd?', () => <><p>Je krijgt een mail, ten laatste op 15 november. Heb je dan nog niets gehoord, contacteer dan je ISP-verantwoordelijke. <Who /></p><p>Uitzonderlijk duurt het tot 30 november.</p></>, 'goedkeuring status in behandeling'],
    ['examens', 'Moet ik mijn examens nu al kiezen?', () => <p>Dat hangt af van je opleiding. Werkt die met vroege examenplanning, dan kan je je ISP pas indienen als al je momenten vastliggen. Anders krijg je je examenrooster na de goedkeuring, ten laatste vijf weken voor de eerste examenperiode.</p>, 'ier examenmoment'],
    ['vrijstelling', 'Vrijstelling of buitenland?', () => <p>Dat vraag je apart aan: <Go to="/loket/zr_0332">vrijstellingen</Go> of <Go to="/loket/zr_0122">studeren in het buitenland</Go>.</p>, 'erasmus evk'],
  ], [['isp', 'KU Leuven over het ISP'], ['faq', 'filmpje en vragen over het invullen'], ['plan', 'wanneer je wat kan doen']]],
  ['examens', 'Examens', I.GraduationCap, [
    ['verplaatsen', 'Kan ik een examen verplaatsen?', () => <p>Alleen als er op je <Go to="/examens">examenpagina</Go> "Moment wijzigen" bij staat. Je ziet dan welke andere momenten er zijn, naast je andere examens. Je keuze telt pas als je op Bewaren klikt.</p>, 'wijzigen moment ier'],
    ['uur', 'Kan het uur nog veranderen?', () => <><p>Ja. Kijk je rooster de avond voor het examen na, en die ochtend nog eens.</p><p>Ook de duur kan anders zijn dan wat hier staat. Die hoor je bij het begin van het examen.</p></>, 'lokaal tijd duur'],
    ['uitschrijven', 'Kan ik me uitschrijven?', () => <><p>Vanaf vier weken voor het examen, met "Uitschrijven" op je <Go to="/examens">examenpagina</Go>. Voor een paper kan dat niet.</p><p>Let op: niet deelnemen kost je wel een examenkans, ook als je je uitschrijft.</p></>, 'afmelden niet deelnemen'],
    ['ontbreken', 'Mijn examens staan er niet', () => <p>Niet elke campus werkt met dit examenrooster. Kijk dan op de website van je faculteit.</p>, 'leeg rooster ontbreekt'],
  ], [['ier', 'KU Leuven over het examenrooster']]],
  ['vakken', 'Vakken', I.Layers, [
    ['grijs', 'Waarom kan ik een grijs vak niet openen?', () => <><p>De docent heeft het nog niet opengezet. Een vak kan op Toledo ook uit meerdere cursussen bestaan, waarvan de docent er maar één gebruikt. De andere blijven dan het hele jaar dicht.</p><p>Wil je toch toegang, contacteer dan de docent.</p></>, 'gesloten toegang dicht'],
    ['uitschrijven', 'Waarom kan ik me niet uitschrijven uit een vak van mijn ISP?', () => <p>Die inschrijving komt automatisch uit je ISP of van je administratie. Uitschrijven kan daar ook alleen via: haal het vak uit je ISP zolang dat open is, of vraag het aan je studentenadministratie.</p>, 'verwijderen inschrijven'],
  ], [['closed', 'studentenhandleiding Toledo, veelgestelde vragen'], ['enroll', 'studentenhandleiding Toledo, in- en uitschrijven']]],
  ['weblectures', 'Weblectures uitschrijven', I.Video, [
    ['opname', 'Wat gebeurt er met de opname?', () => <p>Niets: de opname en de tekst blijven op je eigen computer. Er is geen dienst of account bij betrokken.</p>, 'privacy transcript'],
    ['computer', 'Op welke computer werkt dit goed?', () => <p>Het vlotst op een recente computer met een goede grafische chip, zoals een Mac met een M-chip. Op een oudere computer duurt het langer. Na de eerste les weet de extensie hoe snel jouw computer is en klopt de schatting beter.</p>, 'traag snelheid gpu'],
  ], []],
];
/** every question with its address, for the search at the top */
export const QUESTIONS = FAQ.flatMap(([k, t, icon, l]) => l.map(([id, q, , more]) => ({ q, more: `${more} ${t} vraag faq`, p: `/vragen/${k}/${id}`, icon })));
/** a link from another page to the part about it, such as isp or isp/later */
export const Ask = ({ to, children, newTab }) => <a class="ask" href={H('/vragen/' + to)} {...(newTab ? { target: '_blank', rel: 'noopener' } : {})}><I.HelpCircle size={17} /><span>{children}</span></a>;

export function Faq({ part, id }) {
  const isp = useKept('isp'), el = useRef(null), [q, setQ] = useState(''), s = q.trim();
  const show = useMemo(() => FAQ.map(([k, t, icon, l, src]) => [k, t, icon, s ? l.filter((x) => matches(`${x[1]} ${x[3]} ${t}`, s)) : l, src]).filter((x) => x[3].length && (s || !part || x[0] === part)), [s, part]);
  useEffect(() => { const e = id && el.current && el.current.querySelector(`[data-q="${CSS.escape(id)}"]`); if (e) e.scrollIntoView({ block: 'center' }); }, [part, id]);
  return (
    <Page title="Veelgestelde vragen" narrow class="faq" id={'/vragen/' + (part || '')}>
      <div class="faq-t" ref={el}>
        <Find value={q} onInput={setQ} placeholder="Zoek in de vragen" />
        <nav class="chips" aria-label="Onderwerpen"><Chip on={!part && !s} onClick={() => { setQ(''); go('/vragen'); }}>Alles</Chip>{FAQ.map(([k, t]) => <Chip key={k} on={part === k && !s} onClick={() => { setQ(''); go('/vragen/' + k); }}>{t}</Chip>)}</nav>
        {show.length ? show.map(([k, t, Ic, l, src]) => (
          <section key={k + (id || '')}><div class="sec"><h2><Ic size={20} />{t}</h2></div>
            {l.map(([n, v, A]) => <div key={n} data-q={k === part ? n : undefined} class={cx(k === part && n === id && 'hit')}><Explain title={v} open={(k === part && n === id) || (!!s && l.length === 1)}><A isp={isp} /></Explain></div>)}
            {src.map(([x, y]) => <Source key={x} href={SOURCES[x]}>{y}</Source>)}
          </section>
        )) : <Empty icon={I.Search} title="Geen vraag gevonden">Probeer een ander woord.</Empty>}
      </div>
    </Page>
  );
}
