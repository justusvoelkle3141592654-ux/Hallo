// Downloads the Poly Haven assets used by the realistic look (all CC0) into the current folder.
// node tools/real/fetch.mjs   (run it in an empty work folder)
import fs from 'node:fs';
import path from 'node:path';
const API = 'https://api.polyhaven.com';
const HDRIS = ['kloofendal_48d_partly_cloudy_puresky', 'kloppenheim_06_puresky', 'drachenfels_cellar', 'rogland_clear_night', 'overcast_soil_puresky', 'industrial_sunset_puresky'];
const TEXTURES = ['leafy_grass', 'rocky_terrain_02', 'aerial_rocks_02', 'rock_face_03', 'rocks_ground_02', 'mossy_rock', 'stone_brick_wall_001', 'stone_tiles_02', 'snow_02', 'rocks_ground_04', 'metal_plate', 'concrete_floor_worn_001', 'rusty_metal_02', 'corrugated_iron', 'weathered_brown_planks', 'forest_ground_04', 'brown_mud_leaves_01'];
const MODELS = ['island_tree_01', 'island_tree_02', 'tree_small_02', 'fir_tree_01', 'fir_sapling', 'shrub_01', 'shrub_02', 'shrub_04', 'fern_02', 'grass_medium_01', 'grass_bermuda_01', 'dandelion_01', 'celandine_01', 'flower_gazania', 'dead_tree_trunk_02', 'tree_stump_01', 'rock_moss_set_01', 'rock_moss_set_02', 'namaqualand_boulder_02', 'Barrel_01', 'wooden_crate_01', 'street_lamp_01', 'metal_trash_can', 'barrel_03'];
const json = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
async function get(url, dst) {
  if (fs.existsSync(dst) && fs.statSync(dst).size > 0) return;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); fs.writeFileSync(dst, Buffer.from(await r.arrayBuffer())); return; }
    catch (e) { if (i === 3) throw new Error(url + ' ' + e.message); await new Promise((s) => setTimeout(s, 2000 * (i + 1))); }
  }
}
const credits = {};
async function info(id) { const j = await json(`${API}/info/${id}`); credits[id] = { name: j.name, authors: Object.keys(j.authors || {}), polycount: j.polycount }; return j; }
for (const id of HDRIS) {
  const f = await json(`${API}/files/${id}`); await info(id);
  await get(f.hdri['1k'].hdr.url, `hdris/${id}_1k.hdr`);
  await get(f.tonemapped.url, `hdris/${id}_tonemapped.jpg`);
  console.log('hdri', id);
}
for (const id of TEXTURES) {
  const f = await json(`${API}/files/${id}`); await info(id);
  for (const [map, key] of [['diff', 'Diffuse'], ['nor', 'nor_gl'], ['arm', 'arm']]) {
    const e = f[key] && f[key]['1k'] && f[key]['1k'].jpg; if (e) await get(e.url, `textures/${id}/${id}_${map}_1k.jpg`);
  }
  console.log('texture', id);
}
for (const id of MODELS) {
  const j = await info(id);
  if (j.polycount > 9000000) { console.log('skip (too heavy)', id, j.polycount); continue; }
  const f = await json(`${API}/files/${id}`); const g = f.gltf['1k'].gltf;
  await get(g.url, `models/${id}/${path.basename(new URL(g.url).pathname)}`);
  for (const [rel, e] of Object.entries(g.include)) await get(e.url, `models/${id}/${rel}`);
  console.log('model', id, j.polycount);
}
fs.writeFileSync('credits.json', JSON.stringify(credits, null, 1));
console.log('done');
