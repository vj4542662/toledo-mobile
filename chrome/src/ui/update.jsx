/* New versions of the extension: the notice on the start page and the part in the settings. The work happens in ext/up.js. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { newer } from '../ext/version.js';
import { NEWS } from '../news.js';
import { Btn, Explain, I, Opt } from './kit.jsx';
import { api, go, toast, useS } from './store.js';
import { dDate, fromYmd, hm, relDay } from './util.js';

export const ZIP = `https://github.com/vj4542662/toledo-mobile/archive/refs/heads/chrome-${__CHANNEL__}.zip`;
const lines = (l) => l.flatMap((x) => x[2]).join(' ');

export function upNotices({ up }) {
  if (__STORE__ || !api.up || !up || !newer(up.v, api.version)) return [];
  return [{ id: 'versie-' + up.v, tone: 'calm', icon: I.Download, title: `Versie ${up.v} staat klaar`, text: lines(up.news || []), act: { t: 'Bekijken', run: () => go('/instellingen/nieuw') } }];
}

export const News = ({ list = NEWS }) => <ul class="news">{list.map(([v, d, l]) => <li key={v}><b>{v}</b><small>{dDate(fromYmd(d))}</small>{l.map((x) => <p key={x}>{x}</p>)}</li>)}</ul>;

export function Versions({ open }) {
  const { up = {} } = useS(), el = useRef(null);
  useEffect(() => { if (open) el.current.scrollIntoView({ block: 'start' }); }, [open]);
  const [busy, setBusy] = useState(false), is = newer(up.v, api.version);
  const look = async () => {
    setBusy(true);
    try {
      const s = await api.up.look();
      if (s.go) toast(s.go === 'now' ? 'De nieuwe versie start nu' : 'De nieuwe versie start zodra je les uitgeschreven is'); else if (s.err) toast('GitHub antwoordt nu niet. Probeer het straks opnieuw.');
      else if (!newer(s.v, api.version)) toast('Je hebt de nieuwste versie'); else if (is) toast(`Versie ${s.v} zit nog niet volledig in de map`);
    } finally { setBusy(false); }
  };
  if (__STORE__) return (
    <section ref={el}><div class="sec"><h2>Nieuwe versies</h2></div><div class="opts"><Opt t={`Je hebt versie ${api.version}`} s="Chrome zet nieuwe versies er vanzelf in." /></div>
      <Explain title="Wat is er nieuw?" open={open}><News list={NEWS.slice(0, 1)} /></Explain>
    </section>
  );
  return (
    <section ref={el}><div class="sec"><h2>Nieuwe versies</h2></div><div class="opts">
      <Opt t={is ? `Versie ${up.v} staat klaar` : `Je hebt versie ${api.version}`} s={is ? lines(up.news || []) : up.ts ? `Dat is de nieuwste. Nagekeken ${relDay(up.ts)} om ${hm(up.ts)}.` : 'Nog niet nagekeken of er een nieuwere is.'}>
        <Btn small icon={I.RefreshCw} busy={busy} onClick={look}>Nu kijken</Btn>
      </Opt>
    </div>
      {is ? <Explain title="Zo zet je ze erin" open><p><a class="lk" href={ZIP}>Haal de nieuwe versie op</a>, pak ze uit en zet alles wat erin zit in de map van de extensie. Klik daarna op Nu kijken.</p><p>Welke map dat is, staat op chrome://extensions, bij Details van Toledo Desktop, naast "Loaded from" of "Geladen via".</p></Explain> : null}
      <Explain title="Wat is er nieuw?" open={open && !is}><News /></Explain>
    </section>
  );
}
