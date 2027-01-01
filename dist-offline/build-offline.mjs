// Builds dist-offline/crumb-defense-offline.html from the production www/ bundle.
// The result is one file: CSS, JS, font and image are inlined so Chrome can open it from file:// with no network.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(root, 'game', 'www');
const htmlIn = readFileSync(join(www, 'index.html'), 'utf8');
const jsIn = readFileSync(join(www, 'game.js'), 'utf8');
const font = readFileSync(join(www, 'fonts', 'LilitaOne-Regular.ttf'));
const img = readFileSync(join(www, 'img', 'moosie-crumb-muncher.png'));

if (!jsIn.includes('TEST_GRANTS = !1')) throw new Error('production bundle does not have TEST_GRANTS off');
if (!jsIn.includes('./img/moosie-crumb-muncher.png')) throw new Error('moosie image path missing from bundle');
if (jsIn.includes('</script')) throw new Error('bundle contains </script and cannot be inlined safely');

const fontUri = 'data:font/ttf;base64,' + font.toString('base64');
const imgUri = 'data:image/png;base64,' + img.toString('base64');
const js = jsIn.replaceAll('./img/moosie-crumb-muncher.png', imgUri);

let html = htmlIn
  .replace(
    /<meta http-equiv="Content-Security-Policy" content="[^"]*">/,
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; font-src data:; media-src 'none'; object-src 'none'; frame-src 'none'">`
  )
  .replace("url('./fonts/LilitaOne-Regular.ttf')", `url('${fontUri}')`)
  .replace('<script type="module" src="./game.js"></script>', `<script>\n${js}\n</script>`);

if (html.includes('./game.js') || html.includes('./fonts/') || html.includes('./img/')) {
  throw new Error('offline HTML still references external assets');
}

const out = join(root, 'dist-offline', 'crumb-defense-offline.html');
writeFileSync(out, html);
console.log(`wrote ${out} (${(html.length / 1024 / 1024).toFixed(2)} MB)`);
