/**
 * Die Geschichte: neun Kapitel, erzählt von der Dorfältesten in Birkenhain. Jedes nutzt eine der normalen Auftragsarten
 * (Quests.js), hat aber eigenen Text und besseren Lohn. level: ab diesem Level, theme: Art des Dungeons.
 */
export const STORY = [
  { level: 1, type: 'dungeon', title: 'Der erste Schatten', text: 'Nachts kriechen Dinge aus dem alten Gewölbe im Norden. Steig hinab und besiege, was dort haust.', end: 'Es trug ein Zeichen auf der Haut? Ein brennendes Auge? Das habe ich seit meiner Kindheit nicht mehr gesehen.' },
  { level: 3, type: 'courier', title: 'Das brennende Auge', text: 'Ich habe das Zeichen aufgemalt. Bring die Zeichnung in die Nachbarschaft, dort kennt man die alten Geschichten.', end: 'Dieses Zeichen gehört dem Fürsten der Glut. Er schläft tief unter der Erde, aber seine Diener sammeln sich. Sag das eurer Dorfältesten!' },
  { level: 6, type: 'bounty', title: 'Die Späher des Fürsten', text: 'In einem Lager tragen sie dasselbe Zeichen. Räume es, bevor sie weiterziehen und noch mehr von ihnen kommen.', end: 'Sie hatten eine Karte bei sich, mit vier Kreuzen. Vier Orte, an denen etwas verschlossen liegt.' },
  { level: 10, type: 'dungeon', title: 'Spuren unter der Erde', text: 'Die Diener des Fürsten graben. Sieh nach, was sie dort unten suchen, und halte sie auf.', end: 'Runen aus vier Farben … So hat man früher Türen versiegelt, die niemand öffnen sollte.' },
  { level: 14, type: 'raid', title: 'Die Burg ohne Schlaf', text: 'Der Fürst schickt sein Heer gegen eine Burg. Sprich dort mit dem Hauptmann und hilf ihm, das Banner zu halten.', end: 'Ihr habt standgehalten! Jetzt wissen sie, dass sich jemand wehrt. Und wir wissen, wo das erste Siegel liegt.' },
  { level: 23, type: 'dungeon', theme: 'maze', title: 'Das Siegel im Labyrinth', text: 'Das erste Siegel bewacht ein Wesen mit Hörnern, das nie schläft. Finde es im Labyrinth und nimm ihm das Siegel ab.', end: 'Das erste Siegel! Es ist warm, als würde darunter ein Herz schlagen.' },
  { level: 31, type: 'dungeon', theme: 'frost', title: 'Das Siegel im Eis', text: 'Das zweite Siegel liegt in einer Krypta, die nie auftaut. Zieh dich warm an und nimm Freunde mit.', end: 'Zwei Siegel. Der Boden bebt jetzt jede Nacht. Er spürt, dass du kommst.' },
  { level: 37, type: 'dungeon', theme: 'shadow', title: 'Das Siegel der Schatten', text: 'Das dritte Siegel gehört dem ersten Ritter des Fürsten. Er wartet in der Schattenfestung auf dich.', end: 'Drei Siegel. Jetzt ist nur noch die Tür zu ihm selbst übrig.' },
  { level: 44, type: 'dungeon', theme: 'ember', title: 'Der Fürst der Glut', text: 'Die Schmiede tief im Berg glüht wieder. Dort schmiedet er seine Krone. Beende es!', end: 'Es ist vorbei. Seit Generationen haben wir auf jemanden wie dich gewartet. Birkenhain vergisst dich nie!' },
];
/** Lohn eines Kapitels gegenüber einem normalen Auftrag */
export const STORY_PAY = 1.6;
