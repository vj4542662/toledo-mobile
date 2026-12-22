/* The demo cannot listen to a recording: it types out an invented lecture, the way the real one appears. */
import { now } from '../ui/util.js';
const SAY = [
  'Goeiemorgen allemaal. Vandaag beginnen we aan hoofdstuk twee, over vraag en aanbod.', 'Dat is het model dat we de rest van het jaar het vaakst gaan gebruiken, dus neem er rustig je tijd voor.', 'De vraagcurve vertelt hoeveel mensen willen kopen bij elke mogelijke prijs.', 'Ze loopt naar beneden: hoe duurder iets wordt, hoe minder ervan gekocht wordt.', 'Dat klinkt logisch, maar op het examen zie ik elk jaar dezelfde fout terugkomen.', 'Studenten halen een beweging langs de curve en een verschuiving van de curve door elkaar.',
  'Stel dat de prijs van koffie stijgt. Dan kopen mensen minder koffie. Je beweegt langs dezelfde curve naar links.', 'Maar stel nu dat het inkomen van de mensen stijgt. Dan willen ze bij elke prijs meer koffie kopen.', 'De hele curve schuift dan naar rechts. Dat is een verschuiving.', 'Onthoud dus: verandert de prijs van het goed zelf, dan beweeg je langs de curve.', 'Verandert er iets anders, dan verschuift de curve.', 'Kijk nu naar de grafiek op de slide. In het blauw zie je de vraag, in het groen het aanbod.',
  'Waar ze elkaar snijden, vind je de evenwichtsprijs. Daar is er geen overschot en geen tekort.', 'Als de vraag naar rechts schuift, komt het nieuwe snijpunt hoger en verder naar rechts te liggen.', 'De prijs stijgt dus, en er wordt meer verkocht. Dat zijn twee zinnen die je letterlijk zo op je examen mag schrijven.', 'Neem nu even twee minuten om hetzelfde te doen voor een slechte oogst.', 'Wat gebeurt er dan? Juist, dan verschuift niet de vraag maar het aanbod, en wel naar links.', 'De prijs stijgt opnieuw, maar deze keer wordt er minder verkocht.',
  'Dat verschil is belangrijk. De prijs alleen vertelt je dus niet wat er gebeurd is. Je moet ook naar de hoeveelheid kijken.', 'Volgende week gaan we een stap verder met elasticiteit: hoe sterk reageren mensen op een andere prijs?',
];
const LINES = (() => { let t = 3; return Array.from({ length: 6 }, () => SAY).flat().slice(0, 96).map((s, i) => { const d = 2.4 + s.length / 15; const l = { a: t, b: t + d, t: s }; t += d + (i % 3 === 2 ? 2.8 : 0.5); return l; }); })();
const st = {}, subs = {}, tm = {};
const tell = (k) => (subs[k] || []).forEach((f) => f({ ...st[k] }));
let have = false;
export const demoTranscript = {
  modelSize: () => 286129246, ready: () => have, drop: async () => { have = false; },
  watch(v, f) { (subs[v.id] = subs[v.id] || []).push(f); f(st[v.id] ? { ...st[v.id] } : { state: 'none' }); return () => { subs[v.id] = subs[v.id].filter((x) => x !== f); }; },
  async start(v) {
    clearInterval(tm[v.id]); let i = 0; const first = !have; have = true;
    st[v.id] = { state: 'busy', p: 0, phase: first ? 'Spraakherkenning ophalen' : 'Aan het uitschrijven', lines: [], left: 0, ts: now() }; tell(v.id);
    setTimeout(() => {
      tm[v.id] = setInterval(() => { i += 2; const done = i >= LINES.length; st[v.id] = { state: done ? 'done' : 'busy', phase: 'Aan het uitschrijven', p: i / LINES.length, left: ((LINES.length - i) / LINES.length) * 170, lines: LINES.slice(0, i) }; if (done) clearInterval(tm[v.id]); tell(v.id); }, 420);
    }, first ? 1600 : 300);
  },
  stop(v) { clearInterval(tm[v.id]); st[v.id] = { ...st[v.id], state: st[v.id].lines.length ? 'done' : 'none' }; tell(v.id); },
};
