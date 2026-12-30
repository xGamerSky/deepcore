/**
 * Besondere Orte des Abgrunds, je Welt genau einmal: Windmühle im Kragen, Beobachtungslager im Hängewald, Stille Wiese in
 * den Kelchgärten, Forschungsstation auf dem gefrorenen Meer und der Glockenturm der versunkenen Stadt.
 * Bewegliche Teile (Flügel, Fernrohr, Glocke) zeichnet AbyssProps.js; `spots` sagt, wo sie sitzen.
 */
import { noise2 } from './Noise.js';
import { Builder } from './SiteBuilder.js';
import { house, column, spike, tree } from './AbyssGardens.js';
import { PLATE } from './Abyss.js';

const TAU = Math.PI * 2;

/** Ort an der Wand: Mitte so, dass die Rückseite im Fels steckt */
function atWall(A, depth, a, back) {
  const R = A.base(depth) + A.sway(Math.cos(a), Math.sin(a), -1 - depth) - back;
  return [Math.round(A.x + Math.cos(a) * R), -1 - depth, Math.round(A.z + Math.sin(a) * R)];
}
/** Ort auf dem Boden eines Rings, gegenüber vom Loch */
function onFloor(A, ring, dist, turn = 0) {
  const a = ring.holeAt + Math.PI + turn;
  return [Math.round(A.x + Math.cos(a) * dist), -1 - (ring.to - PLATE - 1), Math.round(A.z + Math.sin(a) * dist)];
}
function mark(A, key, name, [x, y, z], o, plan) {
  const b = new Builder({ kind: 'mark', key: 'mark:' + key, mark: key, name, ring: A.ringAt(-1 - y), size: o.r, ...o, lamps: [], spots: {} });
  b.at(x, y, z);
  b.site.plan = () => {
    plan(b, (dx, dy, dz, range = 18, col = [1, 0.82, 0.5]) => b.site.lamps.push({ ...b.world(dx + 0.5, dy + 0.5, dz + 0.5), range, col }));
    b.done();
  };
  return b.site;
}
/** einzigartiges Relikt an seinem festen Platz */
function treasure(b, x, y, z, key) {
  b.set(x, y, z, key);
  b.site.relic = b.world(x, y, z);
}
/** runde Felsplatte mit Belag; edge(x, z) liefert die Dicke am Rand */
function disc(b, R, top, under, thick, wob = 0.12) {
  for (let z = -R; z <= R; z++)
    for (let x = -R; x <= R; x++) {
      const v = Math.hypot(x, z) / R + (noise2((b.site.x + x) / 7, (b.site.z + z) / 7, 5) - 0.5) * wob * 2;
      if (v >= 1) continue;
      const h = Math.max(2, Math.ceil(thick * (1 - v ** 1.8) + (noise2(x / 4 + 99, z / 4, 6) - 0.5) * 3));
      for (let y = 0; y > -h; y--) b.set(x, y, z, y === 0 ? (typeof top === 'function' ? top(x, z, v) : top) : y > -3 ? under[0] : under[1]);
      for (let y = 1; y < R * 0.9 * Math.sqrt(1 - v * v); y++) b.set(x, y, z, null);
    }
}

