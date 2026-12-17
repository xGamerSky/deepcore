/**
 * Tag-/Nacht-Zyklus wie in Minecraft: ein voller Tag dauert 20 Minuten Spielzeit.
 * Die Uhrzeit liegt im Weltzustand (meta.dayTime, Sekunden seit Sonnenaufgang) und wird
 * vom Host regelmäßig an alle Mitspieler verteilt, damit überall dieselbe Tageszeit herrscht.
 *
 * Phase p (0..1):  0 = Sonnenaufgang (6:00) · 0.25 = Mittag · 0.5 = Sonnenuntergang (18:00) · 0.75 = Mitternacht
 * Durch den Versatz beim Tageslicht ist der Tag etwas länger als die Nacht.
 */
import { clamp } from './util.js';

export const DAY_LEN = 1200;
/** Neue Welten starten am Vormittag */
export const DAY_START = 150;

function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function dayInfo(dayTime) {
  const t = (((dayTime ?? DAY_START) % DAY_LEN) + DAY_LEN) % DAY_LEN;
  const p = t / DAY_LEN;
  const angle = p * Math.PI * 2;
  const elev = Math.sin(angle);
  // 0 = tiefe Nacht, 1 = voller Tag
  const light = smooth(-0.16, 0.22, elev);
  // Abend-/Morgenrot: stark, wenn die Sonne am Horizont steht
  const dusk = Math.exp(-(((elev + 0.02) / 0.16) ** 2));
  const hours = (p * 24 + 6) % 24;
  const hh = Math.floor(hours),
    mm = Math.floor((hours - hh) * 60);
  return {
    t,
    p,
    angle,
    elev,
    light,
    dusk,
    night: light < 0.25,
    hours,
    clock: `${String(hh).padStart(2, '0')}:${String(mm - (mm % 10)).padStart(2, '0')}`,
    icon: light > 0.6 ? '☀' : dusk > 0.35 ? (p > 0.25 && p < 0.75 ? '🌇' : '🌅') : '🌙',
  };
}
