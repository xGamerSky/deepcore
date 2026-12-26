/**
 * Die vier tiefen Dungeons für hohe Level. Alle haben denselben Weg – Vorraum, Fallengang, große Halle mit vier Runensteinen,
 * Tor, Thronsaal –, aber jede Art eine eigene Halle: Irrgarten, Eispfeiler, Säulenhalle oder Glutbecken. Vom Fallengang
 * führt eine lose Mauer in eine Geheimkammer. Fallen, Runen und Tor bedient der Host (DeepHost.js).
 */
const { abs, max, min, floor, hypot } = Math;

/** Runensteine: Block, Name und Farbe */
export const RUNES = [
  { key: 'crystal_teal', name: 'türkis', color: '#37e0cf' },
  { key: 'crystal_pink', name: 'rosa', color: '#ff6fb5' },
  { key: 'crystal_amber', name: 'gelb', color: '#ffc04a' },
  { key: 'crystal_violet', name: 'violett', color: '#a06bff' },
];
/** Sockel eines Runensteins: aus und berührt */
export const RUNE_BASE = ['obsidian', 'glowrock'];

export const DEEP = [
  { key: 'maze', name: 'Labyrinth des Minotaurus', from: 23, deep: true, mobs: ['minotaur', 'scorpion', 'lizard', 'bandit'], boss: 'minotaur', bossName: 'Minotaurenfürst', trap: 'spike', gate: 'fence_metal', secret: 'limestone', light: [1, 0.74, 0.42], wall: ['sandstone', 'limebrick'], floor: ['limestone', 'sandstone'], props: ['hay', 'barrel', 'crate'] },
  { key: 'frost', name: 'Eiskrypta', from: 31, deep: true, mobs: ['kobold', 'kobold', 'icegiant', 'phantom'], boss: 'icegiant', bossName: 'Eisfürst', trap: 'ice', gate: 'hpice', secret: 'snow', light: [0.55, 0.82, 1], wall: ['blueice', 'ice'], floor: ['snow', 'permafrost'], props: ['frostcrystal', 'snow', 'crystal_blue'] },
  { key: 'shadow', name: 'Schattenfestung', from: 37, deep: true, mobs: ['knight', 'phantom', 'orc', 'shaman'], boss: 'knight', bossName: 'Schattenfürst', trap: 'dark', gate: 'fence_metal', secret: 'basalt', light: [0.72, 0.5, 1], wall: ['basalt', 'deepstone'], floor: ['deepstone', 'basalt'], props: ['crystal_violet', 'steel_dark', 'barrel'] },
  { key: 'ember', name: 'Glutschmiede', from: 44, deep: true, mobs: ['flame', 'demon', 'orc', 'lizard'], boss: 'demon', bossName: 'Dämonenfürst', trap: 'fire', gate: 'steel_dark', secret: 'scoria', light: [1, 0.45, 0.18], wall: ['scoria', 'basalt'], floor: ['basalt', 'granite'], props: ['steel_dark', 'coal', 'barrel'] },
];
export const DEEP_F = -26; // Boden

/** Halle C: x 11–39, z −41 bis −13; Gitter des Irrgartens: 7×7 Kammern, je drei Blöcke breit */
const C = { x0: 11, z0: -41, x1: 39, z1: -13 },
  D = { x0: -23, z0: -40, x1: 3, z1: -14 },
  GATE_Z = -27;

