/* From KU Loket: your enrolments, your privacy choices, and your timetable in another calendar. */
import { useState } from 'preact/hooks';
import { Btn, Empty, I, Modal, Note, Seg, Skel, Tag } from '../kit.jsx';
import { failed, Html, Oops, Page } from '../parts.jsx';
import { Copy, Facts, SaveBar, School, ToLoket } from '../form.jsx';
import { api, H, mutate, refresh, toast, useData } from '../store.js';
import { cx, dDate, isMac, now, plural } from '../util.js';

const full = (t) => (t ? `${dDate(t)}${/\d{4}$/.test(dDate(t)) ? '' : ' ' + new Date(t).getFullYear()}` : '');

export function Enrolments() {
  const { data, loading, err, reload } = useData('inschrijvingen', () => api.mine.enrolments(), 36e5);
  return (
    <Page title="Mijn inschrijvingen" sub="De opleidingen waarvoor je ingeschreven bent" narrow acts={<><ToLoket /><Btn icon={I.BadgeCheck} href={H('/attesten')}>Attest aanvragen</Btn></>}>
      {loading ? <Skel n={3} h={110} /> : err ? <Oops icon={I.ScrollText} title="Je inschrijvingen laden niet" err={err} reload={reload} /> : <>
        {data.years.length ? data.years.map((y) => <section key={y.y}><div class="sec"><h2>{y.t}</h2></div>{y.list.map((p) => (
          <div class="box" key={p.id + p.from}><h3>{p.t}{p.from > now() ? <Tag tone="blue">Begint nog</Tag> : p.to && p.to < now() ? <Tag>Voorbij</Tag> : null}</h3>
            <Facts list={[...p.opts.map((o) => { const m = /^([^:]{3,30}):\s*(.+)$/.exec(o); return m ? [m[1], m[2]] : ['Keuze', o]; }), ['Instelling', p.at], ['Periode', p.from ? `${full(p.from)}${p.to ? ` tot en met ${full(p.to)}` : ''}` : ''], ['Code', p.with]]} /></div>
        ))}</section>) : <Empty icon={I.ScrollText} title="Geen inschrijvingen">KU Loket toont nu geen opleiding voor jou.</Empty>}
        {data.intro ? <Note><Html html={data.intro} /></Note> : null}
      </>}
    </Page>
  );
}

const draft = {}; // your answers that are not saved yet, per school
export function Privacy() {
  const { data, loading, err, reload } = useData('privacy', () => api.mine.privacy(), 36e5), [i, setI] = useState(0), [, draw] = useState(0), [busy, setBusy] = useState(false);
  const x = data && (data[i] || data[0]), d = x ? (draft[x.at.id] = draft[x.at.id] || {}) : {}, val = (q) => d[q.k] || q.v, diff = x ? x.list.filter((q) => d[q.k] && d[q.k] !== q.v) : [], open = x ? x.list.filter((q) => !val(q)) : [];
  const pick = (q, v) => { if (v === q.v) delete d[q.k]; else d[q.k] = v; draw((n) => n + 1); };
  const save = async () => {
    setBusy(true);
    try { await api.mine.savePrivacy(x.at, Object.fromEntries(diff.map((q) => [q.k, d[q.k]]))); mutate('privacy', (l) => l.map((y) => (y.at.id === x.at.id ? { ...y, list: y.list.map((q) => ({ ...q, v: d[q.k] || q.v })) } : y))); draft[x.at.id] = {}; toast('Je keuzes zijn bewaard'); } catch (e) { failed(e, 'Bewaren is niet gelukt. Probeer het nog eens.'); refresh('privacy', () => api.mine.privacy()); }
    setBusy(false);
  };
  return (
    <Page title="Privacy" sub="Je kiest zelf wat KU Leuven met je gegevens mag doen" narrow acts={<ToLoket />}>
      {loading ? <Skel n={4} h={84} /> : err ? <Oops icon={I.ShieldCheck} title="Je keuzes laden niet" err={err} reload={reload} /> : !x || !x.list.length ? <Empty icon={I.ShieldCheck} title="Geen vragen">KU Loket stelt je nu geen vragen over privacy.</Empty> : <>
        {x.intro ? <Note icon={I.ShieldCheck}><Html html={x.intro} /></Note> : null}
        <School list={data} cur={i} onPick={setI} />
        <div class="opts pv">{x.list.map((q) => <div class="opt" key={q.k}><span class="m"><b>{q.t}</b>{q.text ? <Html html={q.text} /> : null}</span>{val(q) ? null : <Tag tone="orange">Nog te kiezen</Tag>}<Seg label={q.t} value={val(q)} onChange={(v) => pick(q, v)} items={[{ id: 'X', label: 'Ja' }, { id: '-', label: 'Nee' }]} /></div>)}</div>
        {diff.length ? <SaveBar title={plural(diff.length, 'keuze gewijzigd', 'keuzes gewijzigd')} sub={open.length ? `Beantwoord ook nog: ${open.map((q) => q.t).join(', ')}` : undefined} off={!!open.length} busy={busy} onUndo={() => { draft[x.at.id] = {}; draw((n) => n + 1); }} onSave={save} /> : null}
      </>}
    </Page>
  );
}

