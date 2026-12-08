// node tools/impostor/make.mjs <models dir> <out dir> id[:maxPx[:variants]] ...
// variants: comma separated root node names, or a number = the first n roots, or 'all'
// Renders each <models dir>/<id>/*.gltf from the front (see page.html) and writes <id>_color.png,
// <id>_normal.png, <id>_depth.png and <id>.json into <out dir>. Post-processing: tools/impostor/finish.py
import { createRequire } from 'node:module';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const game = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const [modelsDir, outDir, ...ids] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const p = u.startsWith('/models/') ? path.join(path.resolve(modelsDir), u.slice(8)) : path.join(game, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--max-old-space-size=12000'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[page]', m.text().slice(0, 200)); });
await page.goto(`http://127.0.0.1:${port}/tools/impostor/page.html`);
await page.waitForFunction('window.ready === true');
for (const spec of ids) {
  const [id, px, vs] = spec.split(':');
  const file = fs.readdirSync(path.join(modelsDir, id)).find((f) => f.endsWith('.gltf'));
  const url = `/models/${id}/${file}`;
  try {
    const tdir = path.join(modelsDir, id, 'textures');
    const alphas = fs.existsSync(tdir) ? fs.readdirSync(tdir).filter((f) => f.endsWith('_alpha_1k.jpg')) : [];
    const roots = await page.evaluate(([u, a]) => window.listRoots(u, a), [url, alphas]);
    let pick = [null];
    if (vs === 'all') pick = roots;
    else if (vs && /^\d+$/.test(vs)) pick = roots.slice(0, +vs);
    else if (vs) pick = vs.split(',');
    for (const node of pick) {
      const t0 = Date.now();
      const name = node ? node.replace(/_LOD0$/, '') : id;
      const r = await page.evaluate(([u, mp, n]) => window.renderImpostor(u, mp, n), [url, +(px || 1024) * 2, node]);
      for (const k of ['color', 'normal', 'depth']) fs.writeFileSync(path.join(outDir, `${name}_${k}.png`), Buffer.from(r[k].split(',')[1], 'base64'));
      delete r.color; delete r.normal; delete r.depth;
      fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify({ id: name, source: id, maxPx: +(px || 1024), ...r }));
      console.log(name, r.W + 'x' + r.H, ((Date.now() - t0) / 1000).toFixed(1) + 's');
    }
  } catch (e) { console.log('FAILED', id, e.message.split('\n')[0]); }
}
await browser.close();
server.close();
