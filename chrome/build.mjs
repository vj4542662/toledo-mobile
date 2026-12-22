/* node build.mjs           the extension, in dist/
   node build.mjs --demo    the interface on invented data as one HTML file, in dist-demo/ */
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';

const demo = process.argv.includes('--demo');
const base = { bundle: true, minify: !process.argv.includes('--debug'), target: 'chrome120', jsx: 'automatic', jsxImportSource: 'preact', loader: { '.css': 'text', '.woff2': 'dataurl' }, legalComments: 'none', logLevel: 'warning', charset: 'utf8' };
if (demo) {
  const r = await build({ ...base, entryPoints: ['src/demo.jsx'], write: false, format: 'iife' });
  const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  mkdirSync('dist-demo', { recursive: true });
  writeFileSync('dist-demo/index.html', `<!DOCTYPE html>\n<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Voorbeeld Toledo-extensie</title><meta name="claude:search" content="Klikbaar ontwerp van een Chrome-extensie die Toledo een nieuwe vorm geeft op de computer, met verzonnen gegevens van een studente. Je bladert door startpagina, agenda, vakken met alle tabbladen, ISP in stappen, examens, studievoortgang en weblectures met downloadknop en transcript. Rustige petrolkleur, zijbalk links, zoekbalk en appmenu bovenaan."><style>html,body{margin:0;height:100%;background:#e8f0f3}@media (prefers-color-scheme:dark){html,body{background:#0c1418}}</style></head><body><div id="app"></div><script>${js}</script></body></html>`);
  console.log('dist-demo/index.html', Math.round(js.length / 1024) + ' kB');
}
