/**
 * Persönliche Upgrades (werden mit gemeinsamen Credits bezahlt,
 * gehören aber zur Ausrüstung des jeweiligen Spielers).
 */
import { GameConfig } from '../core/GameConfig.js';
import { activeTool, COATED_TOOL } from './ToolRegistry.js';
import { coatPower } from './Coatings.js';
import { bonus } from './Research.js';

export const UPGRADES = {
  speed: { name: 'Abbaugeschwindigkeit', desc: '+20 % Abbaukraft pro Stufe', max: 25, base: 60, growth: 1.85 },
  yield: { name: 'Ertrag', desc: '+12 % Chance auf +1 Ressource pro Block', max: 20, base: 150, growth: 2.0 },
  backpack: { name: 'Rucksack', desc: '+40 Plätze pro Stufe', max: 30, base: 50, growth: 1.65 },
  area: { name: 'Abbaufläche', desc: 'Stufe 1: 3×3, Stufe 2: 5×5 Blöcke – mit [C] jederzeit umschaltbar (auch auf einzelne Blöcke)', max: 2, base: 40000, growth: 60 },
  pneumatic: { name: 'Rohrpost', desc: 'Schnellere Ressourcensammlung: Rucksack per [V] von überall einlagern (Abklingzeit sinkt pro Stufe)', max: 5, base: 2500, growth: 3 },
};

/** Aus dem Spiel genommene Upgrades: werden beim Betreten der Welt voll erstattet */
export const RETIRED_UPGRADES = {
  crit: { name: 'Kritische Treffer', max: 12, base: 250, growth: 2.1 },
};
/** Bisher bezahlte Credits eines entfernten Upgrades */
export function retiredRefund(key, level) {
  const u = RETIRED_UPGRADES[key];
  let sum = 0;
  for (let l = 0; u && l < Math.min(level | 0, u.max); l++) sum += Math.round(u.base * Math.pow(u.growth, l));
  return sum;
}

