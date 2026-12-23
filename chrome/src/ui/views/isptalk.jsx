/* Vraag over je ISP: what you asked the person who looks after your ISP, the answers, and other ways to reach them. */
import { useState } from 'preact/hooks';
import { Btn, Empty, I, Note, Skel } from '../kit.jsx';
import { failed, Oops, Page } from '../parts.jsx';
import { api, H, refresh, toast, useData } from '../store.js';
import { dDate, dow, hm } from '../util.js';
import { Which, whichOf } from './pick.jsx';

const kept = {}; // what you were writing, per ISP
export function IspTalk() {
  const { data, loading, err, reload } = useData('isppraat', () => api.ispTalk(), 6e4), [, draw] = useState(0), redraw = () => draw((n) => n + 1), [busy, setBusy] = useState(false);
  const back = <Btn icon={I.ArrowLeft} href={H('/isp')}>Mijn ISP</Btn>, x = whichOf(data);
  if (loading) return <Page title="Vraag over je ISP" acts={back}><Skel n={4} h={70} /></Page>;
  if (err) return <Oops icon={I.MessageCircle} title="Je berichten laden niet" err={err} reload={reload} />;
  if (!x) return <Empty icon={I.IdCard} title="Je hebt nog geen ISP voor dit jaar" />;
  const k = x.reg.pid, mails = x.mail.split(/[;,\s]+/).filter((m) => /@/.test(m));
  const send = async (e) => {
    e.preventDefault(); const t = (kept[k] || '').trim(); if (!t) return; setBusy(true);
    try { await api.ispSay(x.reg, t); kept[k] = ''; toast('Je bericht is verstuurd'); await refresh('isppraat', () => api.ispTalk()); } catch (er) { failed(er, 'Je bericht is niet verstuurd. Probeer het nog eens.'); }
    setBusy(false);
  };
  return (
    <Page title="Vraag over je ISP" sub={x.reg.name} acts={back} narrow>
      <Which list={data} cur={x} onPick={redraw} />
      {x.open ? <>
        {x.list.length ? <ol class="itk">{x.list.map((m) => <li key={m.id}><div><b>{m.who || 'Bericht'}</b><time>{m.at ? `${dow(m.at)} ${dDate(m.at)}, ${hm(m.at)}` : ''}</time></div><p>{m.text}</p></li>)}</ol> : <Note icon={I.MessageCircle}>Je schreef hier nog niets. Alles wat je hier vraagt, ziet je ISP-verantwoordelijke bij je ISP staan.</Note>}
        <form class="form itk-f" onSubmit={send}><label><span>Je bericht</span><textarea rows={5} value={kept[k] || ''} placeholder="Wat wil je vragen of uitleggen over je ISP?" onInput={(e) => { kept[k] = e.currentTarget.value; redraw(); }} /></label><div><Btn kind="pri" type="submit" busy={busy} disabled={!(kept[k] || '').trim()}>Versturen</Btn></div></form>
      </> : null}
      {mails.length || x.url ? <section class="itk-o"><h3>{x.open ? 'Liever op een andere manier?' : 'Zo bereik je je ISP-verantwoordelijke'}</h3>
        {mails.map((m) => <Btn key={m} icon={I.Mail} href={'mailto:' + m}>{m}</Btn>)}{x.url ? <Btn icon={I.ExternalLink} href={x.url} newTab>Website van je faculteit</Btn> : null}
      </section> : x.open ? null : <Note icon={I.Info}>KU Loket geeft voor je opleiding geen contactgegevens. Kijk op de website van je faculteit.</Note>}
    </Page>
  );
}
