/* node build.mjs           the extension, in dist/ (add --readonly for a version that never writes to Toledo)
   node build.mjs --demo    the interface on invented data as one HTML file, in dist-demo/ */
import { build, transform } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const has = (f) => process.argv.includes('--' + f), kb = (n) => Math.round(n / 1024) + ' kB';
const VERSION = JSON.parse(readFileSync('package.json', 'utf8')).version;
// styles travel inside the script as text, without comments and spaces
const styles = { name: 'styles', setup(b) { b.onLoad({ filter: /src\/ui\/.*\.css$/ }, async (a) => ({ contents: (await transform(readFileSync(a.path, 'utf8'), { loader: 'css', minify: true })).code, loader: 'text' })); } };
const base = { bundle: true, minify: !has('debug'), target: 'chrome120', jsx: 'automatic', jsxImportSource: 'preact', legalComments: 'none', logLevel: 'warning', charset: 'utf8', format: 'iife', plugins: [styles], define: { __READONLY__: String(has('readonly')), __TRANSCRIBE__: String(existsSync('src/transcribe/desk-page.js')), __MODEL_SIZE__: '355000000' } };

if (has('demo')) {
  const r = await build({ ...base, entryPoints: ['src/demo.jsx'], write: false, loader: { '.woff2': 'dataurl' } });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  mkdirSync('dist-demo', { recursive: true });
  writeFileSync('dist-demo/index.html', `<!DOCTYPE html>\n<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Voorbeeld Toledo-extensie</title><meta name="claude:search" content="Klikbaar ontwerp van een Chrome-extensie die Toledo een nieuwe vorm geeft op de computer, met verzonnen gegevens van een studente. Je bladert door startpagina, agenda, vakken met alle tabbladen, ISP in stappen, examens, studievoortgang en weblectures met downloadknop en transcript. Rustige petrolkleur, zijbalk links, zoekbalk en appmenu bovenaan."><style>html,body{margin:0;height:100%;background:#e8f0f3}@media (prefers-color-scheme:dark){html,body{background:#0c1418}}</style></head><body><div id="app"></div><script>${js}</script></body></html>`);
  console.log('dist-demo/index.html', kb(js.length));
} else {
  const out = 'dist';
  rmSync(out, { recursive: true, force: true }); mkdirSync(out + '/icons', { recursive: true });
  const r = await build({ ...base, outdir: out, metafile: true, loader: { '.woff2': 'binary', '.svg': 'text' }, entryPoints: { sw: 'src/ext/sw.js', boot: 'src/ext/boot.js', loket: 'src/ext/frame-loket.js', video: 'src/ext/frame-video.js', popup: 'src/ext/popup.js', ...(existsSync('src/transcribe/desk-page.js') ? { desk: 'src/transcribe/desk-page.js' } : {}) } });
  for (const f of ['popup.html', 'popup.css']) cpSync('src/ext/' + f, `${out}/${f}`);
  if (existsSync('src/transcribe/desk.html')) cpSync('src/transcribe/desk.html', out + '/desk.html');
  cpSync('src/assets/manrope.woff2', out + '/manrope.woff2'); cpSync('src/assets/icons', out + '/icons', { recursive: true });
  const icons = Object.fromEntries([16, 32, 48, 128].map((n) => [n, `icons/on-${n}.png`]));
  writeFileSync(out + '/manifest.json', JSON.stringify({
    manifest_version: 3, name: 'Toledo Desktop (niet officieel)', short_name: 'Toledo Desktop', version: VERSION, minimum_chrome_version: '124',
    description: 'Toledo in een rustige vorm die voor de computer gemaakt is, met weblectures die je kan downloaden en uitschrijven.',
    // a fixed key gives every computer the same extension id, also when the folder moves
    key: 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEApbaPoT0rK1YjDB9iafiSmeIPvK9eFUAOklmdlpbGR6Jx116y8dU49YTdCXmYESf33YzbtELAbMLGRJvAAPS/yt7qiZU119zaIhPv0IiFFt8PDY+Mv3kXaWO6uMpW8sMcN4NzyKTwov5XKF0iApABQ9Tv4bkNQz2D0Kx+HcLzg6oGKIy8FPO53dVLHp6UKAukGRg3ks0TpH98ZuZ+EvVnm8thlqf02XEmt8AXuxK9MXeis2UcVwebojQKpRuZ53LWSXNdLgVMwTOY14TPmmR9B5isHjuXmZoe7I7rjUVBlibW78ykS8BZgYqMYP+AgzKMLI5Eru9OvsmyPj2/tms0WQIDAQAB',
    icons, action: { default_popup: 'popup.html', default_title: 'Toledo Desktop', default_icon: icons },
    background: { service_worker: 'sw.js' },
    permissions: ['storage', 'unlimitedStorage', 'scripting', 'downloads', 'offscreen', 'declarativeNetRequestWithHostAccess'],
    host_permissions: ['https://toledo.kuleuven.be/*', 'https://ultra.edu.kuleuven.cloud/*', 'https://webwsp.aps.kuleuven.be/*', 'https://icts-p-toledo-journey.cloud.icts.kuleuven.be/*', 'https://icts-p-toledo-bizz-ui.cloud.icts.kuleuven.be/*', 'https://icts-p-toledo-valvas.cloud.icts.kuleuven.be/*', 'https://icts-p-toledo-bbsearch.cloud.icts.kuleuven.be/*', 'https://kaltura-kaf.edu.kuleuven.cloud/*', 'https://cfvod.kaltura.com/*'],
    content_security_policy: { extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self'" },
  }, null, 2));
  for (const [f, o] of Object.entries(r.metafile.outputs)) console.log(f, kb(o.bytes));
}