/** Ausrüstung zum Herauskommen aus Löchern (Shop -> Ausrüstung) */
export const GEAR = {
  compass: { name: 'Kompass', icon: 'compass', desc: 'Zeigt oben im Bild die Himmelsrichtung, den Weg zurück zur Basis und die Entfernung.', hint: 'oben im Bild siehst du jetzt die Richtung zur Basis.', cost: { credits: 20 }, once: true },
  torches: { name: 'Fackeln (16 Stück)', icon: 'torch', item: 'torch', desc: 'In der Schnellleiste wählen + Rechtsklick: an Wände oder auf den Boden setzen – sie erhellen Höhlen. Linksklick nimmt sie wieder ab.', hint: 'Fackel in der Schnellleiste wählen, Rechtsklick an eine Wand oder auf den Boden.', cost: { credits: 12 }, amount: 16 },
  ladders: { name: 'Leitern (16 Stück)', icon: 'ladder', item: 'ladder', desc: 'Wie in Minecraft: an Wände setzen (in der Schnellleiste wählen, Rechtsklick) und hochklettern. Abnehmen mit Linksklick.', hint: 'Leiter in der Schnellleiste wählen, Rechtsklick an eine Wand.', cost: { credits: 15 }, amount: 16 },
  lamp: { name: 'Grubenlampe', icon: 'lamp', desc: 'Deutlich hellere Stirnlampe mit größerer Reichweite unter Tage.', hint: 'unter Tage siehst du jetzt viel weiter.', cost: { credits: 90 }, once: true },
  bucket: { name: 'Eimer', icon: 'bucket', desc: 'In der Schnellleiste wählen + Rechtsklick: eine Wasser- oder Lavaquelle schöpfen und woanders ausgießen – wie in Minecraft. Wasser auf Lava ergibt Obsidian.', hint: 'Eimer in der Schnellleiste wählen, Rechtsklick auf eine Quelle.', cost: { credits: 60 }, once: true },
  hook: { name: 'Enterhaken', icon: 'hook', desc: 'In der Schnellleiste wählen + Rechtsklick oder jederzeit [F]: an einen Block bis 24 m entfernt schießen und hochziehen lassen.', hint: 'In der Schnellleiste wählen + Rechtsklick oder jederzeit [F].', cost: { credits: 150 }, once: true },
  scanner: { name: 'Erzscanner', icon: 'scanner', desc: '[R]: zeigt 12 s lang alle Erze, Fossilien und Truhen im Umkreis von 14 m durch die Wände an. Abklingzeit 20 s.', hint: 'drücke [R] zum Scannen.', cost: { credits: 180, quartz: 5 }, once: true },
  echo: { name: 'Echolot', icon: 'echo', desc: '[U]: horcht 170 m weit durch das Gestein und zeigt Riesenhöhlen, Seen und besondere Orte ab 2.500 m Tiefe, aber keine Erze. Abklingzeit 20 s.', hint: 'drücke [U] zum Horchen.', cost: { credits: 40000, quartz: 20, silver_bar: 6 }, once: true },
  chest: { name: 'Kiste', icon: 'chest', item: 'chest', desc: 'Gemeinsames Zwischenlager zum Selbst-Aufstellen: in der Schnellleiste wählen + Rechtsklick setzt sie, [E] öffnet sie. Ideal tief unten in der Mine.', hint: 'Kiste in der Schnellleiste wählen, Rechtsklick zum Aufstellen.', cost: { credits: 40 }, amount: 1 },
  belts: { name: 'Förderbänder (8 Stück)', icon: 'belt', item: 'belt', desc: 'In der Schnellleiste wählen + Rechtsklick: laufen in Blickrichtung. Verbinden Maschinen: Sie bringen Items zu Kisten und in Maschinen (z. B. vom Bagger in den Schmelzofen). Maschinen legen ihre Ausbeute auf ein Band, das von ihnen wegführt – was darauf darf, stellt ihr im Maschinenfenster ein.', hint: 'Förderband in der Schnellleiste wählen, Rechtsklick – das Band läuft in Blickrichtung.', cost: { credits: 80, copper: 4 }, amount: 8 },
  sorter: { name: 'Erzsortierer', icon: 'sorter', item: 'sorter', desc: 'Weiche für Förderbänder: Passende Items (z. B. Erze, Barren, Kohle) gehen zur Seite auf ein wegführendes Band, alles andere geradeaus. Filter mit [E] einstellen.', hint: 'Erzsortierer in der Schnellleiste wählen, an das Ende eines Bandes setzen, Filter mit [E].', cost: { credits: 400, copper: 6 }, amount: 1 },
  balloon: { name: 'Postballons (3 Stück)', icon: 'balloon', item: 'balloon', desc: 'Im Abgrund von Vorago hält der Fluch ab 150 m Tiefe jede Rohrpost auf. Ein Ballon trägt den ganzen Rucksack nach oben ins gemeinsame Lager, auch ohne Rohrpost-Upgrade. Auch Kisten und Maschinen dort unten verschicken damit.', hint: 'Auf Vorago unter 150 m Tiefe [V] drücken.', cost: { credits: 60000 }, amount: 3 },
  akku: { name: 'Akku (geladen)', icon: 'akku', item: 'akku', desc: 'Stromspeicher für Maschinen unter Tage (dort gibt es keine Kabel): in den Akku-Slot der Maschine legen. Leere Akkus lädt die Wallbox wieder auf.', hint: 'Maschine unter Tage mit [E] öffnen und den Akku einlegen.', cost: { credits: 300, copper: 4 }, amount: 1 },
  coolsuit: { name: 'Kühlanzug', icon: 'coolsuit', desc: 'Ab 10.000 m wird das Gestein über 260 °C heiß und das Abbauen immer langsamer. Der Kühlanzug schützt bis 20.500 m (Magmakammern).', hint: 'unter 10.000 m baust du jetzt wieder mit voller Kraft ab.', cost: { credits: 8e6, nimo_bar: 12 }, once: true },
  coolsuit2: { name: 'Kühlanzug II', icon: 'coolsuit2', desc: 'Schwerer Anzug mit Kühlkreislauf aus Granat-Keramik: schützt bis zum Kern bei 25.000 m.', hint: 'auch in den Magmakammern baust du jetzt mit voller Kraft ab.', cost: { credits: 120e6, chromsteel_bar: 20, garnet: 20, rutile: 15 }, once: true },
  ashmask: { name: 'Aschemaske', icon: 'ashmask', desc: 'Filtert Asche und Schwefeldampf auf Ignis. Ohne Maske baust du dort nur mit halber Kraft ab.', hint: 'auf Ignis baust du jetzt mit voller Kraft ab.', cost: { credits: 15e6, chromsteel_bar: 10, graphite: 30 }, once: true },
  thermosuit: { name: 'Thermoanzug', icon: 'thermosuit', desc: 'Beheizter Anzug gegen die Eiseskälte auf Glacius. Ohne ihn baust du dort nur mit halber Kraft ab.', hint: 'auf Glacius baust du jetzt mit voller Kraft ab.', cost: { credits: 45e6, ruby: 40, nimo_bar: 15 }, once: true },
  sporefilter: { name: 'Sporenfilter', icon: 'sporefilter', desc: 'Atemgerät gegen die giftigen Sporen auf Nexaris. Ohne es baust du dort nur mit halber Kraft ab.', hint: 'auf Nexaris baust du jetzt mit voller Kraft ab.', cost: { credits: 90e6, aquamarine: 40, superalloy_bar: 10 }, once: true },
  divesuit: { name: 'Tiefenanzug', icon: 'coolsuit2', desc: 'Druckanzug für den Abgrund von Vorago: Du darfst deutlich schneller aufsteigen, der Fluch trifft dich nur noch halb so stark, und du kannst weiter springen.', hint: 'der Fluch des Abgrunds trifft dich jetzt viel schwächer.', cost: { credits: 60000000, meteoriron: 20, mistpearl: 15 }, once: true },
  rod: { name: 'Angel', icon: 'rod', desc: 'In der Schnellleiste wählen, auf Wasser zielen und Rechtsklick. Taucht der Schwimmer ab, sofort noch einmal Rechtsklick. Jeder Planet hat eigene Fische, auf Ignis angelst du in der Lava.', hint: 'Angel in der Schnellleiste wählen, Rechtsklick auf Wasser.', cost: { credits: 80 }, once: true },
  seed_wheat: { name: 'Weizensaat (8 Stück)', icon: 'seed_wheat', item: 'seed_wheat', desc: 'Auf Erde oder Gras säen (Rechtsklick). Mit Wasser im Umkreis von 4 Blöcken wächst alles doppelt so schnell. Reif gibt es 2 bis 4 Weizen und neue Saat.', hint: 'Rechtsklick auf Erde oder Gras.', cost: { credits: 40 }, amount: 8 },
  seed_carrot: { name: 'Karottensaat (8 Stück)', icon: 'seed_carrot', item: 'seed_carrot', desc: 'Auf Erde oder Gras säen. Reif gibt es 2 bis 4 Karotten – viele Tiere lieben sie.', hint: 'Rechtsklick auf Erde oder Gras.', cost: { credits: 60 }, amount: 8 },
  seed_pumpkin: { name: 'Kürbissaat (4 Stück)', icon: 'seed_pumpkin', item: 'seed_pumpkin', desc: 'Auf Erde oder Gras säen. Reif gibt es 1 bis 2 Kürbisse, die am meisten einbringen.', hint: 'Rechtsklick auf Erde oder Gras.', cost: { credits: 90 }, amount: 4 },
  feed: { name: 'Tierfutter (4 Stück)', icon: 'feed', item: 'feed', desc: 'Mag jedes Tier. In der Schnellleiste wählen und Rechtsklick auf ein Tier: Es folgt dem Futter, bleibt hinter Zäunen und wird nach einigen Portionen zahm. Ernte und Fische gehen auch.', hint: 'Futter in der Schnellleiste wählen, Rechtsklick auf ein Tier.', cost: { credits: 50 }, amount: 4 },
  planner: { name: 'Bauplaner', icon: 'planner', desc: 'Kopiert Gebautes und stellt es woanders wieder auf. In der Schnellleiste wählen: Linksklick markiert zwei Ecken (bis 16 × 16 × 16), Rechtsklick baut den Plan, [R] dreht ihn. Das Material kommt aus Rucksack und Lager.', hint: 'Bauplaner in der Schnellleiste wählen, mit Linksklick zwei Ecken markieren.', cost: { credits: 2500 }, once: true },
  dynamite: { name: 'Dynamit (4 Stück)', icon: 'dynamite', item: 'dynamite', desc: '[G] werfen: sprengt nach 2,5 s einen Krater (Radius 2,6 m) bis Härtestufe 4. Die Ausbeute landet im Rucksack.', hint: 'Taste [8] oder [G] zum Werfen.', cost: { credits: 60 }, amount: 4 },
};

