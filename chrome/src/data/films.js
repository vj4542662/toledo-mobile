/* Weblectures at Kaltura, KU Leuven's video service: pictures, how long they are, and where the files are.
   Pictures are public. For the rest Kaltura wants the key that its own page gets when Toledo opens a recording. That one key
   works for every recording, so it is fetched once and kept in memory only. */
import { ask, KALTURA, NetError } from '../net.js';

const PARTNER = 2375821, CDN = `https://cdnapisec.kaltura.com/p/${PARTNER}/sp/${PARTNER}00`, API = 'https://www.kaltura.com/api_v3/service';
/** the number of a recording at Kaltura, or '' for every other video */
export const entryOf = (v) => (v && !v.yt && !v.file && (/^[01]_[a-z0-9]{6,12}$/.exec(v.entry || v.id || '') || [])[0]) || '';
/** a picture of a recording, at a moment you choose or the one Kaltura chose */
export const shot = (v, width = 480, sec) => { const e = entryOf(v); return e ? `${CDN}/thumbnail/entry_id/${e}/width/${width}${sec == null ? '' : '/vid_sec/' + Math.max(0, Math.round(sec))}` : ''; };
/** a hundred small pictures in one row, spread over the whole recording. Kaltura needs up to half a minute to draw it the first time. */
export const STRIP = { n: 100, w: 160, h: 90 };
export const strip = (v) => { const e = entryOf(v); return e ? `${CDN}/thumbnail/entry_id/${e}/width/${STRIP.w}/height/${STRIP.h}/type/5/vid_slices/${STRIP.n}` : ''; };
export const fileUrl = (e, flavor) => `${CDN}/playManifest/entryId/${e}/flavorId/${flavor}/protocol/https/format/url/a.mp4`;

/** the page of Kaltura that holds the player, out of the link Toledo starts it with */
export function pageOf(v) {
  const e = entryOf(v); if (!e) return '';
  let at = ''; try { at = new URL(v.src).searchParams.get('url') || ''; } catch { /* no link: the short address does it too */ }
  return at.startsWith(KALTURA + '/browseandembed/index/media/') ? at.replace('/index/media/', '/index/media-redirect/') : `${KALTURA}/browseandembed/index/media-redirect/entryid/${e}/thumbEmbed/1`;
}
/** the key in that page. There are more of them in it; the one in the script that starts the player is ours. */
export function keyIn(html) {
  for (const [, s] of String(html || '').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) if (/thumbnailEmbed|KalturaPlayer\.setup/.test(s)) { const m = /"ks"\s*:\s*"([^"]{20,})"/.exec(s); if (m) return m[1]; }
  return '';
}

let key = null, busy = null; // { ks, ts }
const good = () => (key && Date.now() - key.ts < 3 * 36e5 ? key.ks : '');
export const learnKey = (ks) => { if (ks) key = { ks, ts: Date.now() }; };
/** launch(v) opens the recording the way Toledo does, out of sight, and gives the key back. Needed once per visit at most. */
function getKey(v, launch) {
  if (good()) return Promise.resolve(good());
  busy = busy || (async () => {
    const at = pageOf(v);
    if (at) { try { learnKey(keyIn(await ask(at, { as: 'html' }))); } catch { /* not signed in at Kaltura yet */ } }
    for (let i = 0; i < 2 && !good(); i++) learnKey(await launch(v).catch(() => ''));
    if (!good()) throw new NetError('geen sleutel', { nl: 'De videodienst van KU Leuven antwoordt niet.' });
    return good();
  })().finally(() => { busy = null; });
  return busy;
}
async function call(what, body, v, launch, again) {
  const ks = await getKey(v, launch);
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 2e4);
  let r; try { r = await (await fetch(`${API}/${what}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ format: 1, ks, ...body }), signal: stop.signal, credentials: 'omit' })).json(); } finally { clearTimeout(t); }
  if (r && r.objectType === 'KalturaAPIException') {
    if (/KS|ACTIONS_LIMIT|FORBIDDEN/.test(r.code || '') && !again) { key = null; return call(what, body, v, launch, true); }
    throw new NetError(r.code || 'kaltura', { nl: /ENTRY_ID_NOT_FOUND/.test(r.code || '') ? 'Deze opname staat niet meer bij de videodienst van KU Leuven.' : undefined });
  }
  return r;
}
/** the files of a recording, best first: [{ h, url, size, rate }] */
export function filesIn(e, r) {
  const l = ((r && r.flavorAssets) || []).filter((f) => f.id && f.height && (f.fileExt || 'mp4') === 'mp4' && /\bweb\b/.test(f.tags || 'web'));
  const seen = new Set();
  return l.sort((a, b) => b.height - a.height || (b.bitrate || 0) - (a.bitrate || 0)).filter((f) => !seen.has(f.height) && seen.add(f.height)).map((f) => ({ h: f.height, url: fileUrl(e, f.id), size: (f.size || 0) * 1024, rate: (f.bitrate || 0) * 1000 }));
}
export async function files(v, launch) {
  const e = entryOf(v); if (!e) throw new NetError('geen nummer');
  const l = filesIn(e, await call('baseEntry/action/getPlaybackContext', { entryId: e, contextDataParams: { objectType: 'KalturaContextDataParams', flavorTags: 'all' } }, v, launch));
  if (!l.length) throw new NetError('geen bestand', { nl: 'Van deze opname is nog geen bestand klaar.' });
  return l;
}
/** how long recordings are, many at once: { id: seconds } */
export async function lengths(vs, launch) {
  const l = vs.filter(entryOf), out = {};
  for (let i = 0; i < l.length; i += 100) {
    const r = await call('baseEntry/action/list', { filter: { objectType: 'KalturaBaseEntryFilter', idIn: l.slice(i, i + 100).map(entryOf).join(',') }, pager: { objectType: 'KalturaFilterPager', pageSize: 100 } }, l[0], launch);
    ((r && r.objects) || []).forEach((o) => { if (o.duration > 0) out[o.id] = o.duration; });
  }
  return out;
}
