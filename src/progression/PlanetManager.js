/**
 * Planeten (langfristige Progression).
 * In dieser Version ist nur Terra spielbar; die übrigen Planeten sind bereits
 * als Daten angelegt, damit Welt-Speicherstände sie später freischalten können.
 */
export const PLANETS = [
  { key: 'terra', name: 'Terra', desc: 'Ausgangsplanet – normale Metalle, erste Technologien.', color: '#5fa84a', requirement: null },
  { key: 'ignis', name: 'Ignis', desc: 'Vulkanischer Planet – extreme Hitze, seltene Metalle.', color: '#ff6b35', requirement: 'Raumfahrt-Forschung + 50 Energiekerne' },
  { key: 'glacius', name: 'Glacius', desc: 'Eisplanet – Kristalle und gefrorene Mineralien.', color: '#8fd6ff', requirement: 'Ignis erschlossen' },
  { key: 'nexaris', name: 'Nexaris', desc: 'Außerirdische Welt – seltene Kristalle, fortgeschrittene Technologien.', color: '#b388ff', requirement: 'Glacius erschlossen' },
];

export const planetByKey = (k) => PLANETS.find((p) => p.key === k) || PLANETS[0];
