/* KU Leuven Print (print.kuleuven.be). The site is PaperCut: ordinary pages without an API, so they are read and their own
   forms are posted. A document goes to Print Anywhere: it waits until you scan your card at a printer, and costs nothing before that. */
import { ask, NetError, PRINT } from '../net.js';

const str = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim(), text = (n) => str(n && n.textContent), all = (d, s) => [...d.querySelectorAll(s)];
const APP = PRINT + '/app', P = (n) => `${APP}?service=page/${n}`;
export const TOPUP = PRINT + '/topup/nl', ORIGINAL = P('UserSummary');
export const PRICE = { bw: 0.05, col: 0.15 };

function read(html) {
  const d = new DOMParser().parseFromString(html || '', 'text/html');
  // signed out, the site answers with a page that sends you to the sign-in, and says 200
  if (!d.querySelector('a[href*="logoutLink"]')) throw new NetError('aanmelden nodig', { auth: true, at: 'print', status: 401 });
  d.querySelectorAll('script,.responsive-label').forEach((n) => n.remove());
  return d;
}
const page = async (url) => read(await ask(url, { as: 'html' }));
const post = (form) => ask(APP, { method: 'POST', form, as: 'html' });
const cell = (r, c) => text(r.querySelector(`td.${c}ColumnValue`)), rows = (d, s, c) => all(d, s + ' tr').filter((r) => r.querySelector(`td.${c}ColumnValue`));
/** both "1,087" (thousands) and "0,05" (cents) occur */
export function num(s) { let v = str(s).replace(/[^\d,.-]/g, ''); v = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v) ? v.replace(/,/g, '') : v.replace(',', '.'); const n = parseFloat(v); return Number.isFinite(n) ? n : null; }
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Nov 25, 2026 8:51:12 AM" */
export function when(s) { const m = /([A-Z][a-z]{2}) (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2})(?::(\d{2}))?\s?([AP]M)?/.exec(str(s)); return m ? new Date(+m[3], Math.max(0, MON.indexOf(m[1])), +m[2], m[7] ? (+m[4] % 12) + (m[7] === 'PM' ? 12 : 0) : +m[4], +m[5], +(m[6] || 0)).getTime() : 0; }
export const eur = (v) => (v == null ? '' : `${v < 0 ? '− ' : ''}€ ${Math.abs(v).toFixed(2).replace('.', ',')}`);
const said = (d) => text(d.querySelector('.errorMessage,.error-message,.infoMessage,.status-messages'));

/* ---- the queues of Print Anywhere: colour, paper, sides */
const SERVER = 'icts-s-prt6';
export const QUEUE = { 'bw-A4-2': 'KULeuvenBlack_A4_Double-Sided', 'bw-A4-1': 'KULeuvenBlack_A4_Single-sided', 'bw-A3-1': 'KULeuvenBlack_A3_Single-Sided', 'col-A4-2': 'KULeuvenColor_A4_Double-Sided', 'col-A4-1': 'KULeuvenColor_A4_Single-sided', 'col-A3-1': 'KULeuvenColor_A3_Single-Sided' };
export function queueName(p) { const s = str(p).split('\\').pop(), m = /^KULeuven(Black|Colou?r)_(A\d)_(Single|Double)/i.exec(s); return m ? [m[2], /black/i.test(m[1]) ? 'zwart-wit' : 'kleur', /double/i.test(m[3]) ? 'dubbelzijdig' : 'enkelzijdig'].join(', ') : s; }

/* ---- reading */
export async function balance() {
  const d = await page(P('UserSummary')), v = (c) => num(text(d.querySelector(`.stat-${c} .val`))), bal = v('bal');
  if (bal == null) throw new NetError('onverwachte pagina', { at: 'print' }); return { bal, jobs: v('jobs'), pages: v('pages') };
}
export const held = async () => rows(await page(P('UserReleaseJobs')), '#jobs-table', 'date').filter((r) => !/cancel+ing/i.test(cell(r, 'action'))).map((r) => {
  const a = r.querySelector('a[href*="ReleaseStationJobs.cancel"]'), href = a ? a.getAttribute('href') : '';
  return { id: href || cell(r, 'date') + cell(r, 'document'), t: when(cell(r, 'date')), doc: cell(r, 'document'), how: queueName(cell(r, 'printer')), pages: num(cell(r, 'pages')), cost: num(cell(r, 'cost')), href };
});
export const history = async () => rows(await page(P('UserPrintLogs')), 'table.results', 'usageDate').map((r) => {
  const p = text(r.querySelector('td.totalPagesColumnValue')), at = cell(r, 'attributes'), st = text(r.querySelector('td.statusColumnValue'));
  return { t: when(cell(r, 'usageDate')), doc: cell(r, 'documentName'), pages: num(p.split(' ')[0]), color: Number((/Color:\s*(\d+)/i.exec(p) || [])[1]) || 0, cost: num(cell(r, 'usageCost')), paper: /A3/.test(at) ? 'A3' : 'A4', two: /Duplex:\s*Yes/i.test(at), state: /cancel/i.test(st) ? 'Geannuleerd' : /printed/i.test(st) ? '' : /not charged/i.test(st) ? 'Niet aangerekend' : st, free: /not charged/i.test(st) };
});
export const payments = async () => rows(await page(P('UserTransactions')), 'table.results', 'transactionDate').map((r) => ({ t: when(cell(r, 'transactionDate')), amount: num(cell(r, 'amount')), after: num(cell(r, 'balance')), type: cell(r, 'transType'), note: cell(r, 'comment') }));