export function upgradeCost(key, level) {
  const u = UPGRADES[key];
  return Math.round(u.base * Math.pow(u.growth, level));
}

/** Abgeleitete Werte aus Werkzeug + Upgrades eines Spielers */
export function playerStats(loadout) {
  const tool = activeTool(loadout);
  const up = loadout.upgrades || {};
  const hand = tool.kind === 'hand';
  return {
    tool,
    power: hand ? tool.power : tool.power * (1 + 0.2 * (up.speed || 0)) * (1 + bonus('mining')) * (tool.key === COATED_TOOL ? coatPower() : 1),
    reach: tool.reach,
    /** Gewählte Abbaufläche (Taste [C]); maxArea = was Werkzeug + Upgrade erlauben */
    area: hand ? 0 : Math.min(Math.max(tool.area, up.area || 0), Number.isInteger(loadout.areaSel) && loadout.areaSel >= 0 ? loadout.areaSel : 99),
    maxArea: Math.max(tool.area, up.area || 0),
    yieldChance: 0.12 * (up.yield || 0) + bonus('yield'),
    capacity: GameConfig.start.backpack + 40 * (up.backpack || 0) + bonus('backpack'),
    pneumaticCooldown: up.pneumatic ? Math.max(10, 70 - 12 * up.pneumatic) : 0,
  };
}