const HOW = {
  google: { t: 'Google', url: 'https://calendar.google.com/calendar/u/0/r/settings/addbyurl', go: 'Google Agenda openen', s: ['Kopieer de link hierboven.', 'Open Google Agenda op je computer. Bij "Andere agenda\'s" voeg je er een toe via URL.', 'Plak de link. Je uurrooster staat daarna ook in de app op je telefoon.'] },
  apple: { t: 'Apple', go: 'Openen in Agenda', s: ['Klik op "Openen in Agenda". Lukt dat niet, kopieer dan de link hierboven.', 'Kies in de app Agenda op je Mac Archief, "Nieuw agenda-abonnement", en plak de link.', 'Bewaar het abonnement in iCloud, dan staat je uurrooster ook op je iPhone.'] },
  outlook: { t: 'Outlook', url: 'https://outlook.office.com/calendar/', go: 'Outlook openen', s: ['Kopieer de link hierboven.', 'Klik in de agenda van Outlook op "Agenda toevoegen" en kies "Abonneren via web".', 'Plak de link, geef je agenda een naam en klik op Importeren.'] },
};
export function CalLink() {
  const { data, loading, err, reload } = useData('~agendalink', () => api.mine.feed(), 6e5), [who, setWho] = useState(isMac ? 'apple' : 'google'), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), h = HOW[who];
  const renew = async () => {
    setBusy(true);
    try { const was = data.url, v = await api.mine.newFeed(data.id); mutate('~agendalink', v); toast(!v.url ? 'KU Loket maakt je link. Dat kan even duren.' : v.url === was ? 'KU Loket is er nog mee bezig. Kijk straks nog eens.' : 'Je nieuwe link staat klaar'); } catch (e) { failed(e, 'Een nieuwe link maken is niet gelukt.'); }
    setBusy(false); setAsk(false);
  };
  return (
    <Page title="Agenda koppelen" sub="Je uurrooster in je eigen agenda, ook op je telefoon" narrow acts={<ToLoket />}>
      {loading ? <Skel n={2} h={120} /> : err ? <Oops icon={I.CalendarPlus} title="Je link laadt niet" err={err} reload={reload} /> : !data.url ? <Empty icon={I.CalendarPlus} title="Je hebt nog geen link" action={data.id ? <Btn kind="pri" busy={busy} onClick={renew}>Link maken</Btn> : null}>Met een link zet je je uurrooster in Google, Apple of Outlook.</Empty> : <>
        <div class="box"><h3>Jouw link</h3><div class="cl"><input readOnly value={data.url} aria-label="Jouw link" onFocus={(e) => e.currentTarget.select()} /><Copy text={data.url} label="Link kopiëren" /></div><p class="src">Wie deze link heeft, kan je uurrooster zien. Geef hem dus niet door.</p></div>
        <div class="box"><h3>Zo zet je hem in je agenda</h3><Seg label="Welke agenda?" value={who} onChange={setWho} items={Object.entries(HOW).map(([id, x]) => ({ id, label: x.t }))} />
          <ol class="cl-s">{h.s.map((t) => <li key={t}><span>{t}</span></li>)}</ol>
          <Btn kind="pri" icon={I.ExternalLink} href={h.url || data.url.replace(/^https:/, 'webcal:')} {...(h.url ? { newTab: true } : {})}>{h.go}</Btn>
          <p class="src">Wijzigingen in je rooster komen er vanzelf in. Dat kan een paar uur duren, soms meer dan een dag.</p></div>
        <div class="opts"><div class="opt"><span class="m"><b>Nieuwe link maken</b><small>Als iemand je link heeft die hem niet mag hebben. De oude link werkt dan niet meer.</small></span><Btn small icon={I.RefreshCw} onClick={() => setAsk(true)}>Nieuwe link</Btn></div></div>
      </>}
      {ask ? <Modal title="Een nieuwe link maken?" width={460} onClose={() => !busy && setAsk(false)} foot={<><Btn kind="ghost" disabled={busy} onClick={() => setAsk(false)}>Annuleren</Btn><Btn kind="pri" busy={busy} onClick={renew}>Nieuwe link maken</Btn></>}><p>Je oude link stopt met werken. In elke agenda waar hij in staat, moet je hem vervangen door de nieuwe.</p></Modal> : null}
    </Page>
  );
}