/** Irrgarten: offene Wände als Set „x,z,Richtung“; ein paar Wände mehr fehlen, damit es Umwege gibt */
function maze(r) {
  const N = 7,
    open = new Set(),
    seen = new Set(['3,6']),
    todo = [[3, 6]];
  let n = 300;
  while (todo.length) {
    const [x, z] = todo.at(-1),
      next = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, c]) => x + a >= 0 && x + a < N && z + c >= 0 && z + c < N && !seen.has(`${x + a},${z + c}`));
    if (!next.length) {
      todo.pop();
      continue;
    }
    const [a, c] = next[floor(r(n++) * next.length) % next.length];
    open.add(`${min(x, x + a)},${min(z, z + c)},${a ? 'x' : 'z'}`);
    seen.add(`${x + a},${z + c}`);
    todo.push([x + a, z + c]);
  }
  for (let i = 0; i < 9; i++) {
    const x = floor(r(400 + i * 3) * 6),
      z = floor(r(401 + i * 3) * 6);
    open.add(`${x},${z},${r(402 + i * 3) < 0.5 ? 'x' : 'z'}`);
  }
  return open;
}

/**
 * Räume aushöhlen und einrichten. o: { F, t, carve, mix, level }
 * @returns {{ hz: number, furnish: () => object }} hz: halbe Tiefe des Vorraums; furnish erst nach der Treppe aufrufen
 */
