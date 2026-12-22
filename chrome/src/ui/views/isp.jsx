/* Mijn ISP: what it is, where you stand, what is left to do and by when. Changing it happens in KU Loket's own screen, inside our frame. */
import { Btn, Empty, Explain, I, Note, Skel, Tag } from '../kit.jsx';
import { Oops, Page, Source } from '../parts.jsx';
import { ISP_STATUS, SOURCES, ispState } from '../notices.js';
import { useCourses, useExams, useIsp } from '../shell.jsx';
import { H } from '../store.js';
import { cvars, cx, dDate, dayDiff, now, plural } from '../util.js';
import { LoketFrame } from './loket.jsx';

/** our four steps and the screen of KU Loket behind each: w says what it is about, k what KU Loket calls it */
export const ISP_STEPS = [
  { id: 'vakken', app: 'zr_0442', tab: 'boekOpo', t: 'Kies je vakken', w: 'Vink aan wat je dit jaar volgt en bewaar.', k: 'Selecteer je opleidingsonderdelen', tip: ['Een opleidingsonderdeel is gewoon een vak. Verplichte vakken en vakken die je moet hernemen, staan meestal al aangevinkt.', 'Vink aan wat je nog meer volgt, en vink uit wat je niet volgt.', 'Klik op Opslaan en lees de meldingen die je krijgt.'] },
  { id: 'uurrooster', app: 'zr_0442', tab: 'reekskeuze', t: 'Kies je lesreeksen', w: 'Voor sommige vakken kies je zelf in welke reeks of groep je les volgt.', k: 'Vervolledig je uurrooster', tip: ['Links staan je vakken. Een groen vinkje betekent dat er niets meer te kiezen is.', 'Klap een ander vak open, kies je reeks uit de lijst en klik op Opslaan. Kijk ook na of er geen lessen samenvallen.', 'Kies ook als het niet verplicht is, want anders is je uurrooster onvolledig. Soms legt je faculteit op welke reeks je neemt.'] },
  { id: 'examens', app: 'zr_0363', tab: '', t: 'Leg je examens vast', w: 'Alleen als je opleiding dat vraagt vóór je indient.', k: 'Vervolledig je IER', tip: ['IER is je individueel examenrooster.', 'Een examen met een potlood erbij kan je zelf kiezen of wijzigen.', '"Kies examen" bewaart je keuze meteen. Momenten kunnen vol geraken.'] },
  { id: 'indienen', app: 'zr_0442', tab: 'boekOpo', t: 'Dien je ISP in', w: 'Kijk eerst alles na: daarna kan je zelf niets meer wijzigen.', k: 'Dien je ISP in', tip: ['Klik in KU Loket op Volgende tot je bij "Dien je ISP in" bent.', 'Kijk je vakken en studiepunten nog eens na. Een ingediend ISP is definitief: daarna kan je zelf niets meer wijzigen.', 'De status wordt dan Ingediend. Blijft die op "Nog in te dienen" staan, lees dan de meldingen in KU Loket.'] },
];

/** what is done (true), what is left (false) and what only KU Loket can tell (null), per step */
function progress(isp, exams) {
  const total = isp.sp.s1 + isp.sp.s2 + isp.sp.y, pick = (exams || []).filter((x) => x.choose).length, sent = ['IG', 'IB', 'GG'].includes(isp.status), left = isp.series ? isp.series.left : null;
  return {
    vakken: total ? { ok: true, s: `${total} studiepunten gekozen` } : { ok: false, s: 'Nog geen vakken gekozen' },
    uurrooster: left > 0 ? { ok: false, s: `Nog ${plural(left, 'reeks', 'reeksen')} te kiezen` } : left === 0 ? { ok: true, s: 'Alles gekozen' } : { ok: null, s: 'Kijk even na of er iets te kiezen is' },
    examens: pick ? { ok: false, s: `Nog ${plural(pick, 'moment', 'momenten')} te kiezen` } : { ok: true, s: 'Niets te kiezen' },
    indienen: sent ? { ok: true, s: (ISP_STATUS[isp.status] || {}).t } : { ok: false, s: 'Nog niet ingediend' },
  };
}

