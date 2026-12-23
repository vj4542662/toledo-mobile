/* New versions of the extension: the notice on the start page and the part in the settings. The work happens in ext/up.js. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { newer } from '../ext/version.js';
import { NEWS } from '../news.js';
import { Btn, Explain, I, Opt } from './kit.jsx';
import { api, go, toast, useS } from './store.js';
import { dDate, fromYmd, hm, relDay } from './util.js';

export const ZIP = `https://github.com/vj4542662/toledo-mobile/archive/refs/heads/chrome-${__CHANNEL__}.zip`;
const lines = (l) => l.flatMap((x) => x[2]).join(' ');

/** new versions come by themselves once you switched that on in Chrome; until then, or for a new core, there is something to do */
export function upNotices({ up }) {
  if (__STORE__ || !api.up || !up || !up.ts) return [];
  if (newer(up.v, api.version)) return [{ id: 'versie-' + up.v, tone: 'calm', icon: I.Download, title: `Versie ${up.v} staat klaar`, text: lines(up.news || []), act: { t: 'Bekijken', run: () => go('/instellingen/nieuw') } }];
  return up.auto ? [] : [{ id: 'vanzelf', tone: 'calm', icon: I.RefreshCw, title: 'Laat nieuwe versies vanzelf komen', text: 'Zet daarvoor één keer een schakelaar aan in Chrome.', act: { t: 'Tonen', run: () => go('/instellingen/nieuw') } }];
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
      if (s.go) toast(s.go === 'now' ? 'De nieuwe versie start nu' : 'De nieuwe versie start zodra je les uitgeschreven is'); else if (s.net) toast('GitHub antwoordt nu niet. Probeer het straks opnieuw.');
      else if (newer(s.now, api.version)) location.reload(); else if (!newer(s.v, api.version)) toast('Je hebt de nieuwste versie'); else if (is) toast(up.core || up.auto ? `Versie ${s.v} zit nog niet volledig in de map` : 'Zet eerst de schakelaar aan');
    } finally { setBusy(false); }
  };
  const when = up.ts ? `Nagekeken ${relDay(up.ts)} om ${hm(up.ts)}.` : 'Nog niet nagekeken of er een nieuwere is.';
  return (
    <section ref={el}><div class="sec"><h2>Nieuwe versies</h2></div><div class="opts">
      <Opt t={is ? `Versie ${up.v} staat klaar` : `Je hebt versie ${api.version}`} s={is ? lines(up.news || []) : (up.ts ? 'Dat is de nieuwste. ' : '') + when}>
        <Btn small icon={I.RefreshCw} busy={busy} onClick={look}>Nu kijken</Btn>
      </Opt>
      {up.auto ? <Opt t="Nieuwe versies komen er vanzelf in" s="Ze komen van GitHub. Je ziet ze zodra je een pagina van Toledo opent." />
        : !up.ts ? null : <Opt t="Nieuwe versies komen er nog niet vanzelf in" s={'Klik op Zet aan. Chrome opent dan de pagina van deze extensie. Zet daar "Allow User Scripts" aan. In het Nederlands heet dat "Gebruikersscripts toestaan".'}><Btn small kind="pri" onClick={() => api.up.open()}>Zet aan</Btn></Opt>}
    </div>
      {is && up.core ? <Explain title="Zo zet je ze erin" open><p>Deze versie verandert ook de kern van de extensie. Dat is zelden nodig en gaat niet vanzelf.</p><p><a class="lk" href={ZIP}>Haal de nieuwe versie op</a>, pak ze uit en zet alles wat erin zit in de map van de extensie. Klik daarna op Nu kijken.</p><p>Welke map dat is, staat op chrome://extensions, bij Details van Toledo Desktop, naast "Loaded from" of "Geladen via".</p></Explain> : null}
      <Explain title="Wat is er nieuw?" open={open && !is && !!up.auto}><News /></Explain>
      {up.auto ? null : <Explain title="Is dat veilig?"><p>Met die schakelaar mag de extensie schermen tonen die niet in haar map zitten. Ze haalt ze alleen op bij de GitHub van de maker en kijkt na of ze volledig zijn. Google kijkt ze niet na, daarom waarschuwt Chrome bij de schakelaar.</p><p>Zet je de schakelaar weer uit, dan zie je na hoogstens vijf minuten de schermen die in de map zitten.</p></Explain>}
    </section>
  );
}