export function deepDungeon(b, r, { F, t, carve, mix, level }) {
  const s = b.site,
    m = r(3) < 0.5 ? 1 : -1,
    cv = (x0, z0, x1, z1, h) => carve(min(m * x0, m * x1), z0, max(m * x0, m * x1), z1, h),
    set = (x, y, z, k) => b.set(m * x, F + y, z, k),
    box = (x0, y0, z0, x1, y1, z1, k) => {
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++)
          for (let x = x0; x <= x1; x++) {
            const v = typeof k === 'function' ? k(x, y, z) : k;
            if (v !== undefined) set(x, y, z, v);
          }
    },
    at = (x, y, z) => b.world(m * x + 0.5, F + y, z + 0.5),
    lamp = (x, y, z, range = 14, col = t.light) => (s.lamps ||= []).push({ ...at(x, y, z), range, col }),
    wall = (x, y, z) => mix(t.wall, x, y, z),
    high = t.key === 'maze' ? 8 : 10;

  cv(-5, -5, 5, 5, 6);
  cv(5, -1, 14, 1, 4);
  cv(14, -5, 36, 5, 7);
  cv(24, -13, 26, -5, 4);
  cv(C.x0, C.z0, C.x1, C.z1, high);
  cv(4, GATE_Z - 1, C.x0, GATE_Z + 1, 4);
  cv(D.x0, D.z0, D.x1, D.z1, 11);
  cv(22, 8, 28, 13, 4);

  const furnish = () => {
    const spawns = [],
      traps = [],
      put = (x, z, k, e = 0) => spawns.push({ ...at(x, 1, z), k: t.mobs[k % t.mobs.length], e });

    // ---- Vorraum
    for (const x of [-5, 5]) for (const z of [-5, 5]) if (x * m !== 5 || z !== 5) set(x, 1, z, t.props[floor(b.rnd(x, 2, z) * t.props.length)]);
    set(0, 6, 0, 'lantern');
    lamp(0, 5.4, 0, 14);

    // ---- Fallengang: fünf Reihen lösen nacheinander aus
    for (const x of [14, 20, 30, 36]) for (const z of [-5, 5]) {
      box(x, 1, z, x, 7, z, t.wall[0]);
      if (x % 10) continue;
      set(x, 4, z - Math.sign(z), 'lantern');
      lamp(x, 4, z - Math.sign(z) * 1.6, 11);
    }
    [17, 21, 25, 29, 33].forEach((x, i) => {
      for (const z of [-3, 0, 3]) {
        box(x - 1, 0, z - 1, x + 1, 0, z + 1, (X, y, Z) => (X === x && Z === z ? 'steel_dark' : (X + Z) & 1 ? 'obsidian' : undefined));
        traps.push({ ...at(x, 1, z), r: 1.5, at: i * 0.8, every: 4.8 });
      }
    });
    put(23, -2, 0);
    put(31, 2, 1);
    put(34, -2, 0);

    // ---- Geheimkammer hinter einer losen Mauer
    const loose = [];
    for (let y = 1; y <= 2; y++) for (let z = 6; z <= 7; z++) {
      set(25, y, z, t.secret);
      loose.push([s.x + m * 25, s.y + F + y, s.z + z]);
    }
    box(24, 1, 13, 26, 1, 13, 'marble');
    set(25, 2, 13, 'chest');
    for (const x of [22, 28]) set(x, 1, 13, 'treasure');
    set(22, 1, 8, 'barrel');
    set(25, 4, 10, 'lantern');
    lamp(25, 3.4, 10, 9, [1, 0.8, 0.4]);

    // ---- Halle
    HALLS[t.key]({ r, b, set, box, lamp, wall, traps, at, put, t });
    const runes = [[C.x0 + 1, C.z0 + 1], [C.x1 - 1, C.z0 + 1], [C.x1 - 1, C.z1 - 1], [C.x0 + 1, C.z1 - 1]].map(([x, z], i) => {
      set(x, 1, z, RUNE_BASE[0]);
      set(x, 2, z, RUNES[i].key);
      for (let y = 3; y <= 4; y++) set(x, y, z, null);
      const c = RUNES[i].color;
      lamp(x, 3, z, 9, [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255));
      return { ...at(x, 1, z), c: i };
    });
    // Reihenfolge der Runen als Bild über dem Tor, von links nach rechts
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) {
      const k = floor(r(60 + i) * (i + 1)) % (i + 1);
      [order[i], order[k]] = [order[k], order[i]];
    }
    box(C.x0 - 1, 5, GATE_Z - 5, C.x0 - 1, 8, GATE_Z + 5, (x, y, z) => (y > 5 && abs(z - GATE_Z) < 5 ? 'obsidian' : t.wall[0]));
    order.forEach((c, i) => set(C.x0 - 1, 7, GATE_Z + m * (i * 2 - 3), RUNES[c].key));
    lamp(C.x0 + 1, 7, GATE_Z, 13, [1, 1, 1]);
    const gate = [];
    for (let y = 1; y <= 4; y++) for (let z = GATE_Z - 1; z <= GATE_Z + 1; z++) {
      set(C.x0 - 1, y, z, t.gate);
      gate.push([s.x + m * (C.x0 - 1), s.y + F + y, s.z + z]);
    }

    // ---- Thronsaal: Säulenreihen, Podest mit Thron und Truhe
    const cx = -10,
      cz = GATE_Z;
    for (const x of [-18, -10, -2]) for (const z of [cz - 9, cz + 9]) {
      box(x - 1, 1, z - 1, x + 1, 11, z + 1, (X, y, Z) => (y < 3 || y > 9 ? t.wall[0] : X === x || Z === z ? wall(X, y, Z) : undefined));
      const q = z - Math.sign(z - cz) * 2;
      set(x, 5, q, 'lantern');
      lamp(x, 5, q, 14);
    }
    box(-23, 1, cz - 5, -19, 1, cz + 5, t.wall[0]);
    box(-18, 1, cz - 2, -18, 1, cz + 2, 'slab_granitebrick');
    box(-23, 2, cz - 2, -22, 7, cz + 2, (x, y, z) => (x === -23 ? (abs(z - cz) + y < 9 ? 'obsidian' : undefined) : abs(z - cz) === 2 && y < 5 ? 'obsidian' : undefined));
    set(-22, 2, cz, 'chest');
    lamp(-21, 4, cz, 12, [1, 0.8, 0.4]);
    THRONES[t.key]({ b, set, box, lamp, cx, cz, t });
    b.seal(t.wall[0]);

    return {
      boss: { ...at(-13, 1, cz), k: t.boss, name: t.bossName, r: 12 },
      chest: at(-22, 2, cz),
      spawns,
      deep: {
        trap: t.trap,
        traps,
        runes,
        order,
        gate,
        gateBlock: t.gate,
        gateAt: at(C.x0 - 1, 1, GATE_Z),
        loose,
        looseBlock: t.secret,
        looseAt: at(25, 1, 5),
        hoard: at(25, 2, 13),
      },
      rooms: [[0, 0, 5, 5], [25, 0, 11, 5], [25, -27, 14, 14], [cx, cz, 13, 13]].map(([x, z, hx, hz]) => ({ ...at(x, 1, z), hx, hz })),
      level,
    };
  };
  return { hz: 5, furnish };
}

