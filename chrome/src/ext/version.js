/* What makes a new version one we take. Pure, so it can be tested. */
export const parts = (v) => String(v || '').split('.').map(Number);
/** is version a newer than version b? */
export const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
export const VERSION = /^\d+\.\d+\.\d+$/;
const PATH = /^(\d+\.\d+\.\d+|lib)(\/[A-Za-z0-9][\w.-]*)+$/;
/** what GitHub says there is: {version, news, files: [[path, size, sha256]], manifest}. Anything that doesn't look right is refused as a whole. */
export function read(n, key) {
  const m = n && n.manifest, bad = !m || !VERSION.test(n.version) || m.version !== n.version || m.key !== key || !Array.isArray(n.files) || !n.files.length
    || n.files.some((f) => !Array.isArray(f) || !PATH.test(f[0]) || f[0].includes('..') || !(f[1] >= 0) || !/^[0-9a-f]{64}$/.test(f[2]))
    || !n.files.some((f) => f[0] === (m.background || {}).service_worker);
  if (bad) throw new Error('update.json klopt niet');
  return n;
}
/** folders of older versions that may go: everything that looks like ours and is not in the list to keep */
export const old = (names, stay) => names.filter((x) => (VERSION.test(x) || /^lib\/[\w.-]+$/.test(x)) && !stay.includes(x));
/** the version of this Chrome, as the first number */
export const chromeOf = (ua) => Number((/Chrom(?:e|ium)\/(\d+)/.exec(ua) || [])[1]) || 0;
