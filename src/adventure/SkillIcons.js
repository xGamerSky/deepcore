/** Symbole der Fähigkeiten (24 × 24, eine Farbe). Schlüssel: Waffe + s (Spezial), k (zweite Fähigkeit), u (Meisterschlag) */
const turn = (d, list, at = '12 12') => list.map((a) => `<path d="${d}" transform="rotate(${a} ${at})"/>`).join('');
const line = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ARROW = 'M12 1.5l3 5h-2v9l1.6 2.4h-1.8L12 16.600l-.8 1.300H9.400L11 15.500v-9H9z',
  KNIFE = 'M12 1.500l2 4.500v7h1.800v1.800H13V19h-2v-4.200H8.200V13H10V6z';

const ART = {
  sword_s: turn('M12 1.500a10.500 10.500 0 0 1 10 7.200c-3-3-6.500-4-10.400-2.700z', [0, 120, 240]) + '<circle cx="12" cy="12" r="2.200"/>',
  sword_k: '<path d="M8 1.500c13 3 13 18 0 21 5.500-6.500 5.500-14.500 0-21z"/><path d="M3 6c7 2.200 7 9.800 0 12 2.800-3.800 2.800-8.200 0-12z" opacity=".6"/>',
  sword_u: line('M3 4.500h18M5 8.500h14M7.500 12.500h9.500M9.500 16.500h5.500M11.500 20.500h2', 2.400),
  heavy_s: '<path d="M8 1.500h8v6h-2.600v5h-2.800v-5H8z"/>' + line('M12 14.500l-4 2 1 2-5 3.500M12 14.500l4 2-1 2 5 3.500M12 14.500v7.500', 1.900),
  heavy_k: '<path d="M10 2.500l7 2.500v6.500c0 4.500-3 7.700-7 9.500-4-1.800-7-5-7-9.500V5z"/>' + line('M19.500 7.500c1.800 2.500 1.800 6.500 0 9', 1.900),
  heavy_u: '<path d="M11 2.500a9.700 9.700 0 0 0-1.500 19l2-5-3-3 3.500-4.500-2.500-2.500z"/><path d="M14 2.700a9.700 9.700 0 0 1-.8 19l1.600-5.500-3-3 3.700-4.700-2.500-2.300z" opacity=".75"/>',
  dagger_s: line('M12 5l7 7-7 7', 2.800) + line('M4.500 5l7 7-7 7', 2.200).replace('<path', '<path opacity=".55"'),
  dagger_k: turn(KNIFE, [-38, 0, 38], '12 22'),
  dagger_u: turn(KNIFE, [45, -45], '12 11') + line('M12 18.500v4M10 20.500h4', 1.500),
  bow_s: turn(ARROW, [-30, 0, 30], '12 23'),
  bow_k: turn(ARROW, [180]).replace('/>', ' opacity="1"/>') + `<g transform="translate(-7 -3) rotate(180 12 12)" opacity=".65"><path d="${ARROW}"/></g><g transform="translate(7 -3) rotate(180 12 12)" opacity=".65"><path d="${ARROW}"/></g>`,
  bow_u: turn(ARROW, [-52, -26, 0, 26, 52], '12 21'),
  staff_s: '<path d="M10 7h4v3h3v4h-3v3h-4v-3H7v-4h3z"/>' + line('M12 1.800a10.200 10.200 0 0 1 10.200 10.200M12 22.200A10.200 10.200 0 0 1 1.800 12', 1.900),
  staff_k: '<path d="M12.500 1.500c.8 4 5.800 6 5.800 12a6.300 6.300 0 0 1-12.600 0c0-2.600 1.300-4.300 2.600-5.700.2 1.700.9 2.700 1.900 3.200-.4-3.600.4-7 2.300-9.500zM12 21a3 3 0 0 0 3-3c0-1.800-1.500-2.600-2.600-4.500-1.600 1.500-3.300 2.700-3.300 4.500A3 3 0 0 0 12 21z" fill-rule="evenodd"/>',
  staff_u: '<circle cx="8.500" cy="15.500" r="6"/>' + line('M13.500 8.500L21 1.500M16 13l5.500-5M9.500 6.500L14 2', 2.200),
  dodge: line('M2.500 7h8M1.500 12h7M2.500 17h8', 2.100).replace('<path', '<path opacity=".6"') + line('M13 4.500l7.500 7.500-7.500 7.500', 3),
  potion: '<path d="M9 1.500h6v2.200h-1v4.500l5.300 9.300c1.300 2.300-.2 5-2.800 5h-9c-2.600 0-4.100-2.700-2.800-5L10 8.200V3.700H9z" opacity=".45"/><path d="M8 14h8l2 3.700c.9 1.600-.1 3.400-1.800 3.400H7.800c-1.700 0-2.700-1.800-1.800-3.400z"/>',
};
export const skillIcon = (key) => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ART[key]}</svg>`;
export const SKILL_ICONS = Object.keys(ART);