// ------------------------------------------------------------------ Hallen

const HALLS = {
  /** Irrgarten: fünf Blöcke hohe Mauern unter einer hohen Decke */
  maze({ r, b, set, box, lamp, wall, traps, at, put }) {
    const open = maze(r);
    box(C.x0, 1, C.z0, C.x1, 5, C.z1, (x, y, z) => {
      const i = x - C.x0,
        k = z - C.z0,
        ex = i % 4 === 0,
        ez = k % 4 === 0,
        cx = floor(i / 4),
        cz = floor(k / 4);
      if (!ex && !ez) return undefined;
      // außen: Eingang vom Fallengang und Durchgang zum Tor
      if ((k === 28 && x > 23 && x < 27) || (i === 0 && abs(z - GATE_Z) < 2)) return undefined;
      if (ex && !ez && i > 0 && i < 28 && open.has(`${cx - 1},${cz},x`)) return undefined;
      if (ez && !ex && k > 0 && k < 28 && open.has(`${cx},${cz - 1},z`)) return undefined;
      return y === 5 ? 'limebrick' : wall(x, y, z);
    });
    for (let i = 0; i < 7; i++)
      for (let k = 0; k < 7; k++) {
        const x = C.x0 + 2 + i * 4,
          z = C.z0 + 2 + k * 4,
          q = b.rnd(x, 7, z);
        if ((i + k) % 2 === 0) {
          set(x, 8, z, 'lantern');
          lamp(x, 6.5, z, 11);
        }
        if (q < 0.14 && (i || k)) traps.push({ ...at(x, 1, z), r: 1.6, at: q * 30, every: 4.2 });
        else if (q > 0.86) box(x, 0, z, x, 0, z, 'hay');
      }
    for (const [i, x, z] of [[0, 17, -27], [1, 29, -19], [2, 33, -31], [3, 21, -35], [1, 37, -23], [2, 13, -19]]) put(x, z, i, i === 3 ? 1 : 0);
  },

  /** Eishalle: gewaltige Pfeiler, gefrorener See in der Mitte, Zapfen an der Decke */
  frost({ b, set, box, lamp, put }) {
    box(C.x0, 0, C.z0, C.x1, 0, C.z1, (x, y, z) => (hypot(x - 25, z + 27) < 10 + b.rnd(x, 0, z) ? 'ice' : undefined));
    for (const [x, z] of [[18, -34], [32, -34], [18, -20], [32, -20]]) {
      box(x - 2, 1, z - 2, x + 2, 10, z + 2, (X, y, Z) => {
        const d = hypot(X - x, Z - z),
          w = 1.2 + abs(y - 5.5) * 0.24;
        return d <= w + 0.35 ? (b.rnd(X, y, Z) < 0.2 ? 'hpice' : 'blueice') : undefined;
      });
      lamp(x + 2, 4, z + 2, 11);
    }
    for (let x = C.x0 + 1; x < C.x1; x++) for (let z = C.z0 + 1; z < C.z1; z++) {
      const q = b.rnd(x, 9, z);
      // vor dem Bild über dem Tor bleibt die Decke frei
      if (q < 0.09 && (x > 17 || abs(z - GATE_Z) > 7)) for (let y = 10; y > 9 - q * 34; y--) set(x, y, z, y < 9 ? 'frostcrystal' : 'ice');
    }
    // Eiskristall über dem See
    for (let y = 0; y < 5; y++) box(24, 6 + y, -28, 26, 6 + y, -26, (X, Y, Z) => (abs(X - 25) + abs(Z + 27) <= [0, 1, 2, 1, 0][y] ? 'crystal_blue' : undefined));
    lamp(25, 6, -27, 18, [0.4, 0.75, 1]);
    for (const [x, z] of [[14, -27], [36, -27], [25, -38]]) {
      set(x, 5, z, null);
      lamp(x, 4, z, 11);
    }
    for (const [i, x, z, e] of [[0, 21, -24, 0], [1, 29, -24, 0], [2, 25, -31, 0], [0, 35, -30, 0], [3, 15, -31, 1], [1, 25, -37, 0]]) put(x, z, i, e);
  },

  /** Säulenhalle: roter Teppich, Banner und violette Kristallleuchter */
  shadow({ set, box, lamp, wall, put }) {
    box(24, 0, C.z0 + 4, 26, 0, C.z1, 'cloth_red');
    box(C.x0, 0, GATE_Z - 1, 24, 0, GATE_Z + 1, 'cloth_red');
    for (const x of [16, 20, 30, 34]) for (const z of [-37, -32, -22, -17]) {
      box(x, 1, z, x, 10, z, (X, y, Z) => (y === 1 || y === 10 ? 'steel_dark' : wall(X, y, Z)));
      for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const y of [1, 10]) set(x + i, y, z + k, y > 1 ? 'slab_granitebrick_top' : 'slab_granitebrick');
      if (x === 20 || x === 30) for (let y = 4; y <= 8; y++) set(x + (x < 25 ? 1 : -1), y, z, 'cloth_red');
    }
    for (const [x, z] of [[25, -34], [25, -20], [18, -27], [34, -27]]) {
      set(x, 10, z, 'fence_metal');
      set(x, 9, z, 'fence_metal');
      box(x - 1, 7, z - 1, x + 1, 8, z + 1, (X, y, Z) => (abs(X - x) + abs(Z - z) <= (y === 8 ? 1 : 0) ? 'crystal_violet' : undefined));
      lamp(x, 6, z, 14);
    }
    // Altar am Ende des Teppichs
    box(23, 1, C.z0, 27, 1, C.z0 + 2, 'obsidian');
    box(25, 2, C.z0, 25, 4, C.z0, 'crystal_violet');
    for (const [i, x, z, e] of [[0, 25, -31, 0], [0, 18, -24, 0], [1, 32, -24, 0], [2, 37, -34, 1], [3, 13, -34, 0], [0, 32, -36, 0]]) put(x, z, i, e);
  },

  /** Glutbecken: Stege aus Basalt über glühendem Grund, Lava stürzt hinter Gittern herab */
  ember({ b, set, box, lamp, traps, at, put }) {
    const path = (x, z) => (abs(x - 25) <= 2 || abs(z - GATE_Z) <= 2 || max(abs(x - 25), abs(z - GATE_Z)) >= 11 || max(abs(x - 25), abs(z - GATE_Z)) <= 4);
    box(C.x0, 0, C.z0, C.x1, 0, C.z1, (x, y, z) => (path(x, z) ? undefined : null));
    box(C.x0, -1, C.z0, C.x1, -1, C.z1, (x, y, z) => (path(x, z) ? undefined : b.rnd(x, 4, z) < 0.6 ? 'magmarock' : 'embermantle'));
    for (const x of [19, 31]) for (const z of [-33, -21]) {
      box(x - 1, -1, z - 1, x + 1, 10, z + 1, (X, y, Z) => (abs(X - x) + abs(Z - z) < 2 ? (b.rnd(X, y, Z) < 0.22 ? 'magmarock' : 'basalt') : undefined));
      lamp(x + (x < 25 ? 2 : -2), 1.5, z, 13, [1, 0.4, 0.12]);
    }
    // Lavafälle in den Wänden
    for (const [x, z, dx, dz] of [[C.x1, -33, 1, 0], [C.x1, -21, 1, 0], [19, C.z0, 0, -1], [31, C.z0, 0, -1]]) {
      for (let y = 1; y <= 7; y++) for (let i = -1; i <= 1; i++) {
        const X = x + dx + (dz ? i : 0),
          Z = z + dz + (dx ? i : 0);
        set(X, y, Z, 'fence_metal');
        set(X + dx, y, Z + dz, 'lava');
      }
      lamp(x - dx, 3, z - dz, 12, [1, 0.42, 0.1]);
    }
    // Amboss und Gussformen in der Mitte
    box(24, 1, -28, 26, 1, -26, 'steel_dark');
    set(25, 2, -27, 'steel');
    for (const [x, z] of [[25, -18], [25, -36], [16, -27], [34, -27]]) traps.push({ ...at(x, 1, z), r: 2, at: (x + z) & 3, every: 4.4 });
    for (const [x, z] of [[13, -39], [37, -29], [13, -17]]) {
      set(x, 10, z, 'lantern');
      lamp(x, 7, z, 13);
    }
    for (const [i, x, z, e] of [[0, 28, -24, 1], [1, 25, -31, 0], [2, 36, -36, 0], [3, 14, -36, 0], [0, 36, -18, 0], [2, 22, -29, 0]]) put(x, z, i, e);
  },
};

