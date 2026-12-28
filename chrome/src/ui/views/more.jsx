/* Zoekresultaten, instellingen, meldingen, profiel. */
import { useState } from 'preact/hooks';
import { APPS, LOKET, loketTo } from '../apps.js';
import { Btn, Chip, Empty, Explain, I, KindIcon, Mark, Note, Opt, Seg, Skel, Switch, extKind } from '../kit.jsx';
import { CourseTile, failed, Oops, OUTLOOK, Page } from '../parts.jsx';
import { AppIcon, Face, useAppTo, useCourses, useMe } from '../shell.jsx';
import { api, go, H, savePref, toast, useData, useS } from '../store.js';
import { Versions } from '../update.jsx';
import { dDate, matches, plural, safe } from '../util.js';

export function Results({ q: q0 }) {
  const q = safe(q0 || '');
  const [v, setV] = useState(q), [ck, setCk] = useState(''), [kk, setKk] = useState('');
  const { data: courses } = useCourses(), to = useAppTo();
  const { data, loading, err, reload } = useData(q.length > 1 ? 'zoekt:' + q.toLowerCase() : null, () => api.search(q, { size: 60 }), 5 * 6e4);
  const kd = (x) => (x.kind === 'video' ? 'Weblectures' : x.kind === 'file' ? 'Bestanden' : 'Pagina\'s');
  const all = data || [], cs = [...new Set(all.map((x) => x.course))], ks = [...new Set(all.map(kd))];
  const list = all.filter((x) => (!ck || x.course === ck) && (!kk || kd(x) === kk));
  const vak = (courses || []).filter((c) => c.open && matches(c.title + ' ' + c.code, q)).slice(0, 4), lk = LOKET.flatMap((g) => g.items).filter((x) => matches(x.n + ' ' + x.d, q)).slice(0, 4), ap = APPS.filter((a) => to(a) && matches(a.n, q)).slice(0, 4);
  return (
    <Page title={`Zoeken naar "${q}"`} sub={data ? `${plural(all.length, 'resultaat', 'resultaten')} in je vakken` : ' '} id={'zoek' + q}>
      <form class="bar" onSubmit={(e) => { e.preventDefault(); if (v.trim()) go('/zoek/' + encodeURIComponent(v.trim())); }}><label class="find big"><I.Search size={18} /><input value={v} onInput={(e) => setV(e.currentTarget.value)} aria-label="Zoeken" /></label></form>
      {vak.length ? <section><div class="sec"><h2>Vakken</h2></div><div class="cts four">{vak.map((c) => <CourseTile c={c} key={c.pk} />)}</div></section> : null}
      {lk.length || ap.length ? <section><div class="sec"><h2>Schermen en apps</h2></div><div class="lks">{ap.map((a) => <a class="lkc" key={a.id} href={to(a)} {...(a.p ? {} : { target: '_blank', rel: 'noopener' })}><AppIcon a={a} /><span class="m"><b>{a.n}</b></span></a>)}{lk.map((x) => <a class="lkc" key={x.id} {...loketTo(x, H)}><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><x.i size={20} /></span><span class="m"><b>{x.n}</b><small>{x.d}</small></span></a>)}</div></section> : null}
      <section><div class="sec"><h2>In je vakken</h2></div>
        {all.length ? <div class="bar">{ks.length > 1 ? <div class="chips">{ks.map((x) => <Chip key={x} on={kk === x} onClick={() => setKk(kk === x ? '' : x)} n={all.filter((y) => kd(y) === x).length}>{x}</Chip>)}</div> : null}{cs.length > 1 ? <select class="sel" value={ck} onChange={(e) => setCk(e.currentTarget.value)} aria-label="Vak"><option value="">Alle vakken</option>{cs.map((x) => <option key={x}>{x}</option>)}</select> : null}</div> : null}
        {loading ? <Skel n={6} /> : err ? <Oops title="Zoeken in je vakken lukt nu niet" err={err} reload={reload} icon={I.Search} /> : list.length ? <div class="rows">{list.map((x) => <a class="rw" key={x.id} href={x.url || H(x.p || `/vak/${x.pk}/inhoud/${x.cid}`)} {...(x.url ? { target: '_blank', rel: 'noopener' } : {})}><KindIcon kind={x.kind === 'file' ? extKind(x.ext) : x.kind} size={36} /><span class="m"><b><Mark text={x.title} q={q} /></b><small>{[x.course, x.path].filter(Boolean).join(' · ')}</small></span><span class="e">{x.date ? dDate(x.date) : ''}</span></a>)}</div> : <Empty icon={I.Search} title="Niets gevonden in je vakken">Zoeken kijkt ook in de tekst van slides en pdf's. Probeer een ander woord.</Empty>}
      </section>
    </Page>
  );
}

/** which services of KU Leuven answer; something to send along when a page does not work */
function Check() {
  const [r, setR] = useState(null), [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); setR(null); try { setR(await api.check()); } finally { setBusy(false); } };
  const text = () => `Toledo Desktop ${api.version}, ${new Date().toLocaleString('nl-BE')}\n${r.map((x) => `${x.ok ? 'OK ' : 'NIET'} ${x.n}${x.s ? ': ' + x.s : ''} (${(x.ms / 1e3).toFixed(1)} s)`).join('\n')}\n${navigator.userAgent}`;
  return (
    <section><div class="sec"><h2>Werkt er iets niet?</h2></div><div class="opts">
      <Opt t="Kijk na of alles werkt" s="Vraagt aan elke dienst of die antwoordt. Er verandert niets aan je gegevens.">{r ? <Btn small kind="ghost" icon={I.Copy} onClick={() => navigator.clipboard.writeText(text()).then(() => toast('Gekopieerd. Er staan geen gegevens van jou in.'), () => toast('Kopiëren lukt hier niet'))}>Kopiëren</Btn> : null}<Btn small icon={I.ListChecks} busy={busy} onClick={run}>{r ? 'Opnieuw' : 'Nakijken'}</Btn></Opt>
    </div>{r ? <ul class="chk2">{r.map((x) => <li key={x.n} class={x.ok ? 'ok' : 'no'}>{x.ok ? <I.CircleCheck size={18} /> : <I.TriangleAlert size={18} />}<b>{x.n}</b><small>{x.ok ? 'werkt' : x.s}</small></li>)}</ul> : null}</section>
  );
}
const MADE = [
  ['Cohere Transcribe 2.0 Nano', 'https://huggingface.co/CohereLabs/cohere-transcribe-2.0-nano', 'Apache 2.0', 'Het taalmodel dat weblectures uitschrijft'],
  ['Earshot', 'https://github.com/rjwittams/earshot', 'Apache 2.0', 'Laat dat taalmodel in de browser werken'],
  ['ONNX Runtime', 'https://onnxruntime.ai', 'MIT', 'Rekent op je grafische chip'],
  ['Mediabunny', 'https://mediabunny.dev', 'MPL 2.0', 'Haalt het geluid uit een opname'],
  ['Preact', 'https://preactjs.com', 'MIT', 'Bouwt de schermen op'],
  ['Lucide', 'https://lucide.dev', 'ISC', 'De icoontjes'],
  ['Manrope', 'https://github.com/googlefonts/manrope', 'OFL 1.1', 'Het lettertype'],
];
export function Settings({ part }) {
  const st = useS();
  return (
    <Page title="Instellingen" narrow>
      <section><div class="sec"><h2>Weergave</h2></div><div class="opts">
        <Opt t="Licht of donker" s="Automatisch volgt je computer"><Seg label="Weergave" value={st.theme || 'auto'} onChange={(v) => savePref('theme', v)} items={[{ id: 'auto', label: 'Automatisch' }, { id: 'light', label: 'Licht' }, { id: 'dark', label: 'Donker' }]} /></Opt>
        <Opt t="Smalle zijbalk" s="Alleen de icoontjes, zo is er meer plaats"><Switch label="Smalle zijbalk" on={st.mini} onChange={(v) => savePref('mini', v)} /></Opt>
        <Opt t="Je foto tonen" s="De foto van je studentenkaart, zoals ze in KU Loket staat. Alleen jij ziet ze hier."><Switch label="Je foto tonen" on={st.face !== false} onChange={(v) => savePref('face', v)} /></Opt>
        <Opt t="Mail openen in" s={st.mail === 'app' ? 'De Outlook-app moet op je computer staan. Meld je er één keer aan met je KU Leuven-adres.' : 'KU Leuven laat je in de browser regelmatig opnieuw aanmelden. In de Outlook-app hoeft dat veel minder.'}>{st.mail === 'app' ? <Btn small icon={I.Download} href={OUTLOOK} newTab>App ophalen</Btn> : null}<Seg label="Mail openen in" value={st.mail || 'web'} onChange={(v) => savePref('mail', v)} items={[{ id: 'web', label: 'Browser' }, { id: 'app', label: 'Outlook-app' }]} /></Opt>
        <Opt t="Meldingen die je verborg" s="Zoals een herinnering aan je ISP"><Btn small onClick={() => { savePref('gone', []); toast('Je ziet ze weer op de startpagina'); }}>Opnieuw tonen</Btn></Opt>
      </div></section>
      <section><div class="sec"><h2>De gewone Toledo</h2></div><div class="opts">
        <Opt t="Extensie even uitzetten" s="Je ziet dan meteen de originele Toledo. Weer aanzetten doe je met het icoon van de extensie bovenaan in Chrome."><Btn small icon={I.Power} onClick={() => (api.off ? api.off() : toast('In de extensie zet je hem hiermee uit.'))}>Uitzetten</Btn></Opt>
      </div></section>
      {api.transcript ? <section><div class="sec"><h2>Weblectures uitschrijven</h2></div><div class="opts">
        <Opt t="Spraakherkenning" s="Staat op je eigen computer en stuurt niets door">{api.transcript.ready && api.transcript.ready() ? <Btn small kind="danger" icon={I.Trash2} onClick={() => api.transcript.drop().then(() => toast('Verwijderd. Wat al uitgeschreven is, blijft staan.'), failed)}>Verwijderen</Btn> : <span class="sub">Nog niet opgehaald</span>}</Opt>
      </div></section> : null}
      {api.up ? <Versions open={part === 'nieuw'} /> : null}
      {api.check ? <Check /> : null}
      <section><div class="sec"><h2>Over</h2></div>
        <Note><b>Dit is geen officiële app van KU Leuven of Toledo.</b> De extensie toont je eigen Toledo in een andere vorm. Je blijft aangemeld bij KU Leuven zelf, en je wachtwoord komt nooit bij de extensie.</Note>
        <Explain title="Met welke open software is dit gemaakt?"><ul class="cred">{MADE.map(([n, u, l, s]) => <li key={n}><a href={u} target="_blank" rel="noopener">{n}</a> <small>{l}</small><br />{s}</li>)}</ul><p>De volledige licenties zitten bij de extensie, in het bestand LICENTIES.txt.</p></Explain>
        <p class="src">Versie {api.version || '0.1.0'}{api.by ? <><br /><br />{api.by}</> : null}</p>
      </section>
    </Page>
  );
}
export function Notif() {
  return <Page title="Meldingen instellen" narrow sub="Kies waarvoor Toledo je een mail of een melding stuurt"><Note>Je kiest dit in het scherm van Toledo zelf. Daar stel je ook de pushmeldingen in voor de Blackboard-app op je telefoon.</Note><div class="go"><Btn kind="pri" icon={I.ExternalLink} href={api.notifUrl || 'https://ultra.edu.kuleuven.cloud/ultra/stream/notification/settings'} newTab>Meldingen openen</Btn></div></Page>;
}
export function Profile() {
  const { data: me } = useMe();
  return <Page title="Mijn profiel" narrow>{me ? <><div class="prof"><Face size={96} /><div><h2>{me.name}</h2><p class="sub">{[me.nr, me.email].filter(Boolean).join(' · ')}</p></div></div><div class="lks"><a class="lkc" href={H('/loket/zr_1013')}><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><I.CircleUser size={20} /></span><span class="m"><b>Contactgegevens</b><small>Adres, telefoon en contactpersonen wijzigen</small></span></a><a class="lkc" href={api.profileUrl || 'https://ultra.edu.kuleuven.cloud/ultra/profile'} target="_blank" rel="noopener"><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><I.Image size={20} /></span><span class="m"><b>Foto en taal op Toledo</b><small>Je profiel zoals medestudenten het zien</small></span></a><a class="lkc" href={H('/attesten')}><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><I.BadgeCheck size={20} /></span><span class="m"><b>Attesten</b><small>Een bewijs van inschrijving aanvragen</small></span></a></div></> : <Skel n={3} />}</Page>;
}
