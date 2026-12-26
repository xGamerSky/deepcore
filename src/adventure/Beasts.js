/**
 * Tiere des Abenteuermodus. Aussehen, Biome und Herdengröße kommen aus world/Animals.js (sp: Art dort), Gemüt und Kampfwerte
 * von hier. Sie stehen in Rules.MOBS neben den Monstern, der Host rechnet beide.
 *
 * temper  calm:    friedlich – läuft weg und wehrt sich erst, wenn es schwer verletzt oder in die Enge getrieben ist
 *         neutral: ausgeglichen – lässt Spieler in Ruhe, greift aber an, sobald es geschlagen wird
 *         wild:    aggressiv – greift Spieler in der Nähe von sich aus an
 * shy: Abstand, ab dem ein friedliches Tier vor Spielern zurückweicht (0: erst nach einem Treffer)
 */
export const TEMPERS = {
  calm: { name: 'Friedlich', color: '#8fe07a', xp: 0.45, gold: 0.35, w: 1 },
  neutral: { name: 'Ausgeglichen', color: '#ffd76a', xp: 0.9, gold: 0.6, w: 1 },
  wild: { name: 'Aggressiv', color: '#ff7a68', xp: 1, gold: 0.7, w: 0.7 },
};
/** Friedliche Tiere wehren sich unter diesem Anteil ihres Lebens */
export const TURN_AT = 0.35;

// Name · Leben · Schaden · Körper r, h · Tempo · shy bzw. Sichtweite · ab Level
const T = {
  calm: {
    deer: ['Reh', 0.75, 0.55, 0.6, 1.8, 5.6, 8],
    fox: ['Fuchs', 0.55, 0.5, 0.6, 0.9, 5.8, 7],
    rabbit: ['Hase', 0.3, 0.3, 0.35, 0.6, 5, 6],
    snowhare: ['Schneehase', 0.3, 0.3, 0.35, 0.6, 5, 6],
    squirrel: ['Eichhörnchen', 0.25, 0.3, 0.3, 0.6, 4.6, 5],
    zebra: ['Zebra', 1.1, 0.8, 0.9, 1.9, 6, 8],
    giraffe: ['Giraffe', 1.7, 1, 0.9, 3.9, 4.6, 6],
    meerkat: ['Erdmännchen', 0.3, 0.3, 0.35, 0.9, 4, 6],
    capybara: ['Wasserschwein', 0.8, 0.5, 0.7, 1, 3, 0],
    panda: ['Panda', 1.4, 0.9, 0.8, 1.5, 2.6, 0],
    penguin: ['Pinguin', 0.4, 0.35, 0.3, 0.9, 1.8, 0],
    sheep: ['Schaf', 0.7, 0.45, 0.6, 1.3, 4, 0],
    camel: ['Kamel', 1.4, 0.8, 1, 2, 4.6, 0],
    flamingo: ['Flamingo', 0.4, 0.4, 0.4, 1.6, 3.6, 7],
    turtle: ['Schildkröte', 1.1, 0.35, 0.5, 0.6, 0.8, 0],
    reindeer: ['Rentier', 1, 0.75, 0.8, 1.9, 5.6, 8],
    hedgehog: ['Igel', 0.35, 0.4, 0.35, 0.5, 1.8, 0],
    slagturtle: ['Schlackenschildkröte', 1.5, 0.5, 0.75, 0.9, 0.7, 0],
    frostfox: ['Frostfuchs', 0.6, 0.55, 0.6, 0.9, 5.8, 7],
    iceseal: ['Eisrobbe', 0.8, 0.5, 0.7, 0.8, 2.2, 0],
    crystaldeer: ['Kristallhirsch', 0.9, 0.7, 0.75, 2.3, 5.6, 8],
  },
  neutral: {
    boar: ['Wildschwein', 1, 1, 0.75, 1, 4.6, 0, 1],
    moose: ['Elch', 1.9, 1.4, 1, 2, 4.5, 0, 2],
    elephant: ['Elefant', 3.4, 2, 1, 2.8, 3.8, 0, 4],
    bison: ['Wisent', 2.1, 1.45, 0.95, 1.9, 4.5, 0, 2],
    ibex: ['Steinbock', 0.9, 0.95, 0.65, 1.5, 4.8, 0, 1],
    lavabeetle: ['Lavakäfer', 1, 1, 0.6, 0.8, 3, 0, 1],
    emberrunner: ['Glutläufer', 0.9, 1.05, 0.8, 1, 5, 0, 1],
  },
  wild: {
    wolf: ['Wolf', 0.8, 0.85, 0.7, 1, 5.2, 17, 2],
    bear: ['Braunbär', 2, 1.55, 0.9, 1.6, 4.4, 12, 3],
    crocodile: ['Krokodil', 1.6, 1.5, 0.95, 0.7, 3, 9, 3],
    yeti: ['Eis-Yeti', 2.6, 1.8, 0.8, 2.6, 3.8, 15, 5],
  },
};

/** Eintrag je Tier wie bei den Monstern, Schlüssel mit „a_“ (es gibt auch ein Monster namens wolf) */
export const BEASTS = {};
for (const [temper, list] of Object.entries(T))
  for (const [sp, [name, hp, dmg, r, h, speed, dist, from = 1]] of Object.entries(list))
    BEASTS['a_' + sp] = {
      name, sp, temper, hp, dmg, r, h, speed, from,
      shy: temper === 'calm' ? dist : 0,
      see: temper === 'wild' ? dist : 0,
      wind: hp > 1.5 ? 0.7 : 0.5,
      every: hp > 1.5 ? 1.6 : 1.3,
      lead: [name, null], pic: null, w: 0,
    };
