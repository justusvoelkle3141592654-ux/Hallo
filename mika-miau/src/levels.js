// Level definitions. Legend of map characters:
//  .  empty            #  ground          =  stone block      B  cardboard box
//  -  cloud/plank (one way)               ^  spikes           ~  water        I  ice
//  ?  paw block: coin  !  paw block: power-up                 Y  yarn block   D  dandelion block
//  R  rainbow milk     U  extra life      +  hidden life      $  10-coin box  *  Zauberminze block
//  S  start            G  goal (Kratzbaum) K  checkpoint     o  coin         C  big paw coin
//  W  Zauberminze      M  Mondstein spot  w  wonder coin     j  spring
//  g  cucumber  v  vacuum robot  d  dog  c  crow  h  hedgehog  s  sprayer  x  boss
//  m  moving platform (horizontal)  n  moving platform (vertical)  f  falling platform
//  b  chatty bird      1-9 linked cat tunnels

const H = 17;

/** Build a map from chunks of equal height that are glued left to right. */
function chunks(...parts) {
  const rows = Array.from({ length: parts[0].length }, () => '');
  for (const part of parts) {
    const width = Math.max(...part.map((r) => r.length));
    part.forEach((r, i) => {
      rows[i] += r.padEnd(width, '.');
    });
  }
  return rows;
}

function chunk(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter((l) => l.length);
  if (lines.length !== H) throw new Error('chunk needs ' + H + ' rows, got ' + lines.length);
  return lines;
}

/** Coordinate based builder for sparse levels. */
function grid(w, h = H) {
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  const api = {
    w,
    h,
    fill(x0, y0, x1, y1, ch) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (g[y] && x >= 0 && x < w) g[y][x] = ch;
      return api;
    },
    put(x, y, s) {
      for (let i = 0; i < s.length; i++) if (s[i] !== ' ' && g[y] && x + i < w) g[y][x + i] = s[i];
      return api;
    },
    rows() {
      return g.map((r) => r.join(''));
    },
  };
  return api;
}

// ------------------------------------------------------------------ 1-1 Sonnenwiese
function level1() {
  const main = chunks(
    chunk(`
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ..........o.o.o.........
      ............?...........
      ........................
      ........................
      ...S..b............g....
      ########################
      ########################
      ########################`),
    chunk(`
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ....?B!B?...............
      ........................
      ..............##........
      .......g......##....g...
      ########################
      ########################
      ########################`),
    chunk(`
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      .........ooo............
      ........................
      .....................###
      ....................####
      ......g............#####
      ####..####...###########
      ####..####...###########
      ####..####...###########`),
    chunk(`
      ........................
      ........................
      ........................
      ......C.................
      .....===................
      ........................
      ........................
      ........................
      ........................
      ........................
      ...j.......b............
      ######...######.........
      ######...######.........
      ######...######.....1...
      ######...###############
      ######...###############
      ######...###############`),
    chunk(`
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........*...............
      ........................
      ..................BB....
      ..K.......g......BBB..g.
      ########################
      ########################
      ########################`),
    chunk(`
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ......?B?B?.............
      ........................
      ..BB...............BB...
      ..BBB..............BBB..
      2BBBB...g...g.....BBBB.g
      ########################
      ########################
      ########################`),
    chunk(`
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ............C...........
      ........................
      ...........ooo..........
      ........................
      .........m..............
      ........................
      ...g..............g.....
      #######.......##########
      #######.......##########
      #######.......##########`),
    chunk(`
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ........................
      ..........#.............
      .........##.............
      ........###.............
      .......####.............
      ......#####.............
      .....######.............
      ....#######.....G.......
      ########################
      ########################
      ########################`),
  );
  const width = main[0].length;
  // bonus room below the main area (rows 17-27)
  const room = [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#....?..............C..#',
    '#..o.o.o.o.o.o.o.o.o...#',
    '#......................#',
    '#...oooo......oooo.....#',
    '#...BBB.....$......BBB.#',
    '#1....................2#',
    '########################',
  ];
  const roomX = 84;
  const lower = room.map((r) => '#'.repeat(roomX) + r + '#'.repeat(width - roomX - r.length));
  return {
    map: main.concat(lower),
    zones: [
      { x0: 0, y0: 0, x1: width, y1: 17 },
      { x0: roomX, y0: 17, x1: roomX + 24, y1: 28 },
    ],
  };
}