/* ---- actions */
export async function drop(job) { const u = new URL(job.href || '', PRINT + '/'); if (u.origin !== PRINT || !/ReleaseStationJobs\.cancel/.test(u.search)) throw new NetError('geen knop', { nl: 'Dit document kan je hier niet verwijderen.' }); await page(u.href); }

/** how many pages a pdf has: good enough for a price, Print itself counts exactly */
export function countPages(bytes) {
  const s = new TextDecoder('latin1').decode(bytes); let n = 0;
  for (const m of s.matchAll(/\/Count\s+(\d+)/g)) n = Math.max(n, +m[1]);
  return n || (s.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length || 0;
}
export const TAKES = '.pdf,.doc,.docx,.docm,.dot,.dotx,.dotm,.rtf,.txt', MAX = 55e6;
const status = (uid) => ask(`${PRINT}/rpc/web-print/job-status/${encodeURIComponent(uid)}.json`);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const wrong = (d, t) => new NetError('printen', { at: 'print', nl: said(d) || t });
const jobs = (d) => all(d, 'img[id^="spinner-"]').map((i) => ({ uid: i.id.slice(8), doc: text((i.closest('tr') || d).querySelector('#document-name')) }));
/** the three steps of the site's own print page. files: [File]; upload(url, file, f) sends one, f(0..1) as it goes; step(text) tells how far it is */
export async function print(files, { color = 'bw', paper = 'A4', sides = '2', copies = 1 }, upload, step = () => {}) {
  step('Klaarzetten');
  await page(`${APP}?service=action/1/UserWebPrint/0/$ActionLink`);
  const one = read(await post({ service: 'direct/1/UserWebPrintSelectPrinter/$Form', sp: 'S0', Form0: '$Hidden,$Hidden$0,$TextField,$Submit,$RadioGroup,$Submit$0,$Submit$1', $Hidden: SERVER, $Hidden$0: QUEUE[`${color}-${paper}-${paper === 'A3' ? '1' : sides}`] }));
  if (!one.querySelector('#copies-input')) throw wrong(one, 'KU Leuven Print neemt deze keuze nu niet aan.');
  const two = await post({ service: 'direct/1/UserWebPrintOptionsAndAccountSelection/$Form', sp: 'S0', Form0: 'copies,$Submit,$Submit$0', copies: String(copies), $Submit: '3. Upload Documents »' });
  const to = (/uploadFormSubmitURL\s*=\s*'(\/upload\/[^'?#]+)'/.exec(two) || [])[1]; if (!to) throw wrong(read(two), 'Het opladen kon niet starten.');
  for (let i = 0; i < files.length; i++) await upload(PRINT + to, files[i], (p) => step(`${files.length > 1 ? `Bestand ${i + 1} van ${files.length}` : 'Opladen'}, ${Math.round(p * 100)}%`));
  step('Verwerken');
  const end = read(await post({ service: 'direct/1/UserWebPrintUpload/$Form$0', sp: 'S1', Form1: '' })), names = files.map((f) => f.name), mine = jobs(end).filter((j) => names.includes(j.doc)).slice(0, files.length);
  if (!mine.length) throw wrong(end, 'KU Leuven Print bevestigde je document niet. Kijk na of het bij "Klaar om af te drukken" staat.');
  return Promise.all(mine.map(async (m) => {
    let s = null; for (let i = 0; i < 30; i++) { s = await status(m.uid).catch(() => s); const c = s && s.status; if (c && (c.code === 'hold-release' || c.complete)) break; await wait(2000); }
    const c = (s && s.status) || {}, bad = /error|fail|cancel/i.test(c.code || '');
    return { doc: m.doc, ok: !bad, ready: c.code === 'hold-release', pages: num(s && s.pages), cost: num(s && s.cost), text: bad ? str(c.formatted || c.text) : '' };
  }));
}
/** a form of the site with its own hidden fields; what the site answers decides whether it worked */
async function form(name, fill, ok) {
  const f = (await page(P(name))).querySelector('#main form'); if (!f) throw new NetError('geen formulier', { at: 'print', nl: 'Dit kan nu niet op KU Leuven Print.' });
  const o = {}; all(f, 'input[type="hidden"]').forEach((i) => { o[i.name] = i.value; });
  const d = read(await post({ ...o, ...fill })), m = said(d);
  if (d.querySelector('.errorMessage,.error-message') || !/success|credited|transferred|gelukt|geslaagd/i.test(m)) throw new NetError('niet bevestigd', { at: 'print', nl: m || ok });
}
export const give = (amount, to, note) => form('UserTransfer', { inputAmount: amount.toFixed(2), inputToUsername: to, inputComment: note || '', $Submit: 'Transfer' }, 'KU Leuven Print bevestigde het doorgeven niet. Kijk je saldo na voor je het opnieuw probeert.');
export const redeem = (code) => form('UserTopUpCards', { $TextField: code, $Submit: 'Redeem Card' }, 'KU Leuven Print bevestigde de code niet. Kijk je saldo na voor je het opnieuw probeert.');
