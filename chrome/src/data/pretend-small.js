/* Invented answers for StudyTracker, MOBIB and the medical examination. */
const many = (results) => ({ status: 200, body: { d: { results } } }), ok = (d, status = 200) => ({ status, body: { d } });
const KIND = [['01', 'Contactmomenten'], ['02', 'Voorbereiden en verwerken'], ['03', 'Opdrachten'], ['04', 'Examen voorbereiden']];
const C = [['50010001', 'Micro-economie', 'HAW21A'], ['50010002', 'Statistiek II', 'HAW27G'], ['50010003', 'Marketingmanagement', 'HAW24D'], ['50010004', 'Kostprijsberekening', 'HAW25E'], ['50010005', 'Financiële rapportering', 'HAW23C']];
const fresh = () => ({ out: { 50010004: 'X', 50010005: 'X' }, step: '30', time: { '50010001-20260921-01': 240, '50010001-20260921-02': 90, '50010002-20260921-01': 180, '50010002-20260921-03': 120, '50010003-20260921-01': 120, '50010001-20260928-01': 120 }, done: { '50010001-20260921': 'X', '50010002-20260921': 'X', '50010003-20260921': 'X' }, mobib: '2', no: '' });
let D = fresh();
export const reset = () => { D = fresh(); };
const hm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`, head = (h, k) => (h || {})[k] || '';
const row = ([OpoObjid, OpoTekst, OpoShort]) => ({ OpoObjid, OpleidingObjid: '', OpoTekst: ' ' + OpoTekst, OpoShort, Geselecteerd: '', Dereg: '', Uitstappen: D.out[OpoObjid] || '' });
export const GET = {
  ZC_TIJDSCHRIJVEN_SRV: {
    StudentSet: () => many([{ st_aanlognr: 'r0000001', interval: D.step + ' ' }]),
    BoekingSet: (p, h) => { const a = head(h, 'begda'), b = head(h, 'endda'); return many(!a ? C.map(row) : C.filter((c) => !D.out[c[0]]).map((c) => ({ ...row(c), NPBoeking2Categorie: { results: KIND.map(([CategorieID, CategorieTekst]) => ({ OpoObjid: c[0], Begda: a, Endda: b, CategorieID, CategorieTekst, Tijd: hm(D.time[`${c[0]}-${a}-${CategorieID}`] || 0), Compleet: D.done[`${c[0]}-${a}`] || '' })) } }))); },
  },
  ZC_MOBIB_SRV: {
    StudentSet: () => ok({ Id: '00000001', Status: D.mobib }), DossierSet: () => many([{ InstellingId: '50000050', Status: D.mobib, TrajectId: '13', Academiejaar: '2026', InstellingNaam: 'KU Leuven', Mobibnummer: D.no }]),
    RegistreerMobibnummer: (p) => { D.no = (/'(\d+)'/.exec(p) || [])[1]; D.mobib = '1'; return ok({ RegistreerMobibnummer: {} }); },
  },
  ZL_VGM_STUDENT_SRV: { types: () => many([{ id: '0200', diplomaId: '', description: 'Formulier gezondheidsbeoordeling (FGB)', documents: { results: [{ id: '1', type: '0200', text: 'FGB van 12 oktober 2025', url: 'https://webwsp.aps.kuleuven.be/voorbeeld/fgb.pdf' }] } }, { id: '0300', diplomaId: '', description: 'Inentings- en tuberculinetestkaart', documents: { results: [{ id: '2', type: '0300', text: 'Geen kaart beschikbaar', url: '' }] } }]) },
};
export const POST = {
  ZC_TIJDSCHRIJVEN_SRV: {
    StudentSet: (p, f) => { const [h, m] = f.interval.split(':'); D.step = String(+h * 60 + +m); return ok(f, 201); }, BoekingSet: (p, f) => { D.out[f.OpoObjid] = f.Uitstappen; return ok(f, 201); },
    CategorieSet: (p, f, h) => {
      if (head(h, 'week')) { C.filter((c) => !D.out[c[0]]).forEach((c) => { D.done[`${c[0]}-${f.Begda}`] = f.Compleet; }); return ok(f, 201); }
      if (f.Compleet !== undefined) { D.done[`${f.OpoObjid}-${f.Begda}`] = f.Compleet; return ok(f, 201); }
      const k = `${f.OpoObjid}-${f.Begda}-${f.CategorieID}`, m = /^(-?)(\d+):(\d+)$/.exec(f.Tijd); D.time[k] = Math.max(0, (D.time[k] || 0) + (m[1] ? -1 : 1) * (+m[2] * 60 + +m[3])); return ok(f, 201);
    },
  },
};
