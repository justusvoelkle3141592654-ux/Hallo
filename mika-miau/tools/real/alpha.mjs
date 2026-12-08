// Downloads the separate alpha maps of Poly Haven plants (their diffuse JPGs have no alpha).
// node tools/real/alpha.mjs <asset id>...   (in the fetch.mjs work folder)
import fs from 'node:fs';
const ids = process.argv.slice(2);
for (const id of ids) {
  const j = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
  for (const k of Object.keys(j).filter((k) => /alpha$/i.test(k))) {
    const e = j[k]['1k'] && j[k]['1k'].jpg; if (!e) continue;
    const name = `models/${id}/textures/${id}_${k.toLowerCase()}_1k.jpg`;
    fs.writeFileSync(name, Buffer.from(await (await fetch(e.url)).arrayBuffer()));
    console.log(name);
  }
}