// ------------------------------------------------------------------ 1-2 Wolkenhüpfer
function level2() {
  const L = grid(168);
  L.fill(0, 14, 9, 16, '#').put(2, 13, 'S').put(7, 13, 'b');
  L.put(11, 9, '?D?');
  L.fill(13, 12, 16, 12, '-');
  L.fill(16, 9, 19, 9, '-');
  L.put(17, 5, 'C').put(16, 7, 'o o o');
  L.fill(20, 14, 23, 14, '-');
  L.put(28, 11, 'm').put(33, 7, 'c').put(30, 9, 'o o o');
  L.fill(38, 11, 41, 11, '-');
  L.fill(44, 14, 51, 16, '#').put(46, 13, 'g').put(50, 13, 'j');
  L.put(54, 11, 'f').put(60, 12, 'f');
  L.put(59, 7, '*');
  L.fill(55, 16, 60, 16, '-').put(56, 15, 'C').put(59, 15, 'j');
  L.put(63, 9, 'c');
  L.fill(67, 14, 75, 16, '#').put(70, 13, 'g');
  L.fill(80, 12, 83, 12, '-').put(81, 11, 'b');
  L.fill(79, 8, 82, 8, '-');
  L.fill(85, 6, 88, 6, '-');
  L.put(86, 1, 'M');
  for (const [x, y] of [[64, 6], [66, 5], [68, 4], [70, 3], [72, 3], [74, 2], [76, 2], [78, 2], [80, 2], [82, 2], [84, 2], [88, 2], [90, 3], [92, 4]]) L.put(x, y, 'w');
  L.fill(86, 14, 89, 14, '-');
  L.put(92, 11, 'n');
  L.fill(97, 12, 104, 14, '#').put(99, 11, 'K').put(102, 11, 'g');
  L.put(100, 8, '?!?');
  L.fill(108, 10, 111, 10, '-');
  L.put(116, 10, 'm').put(121, 7, 'c');
  L.fill(124, 10, 127, 10, '-').put(124, 8, 'o o');
  L.fill(130, 12, 133, 12, '-').put(132, 11, 'j');
  L.put(132, 4, 'C').put(128, 6, 'o o o o o');
  L.fill(138, 14, 167, 16, '#');
  L.put(143, 13, 'g').put(149, 7, 'c').put(146, 10, '?U?');
  L.put(155, 13, 'G');
  return { map: L.rows() };
}

// ------------------------------------------------------------------ 1-3 Kristallhöhle
function level3() {
  const L = grid(168);
  L.fill(0, 0, 167, 1, '#');
  L.fill(0, 14, 167, 16, '#');
  for (const x of [6, 7, 15, 28, 29, 33, 50, 51, 52, 63, 72, 73, 124, 125, 140, 141, 150]) L.put(x, 2, '#');
  L.put(2, 13, 'S').put(5, 13, 'b');
  L.put(10, 10, '?!?').put(9, 7, 'o o o o');
  L.put(19, 13, 'h');
  L.fill(23, 14, 26, 14, '~').put(23, 11, 'o o');
  L.put(30, 10, 'Y').put(32, 13, 'g');
  L.fill(36, 14, 47, 14, '~');
  L.put(37, 12, 'f').put(42, 11, 'f');
  L.put(42, 7, 'C');
  L.put(52, 13, 'h').put(56, 13, 'g').put(55, 10, '?B?B?');
  L.fill(60, 13, 61, 13, '=').fill(62, 12, 63, 13, '=').fill(64, 11, 65, 13, '=');
  L.put(64, 8, 'o o').put(68, 6, 'c');
  L.put(70, 13, 'K').put(74, 13, 'g').put(77, 13, 'b');
  // flip corridor: low ceiling with holes that become pits upside down
  L.fill(80, 2, 118, 8, '#');
  L.fill(92, 0, 93, 8, '.');
  L.fill(104, 0, 106, 8, '.');
  L.put(83, 10, '*');
  for (let x = 86; x <= 116; x += 2) if (!(x >= 91 && x <= 94) && !(x >= 103 && x <= 107)) L.put(x, 9, 'w');
  L.put(99, 8, 'C');
  L.put(97, 9, '^').put(110, 9, '^');
  L.put(115, 9, 'M');
  L.put(86, 12, 'o o o').put(108, 12, 'o o o');
  L.fill(121, 14, 128, 14, '~');
  L.put(122, 11, 'm');
  L.put(133, 13, 'h').put(138, 13, 'h').put(135, 10, '?R?');
  L.fill(142, 13, 146, 13, '^').fill(143, 11, 145, 11, '-');
  L.put(144, 8, 'C');
  L.put(150, 13, 'g');
  L.put(158, 13, 'G');
  return { map: L.rows() };
}

