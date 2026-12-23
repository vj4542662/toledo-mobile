/* Telling the technical services of KU Leuven that something is broken: where, what, and photos of it. */
import { NetError } from '../net.js';
import { matches, words } from '../ui/util.js';
import { get, put, rows, str } from './loket.js';

const S = 'ZL_PM_MELDING_SRV', q = (t) => encodeURIComponent(t.replace(/'/g, "''"));
const place = (x) => ({ id: str(x.id), t: str(x.description), at: [[str(x.street), str(x.houseNr)].filter(Boolean).join(' '), [str(x.postalCode), str(x.city)].filter(Boolean).join(' ')].filter(Boolean).join(', '), rooms: str(x.hasSpaces) === 'X' });
/** an empty report with your name on it, and the kinds of files that may go along */
export async function start() {
  const [n, c] = await Promise.all([get(S, "notifs('0')"), get(S, "configs('0')")]), { __metadata, attachments, ...raw } = (n || {}).d || {};
  return { raw, name: str(raw.userName), types: str(((c || {}).d || {}).attachType).toLowerCase().split(/[,;\s]+/).filter(Boolean) };
}
/** buildings, grounds and car parks. KU Loket looks for one piece of text, so it gets the longest word and we look for the rest */
export async function places(text) { const w = words(text).sort((a, b) => b.length - a.length)[0]; return w ? rows(await get(S, `funcLocations?$filter=substringof('${q(w)}',searchString)`)).map(place).filter((x) => x.id && matches(`${x.id} ${x.t} ${x.at}`, text)) : []; }
/** may this building be chosen? KU Loket says no for some, such as those in Brussels */
export async function building(id) { try { return place((await get(S, `funcLocations('${q(id)}')`)).d || {}); } catch (e) { if (e.status === 400 && e.why) e.nl = e.why; throw e; } }
export const rooms = async (id) => rows(await get(S, `funcLocations('${q(id)}')/spaces`)).filter((x) => str(x.id)).map((x) => ({ id: str(x.id), t: str(x.description), kind: str(x.category), xao: str(x.xao) }));
/** the room on a sign (MTC1 00.03) in that list */
export const roomOf = (l, sign) => (sign ? l.find((x) => x.xao === `${sign.f}.${sign.r.padStart(4, '0')}` || x.id === `${sign.f}.${sign.r}`) : null) || null;
/** sends it; the answer is its number */
export async function send(s, { at, room, what, more, files }) {
  const r = await put(S, 'POST', 'notifs', { ...s.raw, locationId: at.id, location: `${at.t}, ${at.at}`, spaceId: room ? room.id : '', space: room ? room.t : '', xao: room ? room.xao : '', shortText: what, longText: more, totalNumAttach: String(files), type: 'Z2' }), no = str(r && r.notifNo);
  if (!no) throw new NetError('geen nummer', { at: 'loket', nl: 'KU Loket gaf geen nummer voor je melding. Kijk bij “Mijn meldingen” of ze er staat voor je het opnieuw probeert.' }); return no;
}
export const slot = () => [S, 'attachments'];
/** what KU Loket wants to know about a file stands in the headers */
export const label = (no, i, name) => ({ filename: name, overwrite: 'X', meldingsnr: no, 'serial-number': String(i + 1), type: 'Z2' });
