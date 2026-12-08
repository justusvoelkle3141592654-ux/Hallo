// Prints every level map and runs basic sanity checks: node tools/print-levels.mjs [id]
import { LEVELS } from '../src/levels.js';
const only = process.argv[2];
let problems = 0;
for (const l of LEVELS) {
  if (only && l.id !== only) continue;
  const rows = l.map;
  const w = Math.max(...rows.map((r) => r.length));
  const count = (ch) => rows.reduce((n, r) => n + r.split(ch).length - 1, 0);
  console.log(`\n=== ${l.id} ${l.name}  ${w}x${rows.length}  coins:${count('o')} big:${count('C')} start:${count('S')} goal:${count('G')}`);
  rows.forEach((r, i) => { if (r.length !== w) { console.log('  ! row', i, 'length', r.length); problems++; } });
  if (count('S') !== 1) { console.log('  ! needs exactly one S'); problems++; }
  if (count('G') !== 1 && !l.boss) { console.log('  ! needs exactly one G'); problems++; }
  if (count('C') !== 3) { console.log('  ! expected 3 big coins'); problems++; }
  // entities must not sit inside solid tiles: check the tile directly below S
  const solid = new Set(['#', '=', 'B', 'I', '?', '!', 'Y', 'D', 'R', 'U', '*', '$']);
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if ('Sgvdhsx'.includes(ch)) {
      let yy = y + 1;
      while (yy < rows.length && !solid.has(rows[yy][x]) && rows[yy][x] !== '-') yy++;
      if (yy >= rows.length) { console.log(`  ! ${ch} at ${x},${y} has no ground below`); problems++; }
    }
  }));
  for (let x0 = 0; x0 < w; x0 += 100) {
    console.log(`  x=${x0}`);
    for (const r of rows) console.log('  ' + r.slice(x0, x0 + 100));
  }
}
console.log(problems ? `\n${problems} problem(s)` : '\nOK');
process.exit(problems ? 1 : 0);
