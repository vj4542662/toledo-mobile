/* New versions of the extension: the notice on the start page and the part in the settings. The work happens in ext/up.js. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { newer } from '../ext/version.js';
import { NEWS } from '../news.js';
import { Btn, Explain, I, Opt, Switch } from './kit.jsx';
import { api, savePref, toast, useS } from './store.js';
import { dDate, fromYmd, hm, now, relDay } from './util.js';

export const ZIP = `https://github.com/vj4542662/toledo-mobile/archive/refs/heads/chrome-${__CHANNEL__}.zip`;
/** why it did not go in, in words */
export const UP_WHY = {
  net: 'De nieuwe versie kwam niet goed binnen van GitHub. Probeer het over enkele minuten opnieuw.',
  write: 'Chrome liet de bestanden niet vervangen. Je oude versie blijft gewoon werken.',
  chrome: 'De nieuwe versie heeft een nieuwere Chrome nodig. Werk eerst Chrome zelf bij.',
  busy: 'Er wordt nog een les uitgeschreven. Bijwerken kan zodra die klaar is.',
  folder: 'De map van de extensie staat ergens anders. Wijs ze opnieuw aan.',
};
const working = (up) => !!up && !!up.busy && now() - up.busy < 9e4;
/** the page loads again by itself when it worked */
export async function updateNow() { const r = await api.up.now(); if (r && r.why && r.why !== 'folder') toast(UP_WHY[r.why]); }
const lines = (l) => l.flatMap((x) => x[2]).join(' ');

export function upNotices({ up, upAuto }) {
  if (!api.up) return [];
  if (up && newer(up.v, api.version)) return [{ id: 'versie-' + up.v, tone: 'calm', icon: I.Download, title: `Versie ${up.v} staat klaar`, text: `${lines(up.news || [])}${upAuto && up.can ? ' Je kan ook wachten: ze komt er vanzelf in als je Toledo even niet gebruikt.' : ''}`, act: { t: 'Nu bijwerken', run: updateNow, busy: working(up) } }];
  if (upAuto && up && up.can === false) return [{ id: 'vanzelf-weg', tone: 'calm', icon: I.RefreshCw, title: 'De extensie werkt zichzelf niet meer bij', text: 'Chrome vraagt opnieuw welke map het is.', act: { t: 'Instellen', run: api.up.page } }];
  return upAuto === undefined ? [{ id: 'vanzelf', tone: 'calm', icon: I.RefreshCw, title: 'Laat de extensie zichzelf bijwerken', text: 'Je wijst één keer haar map aan. Daarna komen nieuwe versies er vanzelf in.', act: { t: 'Instellen', run: api.up.page } }] : [];
}

export const News = ({ list = NEWS }) => <ul class="news">{list.map(([v, d, l]) => <li key={v}><b>{v}</b><small>{dDate(fromYmd(d))}</small>{l.map((x) => <p key={x}>{x}</p>)}</li>)}</ul>;

export function Versions({ open }) {
  const { up = {}, upAuto } = useS(), el = useRef(null);
  useEffect(() => { if (open) el.current.scrollIntoView({ block: 'start' }); }, [open]);
  const [busy, setBusy] = useState(false);
  const is = newer(up.v, api.version), on = !!upAuto && up.can !== false;
  const look = async () => { setBusy(true); try { const s = await api.up.look(); if (s.err === 'net') toast(UP_WHY.net); else if (!newer(s.v, api.version)) toast('Je hebt de nieuwste versie'); } finally { setBusy(false); } };
  const flip = (v) => { if (!v) savePref('upAuto', false); else if (up.can) savePref('upAuto', true); else api.up.page(); };
  return (
    <section ref={el}><div class="sec"><h2>Nieuwe versies</h2></div><div class="opts">
      <Opt t={is ? `Versie ${up.v} staat klaar` : `Je hebt versie ${api.version}`} s={is ? (up.err && up.err !== 'net' ? <>{UP_WHY[up.err]}{up.cause ? <><br />{up.cause}</> : null}</> : lines(up.news || [])) : up.ts ? `Dat is de nieuwste. Nagekeken ${relDay(up.ts)} om ${hm(up.ts)}.` : 'Nog niet nagekeken of er een nieuwere is.'}>
        {is ? <Btn small kind="pri" icon={I.Download} busy={working(up)} onClick={updateNow}>Nu bijwerken</Btn> : <Btn small icon={I.RefreshCw} busy={busy} onClick={look}>Nu kijken</Btn>}
      </Opt>
      <Opt t="Vanzelf bijwerken" s={on ? 'Nieuwe versies van GitHub komen erin als je Toledo even niet gebruikt' : 'Je wijst hiervoor één keer de map van de extensie aan'}><Switch label="Vanzelf bijwerken" on={on} onChange={flip} /></Opt>
    </div>
      <Explain title="Wat is er nieuw?" open={open}><News /></Explain>
      {is && up.err === 'write' ? <Explain title="Zelf bijwerken" open><p><a class="lk" href={ZIP}>Haal de nieuwe versie op</a>, pak ze uit en zet alles wat erin zit in de map van de extensie. Ze merkt dat zelf en start opnieuw.</p></Explain> : null}
    </section>
  );
}