// ------------------------------------------------------------------ 1-4 Dächer bei Nacht
function level4() {
  const L = grid(168);
  const roof = (x0, x1, top) => L.fill(x0, top, x1, 16, '#');
  roof(0, 14, 12);
  L.put(2, 11, 'S').put(5, 11, 'b').put(8, 8, 'o o o');
  roof(18, 29, 11);
  L.fill(22, 9, 23, 10, '=').put(22, 4, 'C');
  L.put(19, 7, '?!?').put(26, 10, 'v');
  roof(33, 44, 13);
  L.put(40, 12, 's').put(35, 9, 'o o o');
  L.put(46, 12, 'm');
  roof(49, 62, 10);
  L.put(56, 9, 'd').fill(60, 8, 60, 9, '=').put(52, 6, 'B?B');
  roof(66, 80, 12);
  L.put(68, 11, 'K').put(74, 8, '*').put(71, 11, 'b').put(78, 11, 'v');
  L.put(81, 9, 'n');
  roof(84, 96, 6);
  L.put(87, 5, 'v').put(93, 5, 'v').put(90, 1, 'C').put(86, 3, 'o o o o o');
  roof(101, 112, 9);
  L.put(110, 8, 's').put(104, 5, '$').put(106, 8, 'BB');
  L.put(115, 10, 'f');
  roof(120, 134, 11);
  L.put(126, 10, 'd').put(131, 10, 'v').put(123, 7, '?Y?');
  L.fill(136, 15, 137, 15, '=').put(136, 14, 'C');
  roof(139, 167, 12);
  L.put(67, 8, 'o o o').put(141, 8, 'o o o o').put(116, 7, 'o o');
  L.put(145, 11, 'g').put(152, 11, 'G');
  return { map: L.rows() };
}

// ------------------------------------------------------------------ 1-5 Schneegipfel
function level5() {
  const L = grid(168);
  L.fill(0, 14, 167, 16, '#');
  L.put(2, 13, 'S').put(6, 13, 'b');
  L.fill(10, 14, 24, 14, 'I');
  L.put(14, 10, '?D?').put(19, 13, 'h');
  L.fill(25, 14, 27, 16, '.');
  L.fill(30, 13, 30, 13, '#').fill(31, 12, 31, 13, '#').fill(32, 11, 40, 13, '#');
  L.put(35, 10, 'j').put(37, 3, 'C').put(38, 10, 'd');
  L.fill(44, 14, 48, 16, '.').put(45, 12, 'f');
  L.put(55, 9, 'c').put(60, 13, 'h').put(52, 10, '?B?');
  L.fill(63, 12, 75, 13, '#').fill(63, 12, 75, 12, 'I');
  L.put(66, 11, 'K').put(72, 8, '*');
  L.fill(76, 14, 79, 16, '.');
  L.fill(78, 6, 81, 6, '-').fill(84, 4, 87, 4, '-');
  L.put(85, 1, 'M').put(89, 2, 'C');
  for (const [x, y] of [[74, 6], [76, 5], [78, 4], [80, 3], [82, 2], [88, 1], [91, 2], [93, 3], [95, 4], [97, 5]]) L.put(x, y, 'w');
  L.fill(80, 14, 100, 14, 'I').put(88, 13, 'd').put(94, 8, 'c').put(84, 10, '?!?');
  L.fill(101, 10, 103, 13, '=');
  L.fill(104, 14, 109, 16, '.').put(105, 11, 'm');
  L.fill(106, 15, 107, 15, '=').put(106, 14, 'C');
  L.put(114, 13, 'h').put(120, 13, 'h').put(117, 10, '$').put(124, 13, 'b');
  L.fill(131, 14, 138, 16, '.').put(131, 12, 'f').put(135, 11, 'f');
  L.put(143, 13, 'd').put(147, 9, 'c');
  L.put(8, 10, 'o o o').put(26, 10, 'o o').put(45, 9, 'o o o').put(64, 9, 'o o o o o').put(90, 11, 'o o o o o');
  L.put(105, 8, 'o o o').put(132, 9, 'o o o o o').put(145, 10, 'o o o');
  L.put(152, 13, 'G');
  return { map: L.rows() };
}

