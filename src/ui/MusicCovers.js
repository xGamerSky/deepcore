/** Cover der EPs (Vektorbilder 300 × 300) und Texte für den Musikplayer – Entwurf C, vom Nutzer gewählt */

const grad = (id, stops, dir = 'x2="0" y2="1"') => `<linearGradient id="${id}" ${dir}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const dots = (list, c) => `<g fill="${c}">${list.map(([x, y, s, o]) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" opacity="${o ?? 1}"/>`).join('')}</g>`;

/** Zahnrad als Pfad */
function gear(cx, cy, r, n, hole) {
  let d = '';
  for (let k = 0; k < n; k++) {
    const a = (k / n) * 2 * Math.PI,
      w = Math.PI / n;
    for (const [da, q] of [[-0.62, 0.8], [-0.4, 1], [0.4, 1], [0.62, 0.8]]) d += `${d ? 'L' : 'M'}${(cx + Math.cos(a + da * w) * r * q).toFixed(1)} ${(cy + Math.sin(a + da * w) * r * q).toFixed(1)}`;
  }
  return `<path fill-rule="evenodd" d="${d}ZM${cx - hole} ${cy}a${hole} ${hole} 0 1 0 ${hole * 2} 0a${hole} ${hole} 0 1 0 ${-hole * 2} 0Z"/>`;
}

/** Blütenblätter: [x, y, Größe, Drehung] */
const petals = (list, c) => `<g fill="${c}">${list.map(([x, y, s, r]) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0C5 -7 12 -6 14 0 12 6 5 7 0 0Z"/>`).join('')}</g>`;

const ART = [
  // Echoes Beneath: Kristall in der Höhle
  `<defs>${grad('b', [[0, '#27334a'], [1, '#101827']])}${grad('k', [[0, '#8bfff3'], [0.5, '#24bcb4'], [1, '#174b70']], 'x2="1" y2="1"')}<radialGradient id="g"><stop offset="0" stop-color="#2fdccf" stop-opacity=".45"/><stop offset="1" stop-color="#2fdccf" stop-opacity="0"/></radialGradient></defs>
  <rect width="300" height="300" fill="url(#b)"/><circle cx="152" cy="178" r="118" fill="url(#g)"/>
  <path d="M0 0H300L265 80 224 112 195 58 155 115 110 52 73 111 34 82Z" fill="#39465b"/><path d="M110 52L155 115 128 70ZM195 58L224 112 204 60ZM34 82L73 111 52 70Z" fill="#4d5c74"/>
  <path d="M0 300V185L44 141 75 174 109 118 139 174 171 130 210 180 246 140 300 193V300Z" fill="#1c2a3c"/><path d="M38 300L82 155 112 210 128 300Z" fill="#243f53"/><path d="M82 155L112 210 128 300 96 260Z" fill="#2f5168"/>
  <path d="M119 300L152 112 185 190 207 300Z" fill="#266b73"/><path d="M153 110L174 165 150 252 130 166Z" fill="url(#k)"/><path d="M153 110L174 165 150 147 130 166Z" fill="#c1fff8" opacity=".85"/><path d="M150 147L174 165 150 252Z" fill="#0f4a66" opacity=".35"/>
  <path d="M202 300L232 162 253 213 277 300Z" fill="#283a50"/><path d="M232 162L253 213 277 300 244 250Z" fill="#35495f"/><path d="M60 300L82 219 99 250 112 300Z" fill="#354358"/>
  <path d="M0 265L70 246 123 263 185 241 300 272V300H0Z" fill="#111a28"/>${dots([[39, 188, 5], [239, 115, 4], [211, 226, 5], [96, 132, 3, 0.7], [188, 92, 3, 0.6], [62, 226, 3, 0.8]], '#2fdccf')}`,
  // Iron & Industry: Schmelze in der Werkhalle
  `<defs>${grad('b', [[0, '#3a2f2b'], [1, '#15130f']])}${grad('m', [[0, '#fff0b8'], [0.4, '#ffb347'], [1, '#e2601f']])}<radialGradient id="g"><stop offset="0" stop-color="#ff9a3c" stop-opacity=".6"/><stop offset="1" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient></defs>
  <rect width="300" height="300" fill="url(#b)"/><path d="M0 0H300V34L250 60 200 34 150 60 100 34 50 60 0 34Z" fill="#4a3f3a"/><path d="M0 34L50 60 50 72 0 46ZM50 60L100 34V46L50 72ZM100 34L150 60V72L100 46ZM150 60L200 34V46L150 72ZM200 34L250 60V72L200 46ZM250 60L300 34V46L250 72Z" fill="#2a2421"/>
  <circle cx="150" cy="205" r="125" fill="url(#g)"/><g fill="#5d6268">${gear(62, 128, 46, 12, 15)}</g><g fill="#747a80">${gear(247, 118, 34, 10, 11)}</g>
  <path d="M16 300V196H64V300ZM236 300V176H288V300Z" fill="#373c42"/><path d="M16 196H64V206H16ZM236 176H288V186H236Z" fill="#565d65"/>
  <path d="M104 84H196L184 134H116Z" fill="#4b5158"/><path d="M104 84H196L193 96H107Z" fill="#6d757d"/><path d="M140 134H160V240H140Z" fill="url(#m)"/><path d="M146 134H151V240H146Z" fill="#fff6d6" opacity=".8"/>
  <path d="M84 232H216L202 282H98Z" fill="#3b4046"/><path d="M84 232H216L213 244H87Z" fill="url(#m)"/><path d="M0 282H300V300H0Z" fill="#0f0d0b"/><path d="M26 220H54V228H26ZM26 238H54V246H26ZM248 202H276V210H248ZM248 220H276V228H248Z" fill="#ffb347" opacity=".75"/>${dots([[122, 214, 5], [176, 200, 4], [188, 222, 3], [110, 196, 3, 0.8], [168, 168, 3, 0.7], [128, 172, 3, 0.7], [205, 186, 3, 0.5]], '#ffd98a')}`,
  // Beyond the Mountains: Schneegipfel im Morgenlicht
  `<defs>${grad('b', [[0, '#2b4a78'], [0.55, '#7f9cc0'], [0.8, '#f3c79a']])}</defs><rect width="300" height="300" fill="url(#b)"/><circle cx="214" cy="132" r="26" fill="#fff0cf"/><circle cx="214" cy="132" r="44" fill="#ffe3b0" opacity=".3"/>
  <path d="M0 208L48 140 84 178 130 112 176 176 226 128 300 204V300H0Z" fill="#6f87a8"/><path d="M130 112L176 176 226 128 300 204V230H120Z" fill="#8299b6" opacity=".6"/>
  <path d="M10 300L122 62 226 300Z" fill="#46597a"/><path d="M122 62L226 300H140L128 180Z" fill="#33435f"/><path d="M122 62L158 144 142 134 130 156 118 130 100 150 86 138Z" fill="#f4f7fb"/><path d="M122 62L158 144 142 134 130 156Z" fill="#c9d6e6"/>
  <path d="M160 300L232 150 300 262V300Z" fill="#3b4d6b"/><path d="M232 150L300 262V300H246Z" fill="#2b3a54"/><path d="M232 150L258 192 244 188 234 204 222 184 210 196Z" fill="#edf2f8"/>
  <path d="M0 262L60 236 130 258 196 240 300 268V300H0Z" fill="#22382f"/><g fill="#1a2c26"><path d="M30 270L42 228 54 270ZM52 276L62 240 72 276ZM250 278L262 236 274 278ZM228 282L237 252 246 282Z"/></g><path d="M150 300L160 276 152 262 168 250 172 252 160 264 170 278 172 300Z" fill="#c9a877"/>
  <path d="M60 84L70 90 80 84 70 95ZM84 104L91 108 98 104 91 112Z" fill="#1f3150"/>`,
  // Tales of the Frontier: Hütte mit warmem Licht
  `<defs>${grad('b', [[0, '#14233a'], [0.7, '#35506a'], [1, '#53695c']])}<radialGradient id="g"><stop offset="0" stop-color="#ffc56b" stop-opacity=".65"/><stop offset="1" stop-color="#ffc56b" stop-opacity="0"/></radialGradient></defs><rect width="300" height="300" fill="url(#b)"/>
  <path d="M236 38a26 26 0 1 0 20 42a30 30 0 0 1 -20 -42Z" fill="#f3ead0"/>${dots([[40, 40, 3], [88, 70, 2], [132, 32, 3, 0.8], [178, 64, 2], [30, 96, 2], [196, 28, 2, 0.8], [272, 112, 2], [66, 24, 2, 0.7]], '#f3ead0')}
  <path d="M0 200L56 142 110 190 170 138 232 186 300 150V300H0Z" fill="#2c4a42"/><path d="M0 236L80 202 170 232 300 206V300H0Z" fill="#35563f"/><circle cx="150" cy="222" r="104" fill="url(#g)"/>
  <path d="M98 188H202V262H98Z" fill="#7a5636"/><path d="M98 202H202V206H98ZM98 220H202V224H98ZM98 238H202V242H98Z" fill="#5d3f27"/><path d="M80 194L150 128 220 194 208 200 150 146 92 200Z" fill="#a8623c"/><path d="M150 146L202 194H98Z" fill="#8a6540"/><path d="M176 138H192V172L176 156Z" fill="#6a6f78"/>
  <path d="M138 214H164V262H138Z" fill="#3e2918"/><path d="M108 212H130V234H108ZM172 212H194V234H172Z" fill="#ffd07a"/><path d="M118 212H120V234H118ZM182 212H184V234H182ZM108 222H130V224H108ZM172 222H194V224H172Z" fill="#7a5636"/><circle cx="150" cy="176" r="7" fill="#ffd07a"/>
  <path d="M184 126q8 -12 0 -22t4 -24" stroke="#c7d2dc" stroke-width="5" fill="none" opacity=".35" stroke-linecap="round"/><path d="M0 268L90 254 150 262 220 252 300 266V300H0Z" fill="#24402f"/><path d="M140 262H162L186 300H122Z" fill="#b08a5a"/><g fill="#1b3328"><path d="M22 270L40 196 58 270ZM246 268L264 188 282 268Z"/></g><path d="M70 258H74V230H92V234H78V240H88V252H78" fill="#3e2918"/><rect x="79" y="240" width="8" height="11" fill="#ffd07a"/>`,
  // Deepcore Protocol: Neonraster unter fremder Sonne
  `<defs>${grad('b', [[0, '#120d2c'], [0.6, '#3a1f66'], [1, '#7a2f7e']])}${grad('s', [[0, '#ffd66b'], [0.5, '#ff8f5a'], [1, '#e8468f']])}${grad('f', [[0, '#1a1140'], [1, '#0a0820']])}</defs><rect width="300" height="300" fill="url(#b)"/>${dots([[30, 30, 2], [74, 58, 3, 0.8], [252, 36, 3], [212, 22, 2], [120, 20, 2, 0.7], [274, 90, 2], [20, 104, 2]], '#d9ccff')}
  <circle cx="150" cy="128" r="76" fill="url(#s)"/><g fill="#4a2570"><rect x="70" y="128" width="160" height="4"/><rect x="70" y="142" width="160" height="6"/><rect x="70" y="158" width="160" height="8"/><rect x="70" y="176" width="160" height="10"/></g>
  <path d="M0 200L46 146 74 176 112 122 150 188 186 136 222 180 256 150 300 200Z" fill="#251650"/><path d="M0 200L46 146 74 176 112 122 150 188 186 136 222 180 256 150 300 200" fill="none" stroke="#2fdccf" stroke-width="3" stroke-linejoin="round"/><path d="M112 122L104 160 122 178 112 200M186 136L180 170 196 200M46 146L42 176 52 200" fill="none" stroke="#2fdccf" stroke-width="1.5" opacity=".6"/>
  <rect y="200" width="300" height="100" fill="url(#f)"/><g stroke="#2fdccf" stroke-width="1.6" opacity=".85">${[-330, -230, -150, -90, -42, 0, 42, 90, 150, 230, 330].map((x) => `<path d="M${150 + x * 0.32} 200L${150 + x * 1.35} 300"/>`).join('')}${[200, 206, 215, 228, 246, 270].map((y) => `<path d="M0 ${y}H300"/>`).join('')}</g><path d="M0 199H300V202H0Z" fill="#9bfff5"/>`,
  // Fallen Blossoms: Kirschzweig vor dem Mond
  `<defs>${grad('b', [[0, '#151a33'], [0.6, '#3a2a4a'], [1, '#6b3a4c']])}<radialGradient id="g"><stop offset=".55" stop-color="#ffe9dc" stop-opacity=".4"/><stop offset="1" stop-color="#ffe9dc" stop-opacity="0"/></radialGradient></defs><rect width="300" height="300" fill="url(#b)"/>
  <circle cx="168" cy="128" r="112" fill="url(#g)"/><circle cx="168" cy="128" r="66" fill="#f6e6d6"/><path d="M130 104l16 -8 18 6 -6 14 -20 4ZM176 142l20 -6 12 12 -14 12 -18 -6ZM150 160l12 -4 8 8 -10 8Z" fill="#e2cdbf"/>
  <path d="M0 226L52 196 96 220 150 188 204 222 252 198 300 224V300H0Z" fill="#2c2440"/><path d="M0 256L70 232 140 256 216 234 300 258V300H0Z" fill="#1c1830"/>
  <path d="M300 40L252 62 214 66 176 92 136 98 104 122 100 118 132 90 172 82 206 56 250 50 300 22Z" fill="#241a24"/><path d="M214 66L196 104 172 122 170 118 190 98 204 62ZM252 60L240 96 222 112 220 108 234 90 244 56Z" fill="#241a24"/>
  <g fill="#f2a3b5"><circle cx="104" cy="118" r="11"/><circle cx="122" cy="104" r="9"/><circle cx="146" cy="92" r="12"/><circle cx="172" cy="118" r="11"/><circle cx="190" cy="92" r="10"/><circle cx="208" cy="62" r="13"/><circle cx="222" cy="108" r="11"/><circle cx="240" cy="78" r="12"/><circle cx="262" cy="50" r="13"/><circle cx="286" cy="38" r="12"/></g>
  <g fill="#ffd0d8"><circle cx="101" cy="115" r="5"/><circle cx="143" cy="88" r="6"/><circle cx="169" cy="115" r="5"/><circle cx="205" cy="58" r="6"/><circle cx="219" cy="105" r="5"/><circle cx="237" cy="74" r="6"/><circle cx="259" cy="46" r="6"/></g>${petals([[84, 158, 1, 30], [126, 178, 0.8, 110], [58, 206, 1, 70], [152, 214, 0.9, 20], [196, 186, 0.8, 140], [104, 244, 1, 50], [36, 150, 0.7, 160], [228, 230, 0.9, 80], [170, 262, 1.1, 10], [250, 164, 0.7, 40]], '#f7b6c4')}`,
  // Hearth & Hollow: Laterne am Weg, dahinter die Burg im Abendrot
  `<defs>${grad('b', [[0, '#2a2350'], [0.5, '#a24a4c'], [0.78, '#f2a65a']])}<radialGradient id="g"><stop offset="0" stop-color="#ffd98a" stop-opacity=".85"/><stop offset=".35" stop-color="#ffb347" stop-opacity=".35"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs><rect width="300" height="300" fill="url(#b)"/>${dots([[28, 30, 2], [86, 22, 3, 0.8], [146, 40, 2], [208, 20, 2, 0.8], [262, 48, 3, 0.7], [60, 66, 2, 0.6]], '#ffe9c9')}
  <circle cx="196" cy="176" r="30" fill="#ffe2a8"/><path d="M0 214L44 176 92 202 138 168 188 206 246 172 300 204V300H0Z" fill="#6b3b58"/>
  <path d="M160 206V150H168V142H176V150H184V142H192V150H200V120H208V112H216V120H224V112H232V120H240V150H248V142H256V150H264V206Z" fill="#3a2548"/><path d="M200 112L220 84 240 112ZM219 84V66H221V84Z" fill="#53305c"/><path d="M221 66H236L230 71 236 76H221Z" fill="#2fdccf"/><path d="M206 206V186a10 10 0 0 1 20 0V206ZM172 164H178V176H172ZM248 164H254V176H248ZM214 130H226V144H214Z" fill="#ffc56b"/>
  <path d="M0 236L70 212 150 226 230 208 300 226V300H0Z" fill="#2f3f34"/><path d="M212 212H222C214 226 170 234 182 250 192 264 176 284 168 300H92C112 276 158 262 150 246 144 230 200 226 212 212Z" fill="#c79a63"/><path d="M0 266L60 252 104 268 92 300H0ZM300 250L236 260 196 300H300Z" fill="#22302a"/>
  <circle cx="74" cy="150" r="78" fill="url(#g)"/><path d="M68 118H80V292H68ZM40 118H80V128H40Z" fill="#4a3018"/><path d="M50 128H54V138H50Z" fill="#20242b"/><path d="M38 138H66L70 148H34Z" fill="#2a3038"/><path d="M37 148H67V182H37Z" fill="#ffd98a"/><path d="M44 154H60V176H44Z" fill="#fff6d6"/><path d="M35 182H69V190H35ZM35 148H39V182H35ZM65 148H69V182H65ZM51 148H53V182H51Z" fill="#2a3038"/>
  <g fill="#1a2620"><path d="M262 292L276 226 290 292ZM240 296L250 250 260 296Z"/></g>${dots([[104, 128, 3, 0.8], [96, 190, 3, 0.6], [18, 110, 3, 0.6], [118, 170, 2, 0.8], [22, 206, 3, 0.7]], '#ffd98a')}`,
];

const uri = (body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">${body}</svg>`)}`;
export const COVERS = ART.map(uri);

/** Sammlung und Favoriten */
export const COVER_ALL = uri(`<defs>${grad('b', [[0, '#1d2a3d'], [1, '#0f1622']])}</defs><rect width="300" height="300" fill="url(#b)"/><path d="M0 214L60 150 104 196 150 118 198 190 244 146 300 210V300H0Z" fill="#26364c"/><path d="M80 84L150 44 220 84V170L150 210 80 170Z" fill="#17555a"/><path d="M80 84L150 124 220 84 150 44Z" fill="#7ff5ec"/><path d="M150 124L220 84V170L150 210Z" fill="#1fa39c"/><path d="M80 84L150 124V210L80 170Z" fill="#2fdccf"/><path d="M118 130L134 139V176L118 167ZM166 139L182 130V167L166 176Z" fill="#0f1622"/><path d="M0 250L90 230 200 254 300 236V300H0Z" fill="#111a28"/>`);
export const COVER_FAV = uri(`<defs>${grad('b', [[0, '#3a2230'], [1, '#17111b']])}${grad('h', [[0, '#ff9d8f'], [1, '#d8453c']])}</defs><rect width="300" height="300" fill="url(#b)"/><path d="M150 232L70 154V106L104 78 150 106 196 78 230 106V154Z" fill="url(#h)"/><path d="M104 78L150 106 110 112 88 146 70 154V106Z" fill="#ffc3b8" opacity=".75"/><path d="M150 232L230 154V106L212 140Z" fill="#8f231f" opacity=".5"/>${dots([[52, 62, 5], [240, 60, 4], [222, 206, 5], [70, 214, 4]], '#ff9d8f')}`);

export const EP_TEXT = [
  'Ein Klang aus der Tiefe. Verlorene Tunnel, uralte Kristalle und das Echo einer Welt, die noch niemand vollständig erforscht hat.',
  'Der Takt der Maschinen. Hämmer, Dampf und glühendes Metall treiben die Förderung voran, Tag und Nacht.',
  'Der weite Blick über den Gipfel. Hörner und Streicher begleiten jeden Aufbruch in unbekanntes Land.',
  'Geschichten am Feuer. Laute, Fiedel und Flöte erzählen vom Leben an der Grenze und vom Heimkommen.',
  'Signale aus der Zukunft. Neonlicht, Bohrkerne und ferne Planeten jenseits aller bekannten Karten.',
  'Sechs Arten von Abschied. Bambusflöte, Koto und Kniegeige erzählen von Opfer, Einsamkeit, Trauer, Sehnsucht, Verzweiflung und Loslassen.',
  'Laternen, Landstraßen und verschlossene Tore. Flöte, Horn und Trommeln ziehen mit euch durch das Abenteuer.',
];