export function marksOf(A) {
  const [, , , cup, still, bell] = A.rings,
    out = [];
  const camp = Math.atan2(A.camp.z - A.z, A.camp.x - A.x);

  // ---------------------------------------------------------------- Kragen: Windmühle auf einem Vorsprung
  const millAt = camp - 0.9;
  out.push(
    mark(A, 'mill', 'Windmühle am Kragen', atWall(A, 74, millAt, 12), { r: 22, high: 46, low: 20 }, (b, lamp) => {
      disc(b, 21, (x, z) => (Math.abs(x) + Math.abs(z) < 9 ? 'rimstone' : 'rimmoss'), ['rimearth', 'rimstone'], 13);
      // Turm: läuft nach oben zu
      for (let y = 1; y <= 19; y++) {
        const R = 5.4 - y * 0.12,
          n = Math.ceil(R);
        for (let z = -n; z <= n; z++)
          for (let x = -n; x <= n; x++) {
            const d = Math.hypot(x, z);
            if (d > R) continue;
            b.set(x, y, z, d > R - 1.1 ? (y % 7 === 0 ? 'dark_oak_log' : y % 7 === 4 && (Math.abs(x) < 1 || Math.abs(z) < 1) ? 'glass_yellow' : 'limebrick') : y % 7 === 0 && !(x > 1 && Math.abs(z) < 2) ? 'planks' : null);
          }
      }
      for (let j = 0; j < 7; j++) for (let z = -5; z <= 5; z++) for (let x = -5; x <= 5; x++) if (Math.hypot(x, z) < 5 - j * 0.75) b.set(x, 20 + j, z, 'planks_dark');
      // Tür zur Wand hin, Leiter aus Stufen, Lampe
      const [dx, dz] = [Math.round(Math.cos(millAt) * 5), Math.round(Math.sin(millAt) * 5)];
      for (let y = 1; y < 3; y++) for (let k = -1; k <= 1; k++) for (const q of [0.8, 1]) b.set(Math.round(dx * q) + (Math.abs(dz) > Math.abs(dx) ? k * 0 : 0), y, Math.round(dz * q), null);
      b.set(0, 6, 0, 'crystal_amber');
      lamp(0, 6, 0, 20);
      for (const [x, z] of [[9, 3], [-8, 6], [3, -10], [-6, -8]]) {
        for (let y = 1; y < 4; y++) b.set(x, y, z, 'fence_planks_dark');
        b.set(x, 4, z, 'crystal_amber');
        lamp(x, 4, z, 16);
      }
      // kleines Feld und ein Schuppen
      for (let x = -15; x < -8; x++) for (let z = -3; z < 4; z++) b.set(x, 1, z, z % 2 ? 'wheat_3' : null);
      house(b, 12, 1, -4, 3, 3, 3, { wall: 'planks', corner: 'dark_oak_log', roof: 'granitebrick' });
      tree(b, -5, 0, 14, 7, 3.6, 'cherry_log', 'leaves_magnolia');
      b.site.spots.sails = { ...b.world(0.5 - Math.cos(millAt) * 6.4, 18.5, 0.5 - Math.sin(millAt) * 6.4), yaw: Math.atan2(-Math.cos(millAt), -Math.sin(millAt)) };
    }),
  );

  // ---------------------------------------------------------------- Hängewald: Beobachtungslager um einen Riesenbaum
  const lookAt = camp + 0.5;
  out.push(
    mark(A, 'watch', 'Beobachtungslager', atWall(A, 1700, lookAt, 14), { r: 27, high: 52, low: 26 }, (b, lamp) => {
      disc(b, 25, (x, z, v) => (v > 0.55 && Math.atan2(z, x) % 1 > 0.6 ? 'rootrock' : 'rimmoss'), ['rimearth', 'rootrock'], 16);
      // Riesenbaum mit Plattformen
      const [tx, tz] = [Math.round(Math.cos(lookAt) * 8), Math.round(Math.sin(lookAt) * 8)];
      for (let y = 1; y < 34; y++) {
        const q = 3.4 - y * 0.05 + (y < 5 ? (5 - y) * 0.5 : 0);
        for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) if (Math.hypot(x, z) < q) b.set(tx + x, y, tz + z, 'redwood_log');
      }
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05,
          [x, z] = [tx + Math.cos(a) * 8, tz + Math.sin(a) * 8].map(Math.round);
        for (let q = 0; q < 8; q++) b.set(Math.round(tx + Math.cos(a) * q), 30 + (q >> 2), Math.round(tz + Math.sin(a) * q), 'redwood_log');
        for (let j = -4; j <= 5; j++) for (let k = -7; k <= 7; k++) for (let l = -7; l <= 7; l++) if (Math.hypot(k, j * 1.4, l) + b.rnd(k + x, j, l + z) < 7) b.fill(x + k, 34 + j, z + l, i & 1 ? 'leaves_willow' : 'leaves_redwood');
      }
      const deck = (y, R) => {
        for (let z = -R; z <= R; z++)
          for (let x = -R; x <= R; x++) {
            const d = Math.hypot(x, z);
            if (d > R + 0.3 || d < 3.2) continue;
            b.set(tx + x, y, tz + z, (x + z) & 1 ? 'planks' : 'planks_dark');
            for (let j = 1; j < 4; j++) b.set(tx + x, y + j, tz + z, d > R - 0.8 && j === 1 ? 'fence_planks_dark' : null);
          }
      };
      deck(9, 8);
      deck(18, 7);
      // Wendeltreppe um den Stamm
      for (let i = 0; i < 34; i++) {
        const a = i * 0.42;
        for (const q of [4, 5]) {
          const [x, z] = [Math.round(tx + Math.cos(a) * q), Math.round(tz + Math.sin(a) * q)],
            y = 1 + Math.floor(i / 2);
          b.set(x, y, z, i % 2 ? 'planks' : 'slab_planks');
          for (let j = 1; j < 4; j++) b.set(x, y + j, z, null);
        }
      }
      // Zelte und Hütte
      house(b, -10, 1, 6, 3, 3, 4, { wall: 'planks', corner: 'redwood_log', roof: 'cloth_red' });
      house(b, 10, 1, -8, 3, 3, 3, { wall: 'cloth_white', corner: 'redwood_log', roof: 'cloth_white' });
      for (const [x, z, k] of [[-5, 10, 'crate'], [-6, 10, 'barrel'], [6, -4, 'crate'], [6, -5, 'crate'], [5, 9, 'table'], [4, 9, 'chair_w']]) b.set(x, 1, z, k);
      // Sockel des Fernrohrs vorn an der Kante
      const [fx, fz] = [Math.round(-Math.cos(lookAt) * 17), Math.round(-Math.sin(lookAt) * 17)];
      for (let z = -3; z <= 3; z++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, z) < 3.5) for (let y = 1; y < 6; y++) b.set(fx + x, y, fz + z, y === 1 ? 'stonebrick' : null);
      for (let y = 2; y < 4; y++) b.set(fx, y, fz, 'steel_dark');
      b.site.spots.scope = { ...b.world(fx + 0.5, 4.2, fz + 0.5), yaw: Math.atan2(-Math.cos(lookAt), -Math.sin(lookAt)) };
      for (const [x, y, z] of [[-7, 4, -3], [3, 4, 13], [fx + 4, 4, fz], [tx + 5, 12, tz + 5], [tx - 5, 21, tz - 4]]) {
        b.set(x, y, z, 'crystal_amber');
        for (let j = y - 1; j > 0 && b.get(x, j, z) === undefined; j--) b.set(x, j, z, 'fence_planks_dark');
        lamp(x, y, z, 20, [0.9, 1, 0.62]);
      }
    }),
  );

  // ---------------------------------------------------------------- Kelchgärten: Stille Wiese, hier ruht der Fluch
  {
    const a = cup.holeAt + 1.9,
      D = 6800;
    out.push(
      mark(A, 'meadow', 'Stille Wiese', [Math.round(A.x + Math.cos(a) * 210), -1 - D, Math.round(A.z + Math.sin(a) * 210)], { r: 62, high: 40, low: 96, calm: 74 }, (b, lamp) => {
        const R = 58;
        for (let z = -R; z <= R; z++)
          for (let x = -R; x <= R; x++) {
            const v = Math.hypot(x, z) / R;
            if (v >= 1) continue;
            // Riesenkelch, bis oben mit Erde gefüllt, leicht gewölbt
            const y0 = Math.round(Math.cos(v * 1.5) * 5 + (noise2(x / 14, z / 14, A.seed) - 0.5) * 3),
              low = -Math.round(4 + 30 * Math.sqrt(1 - v * v));
            const lip = v > 0.93;
            for (let y = lip ? 3 : y0; y >= low; y--) {
              if (y < y0 - 4 && y > low + 3) continue; // hohl: niemand sieht hinein
              b.set(x, y, z, lip || y < low + 2 ? 'cap_pink' : y === y0 ? 'cupmoss' : y > y0 - 4 ? 'cupmoss' : 'stem');
            }
            if (!lip) {
              const n = noise2(x / 9, z / 9, A.seed + 3),
                f = b.rnd(x, 1, z);
              if (f < 0.5) b.set(x, y0 + 1, z, n < 0.4 ? 'skychalice' : n < 0.52 ? 'lavender' : n < 0.62 ? 'daisy' : f < 0.2 ? 'lanternbloom' : 'skychalice');
            }
          }
        // Stiel, tief unten verjüngt
        for (let y = -34; y > -94; y--) {
          const q = 5 + 6 * ((y + 64) / 30) ** 2,
            n = Math.ceil(q);
          for (let z = -n; z <= n; z++) for (let x = -n; x <= n; x++) if (Math.hypot(x, z) < q && Math.hypot(x, z) > q - 2.2) b.set(x, y, z, 'stem');
        }
        tree(b, 0, 5, 0, 11, 6, 'cherry_log', 'leaves_cherry');
        // unter dem Baum liegt das Herz des Abgrunds
        const ly = Math.round(Math.cos((9 / R) * 1.5) * 5 + (noise2(9 / 14, 0, A.seed) - 0.5) * 3) + 1;
        b.set(9, ly, 0, 'marble');
        treasure(b, 9, ly + 1, 0, 'relic_heart');
        for (let i = 0; i < 8; i++) {
          const w = (i / 8) * TAU,
            [x, z] = [Math.round(Math.cos(w) * 34), Math.round(Math.sin(w) * 34)];
          for (let y = 1; y < 6; y++) b.set(x, y, z, 'stem');
          b.set(x, 6, z, 'crystal_pink');
          lamp(x, 6, z, 26, [1, 0.74, 0.88]);
        }
      }),
    );
  }

  // ---------------------------------------------------------------- Stilles Wasser: Forschungsstation auf dem Eis
  out.push(
    mark(A, 'station', 'Forschungsstation Stillwasser', onFloor(A, still, 190), { r: 40, high: 50, low: 8 }, (b, lamp) => {
      for (let z = -36; z <= 36; z++) for (let x = -36; x <= 36; x++) if (Math.hypot(x, z) < 36) { b.fill(x, 0, z, b.rnd(x >> 2, 0, z >> 2) < 0.35 ? 'snow' : 'ice'); for (let y = 1; y < 8; y++) b.set(x, y, z, null); }
      const COLD = [0.72, 0.9, 1];
      // drei Module auf Stelzen, verbunden durch Röhren
      const hall = (cx, cz, w, d) => {
        for (let z = -d; z <= d; z++)
          for (let x = -w; x <= w; x++) {
            const e = Math.abs(x) === w || Math.abs(z) === d;
            b.set(cx + x, 3, cz + z, 'steel_dark');
            b.set(cx + x, 8, cz + z, e ? 'steel_dark' : 'steel');
            if (Math.abs(x) < w && Math.abs(z) < d) b.set(cx + x, 9, cz + z, 'snow');
            for (let y = 4; y < 8; y++) b.set(cx + x, y, cz + z, !e ? null : (y === 5 || y === 6) && (x + z) % 3 && !(Math.abs(x) === w && Math.abs(z) === d) ? 'glass_cyan' : 'steel');
            if (Math.abs(x) === w - 1 && Math.abs(z) === d - 1) for (let y = 1; y < 3; y++) b.set(cx + x, y, cz + z, 'steel_dark');
          }
        b.set(cx, 7, cz, 'lightbox');
        lamp(cx, 6, cz, 18, COLD);
      };
      hall(0, 0, 8, 6);
      hall(-20, 6, 5, 5);
      hall(18, -8, 5, 6);
      const tube = (x0, z0, x1, z1) => {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
        for (let i = 0; i <= n; i++) {
          const [x, z] = [Math.round(x0 + ((x1 - x0) * i) / n), Math.round(z0 + ((z1 - z0) * i) / n)];
          for (let k = -2; k <= 2; k++) for (let y = 3; y < 8; y++) {
            const [X, Z] = Math.abs(x1 - x0) > Math.abs(z1 - z0) ? [x, z + k] : [x + k, z];
            b.set(X, y, Z, y === 3 ? 'steel_dark' : Math.abs(k) === 2 || y === 7 ? (i % 4 ? 'glass_smoke' : 'steel') : null);
          }
        }
      };
      tube(-15, 3, -8, 3);
      tube(8, -3, 13, -3);
      for (const [x, z] of [[-8, 3], [-15, 3], [8, -3], [13, -3]]) for (let k = -1; k <= 1; k++) for (let y = 4; y < 7; y++) b.set(x, y, z + k, null);
      // Eingang mit Rampe
      for (let k = -1; k <= 1; k++) for (let y = 4; y < 7; y++) b.set(k, y, 6, null);
      for (let j = 0; j < 4; j++) for (let k = -1; k <= 1; k++) b.set(k, 3 - j, 7 + j, 'steel');
      // Einrichtung: Pulte, Regale, Betten
      for (const [x, y, z, k] of [[-6, 4, -4, 'screen'], [-5, 4, -4, 'screen'], [-3, 4, -4, 'table'], [5, 4, -4, 'shelf_n'], [6, 4, -4, 'shelf_n'], [-7, 4, 4, 'crate'], [6, 4, 4, 'barrel'], [-23, 4, 9, 'crate'], [-22, 4, 9, 'mineral'], [21, 4, -12, 'treasure'], [16, 4, -12, 'shelf_n'], [20, 4, -4, 'table']]) b.set(x, y, z, k);
      treasure(b, 1, 4, -4, 'relic_eye');
      // Funkmast, Behälter, Schlittenspur aus Kisten
      for (let y = 1; y < 40; y++) for (const [x, z] of y < 26 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[0, 0]]) if (y < 26 || y < 40) b.set(4 + x, y, -20 + z, y % 6 === 0 ? 'steel' : 'fence_metal');
      for (let y = 6; y < 26; y += 6) for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) b.set(4 + x, y, -20 + z, 'fence_metal');
      b.set(4, 40, -20, 'crystal_red');
      lamp(4, 40, -20, 24, [1, 0.35, 0.3]);
      for (const [x, z] of [[-14, -14], [-10, -14], [-14, -19]]) b.box(x, 1, z, x + 2, 3, z + 3, 'container');
      for (const [x, z] of [[-26, -8], [24, 12], [10, 20], [-12, 22]]) for (let n = 0; n < 4; n++) spike(b, x, 1, z, 6 + n * 3, 2.2, n & 1 ? 'crystal_teal' : 'blueice', 1, n ? 0.4 : 0.1, n * 1.9);
      for (const [x, z] of [[3, 12], [-3, 12]]) { for (let y = 1; y < 4; y++) b.set(x, y, z, 'fence_metal'); b.set(x, 4, z, 'lightbox'); lamp(x, 4, z, 16, COLD); }
    }),
  );

  // ---------------------------------------------------------------- Glockengrund: Turm mit der Großen Glocke, mitten in der Stadt
  out.push(
    mark(A, 'belfry', 'Turm der Großen Glocke', onFloor(A, bell, 150), { r: 34, high: 112, low: 10 }, (b, lamp) => {
      for (let z = -32; z <= 32; z++)
        for (let x = -32; x <= 32; x++) {
          const d = Math.hypot(x, z);
          if (d > 32) continue;
          b.set(x, 0, z, d % 8 < 1 ? 'oldgold' : (x * 7 + z * 3) % 5 ? 'oldbrick' : 'oldbrick_dark');
          for (let y = 1; y < 12; y++) b.set(x, y, z, null);
          for (let y = -1; y > -6; y--) b.fill(x, y, z, 'oldbrick_dark');
        }
      // vier Pfeiler, die sich nach oben neigen
      for (let y = 1; y <= 74; y++) {
        const o = 17 - y * 0.07,
          q = y < 6 ? 4 : 3;
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]])
          for (let z = -q; z <= q; z++) for (let x = -q; x <= q; x++) if (Math.abs(x) + Math.abs(z) < q * 1.7) b.set(Math.round(sx * o) + x, y, Math.round(sz * o) + z, y % 12 === 0 ? 'oldgold' : y % 12 === 6 && Math.abs(x) === q ? 'crystal_amber' : 'oldbrick');
        // Bögen zwischen den Pfeilern
        for (const lift of [26, 66])
          if (y > lift - 12 && y <= lift + 3)
            for (let i = -Math.round(o); i <= o; i++) if (y > lift - 12 * (Math.abs(i) / o) ** 2.4) for (const [x, z] of [[i, o], [i, -o], [o, i], [-o, i]]) b.set(Math.round(x), y, Math.round(z), y === lift + 3 ? 'oldbrick_dark' : 'oldbrick');
      }
      // Decke mit Kuppel und Spitze
      for (let z = -16; z <= 16; z++) for (let x = -16; x <= 16; x++) for (let y = 75; y < 98; y++) { const d = Math.hypot(x, (y - 75) * 0.8, z); if (y < 77 ? Math.max(Math.abs(x), Math.abs(z)) < 16 : d < 14 && d > 12) b.set(x, y, z, y < 77 ? 'oldbrick_dark' : (x + z + y) % 6 ? 'oldbrick' : 'oldgold'); }
      spike(b, 0, 92, 0, 18, 2.2, 'oldgold');
      for (let i = 0; i < 12; i++) {
        const w = (i / 12) * TAU,
          [x, z] = [Math.round(Math.cos(w) * 27), Math.round(Math.sin(w) * 27)];
        column(b, x, 1, z, 6 + (i % 3) * 2, i % 4 !== 1);
        if (i % 3 === 0) b.set(Math.round(x * 0.85), 1, Math.round(z * 0.85), 'crystal_amber'), lamp(x * 0.85, 1, z * 0.85, 22, [1, 0.76, 0.34]);
      }
      for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) b.set(x, 1, z, 'oldgold');
      b.set(0, 2, 0, 'marble');
      treasure(b, 0, 3, 0, 'relic_feather');
      for (const y of [18, 40, 62]) lamp(0, y, 0, 40, [1, 0.8, 0.4]);
      b.site.spots.bell = b.world(0.5, 74.5, 0.5);
    }),
  );
  return out;
}