// ------------------------------------------------------------------ 1-6 Saugomat-Fabrik
function level6() {
  const L = grid(150);
  L.fill(0, 0, 149, 1, '=');
  L.fill(0, 14, 149, 16, '#');
  L.put(2, 13, 'S').put(4, 13, 'b');
  L.put(8, 10, '?!?');
  L.fill(16, 13, 18, 13, '^').put(17, 9, 'C');
  L.fill(22, 10, 26, 10, '=').put(23, 7, 'o o o').put(30, 13, 'v');
  L.fill(34, 14, 37, 16, '.').put(34, 11, 'm');
  L.put(44, 13, 's').put(50, 10, '?R?');
  L.fill(54, 10, 60, 13, '=').put(58, 9, 's').put(62, 5, 'C');
  L.put(66, 13, 'K');
  L.put(72, 10, 'n');
  L.fill(76, 7, 84, 7, '=').put(80, 6, 'C').put(77, 5, 'o o o o');
  L.fill(75, 13, 85, 13, '^');
  L.put(90, 13, 'v').put(95, 13, 'v').put(100, 13, 'd');
  L.put(40, 10, 'o o o').put(91, 10, 'o o o o o');
  L.put(104, 10, '?!?').put(106, 13, 'b');
  // boss arena 110..139, exit wall at 140
  L.fill(140, 2, 140, 13, '=');
  L.put(130, 13, 'x');
  return {
    map: L.rows(),
    boss: { trigger: 113, x0: 110, x1: 139, y0: 0, y1: 17, wallTop: 2, wallBottom: 13, goalX: 144, goalY: 13 },
  };
}

const l1 = level1();
const l2 = level2();
const l3 = level3();
const l4 = level4();
const l5 = level5();
const l6 = level6();

export const LEVELS = [
  {
    id: '1-1',
    name: 'Sonnenwiese',
    theme: 'meadow',
    wonder: 'giant',
    power: 'yarn',
    ...l1,
    birds: [
      'Hallo Mika! Springen: Leertaste. Halte sie länger, dann springst du höher.',
      'Halte Shift zum Rennen. In Katzentunnel kriechst du mit „Runter“.',
    ],
  },
  {
    id: '1-2',
    name: 'Wolkenhüpfer',
    theme: 'sky',
    wonder: 'moon',
    power: 'dandelion',
    ...l2,
    birds: [
      'Durch Wolken kannst du von unten hindurchspringen!',
      'Die Zauberminze hier oben macht dich federleicht ...',
    ],
  },
  {
    id: '1-3',
    name: 'Kristallhöhle',
    theme: 'cave',
    wonder: 'flip',
    power: 'yarn',
    ...l3,
    birds: [
      'Igel sind stachelig – nicht draufspringen! Wollknäuel wirfst du mit Shift.',
      'In diesem Gang soll die Welt schon einmal kopfgestanden haben ...',
    ],
  },
  {
    id: '1-4',
    name: 'Dächer bei Nacht',
    theme: 'night',
    wonder: 'disco',
    power: 'yarn',
    ...l4,
    birds: [
      'Spring auf einen Saugroboter, dann kannst du ihn wegkicken!',
      'Heute Nacht steigt auf den Dächern eine Party!',
    ],
  },
  {
    id: '1-5',
    name: 'Schneegipfel',
    theme: 'snow',
    wonder: 'moon',
    power: 'dandelion',
    ...l5,
    birds: [
      'Vorsicht, Eis ist rutschig! Bremse rechtzeitig.',
      'Mit der Pusteblume schwebst du, wenn du Springen gedrückt hältst.',
    ],
  },
  {
    id: '1-6',
    name: 'Saugomat-Fabrik',
    theme: 'factory',
    wonder: null,
    power: 'yarn',
    ...l6,
    birds: [
      'Das ist die Fabrik von König Saugomat. Sei vorsichtig!',
      'Spring auf seinen roten Knopf, wenn er überhitzt!',
    ],
  },
];

export function levelById(id) {
  return LEVELS.find((l) => l.id === id);
}
