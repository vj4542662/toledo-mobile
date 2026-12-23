/* Special statutes at KU Loket: working student, disability, top sport and the like, and the facilities that go with them. */
import { LOKET } from '../net.js';
import { day, get, put, rows, str, yes } from './loket.js';

export const S = 'ZC_STATUUT_SRV';
const eq = (o) => encodeURIComponent(Object.entries(o).map(([k, v]) => `${k} eq '${v}'`).join(' and ')), at = (id) => `StatuteApplicationSet(GUID='${id}')`;
/** VO kept but not handed in, ID handed in, AN cancelled */
const app = (x) => ({ id: str(x.GUID), kind: str(x.StatuteCode), t: str(x.StatuteDescription), org: str(x.Organisation), orgT: str(x.OrganisationDescription), y: str(x.AcademicYear), yT: str(x.AcademicYearDescription), study: str(x.ProgrammeDescription), st: str(x.Status), say: str(x.StatusDescription), from: str(x.StatuteStartDate), to: str(x.StatuteEndDate), made: str(x.Creatie), raw: x });
export async function home() {
  const [k, l] = await Promise.all([get(S, 'AllStatutesSet'), get(S, 'StatuteApplicationSet')]);
  return { kinds: rows(k).map((x) => ({ id: str(x.StatuteCode), t: str(x.StatuteDescription) })).filter((x) => x.id), list: rows(l).filter((x) => str(x.GUID)).map(app).sort((a, b) => b.y.localeCompare(a.y) || day(b.made) - day(a.made)) };
}
export const orgs = async (kind) => rows(await get(S, `AllStatutesSet('${kind}')/StatuteToOrganisation`)).map((x) => ({ id: str(x.Organisation), t: str(x.OrgDescription) }));
export const years = async (kind, org) => rows(await get(S, `OrganisationForApplicationSet(StatuteCode='${kind}',Organisation='${org}')/OrganisationToAcyear`)).map((x) => ({ id: str(x.AcYear), t: str(x.AcyearDescription) }));
/** is there a statute of this kind already, or an application that is still open? */
export const running = async (kind, org, y) => rows(await get(S, `LopendeStatuutAanvragen?instelling='${org}'&statuutType='${kind}'&acjaar='${y}'`)).filter((x) => str(x.Key) || str(x.Value) || str(x.GUID)).length > 0;