function Dates({ isp }) {
  const t = now();
  const L = [
    isp.opens1 && [isp.opens1, 'ISP open', 'Je kan je vakken kiezen'], isp.closes1 && [isp.closes1, 'Deadline', 'Laatste dag om in te dienen'], isp.approve1 && [isp.approve1, 'Uiterlijk goedgekeurd', 'Normaal krijg je je mail al tegen 15 november'],
    isp.opens2 && [isp.opens2, 'ISP opnieuw open', 'Voor vakken van het tweede semester'], isp.closes2 && [isp.closes2, 'Tweede deadline', 'Laatste dag voor wijzigingen'],
  ].filter(Boolean);
  if (!L.length) return null;
  const ni = L.findIndex((x) => dayDiff(x[0], t) >= 0);
  return <section class="box"><h3>Belangrijke data</h3><ol class="tmln">{L.map(([d, a, b], i) => <li key={d} class={cx(i < ni || ni < 0 ? 'past' : i === ni ? 'next' : '')}><i /><span><b>{a}</b><small>{b}</small></span><em>{dDate(d)}{i === ni ? <small>{dayDiff(d, t) === 0 ? 'vandaag' : dayDiff(d, t) === 1 ? 'morgen' : `nog ${dayDiff(d, t)} dagen`}</small> : null}</em></li>)}</ol><Source href={SOURCES.dates}>KU Leuven, deadlines van het ISP</Source></section>;
}

function Check({ ok, children }) { return <li class={ok === true ? 'ok' : ok === false ? 'no' : ''}>{ok === true ? <I.CircleCheck size={19} /> : ok === false ? <I.TriangleAlert size={19} /> : <I.Eye size={19} />}<span>{children}</span></li>; }

