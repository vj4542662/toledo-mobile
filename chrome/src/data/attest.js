/* Attests of KU Loket. KU Loket never hands out the pdf: asking for one makes it mail the pdf to your student address. */
import { ask, LOKET, NetError } from '../net.js';
import { signedIn } from './loket.js';

const SRV = LOKET + '/sap/opu/odata/sap/ZC_ST_ATTESTEN_SRV', str = (v) => String(v == null ? '' : v).trim();
const KNOWN = {
  Insch_bewijs: ['Inschrijvingsbewijs', 'Voor je kotbaas, de gemeente of je werk'], Insch_bewijs_stp: ['Inschrijvingsbewijs met studiepunten', 'Kan zodra je ISP goedgekeurd is'], NMBS: ['Attest voor NMBS', 'Voor een treinabonnement of Campus Pass'], Betalingsbewijs: ['Betalingsbewijs', 'Bewijs dat je studiegeld betaald is'],
  'Attest Vlaams Opleidingsverlof': ['Vlaams opleidingsverlof', 'Voor je werkgever, als je werkt en studeert'], Studiecurriculum: ['Studiecurriculum', 'Al je inschrijvingen aan KU Leuven op een rij'], Transcript: ['Transcript', 'Al je examenresultaten'], Creditbewijs: ['Creditbewijs', 'De vakken waarvoor je geslaagd bent'], Diplomagetuigschrift: ['Diplomagetuigschrift', 'Bewijs dat je je diploma behaald hebt'],
};
const ORDER = Object.keys(KNOWN), year = (y) => (/^[1-9]\d{3}$/.test(y) ? `${y}-${Number(y) + 1}` : ''), prog = (p) => str(p).replace(/\s*\((Leuven|Brussel|Gent|Kortrijk|Antwerpen|Brugge|Geel|Diepenbeek|Aalst|Sint-Katelijne-Waver)\)$/, '');
/** one per kind of attest, with its years and programmes as choices: [{kind, results, title, hint, info, opts: [{id, year, prog, en}]}] */
export function kinds(rows) {
  const seen = new Set(), by = {};
  rows.forEach((x) => { const kind = str(x.attestationKind), k = [kind, x.academicYear, x.programme].join('|'); if (!kind || seen.has(k)) return; seen.add(k); (by[kind] = by[kind] || []).push(x); });
  return Object.entries(by).map(([kind, l]) => {
    l.sort((a, b) => str(b.academicYear).localeCompare(str(a.academicYear)) || str(b.programme).localeCompare(str(a.programme)));
    const k = KNOWN[kind] || [];
    return { kind, results: str(l[0].attestationType) === '2', title: k[0] || str(l[0].attestationDescription) || kind, hint: k[1] || '', info: str((l.find((x) => x.attestationLongText) || {}).attestationLongText), opts: l.map((x) => ({ id: str(x.attestRequestId), year: year(str(x.academicYear)), prog: prog(x.programmeDescription), en: !!x.translationVisible, raw: x })) };
  }).sort((a, b) => (ORDER.indexOf(a.kind) + 1 || 99) - (ORDER.indexOf(b.kind) + 1 || 99) || a.title.localeCompare(b.title, 'nl'));
}
export const list = async () => (await signedIn(), kinds((((await ask(`${SRV}/AttestationRequestSet?$format=json&sap-client=200&sap-language=NL`)) || {}).d || {}).results || []));
/** what KU Loket's own form does when you press Verzenden */
export async function send(o, en) {
  await signedIn();
  const token = await ask(`${SRV}/?sap-client=200`, { method: 'HEAD', as: 'token', headers: { 'X-CSRF-Token': 'Fetch' } });
  if (!token || /required/i.test(token)) throw new NetError('geen sleutel', { at: 'loket', auth: true, status: 401 });
  const { __metadata, ...body } = o.raw;
  await ask(`${SRV}/AttestationRequestSet('${encodeURIComponent(o.id)}')?sap-client=200`, { method: 'POST', headers: { 'X-HTTP-Method': 'MERGE', 'X-CSRF-Token': token, 'sap-language': 'NL' }, json: { ...body, translation: !!en } });
}
