/**
 * Die Geschichte von Birkenhain in vier Akten, von Level 1 bis zum höchsten Level. Jede Dorfälteste und jede Späherin kennt sie:
 * Man kann ein Kapitel überall annehmen und abgeben, nicht nur im Startdorf. Jedes nutzt eine der Auftragsarten (Quests.js),
 * hat aber eigenen Text und besseren Lohn.
 *
 * id: bleibt für immer gleich, daran hängen die Spielstände (fromOld). level: ab diesem Level.
 * type: dungeon (theme: Art, hard: nur im schweren Modus) | mine | courier (to: Beruf des Empfängers) | bounty |
 *       raid (near: Burg höchstens so viele Level unter dem Kapitel) | elite (need Anführer) | gather (what, need) | escort
 * item/gems: besonderer Lohn, deed: Heldentat, die alle Mitspieler erfahren.
 */
export const ACTS = ['Das brennende Auge', 'Die vier Siegel', 'Der Weltenfresser', 'Was danach kommt'];

export const STORY = [
  // ---- Akt 1
  { id: 'first', act: 0, level: 1, type: 'dungeon', title: 'Der erste Schatten', text: 'Nachts kriechen Dinge aus dem alten Gewölbe im Norden. Steig hinab und besiege, was dort haust.', end: 'Es trug ein Zeichen auf der Haut? Ein brennendes Auge? Das habe ich seit meiner Kindheit nicht mehr gesehen.' },
  { id: 'herbs', act: 0, level: 2, type: 'gather', what: 'herb', need: 5, title: 'Kräuter gegen das Fieber', text: 'Wer das Zeichen berührt hat, liegt jetzt mit Fieber im Bett. Ich brauche Heilkräuter, sie wachsen draußen auf den Wiesen.', end: 'Das Fieber sinkt. Im Traum haben sie alle dasselbe gesehen: ein Auge, das aus Glut besteht.' },
  { id: 'eye', act: 0, level: 3, type: 'courier', title: 'Das brennende Auge', text: 'Ich habe das Zeichen aufgemalt. Bring die Zeichnung in die Nachbarschaft, dort kennt man die alten Geschichten.', end: 'Dieses Zeichen gehört dem Fürsten der Glut. Er schläft tief unter der Erde, aber seine Diener sammeln sich. Sag das eurer Dorfältesten!' },
  { id: 'drums', act: 0, level: 4, type: 'elite', need: 2, title: 'Trommeln in der Nacht', text: 'Hörst du die Trommeln? Ihre Anführer rufen zum Sammeln. Schalte zwei von ihnen aus, dann laufen die anderen auseinander.', end: 'Heute Nacht war es still. Zum ersten Mal seit Wochen haben die Kinder durchgeschlafen.' },
  { id: 'scouts', act: 0, level: 6, type: 'bounty', boss: 'Schwarzbart', title: 'Die Späher des Fürsten', text: 'In einem Lager tragen sie dasselbe Zeichen. Räume es, bevor sie weiterziehen und noch mehr von ihnen kommen.', end: 'Sie hatten eine Karte bei sich, mit vier Kreuzen. Vier Orte, an denen etwas verschlossen liegt.' },
  { id: 'silence', act: 0, level: 8, type: 'mine', title: 'Die stumme Mine', text: 'Seit drei Tagen kommt niemand mehr aus der Mine nach oben. Man hört nur noch Hämmern, und die Bergleute sind es nicht. Sieh nach.', end: 'Kobolde, die wie Bergleute graben? Dann suchen sie etwas. Und sie haben einen Auftraggeber.' },
  { id: 'diggers', act: 0, level: 10, type: 'dungeon', title: 'Spuren unter der Erde', text: 'Die Diener des Fürsten graben. Sieh nach, was sie dort unten suchen, und halte sie auf.', end: 'Runen aus vier Farben … So hat man früher Türen versiegelt, die niemand öffnen sollte.' },
  { id: 'witness', act: 0, level: 12, type: 'escort', title: 'Der letzte Bergmann', text: 'Einer hat überlebt. Er kennt den Weg zum ersten Siegel, redet aber nur mit seiner Familie. Bring ihn sicher nach Hause.', end: 'Er hat uns alles aufgezeichnet. Die vier Siegel halten die Tür zum Fürsten der Glut geschlossen.' },
  { id: 'castle', act: 0, level: 14, type: 'raid', title: 'Die Burg ohne Schlaf', text: 'Der Fürst schickt sein Heer gegen eine Burg. Sprich dort mit dem Hauptmann und hilf ihm, das Banner zu halten.', end: 'Ihr habt standgehalten! Jetzt wissen sie, dass sich jemand wehrt. Und wir wissen, wo das erste Siegel liegt.' },
  // ---- Akt 2
  { id: 'warlord', act: 1, level: 16, type: 'dungeon', theme: 'orc', title: 'Der Kriegsfürst', text: 'Das geschlagene Heer hat sich in die Orkhöhlen zurückgezogen. Ihr Kriegsfürst sammelt schon das nächste. Komm ihm zuvor.', end: 'Ohne ihn streiten sie sich um seinen Helm. Das verschafft uns Zeit, und die brauchen wir.' },
  { id: 'captain', act: 1, level: 18, type: 'courier', to: 'captain', title: 'Ein Schwur unter Burgen', text: 'Allein schaffen wir das nicht. Bring diesen Brief zu einem Hauptmann. Wenn das Horn erklingt, soll seine Burg bereit sein.', end: 'Sag deiner Ältesten: Wenn das Horn ruft, reiten wir. Und nimm dich vor dem Labyrinth in Acht.' },
  { id: 'runes', act: 1, level: 20, type: 'dungeon', theme: 'rune', title: 'Die Sprache der Runen', text: 'Wer die Siegel lösen will, muss die Runen lesen können. In der Runenhalle stehen sie an jeder Wand, und ein Golem hütet sie.', end: 'Jetzt verstehe ich die Reihenfolge. Das Bild über dem Tor ist kein Schmuck, es ist der Schlüssel.' },
  { id: 'maze', act: 1, level: 23, type: 'dungeon', theme: 'maze', title: 'Das Siegel im Labyrinth', text: 'Das erste Siegel bewacht ein Wesen mit Hörnern, das nie schläft. Finde es im Labyrinth und nimm ihm das Siegel ab.', end: 'Das erste Siegel! Es ist warm, als würde darunter ein Herz schlagen.' },
  { id: 'crystal', act: 1, level: 25, type: 'mine', title: 'Singende Kristalle', text: 'Seit das Siegel gebrochen ist, singen in einer Mine die Kristalle, und etwas wächst dort heran. Bring es zum Schweigen.', end: 'Kristalle, die laufen können … Die Macht der Siegel sickert überall in den Boden.' },
  { id: 'garden', act: 1, level: 27, type: 'dungeon', theme: 'garden', title: 'Die Hexe, die zu viel wusste', text: 'Die Hexenmutter hat vor langer Zeit geholfen, die Siegel zu schmieden. Freiwillig redet sie nicht. Hol dir ihr Buch aus dem Garten.', end: 'In ihrem Buch steht es: Das zweite Siegel liegt unter ewigem Eis.' },
  { id: 'hunters', act: 1, level: 29, type: 'bounty', boss: 'Die Siegeljägerin', title: 'Die Jäger des Siegels', text: 'Jemand folgt dir, seit du das Siegel trägst. Ihr Versteck ist jetzt gefunden. Dreh den Spieß um.', end: 'Sie hatten eine Beschreibung von dir bei sich, bis hin zu den Stiefeln. Er hat Angst vor dir.' },
  { id: 'frost', act: 1, level: 31, type: 'dungeon', theme: 'frost', title: 'Das Siegel im Eis', text: 'Das zweite Siegel liegt in einer Krypta, die nie auftaut. Zieh dich warm an und nimm Freunde mit.', end: 'Zwei Siegel. Der Boden bebt jetzt jede Nacht. Er spürt, dass du kommst.' },
  { id: 'horn', act: 1, level: 34, type: 'raid', near: 12, title: 'Das Horn erklingt', text: 'Das Horn! Eine Burg im Umland wird belagert. Du hast geschworen zu kommen, also geh. Der Hauptmann wartet.', end: 'Der Schwur hält. Von jetzt an kämpft keine Burg mehr allein.' },
  { id: 'shadow', act: 1, level: 37, type: 'dungeon', theme: 'shadow', title: 'Das Siegel der Schatten', text: 'Das dritte Siegel gehört dem ersten Ritter des Fürsten. Er wartet in der Schattenfestung auf dich.', end: 'Drei Siegel. Jetzt ist nur noch die Tür zu ihm selbst übrig.' },
  { id: 'vanguard', act: 1, level: 40, type: 'elite', need: 4, title: 'Die Vorhut der Glut', text: 'Seine stärksten Krieger ziehen durchs Land und verbrennen Ernten. Spüre vier ihrer Anführer auf und besiege sie.', end: 'Die Felder rauchen noch, aber sie gehören wieder uns.' },
  { id: 'bellows', act: 1, level: 42, type: 'mine', title: 'Die Esse unter dem Berg', text: 'Aus einer tiefen Mine bekommt die Glutschmiede ihr Erz. Schneide ihr den Nachschub ab, dann kühlt sie aus.', end: 'Der Rauch über dem Berg wird dünner. Jetzt oder nie!' },
  { id: 'ember', act: 1, level: 44, type: 'dungeon', theme: 'ember', item: 5, gems: 6, deed: 'hat den Fürsten der Glut besiegt', title: 'Der Fürst der Glut', text: 'Die Schmiede tief im Berg glüht wieder. Dort schmiedet er seine Krone. Beende es!', end: 'Es ist vorbei. Seit Generationen haben wir auf jemanden wie dich gewartet. Birkenhain vergisst dich nie!' },
  // ---- Akt 3
  { id: 'ash', act: 2, level: 47, type: 'courier', to: 'captain', title: 'Kalte Asche', text: 'Die Krone des Fürsten zerfällt, und in ihrer Asche stehen Schriftzeichen. Bring eine Abschrift zum Hauptmann einer Burg weit draußen, er ist der Letzte, der sie lesen kann.', end: 'Der Fürst war nur der Wächter. Er hielt etwas verschlossen, das viel älter ist: den Weltenfresser. Jetzt ist niemand mehr da, der wacht.' },
  { id: 'ink', act: 2, level: 49, type: 'gather', what: 'shroom', need: 12, title: 'Tinte für ein altes Lied', text: 'Es gab ein Lied, das ihn schlafen ließ. Um die Reste lesbar zu machen, brauche ich Tinte aus Pilzen. Viel Tinte.', end: 'Da! Siehst du die Zeile? „Und der König der Wüste sang, bis die Erde still war.“' },
  { id: 'tomb', act: 2, level: 51, type: 'dungeon', theme: 'tomb', title: 'Der Sonnenkönig', text: 'Ein König der Wüste hat den Weltenfresser einst in den Schlaf gesungen. Sein Grab steht offen, und er selbst geht wieder um. Hol dir die Tafel mit dem Lied.', end: 'Die Tafel ist zerbrochen, die Hälfte fehlt. Aber sie nennt drei Orte, an denen sein Schlaf bewacht wurde.' },
  { id: 'heralds', act: 2, level: 53, type: 'elite', need: 5, title: 'Boten ohne Gesicht', text: 'Überall erscheinen Gestalten, die das Ende ausrufen, und die Monster hören auf sie. Bring fünf ihrer Anführer zum Schweigen.', end: 'Einer von ihnen hat im Sterben gelacht. „Zu spät“, hat er gesagt. Wir werden sehen.' },
  { id: 'dead', act: 2, level: 55, type: 'raid', near: 9, title: 'Das Heer der Toten', text: 'Aus den Gräbern steigen Krieger und marschieren gegen eine Burg weit im Umland. Sprich dort mit dem Hauptmann und halte das Banner.', end: 'Tote, die Befehle befolgen! Hinter ihnen steht jemand, der selbst nicht sterben kann.' },
  { id: 'crypt', act: 2, level: 58, type: 'dungeon', theme: 'crypt', title: 'Der nicht sterben kann', text: 'Der Erzlich war einst der erste Wächter. Er hat sein Leben verlängert, bis nur noch Hunger übrig war. Finde ihn in seiner Gruft und beende das.', end: 'Er hat sich bedankt, bevor er zerfiel? Dann war doch noch etwas von ihm übrig. Ein Wächter ruht, zwei fehlen noch.' },
  { id: 'gnawing', act: 2, level: 61, type: 'mine', title: 'Was am Fels nagt', text: 'Etwas frisst sich von unten durch den Berg, und es ist größer als jede Mine. Steig hinab, bevor es oben ankommt.', end: 'Es kam aus derselben Richtung wie die Beben. Der Weltenfresser träumt, und seine Träume haben Zähne.' },
  { id: 'abyss', act: 2, level: 64, type: 'dungeon', theme: 'abyss', title: 'Unter den Wellen', text: 'Der zweite Wächter hat seinen Tempel im Wasser versenkt, damit niemand hineinkommt. Der Tiefenfürst hütet ihn noch immer. Geh trotzdem hinein.', end: 'Du riechst nach Salz und Tang. Und du hast die zweite Hälfte der Tafel! Nur der Name des Sängers fehlt.' },
  { id: 'traitors', act: 2, level: 67, type: 'bounty', boss: 'Prophet des Endes', title: 'Die das Ende anbeten', text: 'Eine Bande betet den Weltenfresser an und überfällt jeden, der nach dem Lied sucht. Finde ihr Lager und löse es auf.', end: 'In ihrem Zelt lag ein Name, hundertmal geschrieben. Der Name des Sängers! Er hieß wie unser Dorf.' },
  { id: 'storm', act: 2, level: 70, type: 'dungeon', theme: 'storm', title: 'Die Feste im Sturm', text: 'Der dritte Wächter wurde selbst zum Sturm. Seine Feste liegt tief unter der Erde, und doch schlagen dort Blitze ein. Bring ihn zur Ruhe.', end: 'Hörst du das? Nichts. Kein Wind, kein Vogel. Er ist aufgewacht.' },
  { id: 'laststand', act: 2, level: 73, type: 'raid', near: 12, title: 'Die letzte Nacht der Burgen', text: 'Alles, was Klauen hat, marschiert. Wenn die Burgen heute fallen, ist es egal, was du morgen tust. Halte das Banner!', end: 'Sie stehen noch. Alle Burgen stehen noch! Jetzt geh und bring es zu Ende.' },
  { id: 'void', act: 2, level: 76, type: 'dungeon', theme: 'void', item: 6, gems: 12, deed: 'hat den Weltenfresser besiegt', title: 'Der Weltenfresser', text: 'Kein Lied hält ihn mehr. Er wartet auf dem Thron der Leere, und wenn er sich erhebt, bleibt nichts übrig. Nimm alle mit, die dir folgen.', end: 'Ihr seid zurück! Ihr seid wirklich zurück! Von heute an erzählt man sich in Birkenhain nicht mehr die alten Geschichten, sondern eure.' },
  // ---- Akt 4
  { id: 'echoes', act: 3, level: 78, type: 'elite', need: 6, title: 'Splitter der Leere', text: 'Er ist gefallen, aber seine Splitter stecken in allem, was stark ist. Besiege sechs Anführer, bevor sich die Splitter finden.', end: 'Die Splitter sind kalt. Bis auf einen. Der zeigt nach unten, immer nach unten.' },
  { id: 'crown', act: 3, level: 80, type: 'dungeon', theme: 'void', hard: true, item: 6, gems: 20, deed: 'hat die Geschichte von Birkenhain vollendet', title: 'Das letzte Lied', text: 'Er setzt sich wieder zusammen, stärker als zuvor. Wecke den Blutstein vor dem Thron der Leere, stell dich ihm noch einmal und sing das Lied zu Ende.', end: 'Die Erde ist still. Diesmal bleibt sie es. Setz dich, iss etwas. Du hast das Ende der Geschichte erreicht, und es ist ein gutes.' },
];
/** Lohn eines Kapitels gegenüber einem normalen Auftrag */
export const STORY_PAY = 1.6;
/** Diese Bewohner erzählen die Geschichte; in jeder Siedlung wohnt mindestens einer von ihnen */
export const TELLERS = ['elder', 'scout'];
export const isTeller = (npc) => TELLERS.includes(npc?.role);