// ------------------------------------------------------------------ Thronsäle

const THRONES = {
  maze({ b, box, cx, cz }) {
    // Kampfsand mit Steinkreis
    box(cx - 9, 0, cz - 9, cx + 9, 0, cz + 9, (x, y, z) => (hypot(x - cx, z - cz) < 8.5 ? (b.rnd(x, 0, z) < 0.2 ? 'gravel' : 'sand') : hypot(x - cx, z - cz) < 9.4 ? 'limebrick' : undefined));
    // Hörner über dem Thron
    for (const k of [-1, 1]) for (const [y, z] of [[7, 1], [7, 2], [8, 3], [9, 3], [10, 2]]) box(-23, y, cz + k * z, -23, y, cz + k * z, 'marble');
  },
  frost({ b, set, box, cx, cz }) {
    box(cx - 9, 0, cz - 9, cx + 9, 0, cz + 9, (x, y, z) => (hypot(x - cx, z - cz) < 8 + b.rnd(x, 1, z) ? 'blueice' : undefined));
    for (const [z, h] of [[-4, 5], [-3, 7], [3, 7], [4, 5]]) for (let y = 2; y <= h + 1; y++) set(-23, y, cz + z, y > h ? 'crystal_blue' : 'hpice');
  },
  shadow({ set, box, lamp, cz }) {
    box(-18, 0, cz - 1, 3, 0, cz + 1, 'cloth_red');
    for (const z of [-4, 4]) for (let y = 3; y <= 9; y++) for (const k of [0, Math.sign(z)]) set(-23, y, cz + z + k, 'cloth_red');
    set(-23, 9, cz, 'crystal_violet');
    set(-23, 8, cz, 'crystal_violet');
    lamp(-20, 8, cz, 14);
  },
  ember({ b, set, box, lamp, cx, cz }) {
    // glühender Ring um den Kampfplatz, dahinter Lava hinter Gittern
    box(cx - 11, 0, cz - 11, cx + 11, 0, cz + 11, (x, y, z) => (abs(hypot(x - cx, z - cz) - 8.5) < 0.6 ? 'magmarock' : b.rnd(x, 3, z) < 0.05 ? 'embermantle' : undefined));
    for (const z of [-9, -8, -7, 7, 8, 9]) for (let y = 1; y <= 8; y++) {
      set(-24, y, cz + z, 'fence_metal');
      set(-25, y, cz + z, 'lava');
    }
    for (const z of [-8, 8]) lamp(-22, 3, cz + z, 14, [1, 0.42, 0.1]);
  },
};