export function Isp({ step }) {
  const { data: isp, loading, err, reload } = useIsp();
  const { data: exams } = useExams();
  const { data: courses } = useCourses();
  const s = ISP_STEPS.find((x) => x.id === step);
  if (loading) return <div class="in"><Skel n={6} h={80} /></div>;
  // the screen of KU Loket itself still opens when its data does not
  if (s && !isp) return <LoketFrame app={s.app} tab={s.tab} back={{ t: 'Mijn ISP', p: '/isp' }} title={s.t} />;
  if (err) return <Oops icon={I.IdCard} title="Je ISP laadt niet" err={err} reload={reload} />;
  if (!isp) return <Empty icon={I.IdCard} title="Je hebt nog geen ISP voor dit jaar" action={<Btn href={H('/loket/zr_1027')}>Mijn inschrijvingen</Btn>}>Je ISP opent zodra je inschrijving actief is, ten vroegste begin september. Je krijgt dan een mail.</Empty>;
  const P = progress(isp, exams), st = ispState(isp);
  if (s) return <LoketFrame app={s.app} tab={s.tab} steps={{ list: ISP_STEPS, cur: s, P }} back={{ t: 'Mijn ISP', p: '/isp' }} title={s.t} />;
  const S = ISP_STATUS[isp.status] || {}, total = isp.sp.s1 + isp.sp.s2 + isp.sp.y, cur = ISP_STEPS.find((x) => P[x.id].ok === false) || (P.indienen.ok ? null : ISP_STEPS[3]);
  const col = {}; (courses || []).forEach((c) => { if (c.code) col[c.code] = c; });
  const list = isp.groups.flatMap((g) => g.c.filter((c) => c.st === 'now').map((c) => ({ ...c, g: g.t })));
  const sem = [[1, 'Eerste semester', isp.sp.s1], [2, 'Tweede semester', isp.sp.s2], [0, 'Hele jaar', isp.sp.y]];
  const pick = (exams || []).filter((x) => x.choose).length, left = isp.series ? isp.series.left : null;
  const who = <>Dat kan bij <a class="lk" href={H('/loket/zr_0442/communicatie')}>Contact in KU Loket</a>.</>;
  return (
    <Page title={<>Mijn ISP <span class="yr">{isp.year}-{Number(isp.year) + 1}</span><Tag tone={S.tone}>{S.t}</Tag></>} sub={[isp.prog, isp.spec].filter(Boolean).join(", ")} class="isp">
      <div class={cx('isp-top', st.tone)}>
        <div class="isp-c">{st.open && st.n >= 0 ? <><b>{st.n}</b><small>{st.n === 1 ? 'dag' : 'dagen'}</small></> : isp.status === 'GG' ? <I.CircleCheck size={40} /> : <I.Lock size={36} />}</div>
        <div class="m"><h2>{st.title}</h2><p>{st.text}</p></div>
        {st.open ? <Btn kind="pri" href={H('/isp/' + (isp.status === 'NI' ? cur.id : 'vakken'))} icon={I.ArrowRight}>{isp.status === 'NI' ? cur.t : 'ISP aanpassen'}</Btn> : <Btn kind="card" href={H('/isp/vakken')}>Bekijken in KU Loket</Btn>}
      </div>
      {(isp.also || []).map((x) => <Note key={x.id} icon={I.IdCard}><b>Je hebt ook een ISP voor {x.prog}.</b> Status: {((ISP_STATUS[x.status] || {}).t || 'onbekend').toLowerCase()}{x.state === 'open' && x.date ? <>, open tot en met <b>{dDate(x.date)}</b></> : null}. Je vult het apart in, in <a class="lk" href={H('/isp/vakken')}>hetzelfde scherm van KU Loket</a>.</Note>)}
      <div class="isp-g">
        <div>
          <section><div class="sec"><h2>Zo maak je je ISP in orde</h2></div>
            <ol class="stps">{ISP_STEPS.map((x, i) => <li key={x.id} class={cx(P[x.id].ok && 'ok', x === cur && 'cur')}><a href={H('/isp/' + x.id)}><i>{P[x.id].ok ? <I.Check size={18} /> : i + 1}</i><span class="m"><b>{x.t}</b><small>{x.w}</small></span><em>{P[x.id].s}</em><I.ChevronRight size={18} /></a></li>)}</ol>
          </section>
          {isp.status === 'NI' && st.open ? (
            <section><div class="sec"><h2>Kijk dit na voor je indient</h2></div>
              <ul class="chk">
                <Check>Alles wat je dit jaar volgt is aangevinkt, ook wat je herneemt, en niets anders.</Check>
                <Check ok={pick === 0}>{pick ? <>Er {pick === 1 ? 'is nog 1 vak' : `zijn nog ${pick} vakken`} zonder examenmoment. <a class="lk" href={H('/examens')}>Kies {pick === 1 ? 'het' : 'ze'} nu</a>.</> : 'Elk vak waarvoor je een moment kan kiezen, heeft er een.'}</Check>
                <Check ok={left > 0 ? false : left === 0 ? true : undefined}>{left > 0 ? <>Er {left === 1 ? 'is' : 'zijn'} nog {plural(left, 'lesreeks', 'lesreeksen')} te kiezen. <a class="lk" href={H('/isp/uurrooster')}>Nu kiezen</a>.</> : left === 0 ? 'Al je lesreeksen zijn gekozen.' : <>Zijn al je lesreeksen gekozen? <a class="lk" href={H('/isp/uurrooster')}>Kijk het na</a>.</>}</Check>
                <Check>Je hebt {total} studiepunten. Wil je dit jaar afstuderen, kijk dan na of je met deze vakken aan al je studiepunten komt.</Check>
              </ul>
              <Note icon={I.TriangleAlert} tone="warn"><b>Indienen is definitief.</b> Daarna kan je zelf niets meer wijzigen aan je ISP.</Note>
            </section>
          ) : null}
          <section><div class="sec"><h2>Je vakken dit jaar</h2><span class="sub small">{total} studiepunten</span></div>
            {sem.map(([k, n, sp]) => { const l = list.filter((c) => c.sem === k); return l.length ? <div class="ispl" key={k}><div class="ispl-h"><b>{n}</b><span>{sp} studiepunten</span></div>{l.map((c) => <a class="rw" key={c.code} href={col[c.code] && col[c.code].open ? H('/vak/' + col[c.code].pk) : c.url || 'https://onderwijsaanbod.kuleuven.be/'} {...(col[c.code] && col[c.code].open ? {} : { target: '_blank', rel: 'noopener' })}><i class="sqr" style={cvars(col[c.code] ? col[c.code].color : 0)} /><span class="m"><b>{c.t}</b><small>{c.code} · {c.g}</small></span><span class="e">{c.sp} sp</span></a>)}</div> : null; })}
            {list.length ? null : <Empty icon={I.Layers} title="Nog geen vakken gekozen" action={<Btn kind="pri" href={H('/isp/vakken')}>Vakken kiezen</Btn>} />}
          </section>
        </div>
        <aside>
          <Dates isp={isp} />
          <section class="box"><h3>Vragen</h3>
            <Explain title="Wat is een ISP?"><p>Je individueel studieprogramma: de lijst van vakken die je dit jaar volgt. Zodra je ze bewaart, zie je je uurrooster. Een dag later staan de vakken vanzelf op Toledo.</p><p>Volg je twee opleidingen, dan vul je er per opleiding een in.</p></Explain>
            <Explain title="Waarom kan ik nog niet indienen?"><p>Misschien moet je nog een verplichte lesreeks of een examenmoment kiezen. KU Loket zegt dan wat er ontbreekt.</p><p>In de eerste week dat het ISP open is, kunnen alleen studenten met enkel plichtvakken al indienen. Vanaf midden september kan iedereen.</p></Explain>
            <Explain title="Kan ik nog iets wijzigen na het indienen?"><p>Nee, een ingediend ISP is definitief. Klopt er iets niet, contacteer dan je ISP-verantwoordelijke. {who}</p></Explain>
            <Explain title="Wat als ik te laat ben?"><p>Na de deadline kan je zelf niets meer wijzigen. Alleen je ISP-verantwoordelijke kan dat dan nog. Contacteer die zo snel mogelijk. {who}</p></Explain>
            <Explain title="Wanneer is het goedgekeurd?"><p>Je krijgt een mail, ten laatste op 15 november. Heb je dan nog niets gehoord, contacteer dan je ISP-verantwoordelijke. {who}</p><p>Uitzonderlijk duurt het tot 30 november.</p></Explain>
            <Explain title="Kan ik later nog wisselen?"><p>Ja, {isp.opens2 ? <>van <b>{dDate(isp.opens2)}</b> tot en met <b>{dDate(isp.closes2)}</b></> : 'bij KU Leuven opent het ISP opnieuw in februari'}. Dan kan je enkel nog vakken van het tweede semester wijzigen. Vakken van het eerste semester en jaarvakken liggen dan vast.</p></Explain>
            <Explain title="Moet ik mijn examens nu al kiezen?"><p>Dat hangt af van je opleiding. Werkt die met vroege examenplanning, dan kan je je ISP pas indienen als al je momenten vastliggen. Anders krijg je je examenrooster na de goedkeuring, ten laatste vijf weken voor de eerste examenperiode.</p></Explain>
            <Explain title="Vrijstelling of buitenland?"><p>Dat vraag je apart aan: <a class="lk" href={H('/loket/zr_0332')}>vrijstellingen</a> of <a class="lk" href={H('/loket/zr_0122')}>studeren in het buitenland</a>.</p></Explain>
            <Source href={SOURCES.isp}>KU Leuven over het ISP</Source>
            <Source href={SOURCES.faq}>filmpje en vragen over het invullen</Source>
            <Source href={SOURCES.plan}>wanneer je wat kan doen</Source>
          </section>
        </aside>
      </div>
    </Page>
  );
}
