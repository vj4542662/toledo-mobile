/* Zoekresultaten, instellingen, meldingen, profiel. */
import { useState } from 'preact/hooks';
import { APPS, LOKET } from '../apps.js';
import { Avatar, Btn, Chip, Empty, I, KindIcon, Mark, Note, Seg, Skel, extKind } from '../kit.jsx';
import { CourseTile, Page } from '../parts.jsx';
import { AppIcon, useCourses, useMe } from '../shell.jsx';
import { api, go, H, savePref, toast, useData, useS } from '../store.js';
import { dDate, matches, plural } from '../util.js';

export function Results({ q: q0 }) {
  const q = decodeURIComponent(q0 || '');
  const [v, setV] = useState(q), [ck, setCk] = useState(''), [kk, setKk] = useState('');
  const { data: courses } = useCourses();
  const { data, loading } = useData(q.length > 1 ? 'zoek:' + q.toLowerCase() : null, () => api.search(q, { size: 60 }), 5 * 6e4);
  const kd = (x) => (x.kind === 'video' ? 'Weblectures' : x.kind === 'file' ? 'Bestanden' : 'Pagina\'s');
  const all = data || [], cs = [...new Set(all.map((x) => x.course))], ks = [...new Set(all.map(kd))];
  const list = all.filter((x) => (!ck || x.course === ck) && (!kk || kd(x) === kk));
  const vak = (courses || []).filter((c) => c.open && matches(c.title + ' ' + c.code, q)).slice(0, 4), lk = LOKET.flatMap((g) => g.items).filter((x) => matches(x.n + ' ' + x.d, q)).slice(0, 4), ap = APPS.filter((a) => matches(a.n, q)).slice(0, 4);
  return (
    <Page title={`Zoeken naar "${q}"`} sub={data ? `${plural(all.length, 'resultaat', 'resultaten')} in je vakken` : ' '} id={'zoek' + q}>
      <form class="bar" onSubmit={(e) => { e.preventDefault(); if (v.trim()) go('/zoek/' + encodeURIComponent(v.trim())); }}><label class="find big"><I.Search size={18} /><input value={v} onInput={(e) => setV(e.currentTarget.value)} aria-label="Zoeken" /></label></form>
      {vak.length ? <section><div class="sec"><h2>Vakken</h2></div><div class="cts four">{vak.map((c) => <CourseTile c={c} key={c.pk} />)}</div></section> : null}
      {lk.length || ap.length ? <section><div class="sec"><h2>Schermen en apps</h2></div><div class="lks">{ap.map((a) => <a class="lkc" key={a.id} href={a.p ? H(a.p) : a.url} {...(a.p ? {} : { target: '_blank', rel: 'noopener' })}><AppIcon a={a} /><span class="m"><b>{a.n}</b></span></a>)}{lk.map((x) => <a class="lkc" key={x.id} href={H(x.own || `/loket/zr_${x.id}`)}><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><x.i size={20} /></span><span class="m"><b>{x.n}</b><small>{x.d}</small></span></a>)}</div></section> : null}
      <section><div class="sec"><h2>In je vakken</h2></div>
        {all.length ? <div class="bar">{ks.length > 1 ? <div class="chips">{ks.map((x) => <Chip key={x} on={kk === x} onClick={() => setKk(kk === x ? '' : x)} n={all.filter((y) => kd(y) === x).length}>{x}</Chip>)}</div> : null}{cs.length > 1 ? <select class="sel" value={ck} onChange={(e) => setCk(e.currentTarget.value)} aria-label="Vak"><option value="">Alle vakken</option>{cs.map((x) => <option key={x}>{x}</option>)}</select> : null}</div> : null}
        {loading ? <Skel n={6} /> : list.length ? <div class="rows">{list.map((x) => <a class="rw" key={x.id} href={x.url || H(`/vak/${x.pk}/inhoud/${x.cid}`)}><KindIcon kind={x.kind === 'file' ? extKind(x.ext) : x.kind} size={36} /><span class="m"><b><Mark text={x.title} q={q} /></b><small>{[x.course, x.path].filter(Boolean).join(' · ')}</small></span><span class="e">{x.date ? dDate(x.date) : ''}</span></a>)}</div> : <Empty icon={I.Search} title="Niets gevonden in je vakken">Zoeken kijkt ook in de tekst van slides en pdf's. Probeer een ander woord.</Empty>}
      </section>
    </Page>
  );
}

const Opt = ({ t, s, children }) => <div class="opt"><span class="m"><b>{t}</b>{s ? <small>{s}</small> : null}</span>{children}</div>;
export const Switch = ({ on, onChange, label }) => <button type="button" class={'sw' + (on ? ' on' : '')} role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)}><i /></button>;
export function Settings() {
  const st = useS();
  return (
    <Page title="Instellingen" narrow>
      <section><div class="sec"><h2>Weergave</h2></div><div class="opts">
        <Opt t="Licht of donker" s="Automatisch volgt je computer"><Seg label="Weergave" value={st.theme || 'auto'} onChange={(v) => savePref('theme', v)} items={[{ id: 'auto', label: 'Automatisch' }, { id: 'light', label: 'Licht' }, { id: 'dark', label: 'Donker' }]} /></Opt>
        <Opt t="Smalle zijbalk" s="Alleen de icoontjes, zo is er meer plaats"><Switch label="Smalle zijbalk" on={st.mini} onChange={(v) => savePref('mini', v)} /></Opt>
        <Opt t="Meldingen die je verborg" s="Zoals een herinnering aan je ISP"><Btn small onClick={() => { savePref('gone', []); toast('Je ziet ze weer op de startpagina'); }}>Opnieuw tonen</Btn></Opt>
      </div></section>
      <section><div class="sec"><h2>De gewone Toledo</h2></div><div class="opts">
        <Opt t="Extensie even uitzetten" s="Je ziet dan meteen de originele Toledo. Weer aanzetten doe je met het icoon van de extensie bovenaan in Chrome."><Btn small icon={I.Power} onClick={() => (api.off ? api.off() : toast('In de extensie zet je hem hiermee uit.'))}>Uitzetten</Btn></Opt>
      </div></section>
      <section><div class="sec"><h2>Weblectures uitschrijven</h2></div><div class="opts">
        <Opt t="Spraakherkenning" s="Staat op je eigen computer en stuurt niets door">{api.transcript && api.transcript.ready && api.transcript.ready() ? <Btn small kind="danger" icon={I.Trash2} onClick={() => api.transcript.drop && api.transcript.drop()}>Verwijderen</Btn> : <span class="sub">Nog niet opgehaald</span>}</Opt>
      </div></section>
      <section><div class="sec"><h2>Over</h2></div>
        <Note><b>Dit is geen officiële app van KU Leuven of Toledo.</b> De extensie toont je eigen Toledo in een andere vorm. Je blijft aangemeld bij KU Leuven zelf, en je wachtwoord komt nooit bij de extensie.</Note>
        <p class="src">Versie {api.version || '0.1.0'}{api.by ? <><br />{api.by}</> : null}</p>
      </section>
    </Page>
  );
}
export function Notif() {
  return <Page title="Meldingen instellen" narrow sub="Kies waarvoor Toledo je een mail of een melding stuurt"><Note>Je kiest dit in het scherm van Toledo zelf. Daar stel je ook de pushmeldingen in voor de Blackboard-app op je telefoon.</Note><div class="go"><Btn kind="pri" icon={I.ExternalLink} href={api.notifUrl || 'https://ultra.edu.kuleuven.cloud/ultra/stream/notification/settings'} newTab>Meldingen openen</Btn></div></Page>;
}
export function Profile() {
  const { data: me } = useMe();
  return <Page title="Mijn profiel" narrow>{me ? <><div class="prof"><Avatar name={me.name} size={84} me /><div><h2>{me.name}</h2><p class="sub">{[me.nr, me.email].filter(Boolean).join(' · ')}</p></div></div><div class="lks"><a class="lkc" href={H('/loket/zr_1013')}><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><I.CircleUser size={20} /></span><span class="m"><b>Contactgegevens</b><small>Adres, telefoon en contactpersonen wijzigen</small></span></a><a class="lkc" href={api.profileUrl || 'https://ultra.edu.kuleuven.cloud/ultra/profile'} target="_blank" rel="noopener"><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><I.Image size={20} /></span><span class="m"><b>Foto en taal op Toledo</b><small>Je profiel zoals medestudenten het zien</small></span></a><a class="lkc" href={H('/loket/zr_0202')}><span class="ki" style={{ '--k': 'var(--accent)', width: 40, height: 40 }}><I.BadgeCheck size={20} /></span><span class="m"><b>Attesten</b><small>Een bewijs van inschrijving aanvragen</small></span></a></div></> : <Skel n={3} />}</Page>;
}