/** Kapitel der ersten Fassung (bis 0.18.1, 16 Stück) in ihrer damaligen Reihenfolge */
const OLD = ['first', 'eye', 'scouts', 'diggers', 'castle', 'maze', 'frost', 'shadow', 'ember', 'ash', 'tomb', 'dead', 'crypt', 'abyss', 'storm', 'void'];
export const STORY_VERSION = 2;
/**
 * Stand aus der ersten Fassung umrechnen: Wer dort bei Kapitel n war, macht beim ersten neuen Kapitel weiter, das nach dem letzten
 * erledigten kommt und zu seinem Level passt. Nichts muss man zweimal spielen.
 */
export function fromOld(n, level) {
  if (!(n > 0)) return 0;
  const last = STORY.findIndex((c) => c.id === OLD[Math.min(n, OLD.length) - 1]);
  let i = last + 1;
  // dazwischengekommene Kapitel, denen man längst entwachsen ist, gelten als erlebt; das nächste alte nie
  const next = n < OLD.length ? STORY.findIndex((c) => c.id === OLD[n]) : STORY.length;
  while (i < next && STORY[i].level < level - 3) i++;
  return i;
}
/** Nummer eines Kapitels der ersten Fassung in der neuen Liste */
export const chapterOfOld = (n) => STORY.findIndex((c) => c.id === OLD[n]);