const LISTS = { SP: { type: 'ZC_STAT_SPORT_TYPE', solo: 'ZC_NIVEAU_SPORT_INDIV', sex: 'ZC_SEKSE_SPORT_TEAM', core: 'ZC_KERN_TOPSPORT_TEAM', team: 'ZC_NIVEAU_SPORT_TEAM' }, FB: { fb: 'ZC_STATUUT_FUNCTIEBEP' } };
/** what an application of this kind asks, or the application itself when it exists. a: { id } or { kind, org, y } */
export async function form(a0) {
  const raw = a0.id ? (await get(S, at(a0.id))).d : { StatuteCode: a0.kind, Organisation: a0.org, AcademicYear: a0.y, Status: '', GUID: '' }, a = app(raw), q = { Organisation: a.org, StatuteCode: a.kind }, soft = (p) => p.catch(() => null);
  const text = (t) => soft(get(S, `TextSet(School='${a.org}',Proces='STATUUT',SubProces='${a.kind}',Type='Aanvraag',SubType='${t}',AcademicYear='${a.y}')`)).then((x) => str(((x || {}).d || {}).TextString)), choice = (d) => soft(get(S, `DomeinSet?$filter=${eq({ DomeinOmschrijving: d, ...q })}`)).then((x) => rows(x).map((r) => [str(r.Code), str(r.Omschrijving)]).filter((r) => r[1] || r[0]));
  const lists = Object.entries({ ...LISTS[a.kind], files: 'ZC_STATUTEN_TYPE_BIJLAGE', state: 'ZC_STATUS_FACILITEIT' });
  const [see, fac, reg, hours, general, intro, facT, up, ...got] = await Promise.all([
    get(S, `statutematrixSet?$filter=${eq({ AcYear: a.y, ...q, status: a.st || 'nieuw' })}`), get(S, a.id ? at(a.id) + '/ToFaciliteitStatuutSet' : `FaciliteitStatuutSet?$filter=${eq({ Academiejaar: a.y, InstellingId: a.org, StatuutType: a.kind })}`), soft(get(S, `StudentSet(StudentNumber='0')/Registration?$filter=${eq({ AcademicYear: a.y, Organisation: a.org })}`)),
    a.kind === 'WS' ? get(S, 'LaborerPeriodModalitySet') : null, text('algemeen'), a.kind === 'FB' ? text('INTROFB') : '', text('faciliteiten'), text('upload'), ...lists.map(([, d]) => choice(d)),
  ]);
  const show = Object.fromEntries(rows(see).map((x) => [str(x.veldomschrijving), yes(x.show)])), pick = Object.fromEntries(lists.map(([k], i) => [k, got[i]])), studies = rows(reg).map((x) => ({ id: str(x.Programme), t: str(x.Description) })).filter((x) => x.id);
  if (str(raw.Programme) && !studies.some((x) => x.id === str(raw.Programme))) studies.push({ id: str(raw.Programme), t: str(raw.ProgrammeDescription) });
  const files = a.id ? rows(await soft(get(S, at(a.id) + '/ToAttachmentSet'))).filter((x) => str(x.Id)).map((x) => ({ id: str(x.Id), name: str(x.FileName), kind: str(x.AttachmentType) || str(x.Description), url: `${LOKET}/sap/opu/odata/sap/${S}/${at(a.id)}/ToAttachmentSet(Id='${str(x.Id)}')/$value` })) : [];
  const talk = a.id && show.showCommunication ? { text: await text('communicatie'), list: rows(await soft(get(S, at(a.id) + '/ToChatlineSet'))).map((x) => ({ who: str(x.senderName), at: stamp(x.timeStamp), text: str(x.chatLine) })).filter((x) => x.text).sort((p, r) => r.at - p.at) } : null;
  return { ...a, edit: show.VO !== false && (!a.st || a.st === 'VO'), send: show.BTN_INDIENEN !== false && a.st !== 'AN', show, pick, studies, files, talk, hours: rows(hours).map((x) => [str(x.Code), str(x.Description)]).filter((x) => x[0]), text: { general, intro, facilities: facT, files: up }, facilities: rows(fac).filter((x) => str(x.Value)).map((x) => ({ id: str(x.Key), t: str(x.Value), on: yes(x.Selected), may: yes(x.ApplyAllowed), say: str(x.Opmerking), when: str(x.PeriodegroepTekst), st: str(x.Status), raw: x })) };
}
const stamp = (v) => { const m = /\/Date\((-?\d+)/.exec(str(v)); return m ? +m[1] : 0; };
const FIELDS = 'Programme ProgrammeDescription Discipline LaborerPeriodModality LabModDescription Volgnr SoortSport TypeSport Trainingsuren LevelIndiv BestResult SexTeam LevelTeam CoreTeam NatSelTeam Fbtype Fbtype2 Fbtype3 Fbtype4 Fbtype5 BiReason Gsm Email'.split(' ');
/** state: VO keeps it for later, ID hands it in, AN cancels it. v: the fields under the names of KU Loket, on: the facilities you want. Gives the id back */
export async function save(a, v, on, state) {
  const pure = ({ __metadata, ...x }) => x, r = { ...a.raw, ...v };
  const d = await put(S, 'POST', 'StatuteApplicationSet', { ...(a.id ? { GUID: a.id } : {}), StatuteCode: a.kind, AcademicYear: a.y, Organisation: a.org, Language: 'N', Status: state, ...Object.fromEntries(FIELDS.filter((k) => r[k] !== undefined && r[k] !== null).map((k) => [k, String(r[k])])), BioStudyGrantCertificateRequired: yes(r.BioStudyGrantCertificateRequired), ToFaciliteitStatuutSet: a.facilities.map((x) => ({ ...pure(x.raw), Selected: on.includes(x.id) })) });
  return str(d && d.GUID) || a.id;
}
export const slot = (id) => [S, at(id) + '/ToAttachmentSet'];
/** KU Loket first says whether this application may still change */
export async function dropFile(id, file) { await get(S, `CheckChangeStatuteApplication?id='${id}'`); await put(S, 'DELETE', `AttachmentSet('${file}')`); }
export const say = (id, text) => put(S, 'POST', 'ChatlineSet', { hostId: id, chatLine: text });
