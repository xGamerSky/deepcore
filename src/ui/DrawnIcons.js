/** Von Hand gezeichnete Icons für Dinge der Tiefe (128 × 128, passend zu den gemalten aus icons.webp) */
const cache = new Map();
const INK = '#1a1622';

const DRAW = {
  echo(c) {
    // Trichter auf einem Griff, davor Schallwellen
    c.lineWidth = 7;
    c.fillStyle = '#7a4b2b';
    path(c, [[34, 78], [50, 90], [34, 120], [16, 110]]);
    c.fillStyle = '#4b5a6b';
    path(c, [[30, 60], [66, 90], [56, 102], [20, 76]]);
    c.fillStyle = '#e8b94a';
    path(c, [[40, 48], [80, 82], [94, 60], [62, 26]]);
    c.fillStyle = '#22d3bf';
    c.beginPath();
    c.ellipse(78, 43, 11, 25, 0.75 + Math.PI / 2, 0, 7);
    c.fill();
    c.stroke();
    c.strokeStyle = '#6ff5e2';
    for (const [r, a] of [[24, 1], [38, 0.75], [52, 0.5]]) {
      c.globalAlpha = a;
      c.lineWidth = 6;
      c.beginPath();
      c.arc(74, 47, r, -1.45, -0.1);
      c.stroke();
    }
    c.globalAlpha = 1;
  },
  balloon(c) {
    // Postballon: gestreifte Hülle, darunter ein Korb mit Paket
    c.lineWidth = 6;
    c.fillStyle = '#e0503a';
    const hull = () => {
      c.beginPath();
      c.moveTo(48, 82);
      c.bezierCurveTo(6, 58, 16, 8, 64, 8);
      c.bezierCurveTo(112, 8, 122, 58, 80, 82);
      c.closePath();
    };
    hull();
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = '#fff1dc';
    for (const x of [30, 78]) c.fillRect(x, 0, 18, 90);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    c.beginPath();
    c.ellipse(44, 34, 10, 18, 0.5, 0, 7);
    c.fill();
    c.restore();
    hull();
    c.stroke();
    c.lineWidth = 4;
    for (const [a, b] of [[50, 48], [78, 80]]) {
      c.beginPath();
      c.moveTo(a, 82);
      c.lineTo(b, 98);
      c.stroke();
    }
    c.lineWidth = 6;
    c.fillStyle = '#a0703c';
    path(c, [[44, 98], [84, 98], [79, 122], [49, 122]]);
    c.fillStyle = '#22d3bf';
    path(c, [[54, 90], [74, 90], [74, 98], [54, 98]]);
  },
  deepkey(c) {
    c.lineWidth = 7;
    c.fillStyle = '#e2b84a';
    c.beginPath();
    c.arc(42, 42, 27, 0, 7);
    c.fill();
    c.stroke();
    c.fillStyle = '#22d3bf';
    path(c, [[42, 26], [57, 42], [42, 58], [27, 42]]);
    c.fillStyle = '#e2b84a';
    path(c, [[57, 66], [67, 56], [116, 105], [106, 115]]);
    path(c, [[92, 101], [82, 111], [92, 121], [102, 111]]);
    path(c, [[76, 85], [66, 95], [74, 103], [84, 93]]);
    c.strokeStyle = '#fff0b8';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(42, 42, 20, 3.4, 4.7);
    c.stroke();
  },
  treasuremap(c) {
    c.lineWidth = 7;
    c.fillStyle = '#e6cf98';
    path(c, [[14, 30], [46, 18], [82, 32], [114, 20], [114, 98], [82, 110], [46, 96], [14, 108]]);
    c.fillStyle = '#cdb176';
    path(c, [[46, 18], [82, 32], [82, 110], [46, 96]], 0);
    c.strokeStyle = '#7a5a30';
    c.lineWidth = 5;
    c.setLineDash([9, 8]);
    c.beginPath();
    c.moveTo(26, 90);
    c.quadraticCurveTo(38, 50, 62, 66);
    c.quadraticCurveTo(80, 78, 90, 58);
    c.stroke();
    c.setLineDash([]);
    c.strokeStyle = '#d1382e';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(84, 38);
    c.lineTo(102, 56);
    c.moveTo(102, 38);
    c.lineTo(84, 56);
    c.stroke();
  },
  mineral(c) {
    c.lineWidth = 6;
    c.fillStyle = '#5b5560';
    path(c, [[14, 100], [30, 84], [98, 84], [116, 102], [92, 118], [32, 118]]);
    const gem = (p, a, b) => {
      c.fillStyle = a;
      path(c, p);
      c.fillStyle = b;
      path(c, [p[0], p[1], [(p[1][0] + p[2][0]) / 2, p[1][1]], [(p[0][0] + p[p.length - 1][0]) / 2, p[0][1]]], 0);
    };
    gem([[24, 92], [18, 58], [30, 44], [42, 56], [48, 94]], '#9a6cf0', '#c9a4ff');
    gem([[80, 94], [86, 62], [100, 48], [110, 62], [104, 94]], '#22b8c8', '#8ff0ee');
    gem([[44, 98], [42, 34], [63, 10], [84, 34], [84, 98]], '#22d3bf', '#a8fff0');
  },
};
function path(c, pts, stroke = 1) {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
  c.closePath();
  c.fill();
  if (stroke) {
    c.strokeStyle = INK;
    c.stroke();
  }
}

export function drawnIcon(name) {
  if (cache.has(name)) return cache.get(name);
  if (!DRAW[name]) return null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d');
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = INK;
  DRAW[name](c);
  const url = cv.toDataURL();
  cache.set(name, url);
  return url;
}
/** Fische der Tiefe: gemalte Fische in anderen Farben */
export const TINTED = { cavefish: ['icefish', 'sepia(.55) hue-rotate(-38deg) saturate(1.5) brightness(1.08)'], lanternfish: ['glowfish', 'hue-rotate(-125deg) saturate(1.3)'], crystalfish: ['glowfish', 'hue-rotate(75deg) saturate(1.15) brightness(1.3)'] };
