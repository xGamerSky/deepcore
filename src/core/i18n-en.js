/**
 * Englische Übersetzungen (deutscher Text -> englischer Text).
 * Schlüssel sind sichtbare Textstücke, wie sie im DOM stehen (ohne führende/folgende Leerzeichen).
 */

const PAIRS = `
Tipp: Festgesteckt? [H] bringt dich zurück in deine Siedlung.|Tip: Stuck? [H] takes you back to your settlement.
Siedlungen und Dungeons sind geschützt – hier wird nicht gebaut und nicht abgebaut.|Settlements and dungeons are protected – no building or mining here.
Händler|Merchant
Dorfälteste|Village Elder
Späherin|Scout
Bauer|Farmer
Jäger|Hunter
Tierhüterin|Animal Keeper
Kutscher|Coachman
Steig ein! Wo du schon warst, dorthin finden meine Pferde allein.|Hop in! My horses find their own way to anywhere you've already been.
Mitten im Kampf fährt niemand los.|Nobody sets off in the middle of a fight.
Du kennst noch keine andere Siedlung. Folge den Wegen: Wo du einmal warst, dorthin fährt ab dann die Kutsche.|You don't know any other settlement yet. Follow the roads: once you've been somewhere, the coach will take you there.
Fahren|Ride
Unterwegs nach|On the way to
Angekommen|Arrived
Wieder auf den Beinen|Back on your feet
Aufhelfen abgebrochen|Rescue interrupted
Dir wird aufgeholfen|You are being helped up
Mitspieler können dir jetzt aufhelfen|Teammates can help you up now
Klicke, um dort wieder aufzustehen:|Click to get back up there:
Hauptmann|Captain
Wache|Guard
Bewohner|Villager
Dorfbewohner|Townsfolk
Startdorf|Starting village
Dorf|Village
Vorstadt|Suburb
Annehmen|Accept
Annehmen – der Angriff beginnt gleich|Accept – the attack is about to begin
Abschließen|Complete
Auftrag aufgeben|Abandon quest
Erneut Alarm schlagen|Raise the alarm again
Zu viele Aufträge|Too many quests
Auftrag angenommen|Quest accepted
Auftrag erledigt|Quest complete
Sprich mit den Bewohnern, die ein|Talk to the people who have a
über dem Kopf haben. Rot führt in einen Dungeon.|above their head. Red leads into a dungeon.
Du hast gerade keinen Auftrag. Bewohner mit einem ! über dem Kopf brauchen Hilfe.|You have no quest right now. People with a ! above their head need help.
Du hast es geschafft! Hier, das hast du dir verdient.|You did it! Here, you have earned this.
Wie steht es um meine Bitte?|How is my request coming along?
Ein Tier möchte dich begleiten. Welches soll es sein?|An animal wants to join you. Which one will it be?
Begleiter deiner Wahl|Companion of your choice
🐾 Begleiter deiner Wahl|🐾 Companion of your choice
Zu Hause lassen|Leave at home
Mitnehmen|Take along
Auswählen|Choose
Noch nicht gefunden|Not found yet
Begleiter verdienst du dir: Sprich ab Level 8 mit einer Tierhüterin. Du findest sie in Vorstädten und großen Burgen.|You earn companions: from level 8, talk to an animal keeper. You will find them in suburbs and large castles.
+6 % Schaden|+6 % damage
+4 % kritische Treffer|+4 % critical hits
+12 % Gold von Gegnern|+12 % gold from enemies
+8 % Leben|+8 % health
Platz frei|Free slot
Gesammelt in der Natur|Gathered in the wild
Deine Tasche ist leer.|Your bag is empty.
Verkaufen kannst du beim Händler, zerlegen beim Schmied.|You can sell to a merchant and dismantle at a blacksmith.
Eigenheit|Trait
Jeder dritte Schlag trifft 60 % härter und unterbricht Gegner beim Ausholen|Every third hit lands 60 % harder and interrupts enemies winding up
Unterbricht Gegner beim Ausholen|Interrupts enemies as they wind up
Vergiftet Gegner; von hinten doppelter Schaden|Poisons enemies; double damage from behind
Kopftreffer: 50 % mehr Schaden|Headshots: 50 % more damage
Setzt Gegner in Brand|Sets enemies on fire
Vergiftet|Poisoned
☠️ Vergiftet|☠️ Poisoned
Brennt|Burning
🔥 Brennt|🔥 Burning
⚔️ Konter bereit|⚔️ Counter ready
Konter! Dein nächster Schlag trifft kritisch|Counter! Your next hit is critical
Kopftreffer|Headshot
Eisen bekommst du aus jedem zerlegten Stück, Stahl ab Episch und Titan ab Mystisch. Am meisten Material liegt in den Truhen der Dungeons, auch abgebaute Erze geben etwas. Schmiede in größeren Siedlungen können Selteneres herstellen, Göttliches nur der einer Königsburg.|Every dismantled item gives iron, steel from Epic and titanium from Mythic. Most material lies in dungeon chests, and mined ores give some too. Blacksmiths in larger settlements can craft rarer items, only the one in a royal castle can craft Divine ones.
Apfel|Apple
Äpfel|Apples
Waldbeere|Forest berry
Waldbeeren|Forest berries
Pilz|Mushroom
Pilze|Mushrooms
Heilkraut|Healing herb
Heilkräuter|Healing herbs
Zu finden in der Natur zwischen den Orten. Gehe hin und hebe sie mit E auf.|Found in the wild between settlements. Walk up and press E to pick them up.
Äpfel aufheben|Pick up apples
Waldbeeren aufheben|Pick up wild berries
Pilze aufheben|Pick up mushrooms
Heilkräuter aufheben|Pick up healing herbs
Fliegenpilz aufheben|Pick up fly agaric
Äpfel · geh näher heran|Apples · move closer
Waldbeeren · geh näher heran|Wild berries · move closer
Pilze · geh näher heran|Mushrooms · move closer
Heilkräuter · geh näher heran|Healing herbs · move closer
Fliegenpilz · geh näher heran|Fly agaric · move closer
Futter für die Tiere. Danach darf eines mit dir kommen.|Food for the animals. Afterwards one of them may come with you.
Zu finden außerhalb der Siedlungen, einzeln oder in kleinen Gruppen.|Found outside the settlements, alone or in small groups.
Verteidige die Burg|Defend the castle
Gutes Eisen lügt nicht. Was soll es werden?|Good iron does not lie. What shall it be?
Bring mir Eisen, Stahl und Titan. Den Rest macht mein Hammer.|Bring me iron, steel and titanium. My hammer does the rest.
Siedlung|Settlement
Frische Ware, ehrliche Preise! Meistens jedenfalls.|Fresh goods, honest prices! Most of the time, anyway.
Ein Abenteurer ohne Rüstung ist nur ein mutiger Spaziergänger.|An adventurer without armour is just a brave hiker.
Unter der Erde regt sich etwas. Wir brauchen jemanden mit Mut.|Something is stirring underground. We need someone with courage.
Ich habe einen Eingang gefunden. Allein gehe ich da nicht hinein.|I have found an entrance. I am not going in there alone.
Die Vorräte gehen zur Neige. Könntest du etwas sammeln?|Our supplies are running low. Could you gather something?
Draußen wächst genug, aber seit den Monstern traut sich keiner hin.|Plenty grows out there, but since the monsters came nobody dares to go.
Sie kommen jede Nacht näher. Dünne ihre Reihen aus.|They come closer every night. Thin their ranks.
Tiere spüren, wem sie vertrauen können. Zeig ihnen, dass du dazugehörst.|Animals sense whom they can trust. Show them that you belong.
Diese Mauern halten nur, wenn jemand auf ihnen steht.|These walls only hold if someone stands on them.
Halte die Augen offen.|Keep your eyes open.
Schönen Tag!|Good day!
Zurzeit ist es hier ruhig.|It is quiet here at the moment.
Alle Tiere, die ich kenne, laufen schon mit dir.|All the animals I know already walk with you.
Verfallene Unterstadt|Ruined Undercity
Spinnengewölbe|Spider Vault
Goblinlager|Goblin Camp
Pilzgrotte|Mushroom Grotto
Trollschlucht|Troll Gorge
Orkhöhlen|Orc Caves
Runenhalle|Hall of Runes
Dein Zuhause|Your home
Hier stehst du nach einer Niederlage wieder auf|This is where you get back up after a defeat
Dungeon bezwungen|Dungeon conquered
Truhe des Endgegners|Boss chest
Truhe gefunden|Chest found
Willkommen, Held!|Welcome, hero!
In der Siedlung bist du sicher. Schau dich mit der|You are safe in the settlement. Look around with the
Der erste Auftrag|Your first quest
Wer ein|Whoever has a
über dem Kopf trägt, braucht Hilfe. Geh hin, drück|above their head needs help. Walk up, press
und nimm den Auftrag an.|and accept the quest.
Deine Ausrüstung|Your equipment
öffnet dein Heldenfenster. Was du findest oder kaufst, ziehst du dort auf deine Figur.|opens your hero window. Drag whatever you find or buy onto your character there.
Kämpfen|Fighting
Draußen vor der Siedlung warten Monster. Die|Monsters are waiting outside the settlement. The
linke Maustaste|left mouse button
greift an, die|attacks, the
rechte|right one
ist dein Spezialangriff.|is your special attack.
Holt ein Gegner aus, setzt er dir nach. Mit|When an enemy winds up, it comes after you. Press
rollst du im letzten Moment weg, auch aus roten Flächen am Boden. Das kostet viel Ausdauer.|to roll away at the last moment, also out of red areas on the ground. It costs a lot of stamina.
Gesund bleiben|Staying healthy
trinkt einen Heiltrank. Früchte, Pilze und Fleisch hebst du mit|drinks a healing potion. Pick up fruit, mushrooms and meat with
auf und kochst sie am Lagerfeuer.|and cook them at a campfire.
Dein Abenteuer beginnt|Your adventure begins
Ein|A
Dein Weg|Your way
Das Zeichen im Bild führt dich zum nächsten Ziel,|The marker on screen leads you to your next goal,
wechselt den Auftrag.|switches the quest.
zeigt alle Aufträge und die Geschichte.|shows all quests and the story.
Jedes Level bringt einen Punkt für deine Fähigkeiten,|Every level gives you a point for your skills,
öffnet den Baum.|opens the tree.
zeigt die Karte,|shows the map,
alle Tasten.|all keys.
Kurze Einführung: Aufträge, Ausrüstung, Kampf.|Short intro: quests, equipment, combat.
Laternen, Landstraßen und verschlossene Tore. Flöte, Horn und Trommeln ziehen mit euch durch das Abenteuer.|Lanterns, country roads and sealed gates. Flute, horn and drums travel with you through the adventure.
Abenteuer: Siedlungen, Wege, Dungeons, Endgegner|Adventure: settlements, roads, dungeons, bosses
Fremder|Stranger
Bekannter|Acquaintance
Ehrenbürger|Honorary citizen
Freund|Friend
Ausgeruht|Rested
+10 % Erfahrung, +15 % Ausdauer|+10% experience, +15% stamina
Bett und eine Truhe mit 20 Plätzen|A bed and a chest with 20 slots
Truhe mit 40 Plätzen und ein Garten, der Früchte und Kräuter trägt|Chest with 40 slots and a garden that bears fruit and herbs
Truhe mit 60 Plätzen und doppelte Ernte im Garten|Chest with 60 slots and double harvest in the garden
Haus zu verkaufen|House for sale
Schlafen|Sleep
Garten ernten|Harvest garden
Dein Haus|Your house
Ansehen wächst mit jedem Auftrag für diese Siedlung|Reputation grows with every quest for this settlement
Ausbauten gelten sofort. Alle deine Häuser teilen sich eine Truhe.|Upgrades take effect immediately. All your houses share one chest.
Schlafen, Ausrüstung lagern und später im eigenen Garten ernten.|Sleep, store equipment and later harvest your own garden.
Haus|House
Garten und größere Truhe|Garden and bigger chest
Großer Garten und Schatzkammer|Large garden and treasury
✓ Fertig|✓ Done
In der Truhe|In the chest
In der Tasche|In your bag
Einlagern|Store
Nehmen|Take
Die Truhe ist noch leer.|The chest is still empty.
Die Truhe ist voll.|The chest is full.
Mitten im Kampf kannst du nicht schlafen.|You cannot sleep in the middle of a fight.
Haus ausgebaut|House upgraded
Willkommen zu Hause|Welcome home
Aus deinem Garten|From your garden
🛏️ Du hast bis zum Morgen geschlafen: +10 % Erfahrung, +15 % Ausdauer|🛏️ You slept until morning: +10% experience, +15% stamina
🛏️ Gut ausgeruht: +10 % Erfahrung, +15 % Ausdauer|🛏️ Well rested: +10% experience, +15% stamina
Truhe|Chest
Ausbauen|Upgrade
Der erste Schatten|The First Shadow
Das brennende Auge|The Burning Eye
Die Späher des Fürsten|The Prince's Scouts
Spuren unter der Erde|Traces Below
Die Burg ohne Schlaf|The Sleepless Castle
Das Siegel im Labyrinth|The Seal in the Labyrinth
Das Siegel im Eis|The Seal in the Ice
Das Siegel der Schatten|The Seal of Shadows
Der Fürst der Glut|The Prince of Embers
Nachts kriechen Dinge aus dem alten Gewölbe im Norden. Steig hinab und besiege, was dort haust.|At night, things crawl out of the old vault in the north. Go down and defeat whatever lives there.
Es trug ein Zeichen auf der Haut? Ein brennendes Auge? Das habe ich seit meiner Kindheit nicht mehr gesehen.|It bore a mark on its skin? A burning eye? I have not seen that since I was a child.
Ich habe das Zeichen aufgemalt. Bring die Zeichnung in die Nachbarschaft, dort kennt man die alten Geschichten.|I have drawn the mark. Take the drawing to our neighbours, they know the old stories.
Dieses Zeichen gehört dem Fürsten der Glut. Er schläft tief unter der Erde, aber seine Diener sammeln sich. Sag das eurer Dorfältesten!|This mark belongs to the Prince of Embers. He sleeps deep below the earth, but his servants are gathering. Tell your village elder!
In einem Lager tragen sie dasselbe Zeichen. Räume es, bevor sie weiterziehen und noch mehr von ihnen kommen.|In one camp they wear the same mark. Clear it before they move on and more of them come.
Sie hatten eine Karte bei sich, mit vier Kreuzen. Vier Orte, an denen etwas verschlossen liegt.|They carried a map with four crosses. Four places where something lies sealed away.
Die Diener des Fürsten graben. Sieh nach, was sie dort unten suchen, und halte sie auf.|The prince's servants are digging. Find out what they are looking for down there and stop them.
Runen aus vier Farben … So hat man früher Türen versiegelt, die niemand öffnen sollte.|Runes in four colours … That is how doors were once sealed that nobody should open.
Der Fürst schickt sein Heer gegen eine Burg. Sprich dort mit dem Hauptmann und hilf ihm, das Banner zu halten.|The prince is sending his army against a castle. Talk to the captain there and help him hold the banner.
Ihr habt standgehalten! Jetzt wissen sie, dass sich jemand wehrt. Und wir wissen, wo das erste Siegel liegt.|You held out! Now they know that someone is fighting back. And we know where the first seal lies.
Das erste Siegel bewacht ein Wesen mit Hörnern, das nie schläft. Finde es im Labyrinth und nimm ihm das Siegel ab.|The first seal is guarded by a horned creature that never sleeps. Find it in the labyrinth and take the seal from it.
Das erste Siegel! Es ist warm, als würde darunter ein Herz schlagen.|The first seal! It is warm, as if a heart were beating beneath it.
Das zweite Siegel liegt in einer Krypta, die nie auftaut. Zieh dich warm an und nimm Freunde mit.|The second seal lies in a crypt that never thaws. Dress warmly and bring friends.
Zwei Siegel. Der Boden bebt jetzt jede Nacht. Er spürt, dass du kommst.|Two seals. The ground now shakes every night. He can feel you coming.
Das dritte Siegel gehört dem ersten Ritter des Fürsten. Er wartet in der Schattenfestung auf dich.|The third seal belongs to the prince's first knight. He awaits you in the Shadow Fortress.
Drei Siegel. Jetzt ist nur noch die Tür zu ihm selbst übrig.|Three seals. Now only the door to him remains.
Die Schmiede tief im Berg glüht wieder. Dort schmiedet er seine Krone. Beende es!|The forge deep in the mountain is glowing again. There he forges his crown. End it!
Es ist vorbei. Seit Generationen haben wir auf jemanden wie dich gewartet. Birkenhain vergisst dich nie!|It is over. For generations we have waited for someone like you. Birkenhain will never forget you!
Kalte Asche|Cold Ashes
Der Sonnenkönig|The Sun King
Das Heer der Toten|The Army of the Dead
Der nicht sterben kann|The One Who Cannot Die
Unter den Wellen|Beneath the Waves
Die Feste im Sturm|The Keep in the Storm
Der Weltenfresser|The World Eater
Die Krone des Fürsten zerfällt, und in ihrer Asche stehen Schriftzeichen. Bring eine Abschrift in die Nachbarschaft, dort lebt noch jemand, der sie lesen kann.|The prince's crown is crumbling, and there is writing in its ashes. Take a copy to our neighbours, someone there can still read it.
Der Fürst war nur der Wächter. Er hielt etwas verschlossen, das viel älter ist: den Weltenfresser. Jetzt ist niemand mehr da, der wacht.|The prince was only the warden. He kept something locked away that is far older: the World Eater. Now nobody is left to stand guard.
Ein König der Wüste hat den Weltenfresser einst in den Schlaf gesungen. Sein Grab steht offen, und er selbst geht wieder um. Hol dir die Tafel mit dem Lied.|A desert king once sang the World Eater to sleep. His tomb stands open, and he himself walks again. Get the tablet with the song.
Die Tafel ist zerbrochen, die Hälfte fehlt. Aber sie nennt drei Orte, an denen sein Schlaf bewacht wurde.|The tablet is broken, half of it is missing. But it names three places where his sleep was guarded.
Aus den Gräbern steigen Krieger und marschieren gegen eine Burg weit im Umland. Sprich dort mit dem Hauptmann und halte das Banner.|Warriors are rising from their graves and marching on a castle far out in the country. Talk to the captain there and hold the banner.
Tote, die Befehle befolgen! Hinter ihnen steht jemand, der selbst nicht sterben kann.|The dead, following orders! Someone stands behind them who cannot die himself.
Der Erzlich war einst der erste Wächter. Er hat sein Leben verlängert, bis nur noch Hunger übrig war. Finde ihn in seiner Gruft und beende das.|The arch-lich was once the first guardian. He prolonged his life until only hunger was left. Find him in his crypt and end this.
Er hat sich bedankt, bevor er zerfiel? Dann war doch noch etwas von ihm übrig. Ein Wächter ruht, zwei fehlen noch.|He thanked you before he crumbled? Then something of him was left after all. One guardian rests, two remain.
Der zweite Wächter hat seinen Tempel im Wasser versenkt, damit niemand hineinkommt. Der Tiefenfürst hütet ihn noch immer. Geh trotzdem hinein.|The second guardian sank his temple beneath the water so that nobody could enter. The lord of the deep still watches over it. Go in anyway.
Du riechst nach Salz und Tang. Und du hast die zweite Hälfte der Tafel! Nur der Name des Sängers fehlt.|You smell of salt and seaweed. And you have the other half of the tablet! Only the singer's name is missing.
Der dritte Wächter wurde selbst zum Sturm. Seine Feste liegt tief unter der Erde, und doch schlagen dort Blitze ein. Bring ihn zur Ruhe.|The third guardian became the storm himself. His keep lies deep underground, and yet lightning strikes there. Lay him to rest.
Hörst du das? Nichts. Kein Wind, kein Vogel. Er ist aufgewacht.|Do you hear that? Nothing. No wind, no birds. He has woken up.
Kein Lied hält ihn mehr. Er wartet auf dem Thron der Leere, und wenn er sich erhebt, bleibt nichts übrig. Nimm alle mit, die dir folgen.|No song can hold him any longer. He waits on the Throne of the Void, and when he rises, nothing will be left. Take everyone who will follow you.
Ihr seid zurück! Ihr seid wirklich zurück! Von heute an erzählt man sich in Birkenhain nicht mehr alte Geschichten. Man erzählt sich eure.|You are back! You are really back! From today on, people in Birkenhain will no longer tell old stories. They will tell yours.
Ich höre mich gerade noch um. Frag mich gleich noch einmal.|I am still asking around. Ask me again in a moment.
Diese Tiere leben draußen in der Umgebung. Friedliche laufen weg, andere wehren sich.|These animals live out in the surrounding area. Peaceful ones run away, others fight back.
einen Brief|a letter
einen Beutel Saatgut|a bag of seeds
eine Kiste Medizin|a crate of medicine
neues Werkzeug|new tools
Du begleitest schon jemanden.|You are already escorting someone.
Du hast jemandem Geleit versprochen: Ihr müsst zu Fuß gehen.|You promised to escort someone: you have to go on foot.
Überfall!|Ambush!
Auftrag gescheitert|Quest failed
Für mich? Darauf habe ich schon gewartet!|For me? I have been waiting for this!
Übergeben|Hand over
Monsterlager|Monster camp
Goblinhütte|Goblin hut
Goblindorf|Goblin village
Orkdorf|Orc village
Orkfestung|Orc fortress
Ogerhöhle|Ogre cave
Hol dir die Beute aus der Truhe|Get the loot from the chest
👤 Ein Held allein: Die Gegner werden schwächer.|👤 One hero alone: enemies grow weaker.
Überfallener Händler|Ambushed merchant
Fahrender Händler|Travelling merchant
Schrein der Kraft|Shrine of Might
Schrein des Lebens|Shrine of Life
Schrein des Windes|Shrine of the Wind
Schrein der Weisheit|Shrine of Wisdom
Segen der Kraft|Blessing of Might
Segen des Lebens|Blessing of Life
Segen des Windes|Blessing of the Wind
Segen der Weisheit|Blessing of Wisdom
+12 % Schaden|+12% damage
+12 % Leben, das sich langsam heilt|+12% health that slowly heals
Ausdauer kommt 60 % schneller zurück|Stamina returns 60% faster
+20 % Erfahrung|+20% experience
Besiege zuerst alle Gegner im Lager.|Defeat all enemies in the camp first.
Besiege zuerst alle Gegner im Lager|Defeat all enemies in the camp first
Vertreibe zuerst die Angreifer.|Drive off the attackers first.
Der Händler hat dir schon gedankt.|The merchant has already thanked you.
Die Truhe ist leer|The chest is empty
Beute des Lagers nehmen|Take the camp's loot
Mit dem Händler sprechen|Talk to the merchant
„Danke noch mal! Sobald das Rad hält, fahre ich weiter.“|"Thanks again! As soon as the wheel holds, I'll be off."
„Hilfe! Halt mir diese Räuber vom Leib!“|"Help! Get these robbers off me!"
Danke! Sobald das Rad hält, fahre ich weiter.|Thanks! As soon as the wheel holds, I'll be off.
Lager geräumt|Camp cleared
Die Truhe steht im großen Zelt|The chest is in the big tent
Händler gerettet|Merchant rescued
Er möchte sich bei dir bedanken|He would like to thank you
Beute des Lagers|Camp loot
„Ohne dich wäre ich verloren gewesen!“|"Without you I would have been lost!"
Labyrinth des Minotaurus|Labyrinth of the Minotaur
Hexengarten|Witch Garden
Eiskrypta|Ice Crypt
Schattenfestung|Shadow Fortress
Glutschmiede|Ember Forge
Grab des Sonnenkönigs|Tomb of the Sun King
Gruft des Erzlichs|Crypt of the Arch-Lich
Tempel der Tiefe|Temple of the Deep
Sturmfeste|Storm Keep
Thron der Leere|Throne of the Void
Blutstein · der Dungeon ist gerade leer|Bloodstone · the dungeon is empty right now
Schweren Modus einschalten 💀|Turn on hard mode 💀
Schweren Modus ausschalten 💀|Turn off hard mode 💀
Verschlossen: Berühre die Runensteine in der Reihenfolge über dem Tor|Locked: touch the rune stones in the order shown above the gate
Lose Mauer eindrücken|Push in the loose wall
Versteckte Truhe öffnen|Open the hidden chest
Das Tor ist offen|The gate is open
Dahinter wartet der Endgegner|The boss is waiting behind it
Falsche Rune! Alle erlöschen|Wrong rune! They all go out
Geheimkammer|Secret chamber
Eine Falle|A trap
Bezwinge zuerst einen Dungeon, dann hört der Blutstein auf dich.|Clear a dungeon first, then the bloodstone will listen to you.
Der Dungeon ist leer. Komm später wieder.|The dungeon is empty. Come back later.
Das geht nur, solange niemand im Dungeon ist.|This only works while nobody is in the dungeon.
Runenstein berühren (türkis)|Touch the rune stone (turquoise)
Runenstein berühren (rosa)|Touch the rune stone (pink)
Runenstein berühren (gelb)|Touch the rune stone (yellow)
Runenstein berühren (violett)|Touch the rune stone (violet)
Burg verteidigt|Castle defended
Burg befreit|Castle liberated
Haltet das Tor!|Hold the gate!
Der Heerführer greift an!|The warlord attacks!
Truhe öffnen|Open chest
Zurück an die Oberfläche|Back to the surface
Versiegelt: Besiege zuerst den Endgegner|Sealed: defeat the boss first
Die Truhe ist versiegelt. Besiege zuerst den Endgegner.|The chest is sealed. Defeat the boss first.
Die Truhe ist leer.|The chest is empty.
Die Burg ist besetzt. Vertreibt zuerst die Angreifer.|The castle is occupied. Drive out the attackers first.
Die Burg wird bereits angegriffen!|The castle is already under attack!
Das brauchst du noch für einen Auftrag.|You still need that for a quest.
Verkaufen kannst du nur bei einem Händler.|You can only sell to a merchant.
Zerlegen kann nur ein Schmied.|Only a blacksmith can dismantle.
Dafür brauchst du einen Schmied.|You need a blacksmith for that.
So etwas Seltenes kann dieser Schmied nicht. Suche eine größere Siedlung.|This blacksmith cannot make anything that rare. Look for a larger settlement.
Wasser (Quelle)|Water (source)
Wasser (fallend)|Water (falling)
Lava (Quelle)|Lava (source)
Lava (fallend)|Lava (falling)
Wolfram|Tungsten
Tantal|Tantalum
Molybdän|Molybdenum
Metallerze|Metal ores
Wertvoll (ab 20 ¢)|Valuable (20 ¢ and up)
Ebene|Plains
Laubwald|Forest
Birkenwald|Birch forest
Herbstwald|Autumn forest
Dunkelwald|Dark forest
Kirschhain|Cherry grove
Mammutwald|Redwood forest
Schneeebene|Snowy plains
Verschneite Taiga|Snowy taiga
Savanne|Savanna
Zypressenhügel|Cypress hills
Wüste|Desert
Palmenstrand|Palm beach
Tropenwald|Rainforest
Sumpf|Swamp
Mangrovensumpf|Mangrove swamp
Aschewüste|Ash desert
Schlackefelder|Slag fields
Eisschild|Ice sheet
Xeno-Hain|Xeno grove
Kristallebene|Crystal plains
Hochgebirge|High mountains
Blumenwiese|Flower meadow
Tafelland|Badlands
Schwefelfelder|Sulfur fields
Obsidianfelder|Obsidian fields
Gletscher|Glacier
Frosttundra|Frost tundra
Pilzwald|Mushroom forest
Aus dem Spiel genommen – die ganze Welt ist frei (vorhandene werden erstattet).|Removed from the game – the whole world is free (existing ones are refunded).
Irgendwo zwischen 20 und 50 m quakt es leise …|Somewhere between 20 and 50 m something quacks softly …
Höhlenböden lohnen einen zweiten Blick.|Cave floors are worth a second look.
Lehm und Kalk bewahren uralte Geheimnisse.|Clay and limestone keep ancient secrets.
Ein Code aus alten Konsolen-Zeiten.|A code from the old console days.
Was ist die Antwort auf alles? Sag es im Chat.|What is the answer to everything? Say it in chat.
Wie weit kann man eigentlich laufen?|How far can you actually walk?
Von oben sieht der Shop ganz anders aus.|The shop looks quite different from above.
Klettern geht nicht nur in Schächten.|Climbing isn't only for shafts.
Tiefer geht es wirklich nicht.|It really doesn't get any deeper.
Manche graben, wenn andere schlafen.|Some dig while others sleep.
Hüpf, hüpf, hüpf …|Hop, hop, hop …
Jeder Cent zählt.|Every cent counts.
Manche Bäder sind viel zu heiß.|Some baths are far too hot.
Bernstein bewahrt manchmal mehr als nur Harz.|Amber sometimes holds more than just resin.
Zeigt oben im Bild die Himmelsrichtung, den Weg zurück zur Basis und die Entfernung.|Shows your heading, the way back to base and the distance at the top of the screen.
oben im Bild siehst du jetzt die Richtung zur Basis.|the direction to your base is now shown at the top of the screen.
In der Schnellleiste wählen + Rechtsklick: an Wände oder auf den Boden setzen – sie erhellen Höhlen. Linksklick nimmt sie wieder ab.|Select in the hotbar + right click: place on walls or the floor – they light up caves. Left click removes them.
Fackel in der Schnellleiste wählen, Rechtsklick an eine Wand oder auf den Boden.|select the torch in the hotbar, right click a wall or the floor.
Wie in Minecraft: an Wände setzen (in der Schnellleiste wählen, Rechtsklick) und hochklettern. Abnehmen mit Linksklick.|Like in Minecraft: place on walls (select in the hotbar, right click) and climb up. Left click removes them.
Leiter in der Schnellleiste wählen, Rechtsklick an eine Wand.|select the ladder in the hotbar, right click a wall.
Deutlich hellere Stirnlampe mit größerer Reichweite unter Tage.|A much brighter headlamp with a longer range underground.
unter Tage siehst du jetzt viel weiter.|you can now see much further underground.
In der Schnellleiste wählen + Rechtsklick: eine Wasser- oder Lavaquelle schöpfen und woanders ausgießen – wie in Minecraft. Wasser auf Lava ergibt Obsidian.|Select in the hotbar + right click: scoop up a water or lava source and pour it out elsewhere – like in Minecraft. Water on lava makes obsidian.
Eimer in der Schnellleiste wählen, Rechtsklick auf eine Quelle.|select the bucket in the hotbar, right click a source.
In der Schnellleiste wählen + Rechtsklick oder jederzeit [F]: an einen Block bis 24 m entfernt schießen und hochziehen lassen.|Select in the hotbar + right click, or press [F] any time: shoot at a block up to 24 m away and get pulled up.
In der Schnellleiste wählen + Rechtsklick oder jederzeit [F].|select in the hotbar + right click, or press [F] any time.
[R]: zeigt 12 s lang alle Erze, Fossilien und Truhen im Umkreis von 14 m durch die Wände an. Abklingzeit 20 s.|[R]: shows all ores, fossils and chests within 14 m through walls for 12 s. Cooldown 20 s.
drücke [R] zum Scannen.|press [R] to scan.
Gemeinsames Zwischenlager zum Selbst-Aufstellen: in der Schnellleiste wählen + Rechtsklick setzt sie, [E] öffnet sie. Ideal tief unten in der Mine.|Shared storage you place yourself: select in the hotbar + right click to place, [E] opens it. Ideal deep down in the mine.
Kiste in der Schnellleiste wählen, Rechtsklick zum Aufstellen.|select the chest in the hotbar, right click to place it.
Förderband in der Schnellleiste wählen, Rechtsklick – das Band läuft in Blickrichtung.|select the conveyor belt in the hotbar, right click – the belt runs in the direction you face.
Weiche für Förderbänder: Passende Items (z. B. Erze, Barren, Kohle) gehen zur Seite auf ein wegführendes Band, alles andere geradeaus. Filter mit [E] einstellen.|A switch for conveyor belts: matching items (e.g. ores, bars, coal) go sideways onto a belt leading away, everything else goes straight on. Set the filter with [E].
Erzsortierer in der Schnellleiste wählen, an das Ende eines Bandes setzen, Filter mit [E].|select the ore sorter in the hotbar, place it at the end of a belt, set the filter with [E].
unter 10.000 m baust du jetzt wieder mit voller Kraft ab.|below 10,000 m you now mine at full power again.
auch in den Magmakammern baust du jetzt mit voller Kraft ab.|you now mine at full power even in the magma chambers.
[G] werfen: sprengt nach 2,5 s einen Krater (Radius 2,6 m) bis Härtestufe 4. Die Ausbeute landet im Rucksack.|[G] to throw: blasts a crater after 2.5 s (radius 2.6 m) up to hardness 4. The yield goes into your backpack.
Taste [8] oder [G] zum Werfen.|key [8] or [G] to throw.
Kritische Treffer|Critical hits
+20 % Abbaukraft pro Stufe|+20 % mining power per level
+12 % Chance auf +1 Ressource pro Block|+12 % chance of +1 resource per block
+40 Plätze pro Stufe|+40 slots per level
Schnellere Ressourcensammlung: Rucksack per [V] von überall einlagern (Abklingzeit sinkt pro Stufe)|Faster collecting: store your backpack from anywhere with [V] (cooldown drops per level)
Die Schaufel ist auf Erde viel schneller als die Spitzhacke – wechsle mit [1] und [2].|The shovel is much faster on dirt than the pickaxe – switch with [1] and [2].
Ab 10 m Tiefe findest du Kalkstein – daraus werden Steinwerkzeuge.|From 10 m down you'll find limestone – it makes stone tools.
Jeder Seed erzeugt eigene Höhlensysteme. Höhlen sparen viel Grabarbeit!|Every seed creates its own cave systems. Caves save a lot of digging!
Leitern aus der Schnellleiste bringen dich sicher zurück nach oben, [H] teleportiert dich zum Startpunkt.|Ladders from the hotbar bring you safely back up, [H] teleports you to the start point.
Manche Errungenschaften sind versteckt. Augen (und Ohren) offen halten …|Some achievements are hidden. Keep your eyes (and ears) open …
Ein voller Rucksack ist kein Problem: Blöcke fallen als Items auf den Boden.|A full backpack is no problem: blocks drop to the ground as items.
Auf Höhlenböden liegt manchmal etwas Wertvolles.|Sometimes something valuable lies on cave floors.
TURN-Konfiguration ist kein gültiges JSON.|The TURN configuration is not valid JSON.
Standard: Einladungscodes laufen verschlüsselt über öffentliche Gratis-Server – das Spiel selbst direkt zwischen den PCs. Nur für einen eigenen Lobby-Server etwas eintragen.|Default: invite codes run encrypted over free public servers – the game itself runs directly between the PCs. Only enter something for your own lobby server.
Alle Welten samt Fortschritt in eine Datei – z. B. zum Umziehen vom Browser in die App|All worlds and progress in one file – e.g. to move from the browser to the app
Welt- oder Sammel-Datei laden|Load a world or collection file
Zufälliger Seed|Random seed
passend zum Ort|matching the place
Blöcke|blocks
nicht freigeschaltet|not unlocked
alle erledigt|all done
● noch nicht gespeichert|● not saved yet
: Deine Simulation ist maßgeblich. Alle 2 Minuten und nach wichtigen Ereignissen wird ein Snapshot gespeichert und an alle Mitspieler verteilt.|: Your simulation is authoritative. A snapshot is saved every 2 minutes and after important events and sent to all players.
Du bist Host: Deine Simulation ist maßgeblich. Alle 2 Minuten und nach wichtigen Ereignissen wird ein Snapshot gespeichert und an alle Mitspieler verteilt.|You are the host: your simulation is authoritative. A snapshot is saved every 2 minutes and after important events and sent to all players.
Du bist Host|You are the host
: Du speicherst automatisch eine vollständige Kopie der Welt. Nach Ende der Sitzung kannst du sie im Hauptmenü selbst hosten.|: You automatically save a full copy of the world. After the session you can host it yourself from the main menu.
(Host, du)|(host, you)
älter|older
noch keine|none yet
noch nicht gespeichert|not saved yet
Schließen|Close
Ändern|Change
Welt|World
Credits, Lager und Forschung reisen mit|Credits, storage and research travel with you
aus dieser Sitzung entfernen? Er kann bis zum Neustart der Lobby nicht wieder beitreten.|from this session? They can't rejoin until the lobby is restarted.
Aktuelles Stück ausblenden und das nächste starten|Fade out the current track and start the next one
Nur ein einziges pro Welt …|Only a single one per world …
Entsteht, wenn Wasser auf eine Lavaquelle trifft|Forms when water meets a lava source
Entsteht, wenn Wasser auf fließende Lava trifft|Forms when water meets flowing lava
Shop → Ausrüstung|Shop → Gear
ab 600 m im Shop|in the shop from 600 m
im Shop erhältlich|available in the shop
(nicht gekauft)|(not bought)
Klicke auf einen Stapel für Details.|Click a stack for details.
Sprünge|Jumps
Blöcke mit Dynamit|Blocks with dynamite
alle Spieler|all players
Blöcke abgebaut|Blocks mined
Vermögen|Net worth
wird aufgenommen|is picked up
wird nicht aufgenommen|is not picked up
Noch keine Aufträge – sie erscheinen in Kürze.|No contracts yet – they will appear shortly.
Noch nicht genug|Not enough yet
Welt (gemeinsam)|World (shared)
Wähle aus, was und wie viel du verkaufen willst. Erlöse fließen in die gemeinsame Kasse aller Spieler.|Choose what and how much you want to sell. Proceeds go to the shared account of all players.
Kunden bestellen jeden Tag neue Rohstoffe – und zahlen deutlich mehr als beim normalen Verkauf.|Customers order new resources every day – and pay much more than a normal sale.
Erfüllte Aufträge insgesamt:|Contracts completed in total:
In die Schnellleiste ziehen|Drag to the hotbar
+ Granulit, Nickel, Molybdän|+ granulite, nickel, molybdenum
Neues Design unter Einstellungen → Shop-Design wählbar.|New design available under Settings → Shop design.
Diese Maschine existiert nicht mehr.|This machine no longer exists.
Eingefüllt:|Filled in:
Wird bei Strommangel zuerst versorgt|Supplied first when power is short
Bekommt bei Strommangel als Letzte Strom|Gets power last when power is short
Maschine anhalten – verbraucht dann keinen Strom und keinen Brennstoff|Stop the machine – it then uses no power and no fuel
wird verworfen|is discarded
wird behalten|is kept
Diese Kiste gibt es nicht mehr.|This chest no longer exists.
Wird sie abgebaut, fällt der Inhalt heraus.|If it is removed, its contents drop out.
Diesen Sortierer gibt es nicht mehr.|This sorter no longer exists.
Ein Förderband führt|A conveyor belt leads
den Sortierer. Items, die zum Filter passen, gehen auf ein Band, das|the sorter. Items that match the filter go onto a belt that leads
zur Seite|sideways
. Fehlt das passende Band, staut sich das Item.|. If the matching belt is missing, the item jams.
▲ lädt|▲ charging
· [Shift+E] Rucksack einfüllen|· [Shift+E] fill from backpack
· langsam – Schaufel [1] ist schneller|· slow – shovel [1] is faster
· kein Verbraucher|· no consumer
Stück|pcs
· Nicht im Rucksack|· Not in backpack
Kiste öffnen|Open chest
Läuft der Server (npm run dev)?|Is the server running (npm run dev)?
Die Welt wird gespeichert und alle Mitspieler erhalten den finalen Stand. Danach kann jeder Mitspieler die Welt mit seiner Kopie selbst hosten.|The world is saved and all players receive the final state. After that every player can host the world from their own copy.
Deine lokale Weltkopie und dein persönlicher Spielstand werden gespeichert.|Your local world copy and your personal progress are saved.
Der Host ist nicht mehr erreichbar – du übernimmst die Welt als Host.|The host is no longer reachable – you take over the world as host.
Hauptmenü|Main menu
Die Welt wird gespeichert.|The world is being saved.
übernimmt automatisch als Host – die anderen spielen mit demselben Einladungscode weiter.|takes over as host automatically – the others keep playing with the same invite code.
Deine vollständige Weltkopie|Your full world copy
Welt nicht gefunden.|World not found.
Neuester Stand aus dem Wiederherstellungspunkt geladen.|Latest state loaded from the recovery point.
⚠️ Neuerer Stand auf deinem Gerät|⚠️ Newer state on your device
– hier neuer vorhanden, wird gesichert|– newer here, will be backed up
– ersetzt älteren Stand|– replaces an older state
Übernehmen|Apply
Empfehlung: Abbrechen und selbst hosten, damit keine Fortschritte verloren gehen.|Recommended: cancel and host it yourself so no progress is lost.
Wenn du trotzdem beitrittst, wird deine neuere Kopie vorher automatisch als Backup gesichert.|If you join anyway, your newer copy is backed up automatically first.
Achtung: Du hast bereits einen|Careful: you already have a
vom Host entfernt|removed by the host
Hier ist kein Platz für eine Leiter.|There is no room for a ladder here.
Die Leiter braucht eine Wand dahinter.|The ladder needs a wall behind it.
Hier ist kein Platz für eine Fackel.|There is no room for a torch here.
Die Fackel braucht einen festen Block.|The torch needs a solid block.
Hier ist keine Quelle – nur Quellblöcke lassen sich schöpfen.|There is no source here – only source blocks can be scooped up.
Hier lässt sich nichts ausgießen.|You can't pour anything out here.
Unterschiedliche Spielversionen – bitte beide Spieler aktualisieren.|Different game versions – both players please update.
Die Welt ist voll.|The world is full.
Dieses Fenster konnte nicht angezeigt werden.|This window could not be displayed.
Im Spiel ist ein Fehler aufgetreten. Es läuft weiter, speichere zur Sicherheit mit F5.|Something went wrong in the game. It keeps running, but save with F5 to be safe.
Diesen Auftrag gibt es nicht mehr.|This contract no longer exists.
Rohrpost-Upgrade benötigt.|Tube mail upgrade required.
Dieses Werkzeug besitzt du bereits.|You already own this tool.
Erst die vorherige Ausbaustufe kaufen.|Buy the previous level first.
Diese Maschine ist noch nicht verfügbar.|This machine is not available yet.
Hier ist jetzt euer Startpunkt.|This is your start point now.
Das lässt sich nicht setzen.|That can't be placed.
Da hängt schon etwas.|Something is already attached there.
Da steht eine Maschine.|There is a machine there.
Die Kiste ist zu weit weg.|The chest is too far away.
Höchstens 40 Wegpunkte – lösche erst einen alten.|At most 40 waypoints – delete an old one first.
Keine Leitern mehr – Werkzeug wieder in der Hand.|No ladders left – tool back in hand.
Keine Fackeln mehr – Werkzeug wieder in der Hand.|No torches left – tool back in hand.
Der Host hat dich aus der Welt entfernt.|The host removed you from the world.
Nur der Host kann eine Lobby öffnen.|Only the host can open a lobby.
Verbindung zum Relay-Server verloren.|Connection to the relay server lost.
Keine direkte Verbindung zum Host möglich – eines der Netzwerke blockiert sie (z. B. Firmen-/Uni-Netz oder Mobilfunk-Hotspot). Anderes Netzwerk probieren oder unter „Netzwerk (erweitert)“ einen TURN-Server eintragen.|No direct connection to the host possible – one of the networks blocks it (e.g. company/university network or mobile hotspot). Try another network or enter a TURN server under “Network (advanced)”.
Verbindung zum Host konnte nicht aufgebaut werden.|Could not connect to the host.
Keine direkte Verbindung möglich|No direct connection possible
Keiner der öffentlichen Lobby-Server ist erreichbar. Besteht eine Internetverbindung?|None of the public lobby servers can be reached. Are you online?
Die öffentlichen Lobby-Server sind gerade nicht erreichbar.|The public lobby servers can't be reached right now.
Kein offenes Spiel mit diesem Einladungscode gefunden. Hat der Host die Lobby geöffnet?|No open game found with this invite code. Has the host opened the lobby?
Zeitüberschreitung beim Verbinden mit dem Lobby-Server.|Timed out connecting to the lobby server.
Verbindung zum Lobby-Server geschlossen.|Connection to the lobby server closed.
Lobby-Server antwortet nicht.|The lobby server is not responding.
Keine Fackeln mehr – im Shop [E] unter „Ausrüstung“ kaufen.|No torches left – buy more in the shop [E] under “Gear”.
Fackeln an eine Wand oder auf den Boden setzen.|Place torches on a wall or the floor.
Kein Eimer – im Shop [E] unter „Ausrüstung“ kaufen.|No bucket – buy one in the shop [E] under “Gear”.
Ziele auf eine Wasser- oder Lavaquelle (ruhige Oberfläche).|Aim at a water or lava source (calm surface).
Kein Dynamit – im Shop [E] unter „Ausrüstung“ kaufen.|No dynamite – buy some in the shop [E] under “Gear”.
Kein Erzscanner – im Shop [E] unter „Ausrüstung“ (180 ¢ + 5 Quarz).|No ore scanner – in the shop [E] under “Gear” (180 ¢ + 5 quartz).
Keine Leitern mehr – im Shop [E] kaufen.|No ladders left – buy more in the shop [E].
Leitern nur an Wände setzen (seitlich auf einen Block zielen).|Place ladders on walls only (aim at the side of a block).
Kein Enterhaken – im Shop [E] unter „Ausrüstung“ kaufen.|No grappling hook – buy one in the shop [E] under “Gear”.
Die Welt läuft gerade nur lokal. Öffne eine Lobby, damit bis zu 5 Freunde beitreten können.|The world is only running locally right now. Open a lobby so up to 5 friends can join.
Du (Blickrichtung)|You (view direction)
Mitspieler|Teammates
Zuhause|Home
Verkauf|Selling
Maschine läuft|Machine running
Maschine: Problem|Machine: problem
Legende|Legend
Hier setzen|Set here
Zu mir|Back to me
Näher heran|Zoom in
Weiter weg|Zoom out
Auf der Karte zeigen|Show on map
Klick auf die Karte setzt einen Wegpunkt für alle. Ziehen verschiebt, Mausrad zoomt.|Click the map to set a waypoint for everyone. Drag to move, scroll to zoom.
Tuffstein|Tuff
Bambuswald|Bamboo forest
Bambus|Bamboo
Bambuslaub|Bamboo leaves
Panda|Panda
Salzgestein|Rock salt
Magmatit|Magmatite
Glutmantel|Ember mantle
Plasmagestein|Plasma rock
Blaueis|Blue ice
Kryo-Schiefer|Cryo slate
Hochdruckeis|High-pressure ice
Leuchtkristallgestein|Glow crystal rock
Myzelgestein|Mycelium rock
Resonanzstein|Resonance stone
Feueropal|Fire opal
Manganerz|Manganese ore
Mangan|Manganese
Methanhydrat|Methane hydrate
Kalisalz|Potash
Borax|Borax
Aquamarin|Aquamarine
Leuchtkristall|Glow crystal
Sporenkapsel|Spore capsule
Resonanzkristall|Resonance crystal
Meteoreisen|Meteoric iron
Plasmaader|Plasma vein
Tuff & Feueropal|Tuff & fire opal
Schmelzzone|Melt zone
Salzstock|Salt dome
Unterirdischer Ozean|Underground ocean
Leuchtkristall-Höhlen|Glow crystal caves
Plasma-Adern|Plasma veins
Maschine abbauen / Basis versetzen|Remove machine / move base
versetzen|move
🏗 Basis versetzen?|🏗 Move the base?
Abgebaute Gebäude stellst du mit [B] an einem neuen Platz wieder auf. So lange kann niemand sie benutzen.|Put dismantled buildings up again at a new spot with [B]. Until then nobody can use them.
Der Inhalt des Lagers bleibt vollständig erhalten.|Everything in storage is kept.
Der Startpunkt und die Rückkehr [H] ziehen mit dem Lager um.|The starting point and the return [H] move along with the storage.
Nur der Host kann die Basis versetzen.|Only the host can move the base.
[R] drehen · [B] später aufstellen|[R] rotate · [B] place it later
Unbekanntes Gebäude.|Unknown building.
Dieses Gebäude steht schon.|This building is already standing.
Nur an der Oberfläche möglich.|Only possible on the surface.
Zu nah am Rand der Welt.|Too close to the edge of the world.
Da steht jemand.|Someone is standing there.
Zu nah an einem anderen Gebäude der Basis.|Too close to another base building.
Im Umkreis von 5 Blöcken steht noch eine Maschine.|There is still a machine within 5 blocks.
Im Umkreis von 5 Blöcken stehen noch selbst gesetzte Blöcke oder Kisten.|There are still placed blocks or chests within 5 blocks.
Das Gelände ist hier zu steil.|The terrain is too steep here.
Der Boden fällt hier zu tief ab.|The ground drops too far here.
Jeder Planet ist eine eigene Welt mit eigenen Schichten und Erzen.|Every planet is its own world with its own layers and ores.
Der Automatische Bagger übernimmt – seine Upgrades durchbrechen härteres Gestein.|The automatic excavator takes over – its upgrades break through harder rock.
Grenzen gibt es nicht mehr – ihr könnt überall abbauen und bauen.|There are no borders anymore – you can mine and build anywhere.
Vermessungsturm|Survey tower
Hier ist die Welt zu Ende.|This is the end of the world.
Maschinen arbeiten nur, solange jemand aktiv spielt – wer 3 Minuten nichts tut, pausiert sie.|Machines only work while someone is actively playing – 3 minutes of inactivity pauses them.
▶ Maschinen laufen wieder.|▶ Machines are running again.
⏸ Maschinen pausiert – niemand spielt gerade aktiv.|⏸ Machines paused – nobody is actively playing.
Doppelte Kraft|Double power
+50 % Tempo|+50 % speed
Bergbau-Händler|Mining Trader
Handelskontor|Trading Post
Nächster Ausbau|Next expansion
🏆 Höchste Ausbaustufe|🏆 Highest expansion stage
Licht & Orientierung|Light & navigation
Klettern & Sprengen|Climbing & blasting
Logistik & Strom|Logistics & power
Abbau|Mining
Stromversorgung|Power supply
Verarbeitung|Processing
Persönlich|Personal
Einmalig|One-time
Kaufbar|Buyable
Zu teuer|Too expensive
Gesperrt|Locked
✓ Erforscht|✓ Researched
✓ Maximal|✓ Maxed
Kosten:|Cost:
Wähle einen Artikel.|Choose an item.
🛒 Kaufen|🛒 Buy
🛒 Bausatz kaufen|🛒 Buy kit
🛒 Erforschen|🛒 Research
🛒 Noch nicht genug|🛒 Not enough yet
Kommt in einer späteren Phase|Coming in a later phase
nur oberirdisch|surface only
ohne Brennstoff|no fuel needed
Mast ↔ Mast 20 m|Pole ↔ pole 20 m
Mast ↔ Maschine 12 m|Pole ↔ machine 12 m
Weiche Böden: Gras, Erde, Sand, Lehm, Feuerstein.|Soft ground: grass, dirt, sand, clay, flint.
Holz & Kakteen – rund 3× schneller als mit der Spitzhacke.|Wood & cacti – about 3× faster than with the pickaxe.
Gestein, Kalkstein, Kohle, Kupfer, Quarz|stone, limestone, coal, copper, quartz
+ Tiefengestein, Eisen, Zinn|+ deepstone, iron, tin
+ Granit, Silber, Gold|+ granite, silver, gold
alles bis Basalt & Platin|everything up to basalt & platinum
+ Titan, Abyssit, Uran, Seltene Erden|+ titanium, abyssite, uranium, rare earths
+ Xenogestein, Xenit|+ xenostone, xenite
+ Kernkristall (alles)|+ core crystal (everything)
Ausrüstung für unter Tage. Festgesteckt? [H] bringt dich jederzeit zum Startpunkt.|Equipment for underground. Stuck? [H] takes you back to the start at any time.
Bausätze liegen im gemeinsamen Lager, aufstellen mit [B]. Strom an der Oberfläche per Kabel (Windrad, Generator, Strommasten), unter Tage mit Akkus aus der Wallbox. Abbaumaschinen füllen eine Kiste direkt daneben.|Kits go to the shared storage, place them with [B]. Power on the surface by cable (wind turbine, generator, power poles), underground with batteries from the wallbox. Mining machines fill a chest right next to them.
Forschung gilt für die ganze Welt und alle Mitspieler – für immer. Bezahlt mit Credits und Barren aus dem gemeinsamen Lager.|Research applies to the whole world and all players – forever. Paid with credits and bars from the shared storage.
Maschinenwerkzeug|Machine tool
Maschinen­werkzeug|Machine­tool
Gräbt weiche Böden schnell ab (Gras, Erde, Sand, Lehm, Feuerstein). Kein Gestein, keine Erze.|Digs soft ground quickly (grass, dirt, sand, clay, flint). No rock, no ores.
Für Gestein und Erze. Je besser das Material, desto härtere Erze. Weiche Böden gehen nur langsam.|For rock and ores. The better the material, the harder the ores. Soft ground only goes slowly.
Für die tiefen, fremdartigen Schichten ab 600 m. Baut alles bis zur eigenen Härtestufe ab.|For the deep, alien layers from 600 m. Mines everything up to its own hardness tier.
Shop-Design|Shop design
Automatisch|Automatic
freigeschaltet|unlocked
aktiv|active
Neue Designs schaltet ihr mit dem Spielfortschritt frei: Handelskontor ab 150 m Tiefe oder 3 Forschungen, Mining Corporation ab 600 m Tiefe oder 10 Forschungen. Einmal freigeschaltet, bleiben sie für dich in allen Welten verfügbar.|New designs unlock as you progress: Trading Post from 150 m depth or 3 research projects, Mining Corporation from 600 m depth or 10 research projects. Once unlocked, they stay available to you in every world.
+10 m Reichweite|+10 m range
Reichweite|Range
Spielen / Hosten|Play / Host
▶ Spielen / Hosten|▶ Play / Host
Kooperatives Bergbau-, Idle- & Automatisierungsspiel|Cooperative mining, idle & automation game
Deine Welten|Your worlds
Neue Welt|New world
Welt erstellen & starten|Create & start world
Keine Welten vorhanden.|No worlds yet.
Noch keine Welten|No worlds yet
Erstelle rechts eine neue Welt oder tritt einem Freund bei – du erhältst dann automatisch eine eigene Kopie seiner Welt.|Create a new world on the right or join a friend – you automatically get your own copy of their world.
Welt importieren|Import world
Welt exportieren|Export world
⤓ Importieren|⤓ Import
⤒ Alle exportieren|⤒ Export all
Welt löschen?|Delete world?
Welt importiert.|World imported.
Beitreten|Join
Einladungscode|Invite code
Mit Code beitreten|Join with code
Spielername|Player name
Name gespeichert.|Name saved.
Bitte einen 6-stelligen Einladungscode eingeben.|Please enter a 6-character invite code.
Der Einladungscode hat 6 Zeichen.|The invite code has 6 characters.
Den Einladungscode zeigt der Host im Menü unter „Multiplayer“.|The host finds the invite code in the menu under “Multiplayer”.
🌐 Netzwerk (erweitert)|🌐 Network (advanced)
Eigener Lobby-Server (optional)|Own lobby server (optional)
TURN-Server (JSON, optional)|TURN server (JSON, optional)
Netzwerk speichern|Save network
Netzwerkeinstellungen gespeichert.|Network settings saved.
⌨ Steuerung|⌨ Controls
⌨️ Steuerung|⌨️ Controls
Steuerung|Controls
Seed|Seed
– bestimmt Höhlen, Biome & Erzadern|– defines caves, biomes & ore veins
Lade Welt…|Loading world…
Lade Weltstand…|Loading world state…
Lade…|Loading…
Verbinde mit Lobby-Server…|Connecting to lobby server…
Prüfe Weltversion beim Lobby-Server…|Checking world version with the lobby server…
Öffne Lobby…|Opening lobby…

Spiel|Game
Erfolge|Achievements
Multiplayer|Multiplayer
Planeten|Planets
Einstellungen|Settings
Pause|Pause
PAUSE|PAUSE
Weiterspielen|Resume
Jetzt speichern|Save now
Zum Startpunkt|Back to spawn
Zurück zum Startpunkt|Back to spawn
⏻ Sitzung beenden|⏻ End session
⏻ Welt verlassen|⏻ Leave world
Sitzung beenden?|End session?
Welt verlassen?|Leave world?
Beenden & speichern|Quit & save
Abbrechen|Cancel
OK|OK
Start!|Launch!
Trotzdem beitreten|Join anyway
Trotzdem hosten|Host anyway
Trotzdem hosten?|Host anyway?
[Esc] Menü · [F1] Steuerung|[Esc] Menu · [F1] Controls
Rückkehr zur Basis…|Returning to base…
[H] bricht ab|[H] cancels
Rückkehr abgebrochen.|Return cancelled.
Zurück zur letzten Stelle|Back to the last spot
So bekommt ihr es|How to get it
Bäume fällen|Chop down trees
Einschalten|Switch on
Ausschalten|Switch off
Fernsteuerung|Remote control
Maschinen von überall be- und entladen (Inventar → Maschinen).|Load and unload machines from anywhere (inventory → machines).
Fernsteuerung aktiv|Remote control active
Unter „Steuern“ könnt ihr jede Maschine von hier aus be- und entladen.|Use “Control” to load and unload any machine from here.
Fernsteuerung noch nicht erforscht|Remote control not researched yet
Ein- und Ausschalten geht schon von hier. Be- und entladen von überall schaltet ihr im Shop unter „Forschung“ frei.|You can already switch machines on and off from here. Unlock loading and unloading from anywhere in the shop under “Research”.
Steuern|Control
Du bist zu weit von der Maschine weg. Mit der Forschung „Fernsteuerung“ geht es von überall.|You are too far away from the machine. With the research “Remote control” it works from anywhere.
Nachricht oder /Befehl… (Enter)|Message or /command… (Enter)
<Name>|<name>
Zu einem anderen Planeten wechseln (nur Host)|Switch to another planet (host only)
Alle Planeten auflisten|List all planets
Spiel speichern|Save the game
Alle Befehle anzeigen|Show all commands
Ihr seid hier|You are here
Nimm erst ein Werkzeug in die Hand.|Take a tool in your hand first.
<Spieler>|<player>
Zu einem Mitspieler teleportieren|Teleport to another player
Außer dir ist gerade niemand in der Welt.|There is nobody else in this world right now.
Zu welchem Spieler? Zur Auswahl stehen:|To which player? You can choose from:
Der Name ist nicht eindeutig. Zur Auswahl stehen:|That name is not unique. You can choose from:
Diesen Spieler gibt es hier nicht. Zur Auswahl stehen:|That player is not here. You can choose from:
Dieser Spieler ist auf einem anderen Planeten:|That player is on another planet:
Steig erst aus der Rakete aus.|Leave the rocket first.
Teleportiert zu|Teleported to
Lava-Schutz an- oder ausschalten (nur für dich)|Turn lava protection on or off (only for you)
Lava-Schutz ist an: Lava macht dir nichts mehr aus.|Lava protection is on: lava no longer hurts you.
Lava-Schutz ist aus: Lava ist wieder heiß.|Lava protection is off: lava is hot again.
Nur der Host kann den Planeten per Befehl wechseln.|Only the host can switch planets with a command.
Es startet gerade eine Rakete – warte, bis sie weg ist.|A rocket is launching right now – wait until it is gone.
<Material> <Menge>|<material> <amount>
<Menge>|<amount>
Credits in die gemeinsame Kasse legen (nur Host)|Add credits to the shared account (host only)
Energiekerne in die gemeinsame Kasse legen (nur Host)|Add energy cores to the shared account (host only)
Forschung freischalten, auch alle auf einmal (nur Host)|Unlock research, or all of it at once (host only)
Werkzeug für dich, auch die besten auf einmal (nur Host)|Get a tool, or the best ones at once (host only)
Beschichtungen bis zu dieser Stufe auftragen (nur Host)|Apply coatings up to this level (host only)
Alles freischalten|Unlock everything
Die besten Werkzeuge|The best tools
Alle Beschichtungen|All coatings
Diesen Befehl darf nur der Host benutzen.|Only the host can use this command.
Wie viel? Zum Beispiel:|How much? For example:
In der gemeinsamen Kasse:|In the shared account:
Neue Energiekerne:|New energy cores:
Das gibt es nicht. Zum Beispiel:|That does not exist. For example:
Was genau? Zum Beispiel:|Which one? For example:
Das habt ihr schon:|You already have this:
Das hast du schon:|You already have this:
Erforscht:|Researched:
Alle Forschungen sind freigeschaltet.|All research is unlocked.
Neues Werkzeug:|New tool:
Beschichtungen aufgetragen bis:|Coatings applied up to:
Zum Abbauen brauchst du dazu den letzten Bohrer:|To mine with them you also need the last drill:
Material in deinen Rucksack legen (nur Host)|Put material into your backpack (host only)
Material ins gemeinsame Lager legen, etwa für Rakete und Maschinen (nur Host)|Put material into the shared storage, e.g. for the rocket and machines (host only)
Nur der Host kann sich Material geben.|Only the host can spawn material.
Welches Material und wie viel? Zum Beispiel:|Which material and how much? For example:
Ausrüstung passt nicht ins Lager, nimm dafür|Equipment does not go into the storage, use this instead:
Dieses Material gibt es nicht:|This material does not exist:
In deinem Rucksack:|In your backpack:
Im gemeinsamen Lager:|In the shared storage:
Der Rucksack ist voll, im gemeinsamen Lager:|Your backpack is full, in the shared storage:
Diesen Planeten gibt es nicht. Zur Auswahl stehen:|This planet does not exist. You can choose from:
Welcher Planet? Zur Auswahl stehen:|Which planet? You can choose from:
Diesen Befehl gibt es nicht. Alle Befehle zeigt|This command does not exist. For all commands type
Konsole: Befehle wie /planet ignis, Liste mit /hilfe|Console: commands such as /planet ignis, list with /help

Lobby öffnen|Open lobby
Lobby schließen|Close lobby
Lobby geöffnet|Lobby open
🔌 Verbindung testen|🔌 Test connection
⏳ Teste Verbindung … (bis zu 8 s)|⏳ Testing connection … (up to 8 s)
Code kopiert.|Code copied.
Kopieren nicht möglich – bitte abschreiben.|Copying not possible – please write it down.
Spieler|Players
Spieler entfernen|Remove player
Verbindung:|Connection:
direkt (WebRTC)|direct (WebRTC)
über Relay-Server|via relay server
Verbunden mit Welt|Connected to world
Lobby geschlossen. Die Welt läuft lokal weiter.|Lobby closed. The world keeps running locally.
Online-Multiplayer sollte funktionieren.|Online multiplayer should work.
Online-Multiplayer funktioniert wahrscheinlich, aber eingeschränkt.|Online multiplayer probably works, but limited.
Keine Verbindung zum Lobby-Server.|No connection to the lobby server.
Verbindung verloren|Connection lost
Erneut verbinden|Reconnect
Der Host hat die Sitzung beendet.|The host ended the session.
Der Host hat die Sitzung verlassen.|The host left the session.
Der Host antwortet nicht.|The host is not responding.

Steuerung|Controls
Mausempfindlichkeit|Mouse sensitivity
Maus-Y invertieren|Invert mouse Y
Tastenbelegung|Key bindings
⌨ Ändern|⌨ Change
⌨ Schließen|⌨ Close
Standard|Default
Taste drücken…|Press a key…
Esc, F1, F5, Tab und 1–9 sind fest belegt.|Esc, F1, F5, Tab and 1–9 are fixed.
Rot markierte Aktionen teilen sich eine Taste – bitte eine davon ändern.|Actions marked red share a key – please change one of them.
Grafik & Ton|Graphics & sound
Grafikqualität|Graphics quality
Niedrig|Low
Mittel|Medium
Hoch|High
Ultra|Ultra
Niedrig/Mittel: geringere Sichtweite und Auflösung – hilft auf schwachen Laptops. Hoch: Spiegelungen im Wasser (unten einzeln schaltbar) und Kantenglättung. Ultra: zusätzlich Schatten von Sonne und Mond und leuchtende Lichter.|Low/Medium: shorter view distance and resolution – helps on weak laptops. High: water reflections (separate switch below) and anti-aliasing. Ultra: also sun and moon shadows and glowing lights.
Spiegelungen im Wasser|Water reflections
Auflösung automatisch anpassen|Adjust resolution automatically
Läuft das Spiel zu langsam, wird das 3D-Bild etwas gröber und später wieder scharf. Schrift und Fenster bleiben immer scharf.|If the game runs too slowly, the 3D image gets slightly coarser and sharpens again later. Text and windows always stay sharp.
Sichtweite|View distance
Weit|Far
So weit werden einzelne Blöcke gezeigt, dahinter folgt eine einfache Fernsicht. Kurz bringt am meisten FPS. Automatisch richtet sich nach der Grafikqualität.|How far individual blocks are shown; beyond that comes a simple distant view. Short gives the most FPS. Automatic follows the graphics quality.
Bäume, Tiere, Gebäude und Himmel spiegeln sich in Flüssen und Seen. Aus: mehr FPS in Wassernähe.|Trees, animals, buildings and the sky are mirrored in rivers and lakes. Off: more FPS near water.
Bildrate (FPS) anzeigen|Show frame rate (FPS)
Sichtfeld (FOV)|Field of view (FOV)
Lautstärke|Volume
Musik|Music
Für schwache Rechner: weniger Details, gröberes Bild.|For slow computers: less detail, coarser image.
Ausgewogen: normale Auflösung, einfacheres Wasser.|Balanced: normal resolution, simpler water.
Volle Auflösung, schönes Wasser und glatte Kanten.|Full resolution, beautiful water and smooth edges.
Wie Hoch, dazu Schatten und leuchtende Lichter.|Like High, plus shadows and glowing lights.
Richtet sich nach der Grafikqualität.|Follows the graphics quality.
Bringt am meisten Bilder pro Sekunde.|Gives the most frames per second.
Guter Mittelweg für die meisten Rechner.|A good middle ground for most computers.
Weite Aussicht, braucht einen schnellen Rechner.|Wide view, needs a fast computer.
Sichtfeld|Field of view
Wie breit du siehst. Höher zeigt mehr an den Seiten.|How wide you see. Higher shows more at the sides.
Bäume und Himmel spiegeln sich. Aus: mehr Bilder pro Sekunde am Wasser.|Trees and sky are reflected. Off: more frames per second near water.
Auflösung automatisch|Automatic resolution
Macht das 3D-Bild kurz gröber, wenn es ruckelt. Schrift bleibt scharf.|Makes the 3D image briefly coarser when it stutters. Text stays sharp.
Bildrate anzeigen|Show frame rate
Zeigt die Bilder pro Sekunde oben rechts.|Shows the frames per second at the top right.
Grafik|Graphics
Ton|Sound
Hilfe|Help
Geräusche|Sounds
Lautstärke von Schritten, Maschinen und Umgebung.|Volume of footsteps, machines and surroundings.
Lautstärke des Soundtracks.|Volume of the soundtrack.
Alle Soundtracks, Favoriten und Reihenfolge.|All soundtracks, favourites and order.
Zeigt unten rechts, welches Stück läuft.|Shows at the bottom right which track is playing.
Wie schnell sich der Blick mit der Maus dreht.|How fast the view turns with the mouse.
Maus-Y umkehren|Invert mouse Y
Maus nach vorn schaut nach unten.|Mouse forward looks down.
Läuft Stufen von einem Block ohne Springen hinauf.|Walks up one-block steps without jumping.
Alle Tasten im Überblick|All keys at a glance
Auch für den Controller. Im Spiel jederzeit mit F1.|Also for the controller. Any time in the game with F1.
Alle Tasten im Überblick, auch für den Controller.|All keys at a glance, including the controller.
Ansehen|View
Klicke auf eine Taste und drücke die neue. Esc, F1, F5, Tab und 1–9 sind fest belegt.|Click a key and press the new one. Esc, F1, F5, Tab and 1–9 are fixed.
Vergrößert Schrift, Fenster und Anzeigen.|Enlarges text, windows and displays.
Gilt sofort für das ganze Spiel.|Applies to the whole game right away.
Farbenblind: Blau und Orange statt Grün und Rot.|Colour-blind: blue and orange instead of green and red.
Dunklere Flächen, hellere Schrift, deutliche Ränder.|Darker surfaces, brighter text, clear borders.
Weitere Designs schaltest du mit Tiefe und Forschung frei.|Unlock more designs with depth and research.
Charakter|Character
So sehen dich deine Mitspieler.|This is how your teammates see you.
Gestalten|Customise
Für Chat, Karte und Rangliste. Farben deiner Mitspieler sind gesperrt.|For chat, map and leaderboard. Your teammates' colours are locked.
Vor Käufen nachfragen|Ask before purchases
Fragt nach, bevor ein Kauf Material aus dem gemeinsamen Lager nimmt.|Asks before a purchase takes material from the shared storage.
Tutorial-Tipps|Tutorial tips
Version|Version
Updates kommen beim Start automatisch.|Updates arrive automatically at start-up.
Fehlerprotokoll|Error log
Bei Problemen mitschicken. Enthält nur technische Meldungen.|Send it along when something goes wrong. Contains only technical messages.
/ Einstellungen|/ Settings
Einstellung suchen…|Search settings…
Zurücksetzen|Reset
Wirklich zurücksetzen?|Really reset?
Nur diesen Bereich auf die Standardwerte setzen|Reset only this section to its defaults
Zum Menü|To the menu
Standardwerte wiederhergestellt.|Defaults restored.
Nichts gefunden. Versuche es mit einem anderen Wort.|Nothing found. Try another word.
An|On
Musikplayer|Music player
Öffnen|Open
Läuft gerade|Now playing
Alben|Albums
Favoriten|Favourites
Deine Favoriten|Your favourites
Alle Titel|All tracks
Titel|Title
Länge|Length
Abspielen|Play
Passend zum Ort|Match the location
Das Spiel wählt die Musik|The game picks the music
Du wählst die Musik|You pick the music
Höhlen, Basis, Maschinenpark, Oberwelt, große Tiefe und fremde Planeten haben je ihren eigenen Soundtrack|Caves, base, machine park, surface, great depths and alien planets each have their own soundtrack
Noch kein Titel|No track yet
Wähle ein Stück aus|Pick a track
Noch leer. Tippe bei einem Titel auf das Herz, dann erscheint er hier.|Still empty. Click the heart next to a track and it will show up here.
Zu den Favoriten|Add to favourites
Aus den Favoriten nehmen|Remove from favourites
Zufällige Reihenfolge|Shuffle
Zurück|Back
Nächster Titel|Next track
Pause [Leertaste]|Pause [Space]
Abspielen [Leertaste]|Play [Space]
Wiederholen: aus|Repeat: off
Wiederholen: ganze Liste|Repeat: whole list
Wiederholen: ein Titel|Repeat: one track
Stumm|Mute
Ton an|Unmute
Kleiner Player im Bild|Mini player on screen
Bei neuem Titel|On new track
Immer|Always
Aus|Off
Musikplayer: alle Soundtracks, Favoriten und Lautstärke|Music player: all soundtracks, favourites and volume
Ein Klang aus der Tiefe. Verlorene Tunnel, uralte Kristalle und das Echo einer Welt, die noch niemand vollständig erforscht hat.|A sound from the deep. Lost tunnels, ancient crystals and the echo of a world no one has fully explored.
Der Takt der Maschinen. Hämmer, Dampf und glühendes Metall treiben die Förderung voran, Tag und Nacht.|The beat of the machines. Hammers, steam and glowing metal drive production forward, day and night.
Der weite Blick über den Gipfel. Hörner und Streicher begleiten jeden Aufbruch in unbekanntes Land.|The wide view from the summit. Horns and strings accompany every journey into unknown land.
Geschichten am Feuer. Laute, Fiedel und Flöte erzählen vom Leben an der Grenze und vom Heimkommen.|Stories by the fire. Lute, fiddle and flute tell of life on the frontier and of coming home.
Signale aus der Zukunft. Neonlicht, Bohrkerne und ferne Planeten jenseits aller bekannten Karten.|Signals from the future. Neon light, drill cores and distant planets beyond every known map.
Die ganze Reise von der ersten Hütte bis zum Kern: alle sechs Soundtracks am Stück.|The whole journey from the first hut to the core: all six soundtracks in one go.
Sechs Arten von Abschied. Bambusflöte, Koto und Kniegeige erzählen von Opfer, Einsamkeit, Trauer, Sehnsucht, Verzweiflung und Loslassen.|Six kinds of farewell. Bamboo flute, koto and erhu tell of sacrifice, loneliness, grief, longing, despair and letting go.
Deine Lieblingsstücke aus allen Soundtracks an einem Ort.|Your favourite tracks from all soundtracks in one place.
Soundtrack|Soundtrack
Vor Käufen mit Lagermaterial nachfragen|Ask before purchases that use storage materials
Das Lager gehört allen Spielern der Welt.|The storage belongs to all players of this world.
Material aus dem Lager verwenden?|Use materials from storage?
Das Lager gehört allen Spielern dieser Welt.|The storage belongs to all players of this world.
Nicht mehr fragen|Don't ask again
Vorrang|Priority
Automatisch|Automatic
⏭ Nächster Titel|⏭ Next track
Gerade Pause zwischen zwei Stücken|Short break between two tracks
Titel beim Start eines Musikstücks anzeigen|Show the title when a track starts
Automatisch: Höhlen → Echoes Beneath · viele Maschinen → Iron & Industry · Oberwelt → Beyond the Mountains · Basis und Nacht → Tales of the Frontier · große Tiefe und fremde Planeten → Deepcore Protocol.|Automatic: caves → Echoes Beneath · many machines → Iron & Industry · overworld → Beyond the Mountains · base and night → Tales of the Frontier · great depths and other planets → Deepcore Protocol.
Sprache|Language
Einsteiger|Beginners
Tutorial-Tipps anzeigen|Show tutorial tips
Kurze Einführung: Laufen, Graben, Verkaufen, Shop.|Short intro: walking, digging, selling, shop.
Neu starten|Restart
Tutorial startet beim Weiterspielen von vorn.|The tutorial restarts when you continue.
Hilfe bei Problemen|Troubleshooting
DEEPCORE Version|DEEPCORE version
📄 Fehlerprotokoll öffnen|📄 Open error log
Bei Problemen diese Datei (deepcore.log) mitschicken – sie enthält nur technische Meldungen, keine Spielstände.|If something goes wrong, send this file (deepcore.log) – it only contains technical messages, no saves.
Im Browser: Fehler stehen in der Entwicklerkonsole (F12).|In the browser: errors are in the developer console (F12).

Vorwärts|Forward
Rückwärts|Back
Links|Left
Rechts|Right
Springen / Schwimmen|Jump / swim
Sprinten / Festhalten|Sprint / hold on
Interagieren|Interact
Inventar|Inventory
Aufträge & Erfolge|Quests & achievements
Karte|Map
Bau-Modus|Build mode
Maschine abbauen|Remove machine
Tür öffnen|Open door
Tür schließen|Close door
Ausgebaute Maschine abbauen?|Dismantle an upgraded machine?
Der Bausatz kommt zurück ins Lager. Die Verbesserungen für|The kit goes back into storage. The upgrades worth
gehen dabei verloren.|will be lost.
Trotzdem abbauen|Dismantle anyway
Enterhaken|Grappling hook
Dynamit werfen|Throw dynamite
Erzscanner|Ore scanner
Rohrpost|Pneumatic tube
Chat|Chat
Leertaste|Space
Feststell|Caps

Bewegen|Move
Maus|Mouse
Umsehen|Look around
Springen (1 Block hoch / auf Blöcke hinauf)|Jump (1 block high / onto blocks)
Sprinten|Sprint
Linksklick (halten)|Left click (hold)
Abbauen / im Bau-Modus platzieren|Mine / place in build mode
1 / 2 / 3 · Mausrad|1 / 2 / 3 · Mouse wheel
Schaufel / Spitzhacke / Maschinenwerkzeug wählen|Select shovel / pickaxe / machine tool
1 – 9 · Mausrad|1 – 9 · Mouse wheel
Slot der Schnellleiste wählen – belegen im Inventar [I]: Werkzeuge, Gegenstände und Blöcke in die Slots ziehen|Select a hotbar slot – fill it in the inventory [I]: drag tools, items and blocks into the slots
Gegenstand in der Hand benutzen: Block, Leiter oder Fackel setzen (Linksklick nimmt Leiter/Fackel ab), Eimer schöpfen bzw. ausgießen, Enterhaken schießen|Use the item in your hand: place a block, ladder or torch (left click removes ladders/torches), scoop or pour with the bucket, shoot the grappling hook
An einer Leiter: hoch bis zum Leiterende, [Shift] festhalten|On a ladder: up to the top, [Shift] to hold on
Rechtsklick|Right click
W / Leertaste|W / Space
Schnellleiste|Hotbar
alles in der Schnellleiste|all in the hotbar
Schnellleiste – Werkzeuge, Gegenstände und Blöcke hierher ziehen|Hotbar – drag tools, items and blocks here
Ziehen: in einen Slot legen · Maus darauf + Taste 1–9: direkt in diesen Slot · Slot herausziehen: leeren|Drag: put into a slot · hover + key 1–9: straight into that slot · drag a slot out: clear it
Leere Hand|Empty hand
Leerer Slot – im Inventar [I] belegen|Empty slot – fill it in the inventory [I]
Nicht im Rucksack|Not in your backpack
Kaufe Fackeln und setze eine mit Rechtsklick (Fackel in der Schnellleiste wählen).|Buy torches and place one with right click (select the torch in the hotbar).
Setze einen Block aus dem Rucksack: in die Schnellleiste ziehen ([I]), wählen und Rechtsklick (z. B. um ein Loch zu schließen).|Place a block from your backpack: drag it into the hotbar ([I]), select it and right click (e.g. to close a hole).
Stelle tiefer als 30 m eine Kiste auf (Shop → Ausrüstung, in der Schnellleiste wählen).|Place a chest deeper than 30 m (shop → equipment, select it in the hotbar).
Interagieren (Verkauf, Shop, Lager, Maschinen)|Interact (sell, shop, storage, machines)
Inventar & gemeinsames Lager|Inventory & shared storage
Karte & Wegpunkte|Map & waypoints
Bau-Modus (Maschinen platzieren), Mausrad wechselt|Build mode (place machines), mouse wheel switches
Anvisierte Maschine abbauen|Remove targeted machine
Abbaufläche umschalten (5×5 → 3×3 → einzelner Block), wenn Upgrade gekauft|Toggle mining area (5×5 → 3×3 → single block), if upgrade bought
Abbaufläche umschalten|Toggle mining area
Stufe 1: 3×3, Stufe 2: 5×5 Blöcke – mit [C] jederzeit umschaltbar (auch auf einzelne Blöcke)|Level 1: 3×3, level 2: 5×5 blocks – toggle any time with [C] (also to single blocks)
Abbaufläche: aus (einzelner Block)|Mining area: off (single block)
Schutzzone der Basis – rund um die Gebäude wird nicht gebaut und nicht abgebaut.|Base protection zone – no building or mining around the buildings.
Schutzzone der Basis – hier wird nicht abgebaut|Base protection zone – no mining here
Kaufe einen Automatischen Bagger und stelle ihn mit [B] auf – seine Ausbeute sammelt er im eigenen Speicher ([E] öffnet ihn).|Buy an automatic excavator and place it with [B] – it collects its yield in its own storage ([E] opens it).
Maschinen brauchen Strom: Stellt ein Windrad höchstens 10 m neben den Bagger (Shop → Maschinen, 700 ¢ + 10 Kalkstein) – 4 kW reichen. Weiter weg verbinden Strommasten.|Machines need power: put a wind turbine at most 10 m from the excavator (Shop → Machines, 700 ¢ + 10 limestone) – 4 kW is enough. Power poles connect things further away.
Füllt eine Kiste mit 1.000 Gegenständen – z. B. per Förderband von einer Abbaumaschine.|Fill a chest with 1,000 items – e.g. via conveyor from a mining machine.
Bausätze liegen im gemeinsamen Lager, aufstellen mit [B]. Strom an der Oberfläche per Kabel (Windrad, Generator, Strommasten), unter Tage mit Akkus aus der Wallbox. Abbaumaschinen sammeln ihre Ausbeute im eigenen Speicher oder schicken sie per Förderband weiter.|Kits go to the shared storage, place them with [B]. Power on the surface by cable (wind turbine, generator, power poles), underground with batteries from the wallbox. Mining machines collect their yield in their own storage or pass it on by conveyor.
In der Schnellleiste wählen + Rechtsklick: laufen in Blickrichtung. Verbinden Maschinen: Sie bringen Items zu Kisten und in Maschinen (z. B. vom Bagger in den Schmelzofen). Maschinen legen ihre Ausbeute auf ein Band, das von ihnen wegführt – was darauf darf, stellt ihr im Maschinenfenster ein.|Select in the hotbar + right click: they run in your view direction. They connect machines: items go to chests and into machines (e.g. from the excavator into the smelter). Machines put their yield on a belt leading away from them – what may go on it is set in the machine window.
Die Ausbeute geht auf ein wegführendes Förderband (so weit der Band-Filter es erlaubt) und sonst in den eigenen Speicher der Maschine – Kisten braucht es nicht mehr. Ist der Speicher voll, stoppt die Maschine. Upgrades: doppelte Kraft, +1 Härtestufe je 2 Stufen.|The yield goes onto an outgoing conveyor (as far as the belt filter allows), otherwise into the machine's own storage – no chests needed any more. When the storage is full, the machine stops. Upgrades: double power, +1 hardness tier every 2 levels.
Füllt Erz und Kohle in die Slots (aus dem Rucksack, dem Lager oder per Förderband). Fertige Barren gehen auf ein wegführendes Förderband oder in den eigenen Speicher des Ofens. Barren bringen rund 40 % mehr als Erz und Kohle einzeln.|Fill ore and coal into the slots (from your backpack, the storage or by conveyor). Finished bars go onto an outgoing conveyor or into the furnace's own storage. Bars are worth about 40 % more than ore and coal on their own.
Liegt ein Förderband direkt neben der Maschine, das von ihr wegführt, kommt alles Passende darauf – z. B. „Nur Erze & Funde“, damit der Bagger Erz und Kohle zum Schmelzofen schickt und Erde und Gestein im Speicher bleiben. Was nicht passt (oder bei Stau), landet im Speicher.|If a conveyor leading away from the machine lies right next to it, everything matching goes onto it – e.g. “Ores & finds only” so the excavator sends ore and coal to the smelter while dirt and rock stay in storage. Whatever doesn't match (or during a jam) goes into storage.
Speicher|Storage
Aufs Förderband|Onto the conveyor
🎒 Alles in den Rucksack|🎒 All into the backpack
📮 Per Rohrpost ins Lager|📮 Pneumatic tube to storage
Speicher voll ausgebaut|Storage fully upgraded
Alle Rohstoffe direkt ins gemeinsame Lager|All resources straight into the shared storage
Braucht das Rohrpost-Upgrade (Shop → Upgrades)|Needs the pneumatic tube upgrade (Shop → Upgrades)
Alles|Everything
Nur Erze & Funde|Ores & finds only
Nur Metallerze|Metal ores only
Nur Kohle|Coal only
Nur Wertvolles (ab 20 ¢)|Valuables only (20 ¢+)
Nichts (alles in den Speicher)|Nothing (all into storage)
Der Speicher ist schon voll ausgebaut.|The storage is already fully upgraded.
Der Speicher ist leer.|The storage is empty.
AUS · 1 Block|OFF · 1 block
umschalten|toggle
Kein Flächenabbau verfügbar – Upgrade „Abbaufläche“ im Shop kaufen.|No area mining available – buy the “Mining area” upgrade in the shop.
Zurück zum Startpunkt (auch im Menü [Esc])|Back to spawn (also in the menu [Esc])
Leiter an eine Wand setzen (Linksklick: abnehmen) · an Leiter: [W]/[Leertaste] hoch bis zum Leiterende, [Shift] festhalten|Place a ladder on a wall (left click: remove) · on a ladder: [W]/[Space] up to its end, [Shift] hold on
Enterhaken schießen (bis 24 m), [Leertaste] lässt los|Shoot the grappling hook (up to 24 m), [Space] lets go
Fackel setzen (Linksklick: abnehmen)|Place a torch (left click: remove)
Eimer: Wasser-/Lavaquelle schöpfen bzw. ausgießen|Bucket: scoop or pour a water/lava source
Dynamit werfen (Zündzeit 2,5 s)|Throw dynamite (2.5 s fuse)
Bauen: Blöcke aus dem Rucksack setzen (Rechtsklick) · erneut 9 wechselt die Sorte|Build: place blocks from your backpack (right click) · press 9 again to switch type
Erzscanner (Erze durch Wände sehen)|Ore scanner (see ores through walls)
Leertaste im Wasser|Space in water
Nach oben schwimmen|Swim up
Rohrpost: Rucksack von überall einlagern (Upgrade)|Pneumatic tube: store your backpack from anywhere (upgrade)
Speichern|Save
Menü|Menu
Diese Hilfe|This help
Rechtsklick|Right click
Tipp: Grabe dich nach unten, verkaufe an der Verkaufsstation, kaufe bessere Werkzeuge und stelle Maschinen auf.|Tip: dig down, sell at the selling station, buy better tools and set up machines.

Credits (gemeinsam)|Credits (shared)
Tiefe|Depth
Höhe|Altitude
Oberfläche|Surface
Basis|Base
Rucksack|Backpack
Wert:|Value:
leer – fang an zu graben!|empty – start digging!
Maschinen & Energie|Machines & power
keine Maschinen|no machines
Strom: kein Generator (Maschinen laufen normal)|Power: no generator (machines run normally)
⚡ Kein Strom – Maschinen stehen! Windrad oder Kohlegenerator bauen.|⚡ No power – machines are stopped! Build a wind turbine or coal generator.
● kein Strom|● no power
Windrad oder Kohlegenerator bauen|Build a wind turbine or coal generator
kein Strom|no power
kein Verbraucher|no consumers
Versorgung|Supply
Team|Team
Abgebaut|Mined
Verdient|Earned
Tiefster Punkt|Deepest point
Spielzeit|Play time
Rangliste|Leaderboard
Barren|Bars
Maschinen gebaut|Machines built
Blöcke gesetzt|Blocks placed
erfüllt|completed
insgesamt|in total
des Teams|of the team
geschmolzen|smelted
abgeschlossen|completed
Blöcke von Hand & Dynamit|blocks by hand & dynamite
Blöcke automatisch abgebaut|blocks mined automatically
aller Spieler zusammen|all players combined
Spielerfarbe|Player color
Für deine Figur, den Chat, die Karte und die Rangliste. Ist die Farbe schon vergeben, bekommst du eine freie.|For your character, chat, map and leaderboard. If the color is taken, you get a free one.
Noch keine Daten – einfach losgraben!|No data yet – just start digging!
Gezählt wird pro Spieler, seit es die Statistik gibt (ab Version 0.4.4). Die Werte speichert der Host in der Welt.|Counted per player since statistics exist (version 0.4.4+). The host stores the values in the world.
Diese Farbe trägt schon ein Mitspieler.|Another player already uses this color.
🧑‍🚀 Charakter gestalten|🧑‍🚀 Customize character
🧑‍🚀 Charakter|🧑‍🚀 Character
Charakter gestalten|Customize character
Charakter gespeichert.|Character saved.
Spielfigur|Character
Aussehen deiner Figur, wie Mitspieler sie sehen.|How other players see your character.
Ziehen zum Drehen|Drag to rotate
Nach links drehen|Rotate left
Nach rechts drehen|Rotate right
Zum Aussuchen ist die Kopfbedeckung kurz abgenommen.|Headwear is taken off while you choose.
🎲 Zufällig|🎲 Random
⛏ Schwingen|⛏ Swing
✔ Speichern|✔ Save
Ist die Spielerfarbe in einer Welt schon vergeben, bekommst du dort eine freie.|If the player color is already taken in a world, you get a free one there.
Körper|Body
Statur|Build
Hautfarbe|Skin tone
Augenfarbe|Eye color
Haare|Hair
Frisur|Hairstyle
Haarfarbe|Hair color
Bart|Beard
Kopf|Head
Kopfbedeckung|Headwear
Farbe der Kopfbedeckung|Headwear color
Brille|Glasses
Kleidung|Clothing
Spielerfarbe (Hauptfarbe)|Player color (main)
Zweitfarbe|Second color
Rücken|Back
Normal|Normal
Schlank|Slim
Kräftig|Sturdy
Glatze|Bald
Kurz|Short
Lang|Long
Zopf|Ponytail
Irokese|Mohawk
Locken|Curls
Dutt|Bun
Ohne|None
Schnurrbart|Moustache
Vollbart|Full beard
Kinnbart|Goatee
Stoppeln|Stubble
Grubenhelm|Miner's helmet
Schutzhelm|Hard hat
Mütze|Beanie
Kappe|Cap
Schutzbrille|Goggles
Latzhose|Overalls
Arbeitsjacke|Work jacket
Warnweste|Safety vest
Raumanzug|Space suit
Rucksack|Backpack
Sauerstoff|Oxygen tanks
Strom|power
Strom fürs Team|Power for the team
Maschinen brauchen Strom: Stellt ein Windrad auf (Shop → Maschinen, 700 ¢ + 10 Kalkstein) – 4 kW reichen für einen Bagger.|Machines need power: put up a wind turbine (Shop → Machines, 700 ¢ + 10 limestone) – 4 kW is enough for an excavator.
Maschinen brauchen Strom: Ohne Netz stehen sie, bei teilweiser Versorgung laufen sie anteilig langsamer. Offline laufen Windräder weiter, Kohlegeneratoren solange die Kohle im Lager reicht.|Machines need power: without a grid they stop, with partial supply they run proportionally slower. Offline, wind turbines keep running and coal generators run as long as the coal in storage lasts.
Verbrennt Kohle aus dem Lager (oder per Förderband) und speist 15 kW ins Netz. Maschinen brauchen Strom – voll versorgt arbeiten sie mit Höchsttempo.|Burns coal from storage (or via conveyor) and feeds 15 kW into the grid. Machines need power – fully supplied they work at top speed.
Liefert ohne Brennstoff 4 kW – genug für einen Bagger. Nur an der Oberfläche. Bei Wind, Regen und Gewitter dreht es schneller (bis +70 %).|Provides 4 kW without fuel – enough for an excavator. Surface only. Wind, rain and storms make it spin faster (up to +70 %).
Gekaufte Bausätze liegen im gemeinsamen Lager. Platzieren mit|Purchased kits are kept in shared storage. Place them with
. Maschinen brauchen|. Machines need
– stellt ein Windrad oder einen Kohlegenerator dazu. Förderbänder und Erzsortierer gibt es unter „Ausrüstung“.|– put up a wind turbine or coal generator. Conveyors and ore sorters are under “Gear”.
✓ Gespeichert|✓ Saved
✓ Lokale Weltkopie aktuell|✓ Local world copy up to date
Noch nicht gespeichert|Not saved yet
gerade eben|just now
Einzelspieler (Lobby geschlossen)|Single player (lobby closed)
(du)|(you)
Aufträge|Quests
Alle Aufträge erledigt!|All quests done!
Jetzt bist du auf dich gestellt – tiefer, reicher, automatischer.|Now you're on your own – deeper, richer, more automated.
Kein Werkzeug ausgewählt.|No tool selected.
Kein Objekt|No object
Zu weit entfernt|Too far away
Zu weit entfernt.|Too far away.
[E] Details|[E] Details
[Linksklick] platzieren|[Left click] place
Tipp: Festgesteckt? [H] bringt dich zum Startpunkt. Leitern & Enterhaken gibt es im Shop.|Tip: stuck? [H] takes you back to spawn. Ladders & grappling hooks are in the shop.

Willkommen bei DEEPCORE!|Welcome to DEEPCORE!
Schau dich mit der|Look around with the
um und lauf mit|and walk with
Springen|Jumping
Mit|With
springst du – praktisch, um aus flachen Löchern zu kommen.|you jump – handy for getting out of shallow holes.
Graben|Digging
Ziele auf den Boden und|Aim at the ground and
halte die linke Maustaste|hold the left mouse button
gedrückt. Die Schaufel|down. The shovel
ist für Erde & Sand.|is for dirt & sand.
Dein Rucksack|Your backpack
Abgebautes landet im Rucksack (unten links).|Mined blocks go into your backpack (bottom left).
zeigt Inventar & Ausrüstung.|shows inventory & equipment.
Verkaufen|Selling
Geh zur|Go to the
Verkaufsstation|selling station
💰 an der Basis und drück dort|💰 at the base and press
bringt dich jederzeit zurück zur Basis.|takes you back to the base at any time.
Ausrüsten|Gearing up
Im|In the
Shop|Shop
am Gebäude) gibt es Spitzhacken, Fackeln, Leitern und Upgrades.|at the building) you'll find pickaxes, torches, ladders and upgrades.
Los geht’s!|Let's go!
Oben links steht immer dein|Top left always shows your
nächster Auftrag|next quest
. Tiefer = wertvoller.|. Deeper = more valuable.
zeigt alle Tasten.|shows all keys.
Überspringen|Skip
Weiter|Next

🛒 Shop|🛒 Shop
💰 Verkaufsstation|💰 Selling station
📦 Gemeinsames Lager|📦 Shared storage
🎒 Inventar|🎒 Inventory
🔥 Schmelzofen|🔥 Smelting furnace
🔀 Erzsortierer|🔀 Ore sorter
🗺 Karte|🗺 Map
⚡ Stromerzeugung|⚡ Power generation
⚙️ Maschine|⚙️ Machine
Werkzeuge|Tools
Upgrades|Upgrades
Ausrüstung|Equipment
Maschinen|Machines
Forschung|Research
Verkaufen|Sell
Lieferaufträge|Delivery contracts
Gemeinsames Lager|Shared storage
Rucksack & Ausrüstung|Backpack & equipment
Im Rucksack|In backpack
Alles verkaufen|Sell everything
Auswahl verkaufen|Sell selection
Alles auswählen|Select all
Auswahl leeren|Clear selection
Auswahl ins Lager|Selection to storage
Rucksack einlagern|Store backpack
Rohstoffe einlagern|Store resources
Alle ablegen|Drop all
Alles nehmen|Take all
Alles entnehmen|Take all
Eichenholz|Oak wood
Birkenholz|Birch wood
Espenholz|Aspen wood
Akazienholz|Acacia wood
Affenbrotholz|Baobab wood
Kirschholz|Cherry wood
Dunkeleichenholz|Dark oak wood
Totholz|Deadwood
Mangrovenholz|Mangrove wood
Palmenholz|Palm wood
Mammutholz|Redwood
Weidenholz|Willow wood
Eichenlaub|Oak leaves
Birkenlaub|Birch leaves
Fichtennadeln|Spruce needles
Verschneite Nadeln|Snowy needles
Kirschblüten|Cherry blossoms
Ahornlaub|Maple leaves
Weidenlaub|Willow leaves
Palmwedel|Palm fronds
Akazienlaub|Acacia leaves
Dunkeleichenlaub|Dark oak leaves
Mammutnadeln|Redwood needles
Mangrovenlaub|Mangrove leaves
Zypressenlaub|Cypress leaves
Affenbrotlaub|Baobab leaves
Lärchennadeln|Larch needles
Jacarandablüten|Jacaranda blossoms
Apfelbaumlaub|Apple leaves
Espenlaub|Aspen leaves
Kaktus|Cactus
Das Lager ist leer.|The storage is empty.
Das Lager gehört allen: Maschinen liefern hierher, jeder kann einlagern, entnehmen und verkaufen.|Storage belongs to everyone: machines deliver here, anyone can store, take and sell items.
Einlagern & Entnehmen|Store & take
Im Lager|In storage
Alle|All
Ressource|Resource
Preis|Price
Barren & Legierungen|Bars & alloys
Erze|Ores
Edelsteine & Funde|Gems & finds
Baumaterial|Building materials
Ausrüstung & Technik|Gear & technology
Kategorien|Categories
Eigene Ordnung|Own layout
Von Hand|By hand
Menge|Amount
Wert|Value
Sortieren:|Sort by:
Suchen …|Search …
Aufräumen|Tidy up
Alle Fächer lückenlos nach Kategorien ordnen|Arrange all slots by category without gaps
Alle zuklappen|Collapse all
Alle aufklappen|Expand all
Zuklappen|Collapse
Aufklappen|Expand
Nichts gefunden.|Nothing found.
Einlagern:|Store:
Entnehmen:|Take out:
Keine|None
Klicke auf einen Stapel, um eine Menge zu wählen.|Click a stack to choose an amount.
Ziehen: umräumen, einlagern oder entnehmen|Drag: rearrange, store or take out
Shift + Klick: ganzer Stapel|Shift + click: whole stack
Klick: Menge unten wählen|Click: choose the amount below
Verkaufe direkt aus dem gemeinsamen Lager. Metalle werden für Werkzeuge und Maschinen gebraucht – verkaufe sie nicht alle!|Sell straight from the shared storage. Metals are needed for tools and machines – don't sell them all!
Alle Rohstoffe und Metalle im gemeinsamen Lager werden für|All resources and metals in the shared storage will be sold for
Mitspieler brauchen sie vielleicht für Werkzeuge und Maschinen.|Other players may need them for tools and machines.
Einlagern, entnehmen & verkaufen am|Store, take & sell at the
in der Basis [E].|in the base [E].
Lager|Storage
Ins Lager|To storage
Lager komplett verkaufen|Sell entire storage
Lager verkaufen?|Sell storage?
Erlös|Revenue
Ausgewählt:|Selected:
Kaufen|Buy
Bausatz kaufen|Buy kit
✓ Im Besitz|✓ Owned
✓ Erforscht|✓ Researched
Erforschen|Research
Maximale Stufe erreicht.|Maximum level reached.
Nicht genug:|Not enough:
Maschinen-Bausätze|Machine kits
Noch keine – siehe Shop.|None yet – see shop.
Upgrades sind persönliche Ausrüstung, bezahlt aus der gemeinsamen Kasse.|Upgrades are personal equipment, paid from the shared funds.
Härtestufe|Hardness tier
Kraft|Power
Ausbaustufe|Upgrade level
Stufe|Level
Verbessern|Upgrade
Abbauen (Bausatz zurück)|Dismantle (kit returned)
Aufgestellt von|Placed by
Baut ab:|Mining:
● arbeitet|● working
● blockiert|● blocked
● fertig|● finished
● steht|● idle
● wartet|● waiting
● schmilzt|● smelting
● liefert Strom|● supplying power
⚙ Automatisch|⚙ Automatic
Keine Kohle im Lager|No coal in storage
Keine passenden Erze im Lager|No matching ores in storage
Kohle im Lager|Coal in storage
Netz gesamt|Grid total
kein Netz|no grid
Rezept|Recipe
Filter|Filter
Alle Erze & Funde|All ores & finds
… oder ein bestimmter Rohstoff|… or a specific resource
Die Kiste ist leer.|The chest is empty.
Kiste|Chest
Wegpunkte|Waypoints
Meine Schicht|My layer
📍 Hier setzen|📍 Set here
Noch keine Wegpunkte.|No waypoints yet.
Name (z. B. Goldader)|Name (e.g. gold vein)
Im Kompass anzeigen|Show on compass
Löschen|Delete

Aufträge · Early Game|Quests · early game
Easter Eggs|Easter eggs
die Welt hat Geheimnisse|the world has secrets
gut versteckt …|well hidden …
Wird nach dem vorherigen Auftrag freigeschaltet.|Unlocked after the previous quest.
bisher verdient|earned so far

Rakete:|Rocket:
🚀 Hinfliegen|🚀 Fly there
🚀 Rakete bauen & starten|🚀 Build & launch rocket
● Ihr seid hier|● You are here
Ihr seid bereits hier.|You are already here.
Benötigt die Forschung „Raumfahrt“.|Requires the “Spaceflight” research.
Nur der Host kann die Rakete starten.|Only the host can launch the rocket.
Die Welt wird gespeichert und auf dem neuen Planeten neu geladen. Mitspieler fliegen automatisch mit.|The world is saved and reloaded on the new planet. Other players come along automatically.
Ausgangsplanet – Wälder, Wasser, normale Metalle und erste Technologien.|Home planet – forests, water, common metals and first technologies.
Vulkanplanet – Asche statt Gras, Lavateiche, Schwefel, Rubine und Kobalt.|Volcanic planet – ash instead of grass, lava ponds, sulfur, rubies and cobalt.
Eisplanet – Schnee, Packeis, Frostkristalle, Lithium und Saphire.|Ice planet – snow, pack ice, frost crystals, lithium and sapphires.
Kragenmoos|Rim moss
Kragenerde|Rim soil
Kragenfels|Rimstone
Wurzelgestein|Rootrock
Dunstfels|Mistrock
Kelchstein|Chalice stone
Stillstein|Stillstone
Glockenstein|Bellstone
Sternenfels|Starrock
Kelchmoos|Chalice moss
Stillmoos|Still moss
Goldmoos|Golden moss
Sternmoos|Star moss
Sonnenstein|Sunstone
Wurzelharz|Root amber
Verdelith|Verdelite
Nebelperle|Mist pearl
Kunzit|Kunzite
Larimar|Larimar
Glockenerz|Bell ore
Sternsplitter|Star shard
Nachtopal|Night opal
Laternenblume|Lantern bloom
Himmelskelch|Sky chalice
Sternflechte|Star lichen
Hängewurzel|Hanging root
Relikt: Kompass ohne Nadel|Relic: Compass without a needle
Relikt: Ewiger Keimling|Relic: Eternal seedling
Relikt: Nebelprisma|Relic: Mist prism
Relikt: Kelch der Gärtner|Relic: Gardeners' chalice
Relikt: Spiegel der Stille|Relic: Mirror of stillness
Relikt: Stumme Glocke|Relic: Silent bell
Relikt: Gefangener Stern|Relic: Captive star
Kragenboden|Rim ground
Der Kragen|The Rim
Hängewald|Hanging Forest
Dunststufen|Mist Steps
Kelchgärten|Chalice Gardens
Stilles Wasser|Still Waters
Glockengrund|Bell Deep
Sternengrund|Star Deep
Kragenwiese|Rim meadow
Kragenwald|Rim forest
Kahle Stufen|Bare steps
Plasmakern|Plasma core
Kragenkeramik|Rim ceramic
Harzverbund|Resin composite
Perlmutt|Mother-of-pearl
Kunzitglas|Kunzite glass
Larimarstille|Larimar calm
Glockenbronze|Bell bronze
Sternenstaub|Stardust
Tiefenanzug|Dive suit
Druckanzug für den Abgrund von Vorago: Du darfst deutlich schneller aufsteigen, der Fluch trifft dich nur noch halb so stark, und du kannst weiter springen.|Pressure suit for the abyss of Vorago: you can climb much faster, the curse hits you only half as hard, and you can jump further.
der Fluch des Abgrunds trifft dich jetzt viel schwächer.|the curse of the abyss now hits you much less.
Schutz vor Hitze, Kälte, Sporen & Fluch|Protection from heat, cold, spores & curse
Planet mit dem Abgrund – ein offener Schacht bis zum Kern, jeder Ring eine eigene Welt.|Planet of the abyss – an open shaft down to the core, every ring a world of its own.
Dreißig Schichten|Thirty layers
Bringt die Beschichtung auf Stufe 30.|Raise the coating to level 30.
Der Abgrund ruft|The abyss calls
Fliegt nach Vorago – dort ist das Gestein ab Härte 45.|Fly to Vorago – the rock there starts at hardness 45.
Perlen im Dunst|Pearls in the mist
Baue 20 Nebelperlen ab – auf Vorago ab 2.600 m.|Mine 20 mist pearls – on Vorago from 2,600 m.
Baue 30 Larimare ab – auf Vorago ab 9.000 m.|Mine 30 larimar – on Vorago from 9,000 m.
Tragt alle 39 Beschichtungen auf.|Apply all 39 coatings.
Am Rand des Abgrunds|At the edge of the abyss
Landet auf Vorago, dem Planeten mit dem Abgrund.|Land on Vorago, the planet of the abyss.
Bis zum Grund|To the very bottom
Erreiche auf Vorago den Grund des Abgrunds.|Reach the bottom of the abyss on Vorago.
Fluch des Abgrunds|Curse of the abyss
Es wird besser …|It is getting better …
Bleib kurz stehen und ruh dich aus|Stop for a moment and rest
Du gewöhnst dich an die Höhe|You are adjusting to the height
Du steigst zu schnell auf|You are climbing too fast
Grund des Abgrunds|Bottom of the abyss
Randläufer|Rim walker
Seilgänger|Ropewalker
Nebeltaucher|Mist diver
Gartentaucher|Garden diver
Stillwassertaucher|Stillwater diver
Glockentaucher|Bell diver
Sternentaucher|Star diver
Fremde Welt – violetter Boden, Leerenstein, Nexium und Plasmakristalle.|Alien world – violet soil, voidstone, nexium and plasma crystals.

Kein Platz im Rucksack.|No room in the backpack.
Keine Rohstoffe im Rucksack.|No resources in the backpack.
Keine Rohstoffe im Rucksack – geh graben!|No resources in the backpack – go dig!
Rucksack ist leer.|Backpack is empty.
Rucksack voll – abgebaute Items bleiben liegen. Verkaufen oder einlagern!|Backpack full – mined items stay on the ground. Sell or store them!
Nichts zu verkaufen.|Nothing to sell.
Du musst am Lager stehen.|You need to stand at the storage.
Du musst an der Verkaufsstation stehen.|You need to stand at the selling station.
Speichern fehlgeschlagen!|Saving failed!
Rohrpost-Upgrade im Shop kaufen, um von überall einzulagern.|Buy the pneumatic tube upgrade in the shop to store from anywhere.
Leitern nur an Wände setzen.|Ladders only go on walls.
Fackeln nur an Wände oder auf den Boden setzen.|Torches only go on walls or the floor.
Blöcke brauchen einen Nachbarblock.|Blocks need a neighbouring block.
Hier kann nicht gebaut werden.|You can't build here.
Zu nah an einer anderen Maschine.|Too close to another machine.
Kein fester Boden unter der Maschine.|No solid ground under the machine.
Außerhalb des Abbaugebiets.|Outside the mining area.
Zu weit – der Enterhaken reicht 24 m.|Too far – the grappling hook reaches 24 m.
📡 Scanner: keine Erze im Umkreis von 14 m.|📡 Scanner: no ores within 14 m.
🔥 Viel zu heiß! Du wurdest zur Basis gerettet – dein Rucksack ist unversehrt.|🔥 Way too hot! You were rescued to the base – your backpack is unharmed.
📋 Neuer Tag – neue Lieferaufträge an der Verkaufsstation!|📋 New day – new delivery contracts at the selling station!
Offline-Produktion|Offline production

Klar|Clear
Bewölkt|Cloudy
Regen|Rain
Gewitter|Thunderstorm
Nebel|Fog
Sturm|Gale
Hitzewelle|Heatwave
Aschesturm|Ash storm
Polarlicht|Aurora
Xeno-Sturm|Xeno storm
Sandsturm|Sandstorm
Schneesturm|Blizzard
Schneefall|Snowfall
Ascheregen|Ash fall

Luft|Air
Grasboden|Grass
Erde|Dirt
Sand|Sand
Lehm|Clay
Kalkstein|Limestone
Gestein|Stone
Kohle|Coal
Kupfererz|Copper ore
Kupfer|Copper
Tiefengestein|Deepstone
Eisenerz|Iron ore
Eisen|Iron
Zinnerz|Tin ore
Zinn|Tin
Granit|Granite
Silbererz|Silver ore
Silber|Silver
Golderz|Gold ore
Gold|Gold
Basalt|Basalt
Platinerz|Platinum ore
Platin|Platinum
Titanerz|Titanium ore
Titan|Titanium
Abyssit|Abyssite
Uranerz|Uranium ore
Uran|Uranium
Seltene Erden|Rare earths
Xenogestein|Xenostone
Xenit|Xenite
Kernkristall|Core crystal
Planetenkern|Planet core
Grundstücksgrenze|Plot border
Feuerstein|Flint
Quarz|Quartz
Fossil|Fossil
Schatztruhe|Treasure chest
Quietscheentchen|Rubber duck
Kies|Gravel
Bernstein|Amber
Obsidian|Obsidian
Bruchstein|Cobblestone
Förderband|Conveyor belt
Erzsortierer|Ore sorter
Asche|Ash
Schlacke|Scoria
Schwefel|Sulfur
Glutgestein|Magma rock
Rubin|Ruby
Kobalterz|Cobalt ore
Kobalt|Cobalt
Schnee|Snow
Packeis|Pack ice
Geröllboden|Scree
Sandstein|Sandstone
Myzelboden|Mycelium soil
Permafrost|Permafrost
Frostkristall|Frost crystal
Lithiumerz|Lithium ore
Lithium|Lithium
Saphir|Sapphire
Xeno-Erde|Xeno soil
Leerenstein|Voidstone
Nexium|Nexium
Plasmakristall|Plasma crystal
Wasser|Water
Lava|Lava
Leiter|Ladder
Fackel|Torch
Dynamit|Dynamite
Kupferbarren|Copper bar
Zinnbarren|Tin bar
Eisenbarren|Iron bar
Bronzebarren|Bronze bar
Silberbarren|Silver bar
Goldbarren|Gold bar
Platinbarren|Platinum bar
Titanbarren|Titanium bar

Oberboden|Topsoil
Lehm & Kalkstein|Clay & limestone
Kohle- & Kupferschicht|Coal & copper layer
Eisen- & Zinnschicht|Iron & tin layer
Edelmetallschicht|Precious metal layer
Basaltmantel|Basalt mantle
Abyssische Kruste|Abyssal crust
Xeno-Kern|Xeno core
Aschefelder|Ash fields
Schlackenkruste|Scoria crust
Basaltschlund|Basalt gorge
Schneedecke|Snow cover
Gletschergrund|Glacier bed
Xeno-Boden|Xeno ground
Plasmaschicht|Plasma layer

Holzschaufel|Wooden shovel
Holzspitzhacke|Wooden pickaxe
Steinschaufel|Stone shovel
Steinspitzhacke|Stone pickaxe
Eisenschaufel|Iron shovel
Eisenspitzhacke|Iron pickaxe
Stahlschaufel|Steel shovel
Stahlspitzhacke|Steel pickaxe
Spitzhacke|Pickaxe
Holzaxt|Wooden axe
Steinaxt|Stone axe
Eisenaxt|Iron axe
Stahlaxt|Steel axe
Axt|Axe
Holz & Kakteen|Wood & cacti
Fällt Bäume: Holz und Kakteen gehen schnell. Weiche Böden nur langsam, kein Gestein.|Fells trees: wood and cacti go fast. Soft ground only slowly, no rock.
Schaufel|Shovel
Presslufthammer|Jackhammer
Motorbohrer|Power drill
Industrieller Bohrer|Industrial drill
Laserbohrer|Laser drill
Plasmabohrer|Plasma drill
Automatischer Bagger|Automatic excavator
Steinbohrer|Stone drill
Erzbohrer|Ore drill
Schmelzofen|Smelting furnace
Kohlegenerator|Coal generator
Windrad|Wind turbine
Großbohranlage|Large drilling rig
Abbaugeschwindigkeit|Mining speed
Ertrag|Yield
Abbaufläche|Mining area
Kompass|Compass
Fackeln (16 Stück)|Torches (16)
Leitern (16 Stück)|Ladders (16)
Grubenlampe|Miner's lamp
Eimer|Bucket
Förderbänder (8 Stück)|Conveyor belts (8)
Dynamit (4 Stück)|Dynamite (4)

Gehärtete Klingen|Hardened blades
Leichtbau-Rucksäcke|Lightweight backpacks
Handelsabkommen|Trade agreement
Getriebeöl|Gear oil
Bronzebeschläge|Bronze fittings
Erzaufbereitung|Ore processing
Kundennetzwerk|Customer network
Hochofentechnik|Blast furnace tech
Effiziente Generatoren|Efficient generators
Rohstoffbörse|Commodity exchange
Platinlegierung|Platinum alloy
Titanrahmen|Titanium frames
Präzisionslager|Precision bearings
Raumfahrt|Spaceflight
+10 % Abbaukraft für alle Spieler.|+10 % mining power for all players.
+20 Rucksackplätze für alle Spieler.|+20 backpack slots for all players.
+10 % auf alle Verkaufspreise.|+10 % on all selling prices.
Alle Maschinen arbeiten 15 % schneller.|All machines work 15 % faster.
Weitere +15 % Abbaukraft.|Another +15 % mining power.
+8 % Chance auf doppelte Ausbeute beim Abbau.|+8 % chance of double yield when mining.
Ein vierter Lieferauftrag pro Tag.|A fourth delivery contract per day.
Schmelzöfen arbeiten 25 % schneller.|Smelting furnaces work 25 % faster.
+25 % Leistung aller Generatoren und Windräder.|+25 % output for all generators and wind turbines.
Weitere +15 % auf alle Verkaufspreise.|Another +15 % on all selling prices.
Weitere +20 % Abbaukraft.|Another +20 % mining power.
Weitere +40 Rucksackplätze.|Another +40 backpack slots.
Alle Maschinen arbeiten weitere 25 % schneller.|All machines work another 25 % faster.
Raketenbau: Reisen zu anderen Planeten (Menü → Planeten).|Rocket building: travel to other planets (menu → planets).

Grab dich ein|Dig in
Baue 15 Blöcke mit der Schaufel ab.|Mine 15 blocks with the shovel.
Erster Verkauf|First sale
Verkaufe Rohstoffe an der Verkaufsstation [E].|Sell resources at the selling station [E].
Orientierung|Orientation
Kaufe im Shop (Ausrüstung) den Kompass – er zeigt dir immer den Weg zur Basis.|Buy the compass in the shop (equipment) – it always shows the way to the base.
Bessere Ausrüstung|Better gear
Kaufe im Shop die Holzspitzhacke.|Buy the wooden pickaxe in the shop.
Ab in die Tiefe|Into the depths
Erreiche 10 m Tiefe – dort beginnt Lehm & Kalkstein.|Reach 10 m depth – clay & limestone start there.
Licht ins Dunkel|Light in the dark
Kaufe Fackeln und setze eine mit Taste [6] + Rechtsklick.|Buy torches and place one with key [6] + right click.
Kalk für Werkzeuge|Lime for tools
Lagere 10 Kalkstein im gemeinsamen Lager ein.|Store 10 limestone in the shared storage.
Steinzeit|Stone age
Kaufe die Steinschaufel oder Steinspitzhacke.|Buy the stone shovel or stone pickaxe.
Sicher zurück|Safe return
Kaufe Leitern (Shop → Ausrüstung) und setze eine an eine Wand.|Buy ladders (shop → equipment) and place one on a wall.
Baumeister|Master builder
Setze einen Block aus dem Rucksack: Taste [9] + Rechtsklick (z. B. um ein Loch zu schließen).|Place a block from your backpack: key [9] + right click (e.g. to close a hole).
Bernsteinjäger|Amber hunter
Finde 3 Bernstein – orange Klumpen in Erde und Lehm.|Find 3 amber – orange lumps in dirt and clay.
Mehr Platz|More room
Kaufe ein Rucksack-Upgrade.|Buy a backpack upgrade.
Lieferant|Supplier
Erfülle einen Lieferauftrag – Verkaufsstation [E] → Tab „Aufträge“.|Complete a delivery contract – selling station [E] → “Contracts” tab.
Wasserträger|Water carrier
Kaufe einen Eimer und schöpfe Wasser aus einem Teich [7].|Buy a bucket and scoop water from a pond [7].
Höhlenforscher|Cave explorer
Finde eine Höhle – sie liegen überall im Untergrund.|Find a cave – they are everywhere underground.
Erzsucher|Prospector
Kaufe den Erzscanner (180 ¢ + 5 Quarz) und scanne mit [R].|Buy the ore scanner (180 ¢ + 5 quartz) and scan with [R].
Automatisierung|Automation
Kaufe einen Automatischen Bagger und stelle ihn mit [B] auf.|Buy an automatic excavator and set it up with [B].
Sprengmeister|Blaster
Kaufe Dynamit und wirf eine Stange mit [G].|Buy dynamite and throw a stick with [G].
Felsenfest|Rock solid
Erreiche 50 m Tiefe – das Gestein.|Reach 50 m depth – the bedrock layer.
Erzader|Ore vein
Baue Kohle oder Kupfer ab.|Mine coal or copper.
Eisenzeit|Iron age
Finde Eisenerz (ab 150 m).|Find iron ore (from 150 m).
Feuer und Flamme|All fired up
Kauft einen Schmelzofen (Shop → Maschinen) und stellt ihn mit [B] auf.|Buy a smelting furnace (shop → machines) and set it up with [B].
Gießerei|Foundry
Stellt 10 Barren her – der Ofen holt sich Erz und Kohle aus dem gemeinsamen Lager.|Make 10 bars – the furnace takes ore and coal from the shared storage.
Zwischenlager|Depot
Stelle tiefer als 30 m eine Kiste auf (Shop → Ausrüstung, Taste [9]).|Place a chest deeper than 30 m (shop → equipment, key [9]).
Eisenhart|Iron hard
Kaufe ein Eisenwerkzeug.|Buy an iron tool.
Bohrturm|Derrick
Felsbrecher|Rock breaker
Verbessert einen Automatischen Bagger auf Stufe 2 – dann bricht er auch Gestein, Kohle und Kupfer.|Upgrade an automatic excavator to level 2 – then it also breaks stone, coal and copper.
Stammkunde|Regular customer
Erfüllt als Team 5 Lieferaufträge.|Complete 5 delivery contracts as a team.
Edelmetallsucher|Precious metal seeker
Erreiche 300 m Tiefe – dort liegen Silber und Gold.|Reach 300 m depth – silver and gold are there.
Goldrausch|Gold rush
Baue 5 Golderz ab.|Mine 5 gold ore.
Forschergeist|Inquiring mind
Erforscht etwas im Shop → Tab „Forschung“ (kostet Barren).|Research something in the shop → “Research” tab (costs bars).
Hochofen|Blast furnace
Verbessert einen Schmelzofen auf Stufe 3.|Upgrade a smelting furnace to level 3.
Goldreserve|Gold reserve
Habt 5 Goldbarren gleichzeitig im gemeinsamen Lager.|Have 5 gold bars in the shared storage at once.
Mantelbohrer|Mantle driller
Erreiche 600 m Tiefe – den Basaltmantel.|Reach 600 m depth – the basalt mantle.
Baue Platinerz ab.|Mine platinum ore.
Maschinenzeitalter|Machine age
Kaufe ein Maschinenwerkzeug.|Buy a machine tool.
Großunternehmer|Tycoon
Verdiene insgesamt 100.000 ¢.|Earn 100,000 ¢ in total.
Abyssal|Abyssal
Erreiche 1.000 m Tiefe.|Reach 1,000 m depth.
Strahlend|Radiant
Baue Uranerz ab – es leuchtet grün in der Abyssischen Kruste.|Mine uranium ore – it glows green in the abyssal crust.
Erreiche 2.500 m Tiefe.|Reach 2,500 m depth.
Reise zum Mittelpunkt|Journey to the center
Berühre den Planetenkern ganz unten.|Touch the planet core at the very bottom.

Erster Spatenstich|First dig
Baue deinen ersten Block ab.|Mine your first block.
Fleißiger Gräber|Busy digger
Baue 100 Blöcke ab.|Mine 100 blocks.
Maulwurf|Mole
Baue 1.000 Blöcke ab.|Mine 1,000 blocks.
Tunnelbohrer|Tunnel borer
Baue 10.000 Blöcke ab.|Mine 10,000 blocks.
Unter der Grasnarbe|Below the turf
Erreiche 10 m Tiefe.|Reach 10 m depth.
Erreiche 50 m Tiefe (Gestein).|Reach 50 m depth (stone).
Erreiche 150 m Tiefe.|Reach 150 m depth.
Erreiche 300 m Tiefe.|Reach 300 m depth.
Erreiche 600 m Tiefe.|Reach 600 m depth.
Entdecke eine Höhle.|Discover a cave.
Freier Fall|Free fall
Überstehe einen Sturz aus 25 m Höhe.|Survive a 25 m fall.
Kletterkünstler|Climber
Setze eine Leiter an eine Wand.|Place a ladder on a wall.
Seilschaft|Roped up
Zieh dich mit dem Enterhaken hoch.|Pull yourself up with the grappling hook.
Heimweh|Homesick
Kehre mit [H] zum Startpunkt zurück.|Return to spawn with [H].
Vollgepackt|Fully packed
Fülle deinen Rucksack komplett.|Fill your backpack completely.
Feuer frei|Fire away
Euer Schmelzofen hat den ersten Barren gegossen.|Your furnace cast its first bar.
Stellt gemeinsam 100 Barren her.|Make 100 bars together.
Wissenschaft!|Science!
Euer Team hat die erste Forschung abgeschlossen.|Your team completed its first research.
Universalgelehrte|Polymaths
Erforscht den kompletten Forschungsbaum.|Research the entire research tree.
Vulkanlandung|Volcano landing
Landet mit der Rakete auf dem Vulkanplaneten Ignis.|Land on the volcanic planet Ignis with the rocket.
Eiszeit|Ice age
Landet auf dem Eisplaneten Glacius.|Land on the ice planet Glacius.
Erstkontakt|First contact
Landet auf der fremden Welt Nexaris.|Land on the alien world Nexaris.
Erfülle einen Lieferauftrag.|Complete a delivery contract.
Rohstoffe aus dem Lager verwenden?|Use resources from storage?
Ja, Lager verwenden|Yes, use storage
Liefern (mit Lager) …|Deliver (with storage) …
Für diesen Auftrag fehlen dir|For this contract you are missing
im Rucksack.|in your backpack.
würden aus dem|would be taken from the
gemeinsamen Lager|shared storage
Lohn:|Reward:
Zuverlässiger Partner|Reliable partner
Erfüllt als Team 10 Lieferaufträge.|Complete 10 delivery contracts as a team.
Erstes Geschäft|First deal
Verkaufe Rohstoffe an der Verkaufsstation.|Sell resources at the selling station.
Kleinunternehmer|Small business
Verdiene insgesamt 1.000 ¢.|Earn 1,000 ¢ in total.
Bergbaumagnat|Mining magnate
Werkzeugmacher|Toolmaker
Kaufe eine Spitzhacke.|Buy a pickaxe.
Kaufe ein Steinwerkzeug.|Buy a stone tool.
Stelle eine Maschine auf.|Set up a machine.
Setze deine erste Fackel.|Place your first torch.
Lichterkette|String of lights
Setze 50 Fackeln.|Place 50 torches.
Schöpfe Wasser oder Lava mit dem Eimer.|Scoop water or lava with the bucket.
Röntgenblick|X-ray vision
Benutze den Erzscanner.|Use the ore scanner.
Kaboom!|Kaboom!
Zünde eine Stange Dynamit.|Light a stick of dynamite.
Sprenge insgesamt 100 Blöcke.|Blast 100 blocks in total.
Bernsteinzimmer|Amber room
Sammle 10 Bernstein.|Collect 10 amber.
Obsidianschmied|Obsidian smith
Baue Obsidian ab (Wasser + Lavaquelle).|Mine obsidian (water + lava source).
Seepferdchen|Seahorse
Schwimme insgesamt 100 m.|Swim 100 m in total.
Feuerprobe|Trial by fire
Entdecke einen Lavasee in der Tiefe.|Discover a lava lake deep down.
Quack!|Quack!
Du hast das Quietscheentchen gefunden – es gibt nur eins pro Welt.|You found the rubber duck – there is only one per world.
Schatzsucher|Treasure hunter
Öffne eine Schatztruhe.|Open a treasure chest.
Paläontologe|Palaeontologist
Grabe ein Fossil aus.|Dig up a fossil.
Alte Schule|Old school
Die Antwort|The answer
42 – die Antwort auf die Frage nach dem Leben, dem Universum und dem ganzen Rest.|42 – the answer to life, the universe and everything.
Weit gereist|Well travelled
Du hast dich 12 km vom Startpunkt entfernt.|You travelled 12 km from the starting point.
Dachdecker|Roofer
Du standest auf dem Dach des Shops.|You stood on the shop's roof.
Baumkrone|Treetop
Du standest oben auf einem Baum.|You stood on top of a tree.
Ganz unten|Rock bottom
Du hast den Planetenkern berührt.|You touched the planet core.
Nachteule|Night owl
Du hast zwischen 0 und 4 Uhr gegraben.|You dug between midnight and 4 am.
Häschen|Bunny
Du bist 500 Mal gesprungen.|You jumped 500 times.
Kleinvieh macht auch Mist|Every little helps
Du hast genau einen Block Erde verkauft.|You sold exactly one block of dirt.
Heiße Sohlen|Hot soles
Du bist in Lava gefallen – und wurdest gerettet.|You fell into lava – and were rescued.
Urzeit-Mücke|Ancient mosquito
In einem Bernstein steckte eine uralte Mücke.|An ancient mosquito was stuck in an amber.

💡 Die Schaufel ist auf Erde viel schneller als die Spitzhacke – wechsle mit [1] und [2].|💡 The shovel is much faster on dirt than the pickaxe – switch with [1] and [2].
💡 Ab 10 m Tiefe findest du Kalkstein – daraus werden Steinwerkzeuge.|💡 From 10 m down you'll find limestone – it makes stone tools.
💡 Jeder Seed erzeugt eigene Höhlensysteme. Höhlen sparen viel Grabarbeit!|💡 Every seed creates its own cave systems. Caves save a lot of digging!
💡 Leitern aus der Schnellleiste bringen dich sicher zurück nach oben, [H] teleportiert dich zum Startpunkt.|💡 Ladders from the hotbar bring you back up safely, [H] teleports you to spawn.
💡 Manche Errungenschaften sind versteckt. Augen (und Ohren) offen halten …|💡 Some achievements are hidden. Keep your eyes (and ears) open …
💡 Ein voller Rucksack ist kein Problem: Blöcke fallen als Items auf den Boden.|💡 A full backpack is no problem: blocks drop as items on the ground.
💡 Maschinen arbeiten nur, solange jemand aktiv spielt – wer 3 Minuten nichts tut, pausiert sie.|💡 Machines only work while someone is actively playing – 3 minutes of inactivity pauses them.
💡 Auf Höhlenböden liegt manchmal etwas Wertvolles.|💡 Sometimes something valuable lies on cave floors.
bis 6 Spieler|up to 6 players
zufällig|random
Name|Name
Backups|Backups
Export|Export
Keine Backups vorhanden.|No backups yet.
Zurückspielen|Restore
Eingang|Input
Ausgang|Output
Leer.|Empty.
Nichts Passendes im Rucksack oder Lager.|Nothing suitable in your backpack or storage.
● lädt|● charging
Ausgabe|Output
keine Kiste daneben|no chest next to it
Kein Stromanschluss – Generator oder Strommast in Reichweite bauen|No power connection – build a generator or power pole within reach
Kein Stromanschluss|No power connection
Kein Strom im Netz|No power in the grid
Akku leer|Battery empty
Kein Strom im Netz – Generator ohne Brennstoff?|No power in the grid – generator out of fuel?
Akku leer – geladenen Akku einlegen|Battery empty – insert a charged battery
kein Stromanschluss|no power connection
Netz ohne Strom|grid without power
🔋 Akku (unter Tage – keine Kabel)|🔋 Battery (underground – no cables)
Ist der Akku leer, wechselt die Maschine selbst auf den nächsten geladenen aus dem Slot und legt den leeren in den Ausgang. Leere Akkus lädt die Wallbox an der Oberfläche wieder auf.|When the battery runs empty, the machine switches to the next charged one from its slot and puts the empty one into the output. The wallbox on the surface recharges empty batteries.
Ohne Kiste oder wenn alle voll sind, stoppt die Maschine. Upgrades: doppelte Kraft, +1 Härtestufe je 2 Stufen.|Without a chest, or when all are full, the machine stops. Upgrades: double power, +1 hardness tier every 2 levels.
Füllt Erz und Kohle in die Slots (aus dem Rucksack, dem Lager oder per Förderband). Fertige Barren liegen im Ausgang, in einer Kiste direkt daneben oder auf einem wegführenden Band. Barren bringen rund 40 % mehr als Erz und Kohle einzeln.|Fill ore and coal into the slots (from your backpack, storage or via conveyor). Finished bars go to the output, a chest right next to it or an outgoing conveyor. Bars sell for about 40 % more than ore and coal separately.
wählt das lohnendste Rezept, für das alles in den Slots ist|picks the most profitable recipe that the slots have everything for
Reicht noch|Lasts
Kohle-Slot leer|Coal slot empty
Dieses Netz|This grid
Netz|Grid
Angeschlossen|Connected
nichts in Reichweite|nothing within reach
Ladeleistung|Charging power
Geladene Akkus|Charged batteries
Aktueller Akku|Current battery
Leere Akkus kommen aus Maschinen unter Tage (Ausgang). Neue Akkus gibt es im Shop unter „Ausrüstung“.|Empty batteries come from underground machines (output). New batteries are in the shop under “Gear”.
🔌 Strommast|🔌 Power pole
🔋 Wallbox|🔋 Wallbox
Strommast|Power pole
Wallbox|Wallbox
Akku (geladen)|Battery (charged)
Akku (leer)|Battery (empty)
Keine Kiste neben der Maschine – Kiste direkt daneben aufstellen|No chest next to the machine – put a chest right beside it
Ausgabe voll – Barren entnehmen|Output full – take out the bars
Ausgabe voll – geladene Akkus entnehmen|Output full – take out the charged batteries
Keine leeren Akkus eingelegt|No empty batteries inserted
Kohle-Slot leer – Kohle einfüllen|Coal slot empty – add coal
Keine Kohle in den Slots|No coal in the slots
Keine passenden Erze in den Slots|No matching ores in the slots
Du bist zu weit von der Maschine weg.|You are too far away from the machine.
Der Slot ist voll.|The slot is full.
Der Slot ist leer.|The slot is empty.
Nur an der Oberfläche|Surface only
Kabel: Mast ↔ Mast 20 m · Mast ↔ Maschine 12 m · nur oberirdisch|Cables: pole ↔ pole 20 m · pole ↔ machine 12 m · surface only
Zurück in den Rucksack|Back into the backpack
Schmilzt Erze mit Kohle zu Barren – die bringen rund 40 % mehr als Erz und Kohle einzeln. Zutaten in die Slots füllen (oder per Förderband), Barren entnehmen.|Smelts ores with coal into bars – they sell for about 40 % more than ore and coal separately. Fill the ingredients into the slots (or via conveyor), take out the bars.
Verbrennt Kohle aus seinem Kohle-Slot (bis 50 Stück, von Hand oder per Förderband) und speist 15 kW ins Netz. Nur an der Oberfläche.|Burns coal from its coal slot (up to 50, by hand or via conveyor) and feeds 15 kW into the grid. Surface only.
Liefert ohne Brennstoff 4 kW – genug für einen Bagger in Kabel-Reichweite. Nur an der Oberfläche. Bei Wind, Regen und Gewitter dreht es schneller (bis +70 %).|Provides 4 kW without fuel – enough for an excavator within cable reach. Surface only. Wind, rain and storms make it spin faster (up to +70 %).
Liefert ohne Brennstoff 4 kW bei 6 m/s Wind – genug für einen Bagger in Kabel-Reichweite. Nur an der Oberfläche. Bei Sturm bis doppelt so viel, bei Windstille steht es still.|Provides 4 kW without fuel at 6 m/s wind – enough for an excavator within cable reach. Surface only. Up to twice as much in a gale, standing still when the air is calm.
Solaranlage|Solar array
Liefert ohne Brennstoff 6 kW bei voller Sonne. Nur tagsüber und an der Oberfläche; Wolken, Regen und Nebel mindern die Leistung. Ein Batteriespeicher hebt den Strom für die Nacht auf.|Provides 6 kW without fuel in full sun. Daytime and surface only; clouds, rain and fog reduce the output. A battery storage keeps power for the night.
Batteriespeicher|Battery storage
🔋 Batteriespeicher|🔋 Battery storage
Speichert Überschuss aus dem Stromnetz und gibt ihn ab, wenn Wind und Sonne nicht reichen – nachts, bei Flaute oder Bewölkung. Lädt und entlädt mit bis zu 8 kW, fasst 30 MJ. Nur an der Oberfläche.|Stores surplus power from the grid and releases it when wind and sun are not enough – at night, in calm air or under clouds. Charges and discharges at up to 8 kW, holds 30 MJ. Surface only.
Kein Strom im Netz – Generator ohne Brennstoff, Windstille oder Nacht?|No power in the grid – generator out of fuel, calm air or night?
Windstille – das Windrad steht|Calm air – the wind turbine is standing still
Nacht – keine Sonne|Night – no sun
Windstille|Calm air
Sonne|Sun
Wind|Wind
+50 % Speicher|+50 % capacity
Füllstand|Charge
● gibt Strom ab|● supplying power
● voll|● full
● wartet|● waiting
lädt|charging
gibt ab|discharging
nur tagsüber|daytime only
braucht Wind|needs wind
Mehrere Speicher im selben Netz teilen sich Laden und Entladen. Kabel: Maschine ↔ Maschine bis 10 m, über Strommasten weiter.|Several storages in the same grid share charging and discharging. Cables: machine ↔ machine up to 10 m, further via power poles.
Verbindet Generatoren und Maschinen an der Oberfläche per Kabel: Mast ↔ Mast bis 20 m, Mast ↔ Maschine bis 12 m. Unter Tage gibt es keine Kabel – dort laufen Maschinen mit Akkus.|Connects generators and machines on the surface by cable: pole ↔ pole up to 20 m, pole ↔ machine up to 12 m. There are no cables underground – machines there run on batteries.
Lädt leere Akkus aus dem Stromnetz (12 kW). Geladene Akkus treiben Maschinen unter Tage an. Nur an der Oberfläche, braucht Netzanschluss.|Charges empty batteries from the grid (12 kW). Charged batteries power underground machines. Surface only, needs a grid connection.
Stromspeicher für Maschinen unter Tage (dort gibt es keine Kabel): in den Akku-Slot der Maschine legen. Leere Akkus lädt die Wallbox wieder auf.|Energy storage for underground machines (there are no cables there): put it into the machine's battery slot. The wallbox recharges empty batteries.
Maschine unter Tage mit [E] öffnen und den Akku einlegen.|Open the underground machine with [E] and insert the battery.
. Maschinen brauchen Strom: An der Oberfläche per Kabel von einem Windrad oder Kohlegenerator (Strommasten verlängern die Reichweite), unter Tage mit Akkus aus der Wallbox. Abbaumaschinen füllen eine Kiste direkt daneben. Kisten, Förderbänder und Akkus gibt es unter „Ausrüstung“.|. Machines need power: on the surface by cable from a wind turbine or coal generator (power poles extend the reach), underground with batteries from the wallbox. Mining machines fill a chest right next to them. Chests, conveyors and batteries are under “Gear”.
Maschinen brauchen Strom: Stellt ein Windrad höchstens 10 m neben den Bagger (Shop → Maschinen, 700 ¢ + 10 Kalkstein) – 4 kW reichen. Weiter weg verbinden Strommasten. Und: Der Bagger braucht eine Kiste direkt daneben!|Machines need power: put a wind turbine at most 10 m from the excavator (Shop → Machines, 700 ¢ + 10 limestone) – 4 kW is enough. Power poles connect things further away. And: the excavator needs a chest right next to it!
Kaufe einen Automatischen Bagger, stelle ihn mit [B] auf und setze eine Kiste direkt daneben – dort landet seine Ausbeute.|Buy an automatic excavator, place it with [B] and put a chest right next to it – that's where its yield goes.
↩|↩
← 1|← 1
← Alle|← All
🎒 +Alle|🎒 +All
🎒 +1|🎒 +1
📦 +10|📦 +10
📦 +Alle|📦 +All
Status|Status
Stromversorgung|Power supply
Arbeitstiefe|Working depth
Abgebaute Blöcke|Blocks mined
Abbaukraft|Mining power
Dauer pro Durchgang|Time per batch
Hergestellte Barren|Bars produced
Leistung|Output
Brennstoff|Fuel
Verbrannt|Burned
Unzerstörbares Gestein|Indestructible rock
Gräbt eine 3×3-Fläche Schicht für Schicht ab. Startet in Erde, Lehm und Kalkstein – Upgrades durchbrechen härtere Gesteinsschichten (+1 Härtestufe je 2 Stufen, bis Basalt).|Digs a 3×3 area layer by layer. Starts in dirt, clay and limestone – upgrades break through harder rock layers (+1 hardness tier per 2 levels, down to basalt).
Aus dem Spiel genommen – der Automatische Bagger übernimmt (vorhandene werden erstattet).|Retired – the automatic excavator takes over (existing ones are refunded).
Bohrt einen 1×1-Schacht durch Gestein. Upgrades erhöhen Kraft und Härtestufe.|Drills a 1×1 shaft through rock. Upgrades increase power and hardness tier.
Bohrt sich nach unten und holt im Umkreis von 3 m nur Erze & Funde heraus – taubes Gestein bleibt stehen.|Drills down and extracts only ores & finds within 3 m – barren rock stays in place.
Riesiger Bohrkopf: trägt eine 5×5-Fläche Schicht für Schicht bis zum Planetenkern ab. Braucht viel Strom für volle Leistung. Ab Stufe 6 lassen sich Bohrköpfe aus den Erzen der Tiefe einbauen (Härte bis 15), danach helfen Beschichtungen.|Huge drill head: removes a 5×5 area layer by layer down to the planet core. Needs a lot of power for full speed. From level 6 you can install drill heads made from deep ores (hardness up to 15), after that coatings help.
Die Ausbeute landet in Kisten direkt neben der Maschine (je 1.000 Items) oder auf einem wegführenden Förderband. Ohne Kiste oder wenn alle voll sind, stoppt die Maschine. Upgrades: doppelte Kraft, +1 Härtestufe je 2 Stufen.|The yield goes into chests right next to the machine (1,000 items each) or onto an outgoing conveyor. Without a chest, or when all are full, the machine stops. Upgrades: double power, +1 hardness tier every 2 levels.
Kabel verbinden sich von selbst: Maschine ↔ Maschine bis 10 m, über Strommasten weiter (Mast ↔ Maschine 12 m, Mast ↔ Mast 20 m). Jedes Netz versorgt nur die Maschinen, die daran hängen. Maschinen und Generatoren arbeiten nur, solange jemand aktiv spielt.|Cables connect automatically: machine ↔ machine up to 10 m, further via power poles (pole ↔ machine 12 m, pole ↔ pole 20 m). Each grid only supplies the machines connected to it. Machines and generators only work while someone is actively playing.
Stellt 10 Barren her – füllt Erz und Kohle in die Slots des Ofens ([E] am Ofen).|Make 10 bars – fill ore and coal into the furnace slots ([E] at the furnace).
Nichts Passendes im Rucksack und der Ausgang ist leer.|Nothing suitable in your backpack and the output is empty.
Diese Maschine hat keine Slots.|This machine has no slots.
Slots leer|Slots empty
keine Kiste daneben|no chest next to it
🔋 Unter Tage: keine Kabel – läuft mit Akkus|🔋 Underground: no cables – runs on batteries
⚡ Kein Kabel in Reichweite (Maschine 10 m, Mast 12 m)|⚡ No cable within reach (machine 10 m, pole 12 m)
noch kein Generator im Netz|no generator in this grid yet
📦 Kiste direkt neben die Maschine stellen|📦 Put a chest right next to the machine
[Linksklick] platzieren|[Left click] place
[E] Details · [Shift+E] Rucksack einfüllen|[E] Details · [Shift+E] fill from backpack
Maschinen|Machines
Wegpunkt gesetzt – der Kompass zeigt den Weg.|Waypoint set – the compass shows the way.
Wegpunkt setzen|Set waypoint
Details|Details
läuft|running
Noch keine Maschinen – Bausätze gibt es im Shop (Reiter „Maschinen“), aufstellen mit [B].|No machines yet – kits are in the shop (“Machines” tab), place them with [B].
Maschinen: grüner Rahmen läuft, oranger hat ein Problem. Gelbe Linien sind Stromkabel, 🔋 = Akkubetrieb unter Tage.|Machines: green frame = running, orange = has a problem. Yellow lines are power cables, 🔋 = battery operation underground.
Keine Rohstoffe in der Kiste.|No resources in the chest.
Rohstoffe der Kiste ins gemeinsame Lager schicken|Send the chest's resources to shared storage
📮 Per Rohrpost ins Lager|📮 Send to storage by pneumatic post
Lithium-Akkus|Lithium batteries
+50 % Akkukapazität – Maschinen unter Tage laufen länger.|+50 % battery capacity – underground machines run longer.
Schnellladen|Fast charging
Wallboxen laden 50 % schneller.|Wallboxes charge 50 % faster.
Festkörper-Akkus|Solid-state batteries
Weitere +100 % Akkukapazität.|Another +100 % battery capacity.
Netzwerker|Networker
Stellt einen Strommast auf (Shop → Maschinen, 120 ¢) – er verbindet Maschinen und Windräder bis 20 m weit.|Set up a power pole (Shop → Machines, 120 ¢) – it connects machines and windmills up to 20 m away.
Ladestation|Charging station
Unter Tage gibt es keine Stromleitungen: Stellt an der Oberfläche eine Wallbox auf, um Akkus zu laden.|There are no power cables underground: set up a wallbox on the surface to charge batteries.
Akkubetrieb|Battery powered
Stellt eine Maschine unter Tage auf und legt einen geladenen Akku in ihren Slot ([E] an der Maschine).|Set up a machine underground and put a charged battery into its slot ([E] at the machine).
Bis zum Rand|Filled to the brim
Füllt eine Kiste mit 1.000 Gegenständen – z. B. mit einer Abbaumaschine daneben.|Fill a chest with 1,000 items – e.g. with a mining machine next to it.
Aufnahme-Filter|Pickup filter
Böden|Soils
Holz & Pflanzen|Wood & plants
Erze & Funde|Ores & finds
Alles aufnehmen|Pick up everything
Ohne Erde & Gestein|No dirt & rock
Alle aufnehmen|Pick up all
Keine aufnehmen|Pick up none
Schnellwahl:|Presets:
Lege fest, welche abgebauten Blöcke in deinen Rucksack kommen – praktisch beim Flächenabbau (3×3 / 5×5) und mit Dynamit. Ausgeschlossene Blöcke werden|Choose which mined blocks go into your backpack – handy for area mining (3×3 / 5×5) and dynamite. Excluded blocks are
nicht aufgenommen und bleiben auch nicht liegen|not picked up and are not left lying around either
. Ausrüstung, Kisten und selbst gesetzte Blöcke bekommst du immer zurück.|. Gear, chests and blocks you placed yourself always come back to you.
Alles behalten|Keep everything
Statistik|Statistics
Für alle Abbaumaschinen übernehmen|Apply to all mining machines
Entfernt ausgeschlossene Blöcke endgültig aus dem Speicher|Permanently removes excluded blocks from storage
Es gibt keine weiteren Abbaumaschinen.|There are no other mining machines.
Automatisch auf Blöcke steigen|Auto-step onto blocks
Beim Laufen gegen eine 1 Block hohe Stufe automatisch hinauf. Aus: nur per Sprung.|Walking into a 1-block step climbs it automatically. Off: only by jumping.
behält alles|keeps everything
Ganze Gruppe behalten|Keep whole group
Ganze Gruppe verwerfen|Discard whole group
🧲 Aufnahme-Filter|🧲 Pickup filter
Was die Maschine nicht behalten soll, wird beim Abbauen verworfen – es kommt weder aufs Förderband noch in den Speicher. So füllt sich der Speicher nicht mit Erde und Gestein. Klick auf ein Symbol schaltet einzelne Blöcke um.|Whatever the machine shouldn't keep is discarded while mining – it goes neither onto the conveyor nor into storage. That way storage doesn't fill up with dirt and rock. Click an icon to toggle individual blocks.
Gneis|Gneiss
Pegmatit|Pegmatite
Granulit|Granulite
Blaugrund|Blue ground
Peridotit|Peridotite
Eklogit|Eclogite
Glutfels|Glowrock
Xeno-Kerngestein|Xeno core rock
Marmor|Marble
Wolframerz|Tungsten ore
Graphit|Graphite
Smaragd|Emerald
Tantalerz|Tantalum ore
Nickelerz|Nickel ore
Molybdänerz|Molybdenum ore
Diamant|Diamond
Chromit|Chromite
Peridot|Peridot
Granat|Garnet
Rutil|Rutile
Iridiumerz|Iridium ore
Osmiumerz|Osmium ore
Gneis & Marmor|Gneiss & marble
Magmakammern|Magma chambers
Wolframkarbid-Bohrer|Tungsten carbide drill
Tantal-Schlagbohrer|Tantalum hammer drill
Molybdän-Kernbohrer|Molybdenum core drill
Diamantbohrkrone|Diamond drill crown
Chrom-Thermobohrer|Chrome thermal drill
Rutil-Fusionsbohrer|Rutile fusion drill
Hitzeschutz|Heat protection
Kühlanzug|Cooling suit
Kühlanzug II|Cooling suit II
Kühlanzug nötig (Shop → Ausrüstung)|Cooling suit needed (Shop → Gear)
Kühlanzug II nötig|Cooling suit II needed
Ab 10.000 m wird das Gestein über 260 °C heiß und das Abbauen immer langsamer. Der Kühlanzug schützt bis 20.500 m (Magmakammern).|Below 10,000 m the rock gets hotter than 260 °C and mining slows down more and more. The cooling suit protects you down to 20,500 m (magma chambers).
Schwerer Anzug mit Kühlkreislauf aus Granat-Keramik: schützt bis zum Kern bei 25.000 m.|Heavy suit with a garnet-ceramic cooling loop: protects you all the way to the core at 25,000 m.
Kühlanzug gekauft – unter 10.000 m baust du jetzt wieder mit voller Kraft ab.|Cooling suit bought – below 10,000 m you now mine at full power again.
Kühlanzug II gekauft – auch in den Magmakammern baust du jetzt mit voller Kraft ab.|Cooling suit II bought – you now mine at full power even in the magma chambers.
Kristallkammer|Crystal chamber
Diamantenfieber|Diamond fever
Erdmantel|Earth's mantle
Glutnah|Close to the fire
Erreiche 5.000 m Tiefe (Pegmatit).|Reach a depth of 5,000 m (pegmatite).
Erreiche 10.000 m Tiefe (Diamant).|Reach a depth of 10,000 m (diamond).
Erreiche 15.000 m Tiefe (Peridotit).|Reach a depth of 15,000 m (peridotite).
Erreiche 20.000 m Tiefe.|Reach a depth of 20,000 m.
Hartmetall|Hard metal
Baue Wolframerz ab – im Gneis ab 2.500 m.|Mine tungsten ore – in the gneiss below 2,500 m.
Erreiche 5.000 m Tiefe – den Pegmatit mit Smaragden und Tantal.|Reach a depth of 5,000 m – the pegmatite with emeralds and tantalum.
Grünes Feuer|Green fire
Baue 5 Smaragde ab.|Mine 5 emeralds.
Kühlen Kopf bewahren|Keep a cool head
Kaufe den Kühlanzug (Shop → Ausrüstung) – ab 10.000 m wird es heiß.|Buy the cooling suit (Shop → Gear) – below 10,000 m it gets hot.
Erreiche 10.000 m Tiefe – den Blaugrund.|Reach a depth of 10,000 m – the blue ground.
Ein Diamant|A diamond
Baue einen Diamanten ab.|Mine a diamond.
Erreiche 17.000 m Tiefe – Granat und Rutil.|Reach a depth of 17,000 m – garnet and rutile.
Erreiche 20.500 m Tiefe – ohne Kühlanzug II wird es hier zäh.|Reach a depth of 20,500 m – without cooling suit II this gets tough.
Schwerstes Metall|Heaviest metal
Baue Osmiumerz ab.|Mine osmium ore.
Wolframkarbid-Bohrkopf|Tungsten carbide drill head
Tantal-Bohrkopf|Tantalum drill head
Molybdän-Bohrkopf|Molybdenum drill head
Diamant-Bohrkopf|Diamond drill head
Chrom-Bohrkopf|Chrome drill head
Rutil-Bohrkopf|Rutile drill head
Osmium-Bohrkopf|Osmium drill head
Bohrkopf einbauen|Install drill head
Material fehlt im Lager|Material missing in storage
Alle Bohrköpfe eingebaut – die Anlage bohrt bis zum Kern.|All drill heads installed – the rig drills all the way to the core.
Alle Bohrköpfe sind schon eingebaut.|All drill heads are already installed.
Nicht genug Credits oder Material im Lager.|Not enough credits or material in storage.
Wolframkarbid-Schneiden|Tungsten carbide blades
Weitere +25 % Abbaukraft.|Another +25 % mining power.
Graphit-Anoden|Graphite anodes
Weitere +150 % Akkukapazität.|Another +150 % battery capacity.
Wärmetauscher|Heat exchanger
Hitze in großer Tiefe bremst das Abbauen nur noch halb so stark.|Heat at great depth slows mining only half as much.
Tantal-Kondensatoren|Tantalum capacitors
Alle Maschinen arbeiten weitere 40 % schneller.|All machines work another 40 % faster.
Edelsteinhandel|Gem trading
Weitere +20 % auf alle Verkaufspreise.|Another +20 % on all sale prices.
Diamantsiebe|Diamond sieves
Weitere +8 % Chance auf doppelte Ausbeute.|Another +8 % chance of double yield.
Legierungsofen|Alloy furnace
🔥 Legierungsofen|🔥 Alloy furnace
Hochofen-Turm für die Metalle der Tiefe: schmilzt mit Strom statt Kohle Wolfram, Nickel, Molybdän, Chrom, Iridium und Osmium zu Legierungsbarren – die braucht ihr für die Bohrer, Bohrköpfe und Kühlanzüge der tiefen Schichten.|Blast-furnace tower for the metals of the deep: melts tungsten, nickel, molybdenum, chrome, iridium and osmium into alloy bars using power instead of coal – you need them for the drills, drill heads and cooling suits of the deep layers.
Füllt die Erze der Tiefe (und Eisenbarren für Chromstahl) in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Der Legierungsofen schmilzt mit Strom, Kohle braucht es nicht. Fertige Legierungen gehen auf ein wegführendes Förderband oder in den eigenen Speicher.|Fill the deep ores (and iron bars for chrome steel) into the slots – from the backpack, the storage or by conveyor. The alloy furnace melts with power, no coal needed. Finished alloys go onto an outgoing conveyor or into its own storage.
Wolframkarbid-Barren|Tungsten carbide bar
Nickel-Molybdän-Barren|Nickel-molybdenum bar
Chromstahl-Barren|Chrome steel bar
Superlegierungs-Barren|Superalloy bar
Keine passenden Erze oder Barren in den Slots|No matching ores or bars in the slots
Auf diesem Planeten gibt es dafür keine Rohstoffe.|There are no raw materials for this on this planet.
Legierungen|Alloys
Kauft einen Legierungsofen (Shop → Maschinen) und stellt ihn auf – Wolfram + Graphit ergeben Wolframkarbid.|Buy an alloy furnace (Shop → Machines) and set it up – tungsten + graphite make tungsten carbide.
Kreissäge|Circular saw
🪚 Kreissäge|🪚 Circular saw
Sägt Holzstämme zu Brettern; aus Brettern werden Holztreppen und Türen. Läuft mit Strom – Stämme oder Bretter in die Slots füllen (oder per Förderband).|Saws logs into planks; planks become wooden stairs and doors. Runs on power – fill logs or planks into the slots (or by conveyor).
Füllt Holz (jede Baumart) oder Bretter in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Die Kreissäge schneidet daraus Bretter, Holztreppen und Türen zum Bauen. Sie läuft mit Strom.|Fill wood (any tree species) or planks into the slots – from the backpack, the storage or by conveyor. The circular saw cuts them into planks, wooden stairs and doors for building. It runs on power.
● sägt|● sawing
Steinmetz|Stonemason
🧱 Steinmetz|🧱 Stonemason
Schneidet Gestein, Kalkstein und Granit zu Ziegeln in ihrer Farbe; aus Steinziegeln werden Steintreppen. Läuft mit Strom – Steine in die Slots füllen (oder per Förderband).|Cuts stone, limestone and granite into bricks of their own colour; stone bricks become stone stairs. Runs on power – fill stones into the slots (or by conveyor).
Füllt Gestein, Kalkstein, Granit oder Steinziegel in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Der Steinmetz schneidet daraus Ziegel und Steintreppen zum Bauen. Er läuft mit Strom.|Fill stone, limestone, granite or stone bricks into the slots – from the backpack, the storage or by conveyor. The stonemason cuts them into bricks and stone stairs for building. It runs on power.
● schneidet|● cutting
Kein Holz in den Slots|No wood in the slots
Kalksteinziegel|Limestone bricks
Granitziegel|Granite bricks
Kein Gestein, Kalkstein oder Granit in den Slots|No stone, limestone or granite in the slots
🪨 Steinziegel macht jetzt der Steinmetz (Shop → Maschinen). Das Gestein aus der Kreissäge liegt im Lager.|🪨 Stone bricks are now made by the stonemason (Shop → Machines). The stone from the circular saw is in the storage.
Helle Bretter|Light planks
Dunkle Bretter|Dark planks
Steinziegel|Stone bricks
Glas|Glass
Rotes Glas|Red glass
Gelbes Glas|Yellow glass
Grünes Glas|Green glass
Türkises Glas|Turquoise glass
Blaues Glas|Blue glass
Violettes Glas|Purple glass
Milchglas|Milk glass
Rauchglas|Smoked glass
Helle Holztreppe|Light wooden stairs
Dunkle Holztreppe|Dark wooden stairs
Steintreppe|Stone stairs
Holztür|Wooden door
Setzling|Sapling
Holz (hell)|Wood (light)
Holz (dunkel)|Wood (dark)
Setzlinge wachsen nur auf Erde oder Gras.|Saplings only grow on dirt or grass.
Türen brauchen festen Boden.|Doors need solid ground.
Über der Tür muss ein Feld frei sein.|The space above the door must be free.
Begleiter|Companion
Haustier|Pet
Hund|Dog
Katze|Cat
Fuchs|Fox
Pinguin|Penguin
Roboter|Robot
Raumfahrt|Space travel
Startrampe|Launch pad
Landeplatz|Landing pad
Treibstoff-Raffinerie|Fuel refinery
⛽ Treibstoff-Raffinerie|⛽ Fuel refinery
🚀 Startrampe|🚀 Launch pad
🚀 Landeplatz|🚀 Landing pad
Raketentreibstoff|Rocket fuel
Rakete|Rocket
Triebwerk|Engine
Treibstofftank|Fuel tank
Kapsel|Capsule
Tank|Tank
Ziel|Destination
Einsteigen|Board
Aussteigen|Leave
🚀 Start|🚀 Launch
✔ gebaut|✔ built
später|later
noch niemand eingestiegen|nobody on board yet
🚀 Erreichbar mit der Rakete|🚀 Reachable by rocket
Erst die Rakete fertig bauen.|Finish building the rocket first.
Die Rakete ist noch nicht fertig.|The rocket isn't finished yet.
Erst einsteigen.|Board first.
Erst ein Ziel wählen.|Choose a destination first.
Der Tank ist schon voll.|The tank is already full.
Die Rakete ist zu weit weg.|The rocket is too far away.
Der Countdown läuft schon.|The countdown is already running.
Es startet gerade schon eine Rakete.|A rocket is already launching.
Auf dem Landeplatz wird keine Rakete gebaut.|Rockets aren't built on the landing pad.
Kein Raketentreibstoff im Lager oder Rucksack (Treibstoff-Raffinerie).|No rocket fuel in storage or backpack (fuel refinery).
Hier steht gerade keine Rakete. Raketen landen automatisch auf freien Landeplätzen.|No rocket here right now. Rockets land automatically on free landing pads.
Nur wer an Bord ist, fliegt mit – alle anderen bleiben auf diesem Planeten und spielen hier weiter. In der Kabine könnt ihr herumlaufen; hinaus geht es an der Luke mit [E].|Only those on board fly along – everyone else stays on this planet and keeps playing here. You can walk around in the cabin; leave through the hatch with [E].
Aufstehen|Stand up
Einsteigen ·|Board ·
Startrampe öffnen|Open launch pad
Landeplatz öffnen|Open landing pad
[E] Einsteigen · [Shift+E] Details|[E] Board · [Shift+E] Details
Hinsetzen|Sit down
Autopilot fliegt|Autopilot is flying
Gelandet|Landed
Landeanflug|Final approach
Eintritt in die Atmosphäre|Atmospheric entry
Reiseflug|Cruising
Aufstieg|Ascent
Countdown läuft|Countdown running
Bereit zum Start|Ready for launch
Treibstoff fehlt|Fuel required
Start in|Launch in
Tempo|Speed
Ankunft|Arrival
Schub|Thrust
Eintritt|Entry
Luke|Hatch
verriegelt|locked
offen|open
Luke während des Flugs verriegelt|Hatch locked during flight
Steuerpult: Ziel, Tank und Start|Control console: destination, tank and launch
Die Rakete ist schon gestartet.|The rocket has already launched.
Reisen geht nur noch mit einer Rakete: Startrampe im Shop → Maschinen → Raumfahrt.|Travel now only works by rocket: launch pad in Shop → Machines → Space travel.
Verflüssigt Kohle zu Raketentreibstoff (4 Kohle → 1 Treibstoff). Läuft mit Strom. Eine volle Tankfüllung der Rakete reicht für Hin- und Rückflug.|Liquefies coal into rocket fuel (4 coal → 1 fuel). Runs on power. A full rocket tank lasts for the outbound and return flight.
Startturm mit Gerüst für eine Rakete. Die Rakete baut ihr hier in drei Etappen (Triebwerk, Tank, Kapsel), tankt sie mit Raketentreibstoff und steigt ein – bis zu sechs Spieler fliegen mit. Mehrere Startrampen = mehrere Raketen.|Launch tower with gantry for a rocket. Build the rocket here in three stages (engine, tank, capsule), fill it with rocket fuel and board – up to six players fly along. Several launch pads = several rockets.
Plattform, auf der ankommende Raketen landen. Fehlt auf dem Zielplanet ein freier Landeplatz, baut die Raketen-Crew bei der Ankunft automatisch einen neben der Basis.|Platform where arriving rockets land. If the destination planet has no free landing pad, the rocket crew automatically builds one next to the base on arrival.
Schaf|Sheep
Wisent|Bison
Steinbock|Ibex
Kamel|Camel
Flamingo|Flamingo
Schildkröte|Turtle
Rentier|Reindeer
Igel|Hedgehog
Schmetterling|Butterfly
Bläuling|Blue butterfly
Adler|Eagle
Hohes Gras|Tall grass
Farn|Fern
Mohnblume|Poppy
Kornblume|Cornflower
Margerite|Daisy
Lavendel|Lavender
Sonnenblume|Sunflower
Schilf|Reed
Fliegenpilz|Fly agaric
Trockenbusch|Dead bush
Olivenlaub|Olive leaves
Magnolienblüten|Magnolia blossoms
Tannennadeln|Fir needles
Eukalyptuslaub|Eucalyptus leaves
Olivenbaum|Olive tree
Magnolie|Magnolia
Tanne|Fir
Eukalyptus|Eucalyptus
Pflanzen wachsen nur auf Erde, Gras oder Sand.|Plants only grow on dirt, grass or sand.
Stromerzeugung|Power generation
Maschine|Machine
Basis versetzen?|Move the base?
Versionswarnung|Version warning
Museum für Erdgeschichte|Museum of Earth History
Gibt's im Shop [E].|Available in the shop [E].
Beschich­tungen|Coa­tings
Beschichtungen|Coatings
Superlegierung|Superalloy
Schwefelhärtung|Sulfur hardening
Schlackenkeramik|Slag ceramic
Rubinstaub|Ruby dust
Kobaltkarbid|Cobalt carbide
Urantitanat|Uranium titanate
Manganchrom|Manganese chrome
Iridiumglut|Iridium ember
Osmiumrubin|Osmium ruby
Glutkern|Ember core
Frostquarz|Frost quartz
Packeiskeramik|Pack ice ceramic
Lithiumsilber|Lithium silver
Saphirglas|Sapphire glass
Seltenerdmagnet|Rare earth magnet
Methankühlung|Methane cooling
Borkarbid|Boron carbide
Tiefseekeramik|Deep sea ceramic
Hochdruckdiamant|High-pressure diamond
Eiskern|Ice core
Sporenpanzer|Spore armour
Resonanz|Resonance
Aufgetragen|Applied
Auftragen|Apply
Jede Schicht ist eine Stufe härter als die davor. Beschichtungen führen den letzten Bohrer durch den Xeno-Kern und weiter nach Ignis, Glacius und Nexaris. Sie gelten für die ganze Welt.|Every layer is one tier harder than the one before. Coatings take the last drill through the xeno core and on to Ignis, Glacius and Nexaris. They apply to the whole world.
Diese Beschichtung ist schon aufgetragen oder noch nicht an der Reihe.|This coating has already been applied or is not next in line.
Kalkstein, Gestein, Kohle, Kupfer, Quarz|limestone, stone, coal, copper, quartz
alles bis Basalt, Platin & Titan|everything up to basalt, platinum & titanium
+ Abyssit, Uran, Seltene Erden|+ abyssite, uranium, rare earths
+ Gneis, Marmor, Wolfram, Graphit|+ gneiss, marble, tungsten, graphite
+ Glutfels, Iridium, Osmium – trägt Beschichtungen|+ glowrock, iridium, osmium – takes coatings
Einheitlich|Uniform
Wächst mit|Grows with you
wie alle anderen Fenster|like all other windows
Mit dem Händler handeln|Trade with the merchant
Schild beschriften|Write on the sign
Wegkarte|Path map
Stelle markieren|Mark a spot
Linker Stick|Left stick
Rechter Stick|Right stick
Bewegen – hineindrücken: sprinten|Move – press in: sprint
Umsehen – hineindrücken: Stelle markieren|Look around – press in: mark a spot
Gegenstand in der Hand benutzen|Use the item in your hand
Bau-Modus, in Fenstern: schließen|Build mode, in windows: close
Slot wechseln, in Fenstern: Reiter wechseln|Switch slot, in windows: switch tab
Erzscanner/Drehen · Abbaufläche · Dynamit · Enterhaken|Ore scanner/rotate · mining area · dynamite · grappling hook
Menü · Ansicht|Menu · View
Ansicht|View
Pausenmenü · Karte|Pause menu · map
In Fenstern|In windows
Linker Stick bewegt den Zeiger, [A] klickt, [X] klickt mit Shift, rechter Stick blättert|The left stick moves the pointer, [A] clicks, [X] clicks with Shift, the right stick scrolls
Controller erkannt. Die Belegung steht im Menü unter „Steuerung“.|Controller detected. See “Controls” in the menu for the layout.
Kein Wasser und keine Lava in Reichweite – näher an einen See stellen|No water or lava in reach – place it closer to a lake
Kein Rohr angeschlossen|No pipe connected
Wasser und Lava im selben Rohrnetz – Rohre trennen|Water and lava in the same pipe network – separate the pipes
Kein Abnehmer – Tank voll oder niemand braucht etwas|No consumer – tank full or nothing needed
Montagewerk|Assembly plant
Baut aus Barren Zahnräder, Kabel und Platinen für die großen Maschinen – dazu Rohre, schnelle Förderbänder, Metallzäune und Fenster. Läuft mit Strom, Barren in die Slots füllen (oder per Förderband).|Turns bars into cogs, cables and circuit boards for the big machines – plus pipes, fast conveyor belts, metal fences and windows. Runs on power; put bars into the slots (or use a conveyor belt).
Verkaufsterminal|Sales terminal
Verkauft sofort alles, was per Förderband ankommt – zum normalen Preis, die Credits gehen in die gemeinsame Kasse. Braucht Strom.|Instantly sells everything that arrives by conveyor belt – at the normal price, credits go to the shared account. Needs power.
Pumpe|Pump
Fördert Wasser (40 l/s) oder Lava (12 l/s) aus einem See in der Nähe in die Rohre: höchstens 3 Blöcke daneben und 5 Blöcke darunter. Der See wird dabei nicht leer.|Pumps water (40 l/s) or lava (12 l/s) from a nearby lake into the pipes: at most 3 blocks beside it and 5 blocks below. The lake never runs dry.
Speichert 20.000 Liter Wasser oder Lava aus den Rohren und gibt sie wieder ab, wenn die Pumpen nicht reichen. Braucht keinen Strom.|Stores 20,000 litres of water or lava from the pipes and releases them when the pumps cannot keep up. Needs no power.
Lava-Kraftwerk|Lava power plant
Macht aus Lava 120 kW Strom. Braucht 4 l/s Lava aus einem Rohr – eine Pumpe am Lavasee versorgt drei Kraftwerke. Nur an der Oberfläche, am besten auf Ignis.|Turns lava into 120 kW of power. Needs 4 l/s of lava from a pipe – one pump at a lava lake supplies three plants. Surface only, best on Ignis.
Uranreaktor|Uranium reactor
Liefert 500 kW aus Uranerz: ein Stück reicht 3 Minuten, bis zu 50 passen hinein (von Hand oder per Förderband). Nur an der Oberfläche.|Delivers 500 kW from uranium ore: one piece lasts 3 minutes, up to 50 fit inside (by hand or conveyor belt). Surface only.
Laterne|Lantern
Helles, warmes Licht für Wege und Höfe. Braucht nur 0,2 kW, unter Tage läuft sie mit einem Akku. Schalten mit [E] oder per Lichtschalter.|Bright, warm light for paths and yards. Needs only 0.2 kW, runs on a battery underground. Switch with [E] or a light switch.
Flutlicht|Floodlight
Vier starke Scheinwerfer auf einem Mast, leuchten weit über den ganzen Platz. Schalten mit [E] oder per Lichtschalter.|Four strong spotlights on a mast that light up the whole area. Switch with [E] or a light switch.
Lichtschalter|Light switch
Schaltet mit [E] alle Lampen im Umkreis von 24 m gemeinsam an oder aus. Braucht keinen Strom.|Press [E] to switch all lamps within 24 m on or off together. Needs no power.
Bringt dich sofort zu einem anderen Teleporter auf demselben Planeten, zum Beispiel von der Basis in die Mine. Beide brauchen Strom: Netz an der Oberfläche, Akku unter Tage. Jeder Sprung kostet dort 400 kJ aus dem Akku.|Takes you instantly to another teleporter on the same planet, for example from the base into the mine. Both need power: grid on the surface, battery underground. Each jump there costs 400 kJ from the battery.
Keine Lava – Pumpe am Lavasee per Rohr anschließen|No lava – connect a pump at a lava lake by pipe
Uran-Slot leer – Uran einfüllen|Uranium slot empty – add uranium
Keine passenden Barren oder Bauteile in den Slots|No suitable bars or parts in the slots
Säen kannst du nur auf Erde oder Gras.|You can only sow on dirt or grass.
Ausgeschaltet|Switched off
Abbauen|Mining
Blöcke abbauen, Dynamit werfen|Mine blocks, throw dynamite
Blöcke, Maschinen und Baupläne setzen oder abbauen|Place or remove blocks, machines and blueprints
Shop, Forschung, Ausbau und Händler (gemeinsame Kasse)|Shop, research, upgrades and merchant (shared account)
Verkaufen und Aufträge abgeben|Sell and hand in contracts
Aus Lager, Kisten und Maschinen nehmen|Take from storage, chests and machines
Rakete steuern und den Planeten wechseln|Fly the rocket and change planets
Der Händler ist weitergezogen.|The merchant has moved on.
Meteorit|Meteorite
Erdbeben! In der Nähe wurde eine Erzader freigelegt.|Earthquake! An ore vein was exposed nearby.
Erdbeben! Unter Tage können dabei Erzadern frei werden.|Earthquake! Underground, these can expose ore veins.
Der Händler ist nicht mehr da.|The merchant is no longer here.
Geh näher an den Händler heran.|Move closer to the merchant.
Davon hat er genug.|He has enough of that.
Jetzt einholen!|Reel it in now!
Warte, bis der Schwimmer abtaucht …|Wait until the float goes under …
Zu langsam – der Fisch ist weg.|Too slow – the fish got away.
Ziele auf Wasser – auf Ignis auf Lava.|Aim at water – on Ignis at lava.
Angel|Fishing rod
Futter|Feed
Bauplaner|Blueprint tool
gespeicherte Pläne|saved blueprints
Hier ist nichts, was sich kopieren lässt.|There is nothing here that can be copied.
Zu weit weg – ziele auf einen Block in der Nähe.|Too far away – aim at a block nearby.
Hier ist kein Platz für den Plan.|There is no room for the blueprint here.
Baupläne|Blueprints
Noch keine Pläne. Markiere mit Linksklick zwei gegenüberliegende Ecken eines Gebäudes – Maschinen werden nicht mitkopiert.|No blueprints yet. Left-click two opposite corners of a building – machines are not copied.
auf ein Tier: füttern|on an animal: feed it
Härter als hart|Harder than hard
Tragt die erste Beschichtung auf den Rutil-Fusionsbohrer auf (Shop → Werkzeuge → Beschichtungen).|Apply the first coating to the rutile fusion drill (Shop → Tools → Coatings).
Herz des Planeten|Heart of the planet
Baue 10 Kernkristalle im Xeno-Kern ab.|Mine 10 core crystals in the xeno core.
Startklar|Ready for launch
Erforscht „Raumfahrt“ und stellt eine Startrampe auf (Shop → Maschinen → Raumfahrt).|Research “Space travel” and set up a launch pad (Shop → Machines → Space travel).
Bereit für Ignis|Ready for Ignis
Tragt die Beschichtung „Kernkristall“ auf – ohne Härte 16 startet keine Rakete nach Ignis.|Apply the “Core crystal” coating – no rocket leaves for Ignis without hardness 16.
Flug zum Vulkan|Flight to the volcano
Fliegt mit der Rakete nach Ignis.|Fly to Ignis with the rocket.
Rubinrot|Ruby red
Baue 30 Rubine ab – im Glutgestein auf Ignis ab 120 m.|Mine 30 rubies – in the ember rock on Ignis from 120 m.
Feuerfest|Fireproof
Bringt die Beschichtung auf Stufe 8.|Raise the coating to level 8.
Ab ins Eis|Into the ice
Fliegt nach Glacius – dafür braucht ihr Härte 26.|Fly to Glacius – you need hardness 26 for that.
Blaues Eis|Blue ice
Baue 40 Saphire ab – auf Glacius ab 350 m.|Mine 40 sapphires – on Glacius from 350 m.
Kälter geht nicht|As cold as it gets
Bringt die Beschichtung auf Stufe 18.|Raise the coating to level 18.
Fliegt nach Nexaris – dafür braucht ihr Härte 37.|Fly to Nexaris – you need hardness 37 for that.
Singender Stein|Singing stone
Baue 20 Resonanzkristalle ab – auf Nexaris ab 10.000 m.|Mine 20 resonance crystals – on Nexaris from 10,000 m.
Am Ende des Weges|At the end of the path
Tragt alle 30 Beschichtungen auf.|Apply all 30 coatings.
Asche & Schwefeldampf|Ash & sulphur fumes
Eiseskälte|Freezing cold
Giftige Sporen|Toxic spores
Aschemaske|Ash mask
Filtert Asche und Schwefeldampf auf Ignis. Ohne Maske baust du dort nur mit halber Kraft ab.|Filters ash and sulphur fumes on Ignis. Without a mask you mine there at only half power.
auf Ignis baust du jetzt mit voller Kraft ab.|you now mine at full power on Ignis.
Thermoanzug|Thermal suit
Beheizter Anzug gegen die Eiseskälte auf Glacius. Ohne ihn baust du dort nur mit halber Kraft ab.|Heated suit against the freezing cold on Glacius. Without it you mine there at only half power.
auf Glacius baust du jetzt mit voller Kraft ab.|you now mine at full power on Glacius.
Sporenfilter|Spore filter
Atemgerät gegen die giftigen Sporen auf Nexaris. Ohne es baust du dort nur mit halber Kraft ab.|Breathing gear against the toxic spores on Nexaris. Without it you mine there at only half power.
auf Nexaris baust du jetzt mit voller Kraft ab.|you now mine at full power on Nexaris.
In der Schnellleiste wählen, auf Wasser zielen und Rechtsklick. Taucht der Schwimmer ab, sofort noch einmal Rechtsklick. Jeder Planet hat eigene Fische, auf Ignis angelst du in der Lava.|Select it in the hotbar, aim at water and right-click. When the float goes under, right-click again right away. Every planet has its own fish; on Ignis you fish in lava.
Angel in der Schnellleiste wählen, Rechtsklick auf Wasser.|Select the rod in the hotbar, right-click water.
Weizensaat (8 Stück)|Wheat seeds (8)
Auf Erde oder Gras säen (Rechtsklick). Mit Wasser im Umkreis von 4 Blöcken wächst alles doppelt so schnell. Reif gibt es 2 bis 4 Weizen und neue Saat.|Sow on dirt or grass (right-click). With water within 4 blocks everything grows twice as fast. Ripe plants give 2 to 4 wheat and new seeds.
Rechtsklick auf Erde oder Gras.|Right-click dirt or grass.
Karottensaat (8 Stück)|Carrot seeds (8)
Auf Erde oder Gras säen. Reif gibt es 2 bis 4 Karotten – viele Tiere lieben sie.|Sow on dirt or grass. Ripe plants give 2 to 4 carrots – many animals love them.
Kürbissaat (4 Stück)|Pumpkin seeds (4)
Auf Erde oder Gras säen. Reif gibt es 1 bis 2 Kürbisse, die am meisten einbringen.|Sow on dirt or grass. Ripe plants give 1 to 2 pumpkins, which are worth the most.
Tierfutter (4 Stück)|Animal feed (4)
Mag jedes Tier. In der Schnellleiste wählen und Rechtsklick auf ein Tier: Es folgt dem Futter, bleibt hinter Zäunen und wird nach einigen Portionen zahm. Ernte und Fische gehen auch.|Every animal likes it. Select it in the hotbar and right-click an animal: it follows the food, stays behind fences and becomes tame after a few portions. Crops and fish work too.
Platz|Stay
Mitkommen|Follow me
Frei laufen|Roam freely
Tier: Platz / Mitkommen|Animal: stay / follow
Tier im Blick: Platz oder Mitkommen – mit Shift frei laufen lassen|Animal in view: stay or follow – with Shift let it roam freely
Mit Futter in der Hand folgt es dir. Hinter einem Zaun bleibt es, wo es ist.|It follows you while you hold food. Behind a fence it stays where it is.
Futter in der Schnellleiste wählen, Rechtsklick auf ein Tier.|Select the feed in the hotbar, right-click an animal.
Kopiert Gebautes und stellt es woanders wieder auf. In der Schnellleiste wählen: Linksklick markiert zwei Ecken (bis 16 × 16 × 16), Rechtsklick baut den Plan, [R] dreht ihn. Das Material kommt aus Rucksack und Lager.|Copies what you built and sets it up elsewhere. Select it in the hotbar: left-click marks two corners (up to 16 × 16 × 16), right-click builds the blueprint, [R] rotates it. Materials come from backpack and storage.
Bauplaner in der Schnellleiste wählen, mit Linksklick zwei Ecken markieren.|Select the blueprint tool in the hotbar, left-click two corners.
Weizen|Wheat
Karotten|Carrots
Karotte|Carrot
Kürbis|Pumpkin
Ein Meteorit schlägt in der Nähe ein|A meteorite strikes nearby
Die Erde bebt, unter Tage kommt Erz zum Vorschein|The ground shakes, ore appears underground
Ein Händler kommt zur Basis|A merchant comes to the base
Ein Weltereignis auslösen (nur Host)|Trigger a world event (host only)
Nur der Host kann Ereignisse auslösen.|Only the host can trigger events.
Welches Ereignis? Zur Auswahl stehen:|Which event? You can choose from:
Das geht hier gerade nicht.|That is not possible here right now.
Farbenblind|Colour-blind
Selbst anbauen (Saat im Shop)|Grow it yourself (seeds in the shop)
Shop → Ausrüstung oder aus der Ernte|Shop → Equipment or from harvesting
Angeln auf Terra|Fishing on Terra
Angeln, überall sehr selten|Fishing, very rare everywhere
Angeln in der Lava auf Ignis|Fishing in the lava on Ignis
Angeln auf Glacius|Fishing on Glacius
Angeln auf Nexaris|Fishing on Nexaris
Produktion|Production
Batterien|Batteries
Verkauf per Band|Sales by belt
pro Minute|per minute
Alles läuft – kein Engpass.|Everything is running – no bottleneck.
Ware|Goods
Bilanz|Balance
In der letzten Minute wurde nichts hergestellt.|Nothing was produced in the last minute.
Quelle|Source
Fördermenge|Flow rate
Gefördert|Pumped
Rohre baut das Montagewerk. Sie verbinden sich von selbst mit Pumpen, Tanks, Kraftwerken und allen Maschinen, die Kühlwasser nutzen. In einem Rohrnetz fließt entweder Wasser oder Lava.|The assembly plant makes pipes. They connect by themselves to pumps, tanks, power plants and all machines that use cooling water. A pipe network carries either water or lava.
Inhalt|Contents
Der Tank füllt sich mit dem Überschuss der Pumpen und springt ein, wenn sie nicht reichen.|The tank fills with the pumps' surplus and steps in when they cannot keep up.
Verkauft|Sold
Eingenommen|Earned
Führe ein Förderband auf eine der vier Seiten. Mit einem Erzsortierer davor behältst du, was du selbst brauchst. Ausrüstung wird nicht verkauft, sie geht ins Lager.|Lead a conveyor belt to one of the four sides. With an ore sorter in front you keep what you need yourself. Equipment is not sold, it goes to the storage.
Ziel wählen|Choose destination
Noch kein zweiter Teleporter auf diesem Planeten.|No second teleporter on this planet yet.
💧 gekühlt|💧 cooled
sägt|sawing
schneidet|cutting
montiert|assembling
schmilzt|smelting
Füllt Barren, Quarz oder Glas in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Das Montagewerk baut daraus Bauteile für die großen Maschinen, Rohre, schnelle Förderbänder, Metallzäune und Fenster. Es läuft mit Strom.|Put bars, quartz or glass into the slots – from the backpack, the storage or by conveyor belt. The assembly plant turns them into parts for the big machines, pipes, fast conveyor belts, metal fences and windows. It runs on power.
Füllt Holz (jede Baumart) oder Bretter in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Die Kreissäge schneidet daraus Bretter, Treppen, Stufen, Türen, Zäune, Schilder und Möbel. Sie läuft mit Strom.|Put wood (any tree) or planks into the slots – from the backpack, the storage or by conveyor belt. The circular saw cuts planks, stairs, slabs, doors, fences, signs and furniture from them. It runs on power.
Füllt Gestein, Kalkstein, Granit oder Steinziegel in die Slots – aus dem Rucksack, dem Lager oder per Förderband. Der Steinmetz schneidet daraus Ziegel, Treppen und Stufen zum Bauen. Er läuft mit Strom.|Put rock, limestone, granite or stone bricks into the slots – from the backpack, the storage or by conveyor belt. The stonemason cuts bricks, stairs and slabs for building from them. It runs on power.
Wegkarte: alle Schichten und der nächste Schritt|Path map: all layers and the next step
Erzscanner (Erze durch Wände sehen), mit dem Bauplaner: Plan drehen|Ore scanner (see ores through walls), with the blueprint tool: rotate the blueprint
Stelle für alle markieren|Mark a spot for everyone
Weg|Path
Rechte der Mitspieler|Player permissions
Gilt sofort und bleibt in der Welt gespeichert.|Takes effect immediately and is saved with the world.
Anzeige|Display
Größe der Anzeige|Interface size
Vergrößert Schrift, Fenster und Anzeigen. Auf kleinen Bildschirmen wird sie begrenzt, damit alles hineinpasst.|Enlarges text, windows and displays. Limited on small screens so that everything fits.
Im Browser: Strg und + oder −.|In the browser: Ctrl and + or −.
Farben|Colours
Farbenblind: Blau und Orange statt Grün und Rot, auch in der Bauvorschau.|Colour-blind: blue and orange instead of green and red, in the build preview too.
Hoher Kontrast|High contrast
Dunklere Flächen, hellere Schrift und deutliche Ränder.|Darker surfaces, brighter text and clear borders.
Du schaffst|You can mine
die nächste Schicht|the next layer
Du kannst jede Schicht auf allen Planeten abbauen.|You can mine every layer on all planets.
Hier bist du|You are here
Schutz vor Hitze, Kälte & Sporen|Protection from heat, cold & spores
Pumpen & Tanks|Pumps & tanks
Licht & Reisen|Light & travel
Wasser 40 l/s|Water 40 l/s
schaltet Lampen bis 24 m|switches lamps up to 24 m
Ernte & Fische|Crops & fish
Bauteile|Parts
Reisender Händler|Travelling merchant
Er zahlt mehr als die Verkaufsstation und hat Seltenes dabei.|He pays more than the sales station and carries rare goods.
Er kauft (aus dem Lager)|He buys (from the storage)
Er verkauft|He sells
Gekauftes liegt im gemeinsamen Lager.|Purchases go to the shared storage.
ausverkauft|sold out
Schnelles Förderband|Fast conveyor belt
Turbo-Förderband|Turbo conveyor belt
Forelle|Trout
Karpfen|Carp
Tropenfisch|Tropical fish
Goldfisch|Goldfish
Magmafisch|Magma fish
Eisfisch|Ice fish
Leuchtfisch|Glowfish
Weizensaat|Wheat seeds
Karottensaat|Carrot seeds
Kürbissaat|Pumpkin seeds
Tierfutter|Animal feed
Zahnrad|Cog
Kabel|Cable
Platine|Circuit board
Helle Holzstufe|Light wood slab
Dunkle Holzstufe|Dark wood slab
Steinstufe|Stone slab
Steinziegelstufe|Stone brick slab
Kalksteinstufe|Limestone slab
Granitstufe|Granite slab
Heller Holzzaun|Light wood fence
Dunkler Holzzaun|Dark wood fence
Metallzaun|Metal fence
Helles Holzfenster|Light wood window
Dunkles Holzfenster|Dark wood window
Metallfenster|Metal window
Schild|Sign
Tisch|Table
Stuhl|Chair
Regal|Shelf
Fass|Barrel
Holzkiste (Deko)|Wooden crate (decor)
Rohr|Pipe
Am Himmel leuchtet etwas – ein Meteorit!|Something is glowing in the sky – a meteorite!
Verlassene Mine|Abandoned mine
Vulkantempel|Volcano temple
Verlassene Schmiede|Abandoned forge
Zerbrochene Brücke|Broken bridge
Lager eines Siedlers|Settler's camp
Basaltsäulen|Basalt columns
Dampfquelle|Steam vent
Station unter dem Eis|Station under the ice
Forscherlager|Research camp
Eingefrorenes Schiff|Frozen ship
Hütte des Eisfischers|Ice fisher's hut
Eisbogen|Ice arch
Blaue Eishöhle|Blue ice cave
Tür zu, es zieht! Wir bohren hier nach altem Eis. Kaffee ist leider aus.|Close the door, there's a draught! We drill for ancient ice here. We're out of coffee, sadly.
Pst, nicht so laut. Unter dem Eis sind heute richtig viele unterwegs.|Shh, not so loud. There are lots of them under the ice today.
Verriegelt: Erst muss der Generator der Station laufen.|Locked: the station's generator has to run first.
Der Generator läuft. Licht und Heizung sind an, die Schatzkammer ist offen.|The generator is running. Light and heating are on, the vault is open.
Die Anlage ist eingefroren und ohne Strom. Mit Brennstoff aus dem gemeinsamen Lager springt sie wieder an: Das Eis taut, und das Tor zur Schatzkammer öffnet sich.|The facility is frozen and without power. Fuel from the shared storage starts it up again: the ice melts and the gate to the vault opens.
Eine der beiden Sorten genügt. Der Generator läuft danach für immer.|Either of the two is enough. The generator then runs forever.
Stahlwand|Steel wall
Dunkle Stahlwand|Dark steel wall
Containerwand|Container wall
Leuchtblock|Light block
Bildschirm|Screen
Roter Stoff|Red cloth
Weißer Stoff|White cloth
Schwebende Kristallstadt|Floating crystal city
Singender Steinkreis|Singing stone circle
Pilzdorf|Mushroom village
Alte Sternwarte|Old observatory
Schwebende Felsen|Floating rocks
Springpilze|Bouncy mushrooms
Leuchtteich|Glowing pond
Du leuchtest ja gar nicht! Bist du krank? Setz dich an den Kristall, der wärmt.|You're not glowing at all! Are you ill? Sit by the crystal, it's warm.
Verriegelt: Erst muss die Melodie des Steinkreises erklingen.|Locked: the melody of the stone circle has to be played first.
Durchs Fernrohr schauen|Look through the telescope
Melodie anhören|Listen to the melody
Kristall anschlagen|Strike the crystal
Lichtsäule|Pillar of light
Türkiser Kristall|Teal crystal
Rosa Kristall|Pink crystal
Blauer Kristall|Blue crystal
Violetter Kristall|Violet crystal
Bernsteinfarbener Kristall|Amber crystal
Rosa Pilzhut|Pink mushroom cap
Türkiser Pilzhut|Teal mushroom cap
Heller Pilzhut|Pale mushroom cap
Pilzstiel|Mushroom stem
Lichtbrücke|Light bridge
Burgruine|Castle ruins
Versunkener Tempel|Sunken temple
Alte Windmühle|Old windmill
Schiffswrack|Shipwreck
Alter Mineneingang|Old mine entrance
Brunnen|Well
Verlassenes Lagerfeuer|Abandoned campfire
Kochen am Lagerfeuer|Cook at the campfire
Kochen|Cook
Brauen|Brew
Fleisch|Meat
Bratäpfel|Baked apples
Beerenkuchen|Berry pie
Pilzeintopf|Mushroom stew
Jägerbraten|Hunter's roast
Festmahl|Feast
Kommt in den Beutel|Goes into your pouch
Heilt jede Sekunde 0,5 % deines Lebens, auch im Kampf|Restores 0.5 % of your health per second, even in combat
Ausdauer kommt 40 % schneller zurück|Stamina returns 40 % faster
+15 % Leben|+15 % health
+10 % Schaden|+10 % damage
+10 % Leben, +8 % Schaden, +20 % Ausdauer, +10 % Erfahrung|+10 % health, +8 % damage, +20 % stamina, +10 % experience
Ein Gericht wirkt eine Weile. Wer mit am Feuer steht, isst mit.|A meal works for a while. Everyone standing at the fire eats too.
Äpfel, Beeren, Pilze und Kräuter findest du in der Natur, Fleisch bekommst du von erlegten Tieren. Achte darauf, was du noch für einen Auftrag brauchst.|You find apples, berries, mushrooms and herbs in the wild; meat comes from hunted animals. Keep an eye on what you still need for a quest.
Dafür brauchst du ein Lagerfeuer.|You need a campfire for that.
Dafür fehlen dir Zutaten.|You are missing ingredients.
Mehr Heiltränke kannst du nicht tragen.|You cannot carry more healing potions.
Gut fürs Lagerfeuer|Good for the campfire
Edelsteine|Gems
Edelstein|Gem
Feuerrubin|Fire Ruby
Frostsaphir|Frost Sapphire
Blutstein|Bloodstone
Einsetzen|Insert
Fertig geschliffen|Fully cut
herauslösen|remove
Edelstein für den Schmied|Gem for the blacksmith
Dafür fehlen dir Edelsteine.|You do not have enough gems.
💎 Die Edelsteine sind wieder in deinem Beutel.|💎 The gems are back in your pouch.
Eine Waffe trägt eine Sorte Edelstein in bis zu 3 Stufen. Steine findest du in den Truhen der Dungeons und bei Anführern. Verkaufst oder zerlegst du die Waffe, bekommst du sie zurück.|A weapon holds one kind of gem in up to 3 tiers. You find gems in dungeon chests and on elite enemies. If you sell or dismantle the weapon, you get them back.
Wegweiser|Signpost
Alten Hebel umlegen|Pull the old lever
Verriegelt: Erst muss der Hebel oben im Turm umgelegt werden.|Locked: the lever at the top of the tower has to be pulled first.
Riechst du das? Frisch gemahlen! Bei gutem Wind läuft sie die ganze Nacht.|Smell that? Freshly ground! With a good wind she runs all night.
Das Schiff? Lag schon hier, als mein Großvater geangelt hat. Setz dich, sie beißen heute.|The ship? It was already here when my grandfather fished. Sit down, they're biting today.
Was die Leute damals alles liegen gelassen haben! Schau dich um, alles echte Fundstücke.|The things people left behind back then! Have a look, all genuine finds.
Alte Laterne|Old lantern
Heller Putz|Pale plaster
Strohballen|Hay bale
Alte Schiene|Old rail
Alte Lore|Old mine cart
Entdeckter Ort|Discovered place
Steinstraße|Stone road
Feldweg|Dirt path
Ansprechen|Talk
Hinweis|Hint
Tauschhandel|Barter
Tauschen|Swap
Aufgebraucht|Used up
📍 Wegpunkt|📍 Waypoint
Norden|the north
Nordosten|the north-east
Osten|the east
Südosten|the south-east
Süden|the south
Südwesten|the south-west
Westen|the west
Nordwesten|the north-west
Besuch! Hier draußen kommt selten jemand vorbei. Setz dich ans Feuer.|A visitor! Hardly anyone comes by out here. Have a seat by the fire.
Einheit läuft. Letzter Auftrag: Schmiede bewachen. Besucher seit 214 Jahren: 1.|Unit running. Last order: guard the forge. Visitors in 214 years: 1.
Alle großen Orte in der Gegend kennst du schon.|You already know all the big places around here.
Getauscht wird aus dem gemeinsamen Lager.|Goods are swapped from the shared storage.
Geh näher heran.|Move closer.
Es gibt inzwischen neue Angebote.|There are new offers by now.
Davon ist nichts mehr da.|There is none of that left.
Kristallhöhle|Crystal cave
Ruine|Ruin
Bis zu 4 Zeilen mit je 18 Zeichen.|Up to 4 lines of 18 characters each.
Bauen, Logistik & Strom|Building, logistics & power
Angeln, Felder & Tiere|Fishing, fields & animals
Bauen|Building
öffnen|open
Fertig|Done
Linksklick|Left-click
Energiekern|Energy core
Oberfläche|Surface
⏻ An · Ausschalten|⏻ On · Switch off
⏻ Aus · Einschalten|⏻ Off · Switch on
Maschine wieder einschalten|Switch the machine back on
● pumpt|● pumping
● nimmt Waren an|● accepting goods
● leuchtet|● lit
● ausgeschaltet|● switched off
⏻ aus|⏻ off
💡 Lampen einschalten|💡 Switch lamps on
💡 Lampen ausschalten|💡 Switch lamps off
Teleportieren|Teleport
Kein Strom|No power
Nächster Schritt|Next step
Zum Shop|To the shop
Wassergekühlt|Water-cooled
öffnet die nächste Schicht|opens the next layer
Geschafft!|Done!
+40 % Fördermenge|+40 % flow rate
+50 % Fassungsvermögen|+50 % capacity
Abenteuer: Held & Ausrüstung|Adventure: hero & gear
Abenteuer: Ausweichen|Adventure: dodge
Abbaufläche umschalten · Abenteuer: Heiltrank|Toggle mining area · Adventure: healing potion
Bergbau|Mining
Graben, Maschinen, Rakete|Digging, machines, rocket
Abenteuer|Adventure
Monster, Level, Ausrüstung|Monsters, levels, gear
⚔️ Abenteuer|⚔️ Adventure
Held|Hero
Held & Ausrüstung|Hero & gear
Schmied|Blacksmith
Waffe|Weapon
Helm|Helmet
Rüstung|Armour
Handschuhe|Gloves
Hose|Trousers
Stiefel|Boots
Amulett|Amulet
Ungewöhnlich|Uncommon
Selten|Rare
Episch|Epic
Legendär|Legendary
Mystisch|Mythic
Einzigartig|Unique
Göttlich|Divine
Wächter|Guardian
Vollstrecker|Executioner
Schatten|Shadow
Schwert|Sword
Schwere Klinge|Heavy blade
Dolch|Dagger
Bogen|Bow
Zauberstab|Staff
Wirbel|Whirl
Klingenwoge|Blade wave
Eine Welle, die alle Gegner vor dir durchschneidet|A wave that cuts through every enemy in front of you
Klingensturm|Blade storm
Drei Sekunden lang trifft dein Schwert alles um dich herum|For three seconds your sword hits everything around you
Kriegsschrei|War cry
Acht Sekunden lang 40 % weniger Schaden; Gegner in der Nähe greifen dich an statt deine Mitspieler|40% less damage for eight seconds; nearby enemies attack you instead of your teammates
Weltenbrecher|Worldbreaker
Ein gewaltiger Hieb, der alle im weiten Umkreis trifft und betäubt|A mighty blow that hits and stuns everyone in a wide radius
Klingenfächer|Fan of blades
Sieben Wurfdolche fliegen im Fächer und vergiften, höchstens zwei treffen denselben Gegner|Seven throwing daggers fan out and poison, at most two hit the same enemy
Schattentanz|Shadow dance
Sechs Sekunden lang trifft jeder Schlag kritisch und heilt dich|For six seconds every hit is critical and heals you
Pfeilhagel|Hail of arrows
Pfeile regnen dorthin, wohin du zielst|Arrows rain down where you aim
Pfeilsturm|Arrow storm
Sechs Salven aus je fünf Pfeilen in Blickrichtung|Six volleys of five arrows where you look
Feuerkugel|Fireball
Explodiert beim Einschlag und setzt alle im Umkreis in Brand|Explodes on impact and sets everyone nearby on fire
Meteorschlag|Meteor strike
Ein Meteor schlägt dort ein, wohin du zielst|A meteor strikes where you aim
🛡️ Kriegsschrei|🛡️ War cry
🗡️ Schattentanz|🗡️ Shadow dance
Taumelt!|Staggered!
Taumelt: mehr Schaden!|Staggered: more damage!
Zweite Fähigkeit der Waffe (ab Level 3)|Second ability of the weapon (from level 3)
Meisterschlag der Waffe, lädt etwa 45 Sekunden (ab Level 6)|Master strike of the weapon, recharges in about 45 seconds (from level 6)
Enterhaken · Abenteuer: zweite Fähigkeit|Grappling hook · Adventure: second ability
Erzscanner · Abenteuer: Meisterschlag|Ore scanner · Adventure: master strike
Im Abenteuer|In adventure mode
LT Fähigkeit · [B] ausweichen · → zweite Fähigkeit · ↑ Meisterschlag · ↓ Heiltrank · ← Held|LT ability · [B] dodge · → second ability · ↑ master strike · ↓ healing potion · ← hero
Erdstoß|Earthshock
Schattensprung|Shadow leap
Dreifachschuss|Triple shot
Lichtwelle|Wave of light
Trifft alle Gegner rundum|Hits all enemies around you
Schleudert Gegner im Umkreis weg und betäubt sie|Hurls nearby enemies away and stuns them
Sprung nach vorn, der alles auf dem Weg trifft|Leap forward that hits everything in its path
Drei Pfeile auf einmal|Three arrows at once
Heilt dich und Mitspieler in der Nähe|Heals you and nearby teammates
: Trifft alle Gegner rundum|: Hits all enemies around you
: Schleudert Gegner im Umkreis weg und betäubt sie|: Hurls nearby enemies away and stuns them
: Sprung nach vorn, der alles auf dem Weg trifft|: Leap forward that hits everything in its path
: Drei Pfeile auf einmal|: Three arrows at once
: Heilt dich und Mitspieler in der Nähe|: Heals you and nearby teammates
Schaden|Damage
Leben|Health
Kritisch|Critical
Ausweichen|Dodge
Erholung|Recovery
Besiegte Gegner|Enemies defeated
Besiegt|Defeated
Heiltrank|Healing potion
Stahl|Steel
Höchstes Level|Highest level
Level aufgestiegen|Level up
Mehr Leben, mehr Schaden|More health, more damage
Gefallen durch:|Slain by:
Deine Ausrüstung behältst du.|You keep your gear.
Klicke, um am Startpunkt aufzustehen|Click to rise at the starting point
Tasche|Bag
Was soll es werden?|What shall it be?
Waffenart|Type of weapon
Seltenheit|Rarity
Anlegen|Equip
Zerlegen|Dismantle
✓ angelegt|✓ equipped
▲ besser|▲ better
Herstellen|Craft
Vorrat:|Stock:
Schwächeres verkaufen|Sell weaker items
wirkt ab 4 Teilen|works from 4 pieces
Ziehe ein Stück aus der Tasche auf deine Figur, um es anzulegen. Ein Doppelklick geht auch.|Drag an item from the bag onto your character to put it on. A double click works too.
Auf die Figur ziehen oder Doppelklick: anlegen|Drag onto the character or double click: put on
Angelegt|Equipped
Angelegt · Rechtsklick legt es ab|Equipped · right click takes it off
Eine Waffe brauchst du immer – lege einfach eine andere an.|You always need a weapon – just equip another one.
Tasten 1–9|Keys 1–9
Ziehe Werkzeuge und Blöcke auf eine Taste. Im Spiel wechselst du mit den Ziffern oder dem Mausrad.|Drag tools and blocks onto a key. In the game you switch with the number keys or the mouse wheel.
Nicht belegt|Not assigned
Gesammelt|Collected
Ablegen|Take off
Drehen|Rotate
Waffe, Werkzeug oder Block in die Hand nehmen|Take a weapon, tool or block in hand
Eisen bekommst du aus jedem zerlegten Stück, Stahl ab Episch und Titan ab Mystisch. Auch Erze, die du abbaust, geben Material. Göttliches gibt es nur hier.|Every dismantled item gives iron, epic and better also steel, mythic and better also titanium. Ores you mine give material too. Divine gear is only made here.
Material für den Schmied|Material for the blacksmith
Ausgewichen|Dodged
Zu wenig Ausdauer|Not enough stamina
Keine Heiltränke|No healing potions
Du bist gesund|You are healthy
⛏ Deine Werkzeuge sind besser geworden.|⛏ Your tools have improved.
Rückkehr abgebrochen – du wurdest getroffen.|Return cancelled – you were hit.
Deine Tasche ist voll.|Your bag is full.
Dafür fehlt dir Material.|You lack the material for that.
Dafür fehlt dir Gold.|You lack the gold for that.
Mehr Heiltränke kannst du nicht tragen.|You cannot carry more healing potions.
Mit der Waffe angreifen, mit einem Werkzeug abbauen|Attack with the weapon, mine with a tool
Besondere Fähigkeit der Waffe (kostet Ausdauer), sonst Block oder Fackel setzen|Special ability of the weapon (costs stamina), otherwise place a block or torch
Ausweichen in Laufrichtung: dabei trifft dich nichts, kostet aber viel Ausdauer|Dodge in your walking direction: nothing can hit you, but it costs a lot of stamina
Heiltrank trinken|Drink a healing potion
Held: Ausrüstung anlegen, Rucksack und Aufträge|Hero: put on gear, backpack and quests
Schleim|Slime
Riesenschleim|Giant slime
Goblin-Krieger|Goblin warrior
Goblin-Häuptling|Goblin chieftain
Tollwütiger Wolf|Rabid wolf
Fluchwolf|Cursed wolf
Goblin-Bogenschütze|Goblin archer
Goblin-Meisterschütze|Goblin marksman
Höhlenspinne|Cave spider
Spinnenkönigin|Spider queen
Goblin-Schamane|Goblin shaman
Goblin-Oberschamane|Goblin high shaman
Nebelphantom|Mist phantom
Ruheloses Phantom|Restless phantom
Waldtroll|Forest troll
Oger|Ogre
Ogerhäuptling|Ogre chieftain
Trollkönig|Troll king
Ork-Krieger|Orc warrior
Ork-Kriegsfürst|Orc warlord
Steingolem|Stone golem
Runengolem|Rune golem
Pilzling|Shroomling
Pilzkönig|Mushroom king
Werwolf|Werewolf
Rudelführer|Pack leader
Moorhexe|Bog witch
Hexenmutter|Mother of witches
Giftkröte|Poison toad
Krötenmutter|Toad mother
Wegelagerer|Highwayman
Räuberhauptmann|Bandit chief
Frostkobold|Frost kobold
Frostschamane|Frost shaman
Riesenskorpion|Giant scorpion
Skorpionkönig|Scorpion king
Moorschrecken|Bog horror
Moorfürst|Bog lord
Echsenkrieger|Lizard warrior
Echsenhäuptling|Lizard chieftain
Minotaurus|Minotaur
Minotaurenfürst|Minotaur lord
Baumhüter|Treant
Uralter Baumhüter|Ancient treant
Eisriese|Ice giant
Eisfürst|Ice lord
Schattenritter|Shadow knight
Schattenfürst|Shadow lord
Flammengeist|Flame spirit
Seelenfeuer|Soul fire
Dämon|Demon
Dämonenfürst|Demon lord
Mumie|Mummy
Sonnenkönig|Sun king
Knochenkrieger|Skeleton warrior
Knochenfürst|Bone lord
Knochenmagier|Bone mage
Erzlich|Arch-lich
Panzerkrabbe|Armoured crab
Korallenkrabbe|Coral crab
Tiefenwächter|Deep guardian
Tiefenfürst|Lord of the deep
Wasserspeier|Gargoyle
Uralter Wasserspeier|Ancient gargoyle
Sturmgeist|Storm spirit
Sturmfürst|Storm lord
Leerenjäger|Void stalker
Leerenfürst|Void lord
Drache|Dragon
Weltenfresser|World eater
Unterkühlt|Chilled
❄️ Unterkühlt|❄️ Chilled
Rostiges Schwert|Rusty sword
Einfaches Schwert|Simple sword
Scharfes Schwert|Sharp sword
Spitze Klinge|Pointed blade
Magieklinge|Magic blade
Runenschwert|Rune sword
Elfenklinge|Elven blade
Sturmklinge|Storm blade
Drachentöter|Dragon slayer
Seelensäger|Soul saw
Legendäre Klinge|Legendary blade
Sonnenklinge|Sun blade
Flammschwert|Flame sword
Götterschwert|Sword of the gods
Klinge des Blutmondes|Blade of the blood moon
Göttliche Klinge|Divine blade
Holzkeule|Wooden club
Sturmbeil|Storm axe
Runenspalter|Rune cleaver
Chaosklinge|Chaos blade
Flammenspalter|Flame cleaver
Weltenzerstörer|World destroyer
Zerstörer der Schöpfung|Destroyer of creation
Göttlicher Richter|Divine judge
Messer|Knife
Jagdmesser|Hunting knife
Mondsichel|Crescent moon
Schattenklinge|Shadow blade
Glutdorn|Ember thorn
Klinge des Untergangs|Blade of doom
Dorn der Apokalypse|Thorn of the apocalypse
Göttlicher Dorn|Divine thorn
Kurzbogen|Short bow
Langbogen|Long bow
Jagdbogen|Hunting bow
Elfenbogen|Elven bow
Runenbogen|Rune bow
Drachenbogen|Dragon bow
Sonnenbogen|Sun bow
Bogen der Unendlichkeit|Bow of infinity
Bogen des Blutmondes|Bow of the blood moon
Göttlicher Bogen|Divine bow
Holzstab|Wooden staff
Wanderstab|Walking staff
Smaragdstab|Emerald staff
Runenstab|Rune staff
Kristallstab|Crystal staff
Seelenstab|Soul staff
Flammenstab|Flame staff
Stab der Ewigkeit|Staff of eternity
Stab der Apokalypse|Staff of the apocalypse
Göttlicher Stab|Divine staff
Lederhelm|Leather helmet
Eisenhelm|Iron helmet
Kettenkopfschutz|Chain coif
Stahlhelm|Steel helmet
Runenhelm|Rune helmet
Schuppenkopf|Scale helmet
Drachenhelm|Dragon helmet
Schattenmaske|Shadow mask
Legendärer Helm|Legendary helmet
Götterhelm|Helmet of the gods
Ewiger Helm|Eternal helmet
Helm des Weltenendes|Helmet of world's end
Helm des Blutmondes|Helmet of the blood moon
Krone der Apokalypse|Crown of the apocalypse
Göttlicher Helm|Divine helmet
Leinenhemd|Linen shirt
Lederrüstung|Leather armour
Verstärkte Lederrüstung|Reinforced leather armour
Kettenhemd|Chain mail
Schuppenpanzer|Scale armour
Plattenpanzer|Plate armour
Kampfrüstung|Battle armour
Drachenschuppen|Dragon scales
Legendärer Harnisch|Legendary cuirass
Himmelspanzer|Sky armour
Götterpanzer|Armour of the gods
Ewiger Harnisch|Eternal cuirass
Rüstung des Blutpakts|Armour of the blood pact
Harnisch des roten Mondes|Cuirass of the red moon
Göttlicher Harnisch|Divine cuirass
Lederhandschuhe|Leather gloves
Webhandschuhe|Woven gloves
Kettenfäustlinge|Chain mittens
Kampfhandschuhe|Battle gloves
Spitzhandschuhe|Spiked gloves
Runenhandschuhe|Rune gloves
Feuerhandschuhe|Fire gloves
Schattengriff|Shadow grip
Götterhandschuhe|Gloves of the gods
Legendäre Fäuste|Legendary fists
Ewige Fäuste|Eternal fists
Klauen des Blutmondes|Claws of the blood moon
Göttliche Fäuste|Divine fists
Leinenhose|Linen trousers
Lederhose|Leather trousers
Kettenbeinschutz|Chain leggings
Schuppenhose|Scale trousers
Plattenbeinharnisch|Plate leggings
Runenhose|Rune trousers
Drachenbeinschutz|Dragon leggings
Schattenhose|Shadow trousers
Legendäre Beinschienen|Legendary greaves
Himmelshose|Sky trousers
Götterbeinschienen|Greaves of the gods
Beinschienen des Blutmondes|Greaves of the blood moon
Göttliche Beinschienen|Divine greaves
Lederstiefel|Leather boots
Reisestiefel|Travel boots
Windstiefel|Wind boots
Leichte Stiefel|Light boots
Sturmstiefel|Storm boots
Runenstiefel|Rune boots
Geisterstiefel|Ghost boots
Schattenstiefel|Shadow boots
Götterstiefel|Boots of the gods
Legendäre Stiefel|Legendary boots
Ewige Stiefel|Eternal boots
Stiefel des roten Todes|Boots of the red death
Göttliche Stiefel|Divine boots
Holzamulett|Wooden amulet
Steinamulett|Stone amulet
Glücksamulett|Lucky amulet
Silberamulett|Silver amulet
Amulett der Weisen|Amulet of the wise
Mondamulett|Moon amulet
Drachenamulett|Dragon amulet
Schicksalsamulett|Amulet of fate
Legendäres Amulett|Legendary amulet
Himmelsauge|Eye of the sky
Götteramulett|Amulet of the gods
Ewiges Amulett|Eternal amulet
Amulett des roten Chaos|Amulet of red chaos
Göttliches Amulett|Divine amulet
Eisenring|Iron ring
Kupferring|Copper ring
Silberring|Silver ring
Bronzering|Bronze ring
Saphirring|Sapphire ring
Smaragdring|Emerald ring
Rubinring|Ruby ring
Diamantring|Diamond ring
Legendärer Ring|Legendary ring
Götterring|Ring of the gods
Ewiger Ring|Eternal ring
Ring der Unendlichkeit|Ring of infinity
Ring des Blutmondes|Ring of the blood moon
Siegel der Apokalypse|Seal of the apocalypse
Göttlicher Ring|Divine ring
Friedlich|Peaceful
Ausgeglichen|Neutral
Aggressiv|Aggressive
Die Gegner dieser Region sind dir nicht mehr gewachsen. Auf der Karte stehen die Level der Nachbarregionen.|The enemies of this region are no match for you anymore. The map shows the levels of the neighbouring regions.
Reh|Deer
Hase|Hare
Schneehase|Snow hare
Eichhörnchen|Squirrel
Zebra|Zebra
Giraffe|Giraffe
Erdmännchen|Meerkat
Wasserschwein|Capybara
Schlackenschildkröte|Slag turtle
Frostfuchs|Frost fox
Eisrobbe|Ice seal
Kristallhirsch|Crystal deer
Wildschwein|Wild boar
Elch|Moose
Elefant|Elephant
Lavakäfer|Lava beetle
Glutläufer|Ember runner
Wolf|Wolf
Braunbär|Brown bear
Krokodil|Crocodile
Eis-Yeti|Ice yeti
Importieren|Import
Meinen Spielstand behalten|Keep my progress
Meinen Spielstand ersetzen|Replace my progress
Die Datei enthält auch den Rucksack und die Werkzeuge von|The file also contains the backpack and tools of
. Du hast in dieser Welt schon einen eigenen Spielstand.|. You already have your own progress in this world.
Vorhandene Stände werden vorher als Backup gesichert.|Existing versions are backed up first.
Vorhandene Stände werden vorher als Backup gesichert. Dein Fortschritt (Werkzeuge, Rucksack, Erfolge) wird mit übernommen.|Existing versions are backed up first. Your progress (tools, backpack, achievements) is imported too.
Die Datei stammt aus einem anderen Profil. In diesen Welten hast du schon einen eigenen Spielstand (Rucksack, Werkzeuge, Erfolge):|The file comes from a different profile. You already have your own progress (backpack, tools, achievements) in these worlds:
Auf der Rampe steht eine Rakete. Abbauen geht erst, wenn sie abgeflogen ist.|There's a rocket on the pad. You can only dismantle it once it has left.
Das Spiel ist abgestürzt und wurde neu gestartet. Dein letzter Speicherstand ist noch da.|The game crashed and was restarted. Your last save is still there.
Schließen [Esc]|Close [Esc]
keine gebaut|none built
Engpässe|Bottlenecks
keine in Reichweite|none within reach
Gemeinsame Kiste von|Shared chest by
alle Mitspieler können sie benutzen. Wird sie abgebaut, fällt der Inhalt heraus.|everyone can use it. If it is removed, its contents drop out.
Gemeinsame Kiste – alle Mitspieler können sie benutzen. Wird sie abgebaut, fällt der Inhalt heraus.|Shared chest – everyone can use it. If it is removed, its contents drop out.
wegführt – alles andere auf das Band|– everything else goes onto the belt
geradeaus|straight ahead
In die Hand|Take in hand
Mehr Kraft|More power
Voll ausgebaut|Fully upgraded
Ein Upgrade bringt hier nichts mehr. Mehr Kraft geben nur weitere Beschichtungen.|Another upgrade has no effect here. Only more coatings add power.
; Maschinen, Kisten und Wegpunkte bleiben auf ihrem Planeten. Gereist wird mit der|; machines, chests and waypoints stay on their planet. You travel by
: Startrampe bauen (Shop → Maschinen → Raumfahrt), die Rakete in drei Etappen fertigstellen, mit Treibstoff aus der Raffinerie volltanken und einsteigen. Eine Tankfüllung reicht für Hin- und Rückflug; der erste Flug zu einem Planeten kostet zusätzlich die Erstflug-Ausrüstung.|: build a launch pad (Shop → Machines → Space travel), complete the rocket in three stages, fill it up with fuel from the refinery and get in. A full tank lasts for the flight there and back; the first flight to a planet also costs the first-flight equipment.
Alle 12 Plätze für Pläne sind belegt. Diesen hier kannst du bauen, gespeichert ist er aber nicht. Lösche dafür erst einen alten.|All 12 blueprint slots are taken. You can build this one, but it is not saved. Delete an old one first.
Geschützt – hier wird nicht abgebaut|Protected – no mining here
Diesen Befehl gibt es nur im Bergbau-Modus.|This command is only available in Mining mode.

Weißer Kristall|White crystal
Grüner Kristall|Green crystal
Roter Kristall|Red crystal
Tiefenmoos|Deep moss
Leuchtmoos|Glow moss
Alter Tiefenziegel|Old deep brick
Dunkler Tiefenziegel|Dark deep brick
Goldverzierung|Gold ornament
Tropfstein|Dripstone
Leuchtpilz|Glowcap
Leuchtranke|Glow vine
Altes Tor|Old gate
Versiegelte Mauer|Sealed wall
Mineralstufe|Mineral cluster
Riesenkristall|Giant crystal
Vitrine|Showcase
Blinder Höhlenfisch|Blind cavefish
Laternenfisch|Lantern fish
Kristallfisch|Crystal fish
Angeln in den Seen der Tiefe (ab 2.500 m)|Fishing in the lakes of the deep (below 2,500 m)
Angeln in den Seen der Tiefe, selten|Fishing in the lakes of the deep, rare
Echolot|Echo sounder
[U]: horcht 170 m weit durch das Gestein und zeigt Riesenhöhlen, Seen und besondere Orte ab 2.500 m Tiefe, aber keine Erze. Abklingzeit 20 s.|[U]: listens 170 m through the rock and shows giant caverns, lakes and special places below 2,500 m, but no ores. Cooldown 20 s.
drücke [U] zum Horchen.|press [U] to listen.
Kein Echolot – im Shop [E] unter „Ausrüstung“.|No echo sounder – buy one in the shop [E] under “Gear”.
Echolot: Hier oben ist alles massiv. Große Hohlräume gibt es ab 2.500 m Tiefe.|Echo sounder: everything up here is solid. Large hollows start at 2,500 m depth.
Echolot: ringsum nur Gestein. Geh ein Stück weiter und versuche es noch einmal.|Echo sounder: nothing but rock around you. Move on a bit and try again.
Echolot: horcht nach Riesenhöhlen und Orten der Tiefe|Echo sounder: listens for giant caverns and places of the deep
Großer Hohlraum|Large hollow
Riesiger Hohlraum mit Mauern|Huge hollow with walls
Etwas schlägt …|Something is beating …
Metall und Hohlraum|Metal and a hollow
Altes Gemäuer|Old walls
Stimmen|Voices
Unterirdischer See|Underground lake
Fundbuch|Find book
Fundbuch: Mineralien, Tiefenschlüssel und Schatzkarten|Find book: minerals, deep keys and treasure maps
Mineralien|Minerals
Schlüssel & Karten|Keys & maps
Tiefenschlüssel|Deep key
Öffnen die Tresorräume unter 2.500 m. Ihr findet sie in Truhen der Tiefe, der Schlüsselschmied des Tiefenvolks macht auch welche.|They open the vaults below 2,500 m. You find them in chests of the deep, and the key smith of the Deep Folk makes them too.
Schatzkarten|Treasure maps
Schatzkarte|Treasure map
Verborgene Schatzkammer|Hidden treasure chamber
Noch keine Karte. Manche Truhen in der Tiefe enthalten eine.|No map yet. Some chests in the deep contain one.
Noch keine Mineralien. Baut in den Riesenhöhlen unter 2.500 m die Mineralstufen ab: Jedes Stück sieht anders aus, keins gibt es zweimal.|No minerals yet. Mine the mineral clusters in the giant caverns below 2,500 m: every piece looks different, none exists twice.
Stelle es in einer Vitrine aus oder verkaufe es.|Put it on display in a showcase or sell it.
Neueste|Newest
Seltenste|Rarest
Wertvollste|Most valuable
Tiefste|Deepest
Gewöhnlich|Common
Kostbar|Precious
Kristallgruppe|Crystal group
Würfelstufe|Cube cluster
Druse|Geode
Kristallrose|Crystal rose
Traubenstufe|Grape cluster
Einzelkristall|Single crystal
Doppelpyramiden|Double pyramids
Kristallfächer|Crystal fan
Gebänderter|Banded
Verlaufender|Shaded
Gesprenkelter|Speckled
Geäderter|Veined
Gestirnter|Starred
Marmorierter|Marbled
Bemooster|Mossy
Beringter|Ringed
Bereifter|Frosted
Genetzter|Netted
Fundtiefe:|Found at:
Die Vitrine ist leer.|The showcase is empty.
Herausnehmen|Take out
Austauschen gegen|Swap for
Ausstellen|Put on display
Eure Sammlung ist leer. Mineralien findet ihr in den Riesenhöhlen unter 2.500 m.|Your collection is empty. You find minerals in the giant caverns below 2,500 m.
Unbekanntes Mineral|Unknown mineral
Alte Geschichten|Old stories
Unsere Vorfahren kamen aus einer großen Stadt. Sie liegt noch immer dort unten, im Wasser und im Dunkeln.|Our ancestors came from a great city. It still lies down there, in water and darkness.
Ganz unten schlägt etwas. Langsam, wie ein Herz. Wer es berührt, vergisst es nie.|Something is beating at the very bottom. Slowly, like a heart. Whoever touches it never forgets.
Kristallpflückerin|Crystal picker
Schlüsselschmied|Key smith
Steinsammler|Stone collector
Oh! Ein Oberlicht! Ihr riecht nach Gras. Habt ihr etwas, das in der Sonne gewachsen ist?|Oh! Someone from above! You smell of grass. Do you have anything that grew in the sun?
Die alten Tore? Meine Urgroßmutter hat die Schlüssel gefeilt. Ich mache sie heute noch nach.|The old gates? My great-grandmother filed the keys. I still make copies today.
Pscht … hör genau hin. Jeder Stein summt anders. Keiner klingt wie der andere.|Shh … listen closely. Every stone hums differently. No two sound alike.
Roten Kristall anschlagen|Strike the red crystal
Grünen Kristall anschlagen|Strike the green crystal
Blauen Kristall anschlagen|Strike the blue crystal
Goldenen Kristall anschlagen|Strike the golden crystal
Altes Tor aufschließen|Unlock the old gate
Das Tor öffnet sich, wenn die vier Kristalle in der richtigen Reihenfolge erklingen. Seht euch das Wandbild an.|The gate opens when the four crystals ring in the right order. Take a look at the mural.
Das Herz des Planeten berühren|Touch the heart of the planet
Dafür braucht ihr einen Tiefenschlüssel. Er liegt in Truhen der Tiefe, das Tiefenvolk macht auch welche.|You need a deep key for this. Chests of the deep contain them, and the Deep Folk make them too.
Verriegelt: Das alte Tor braucht einen Tiefenschlüssel.|Locked: the old gate needs a deep key.
Verriegelt: Erst müssen die Kristalle in der richtigen Reihenfolge erklingen.|Locked: the crystals must ring in the right order first.
Die Mineraliensammlung ist voll. Verkauft erst ein paar Stücke.|The mineral collection is full. Sell a few pieces first.
Hier in der Gegend gibt es keine unentdeckte Schatzkammer mehr.|There are no undiscovered treasure chambers left around here.
Entdecke eine Riesenhöhle unter 2.500 m.|Discover a giant cavern below 2,500 m.
Licht im Dunkeln|Light in the dark
Besuche eine Siedlung des Tiefenvolks.|Visit a settlement of the Deep Folk.
Versunken, nicht vergessen|Sunken, not forgotten
Finde die Versunkene Stadt.|Find the Sunken City.
Im Herzen des Planeten|At the heart of the planet
Berühre das Herz in der Kernkammer.|Touch the heart in the core chamber.
Einzelstück|One of a kind
Finde dein erstes Mineral.|Find your first mineral.
Kurator|Curator
Tragt 50 Mineralien in eurer Sammlung zusammen.|Gather 50 minerals in your collection.
Jahrhundertfund|Find of the century
Finde ein legendäres Mineral.|Find a legendary mineral.
Versiegelter Tresorraum|Sealed vault
Kammer der vier Farben|Chamber of the four colours
Verlassene Forschungsstation|Abandoned research station
Siedlung des Tiefenvolks|Settlement of the Deep Folk
Kernkammer|Core chamber
Versunkene Stadt|Sunken City
Diamantschlot|Diamond chimney
Eisdom|Ice cathedral
Glutgewölbe|Ember vault
Granatdruse|Garnet geode
Halle der Xenonadeln|Hall of xeno needles
Höhle der Riesenkristalle|Cave of giant crystals
Leuchtpilzwald|Glowing mushroom forest
Magmakammer|Magma chamber
Marmorhalle|Marble hall
Peridotgrotte|Peridot grotto
Sporengarten|Spore garden
Tiefer See|Deep lake
Relikt: Beschriftete Scherbe|Relic: Inscribed shard
Relikt: Lampe der ersten Taucher|Relic: Lamp of the first divers
Relikt: Stehende Sanduhr|Relic: Frozen hourglass
Relikt: Krone ohne König|Relic: Crown without a king
Relikt: Herz des Abgrunds|Relic: Heart of the abyss
Relikt: Auge der Tiefe|Relic: Eye of the deep
Relikt: Feder des Himmelsschreiters|Relic: Feather of the sky strider
Fundstück|Find
Terrassen im Abgrund von Vorago|Terraces in the abyss of Vorago
Im Rucksack: Der Fluch lässt dir viel mehr Spielraum.|In your backpack: the curse gives you much more leeway.
Im Rucksack: Relikte in deiner Nähe funkeln und klingen.|In your backpack: relics near you sparkle and chime.
Im Rucksack: Die Leertaste trägt dich im ganzen Schacht langsam nach oben.|In your backpack: the space bar slowly carries you upward anywhere in the shaft.
Postballon|Mail balloon
Postballons (3 Stück)|Mail balloons (3 pieces)
Im Abgrund von Vorago hält der Fluch ab 150 m Tiefe jede Rohrpost auf. Ein Ballon trägt den ganzen Rucksack nach oben ins gemeinsame Lager, auch ohne Rohrpost-Upgrade. Auch Kisten und Maschinen dort unten verschicken damit.|In the abyss of Vorago the curse stops all tube mail below 150 m. A balloon carries your whole backpack up to the shared storage, even without the tube mail upgrade. Chests and machines down there ship with it too.
Auf Vorago unter 150 m Tiefe [V] drücken.|Press [V] on Vorago below 150 m.
Der Fluch hält die Rohrpost auf. Du brauchst einen Postballon.|The curse stops the tube mail. You need a mail balloon.
Der Fluch hält die Rohrpost auf. Postballons aus dem Shop tragen deine Funde nach oben.|The curse stops the tube mail. Mail balloons from the shop carry your finds to the surface.
Der Fluch hält die Rohrpost auf: Dafür brauchst du einen Postballon (Shop → Ausrüstung)|The curse stops the tube mail: you need a mail balloon for this (Shop → Gear)
Marktstand ansehen|Browse the market stall
Absteigen|Dismount
Fernrohr verlassen|Leave the telescope
Auf den Säulenwandler klettern|Climb onto the pillar walker
Hier ruht der Fluch.|The curse rests here.
Kartograf des Abgrunds|Cartographer of the abyss
Besuche alle fünf besonderen Orte im Abgrund von Vorago.|Visit all five special places in the abyss of Vorago.
Unheimliche Nachbarn|Uncanny neighbours
Mach auf Vorago Bekanntschaft mit acht eigenwilligen Wesen.|Get to know eight peculiar creatures on Vorago.
Entdecke auf Vorago den Riesenvogel durchs Fernrohr.|Spot the giant bird on Vorago through the telescope.
Sammler der Tiefe|Collector of the deep
Finde auf Vorago zehn verschiedene Relikte.|Find ten different relics on Vorago.
Unschätzbar|Priceless
Finde auf Vorago ein einzigartiges Relikt.|Find a unique relic on Vorago.
Windmühle am Kragen|Windmill on the rim
Beobachtungslager|Observation camp
Stille Wiese|Silent meadow
Forschungsstation Stillwasser|Stillwater research station
Turm der Großen Glocke|Tower of the Great Bell
Laternenkäfer|Lantern beetle
Wolkenschaf|Cloud sheep
Blattschleicherin|Leaf creeper
Wurzelläufer|Root strider
Echohase|Echo hare
Schirmling|Drifter
Nektarbär|Nectar bear
Blütentänzer|Blossom dancer
Eisflitzer|Ice skater
Glasreh|Glass deer
Glockenkrabbe|Bell crab
Archivar|Archivist
Umläufling|Orbiter
Spiegelwesen|Mirror being
Herzfunke|Heart spark
Wanderinsel|Walking island
Unbekannte Tiefe|Unknown depth
Kommst du hier nicht weiter? Mit E trägt dich der Wind auf den Pfad zur nächsten Felstreppe.|Stuck here? Press E and the wind carries you to the path by the nearest rock staircase.
Der Wind setzt dich auf dem Pfad ab. Vor dir liegt eine Felstreppe, die nach unten führt.|The wind sets you down on the path. A rock staircase leading down is right in front of you.
Zum Pfad tragen lassen|Let the wind carry you to the path
Kronenhirsch|Crown stag
Steinwurm|Stone worm
Blütendrache|Petal dragon
Frostkoloss|Frost colossus
Glockenwächter|Bell warden
Himmelsqualle|Sky jelly
Herzhüterin|Heart keeper
Freund der Urwesen|Friend of the Ancients
Begegne auf Vorago allen acht Urwesen, in jedem Ring einem.|Meet all eight Ancients on Vorago, one in each ring.
Auf die Wanderinsel klettern|Climb onto the walking island
Ein Laternenkäfer! Folge ihm: Er riecht Schätze, Mineralien und Relikte.|A lantern beetle! Follow it: it can smell treasure, minerals and relics.
Wolkenschafe blähen sich auf und schweben davon, bis die Luft wieder rein ist.|Cloud sheep puff up and float away until the coast is clear.
War die gerade schon so nah? Die Blattschleicherin bewegt sich nur, wenn du nicht hinsiehst. Sie ist bloß neugierig.|Was it this close a moment ago? The leaf creeper only moves while you are not looking. It is just curious.
Der Echohase springt dir jeden Sprung nach!|The echo hare copies every jump you make!
Schirmlinge treiben mit jedem Luftzug davon.|Drifters float away on every breath of air.
Ein Nektarbär, randvoll mit Kelchnektar. Lass ihn dösen.|A nectar bear, full to the brim with nectar. Let it doze.
Du hast still gewartet, und der Blütentänzer tanzt für dich!|You waited quietly, and the blossom dancer dances for you!
Eisflitzer rutschen am liebsten den ganzen Tag auf dem Bauch.|Ice skaters love to slide on their bellies all day long.
Das Glasreh ist zersprungen! Keine Sorge, ein Stück weiter setzt es sich neu zusammen.|The glass deer has shattered! Do not worry, it puts itself back together a little further on.
Dong! Glockenkrabben ziehen sich in ihre Glocke zurück, wenn man sie erschreckt.|Dong! Bell crabs retreat into their bell when startled.
Ein Umläufling: Je näher du kommst, desto wilder kreisen seine Steine.|An orbiter: the closer you get, the wilder its stones spin.
Ein Spiegelwesen! Es macht jede deiner Bewegungen spiegelverkehrt nach.|A mirror being! It copies your every move in reverse.
Ein Herzfunke hat dich ins Herz geschlossen und leuchtet dir den Weg.|A heart spark has taken a liking to you and lights your way.
Früher läuteten hier hundert Glocken …|A hundred bells used to ring here …
Wer zu schnell steigt, vergisst seinen Namen.|Those who climb too fast forget their name.
Unter den Sternen schlägt ein Herz.|A heart beats beneath the stars.
Der Wächter schläft nicht. Er lauscht.|The warden does not sleep. It listens.
Das Riesenreh? Lass es zu dir kommen.|The giant stag? Let it come to you.
Wir haben nach unten gebaut, dem Licht entgegen.|We built downwards, towards the light.
Die Wanderinsel trägt einen ganzen Garten auf dem Rücken. Stell dich neben sie und steig auf!|The walking island carries a whole garden on its back. Stand next to it and climb on!
Der Kronenhirsch flieht vor jedem, der rennt. Bleib stehen, dann kommt er zu dir.|The crown stag flees from anyone who runs. Stand still and it will come to you.
Der Steinwurm pflügt durch den Boden, als wäre er Wasser. Er bemerkt dich nicht einmal.|The stone worm ploughs through the ground as if it were water. It does not even notice you.
Der Blütendrache zieht seine Bahn über den Kelchgärten. Wo er fliegt, regnet es Blüten.|The petal dragon circles above the goblet gardens. Petals rain down wherever it flies.
Der Frostkoloss wandert, seit es das Eis gibt. Sein Atem lässt die Luft gefrieren.|The frost colossus has wandered for as long as there has been ice. Its breath freezes the air.
Der Glockenwächter! Solange seine Glocke klingt, ruht in weitem Umkreis der Fluch.|The bell warden! While its bell rings, the curse rests far and wide.
Die Himmelsqualle nimmt allem sein Gewicht. Stell dich unter ihren Schirm!|The sky jelly takes the weight off everything. Stand beneath its bell!
Die Herzhüterin wacht am Grund über das Herz des Abgrunds. Sie hat auf dich gewartet.|The heart keeper watches over the heart of the abyss. She has been waiting for you.
Der Kronenhirsch neigt sein Geweih vor dir. Der Fluch lässt für eine Weile von dir ab.|The crown stag bows its antlers to you. The curse lets go of you for a while.
Du hast alle acht Urwesen gefunden. Die Herzhüterin verneigt sich vor dir.|You have found all eight Ancients. The heart keeper bows to you.
Himmelsschreiter|Sky strider
Raunvogel|Whisper bird
Funkenschnabel|Sparkbeak
Windschlange|Wind serpent
Stachelwart|Thorn warden
Säulenwandler|Pillar walker
Blütenlauscher|Blossom lurker
Nebelkrake|Mist octopus
Löcherling|Burrowling
Reifkarpfen|Frost carp
Tintenschleier|Ink veil
Kreiselstein|Spinstone
Blendling|Dazzler
Astwerfer|Branch thrower
Pumpkröte|Puff toad
Astwerfer mögen keine Gäste. Ihre Nüsse schubsen nur, aber pass auf die Kante auf!|Branch throwers dislike guests. Their nuts only push you, but mind the edge!
Da zieht er wieder, der Himmelsschreiter.|There it goes again, the sky strider.
Das war gar keine Blume, sondern ein Blütenlauscher!|That was no flower, it was a blossom lurker!
Die Große Glocke läutet: Alles hält inne, sogar der Fluch.|The Great Bell tolls: everything stands still, even the curse.
Du hast den Himmelsschreiter gesehen! Kaum jemand kann das von sich sagen.|You have seen the sky strider! Hardly anyone can say that.
Du reitest auf einem Säulenwandler! Vorwärts läuft er, wohin du schaust. Mit E steigst du ab.|You are riding a pillar walker! Forward takes it where you look. Press E to dismount.
Ein Blendling! Schau nicht direkt hin, wenn er zu funkeln beginnt.|A dazzler! Do not look straight at it when it starts to sparkle.
Ein Raunvogel! Er ahmt Stimmen nach und lockt Taucher vom Weg.|A whisper bird! It mimics voices and lures divers off the path.
Ein Stachelwart bewacht sein Revier. Er ahnt jede Bewegung. Geh langsam außen herum!|A thorn warden guards its ground. It senses every move. Walk around it slowly!
Eine Nebelkrake! Ihre Wolke ist harmlos, aber man sieht die Hand vor Augen nicht.|A mist octopus! Its cloud is harmless, but you cannot see your hand in front of your face.
Eine Windschlange jagt dich! Auf festem Boden verliert sie das Interesse.|A wind serpent is hunting you! It loses interest once you are on solid ground.
Kreiselsteine sehen aus wie Findlinge, bis man ihnen zu nahe kommt.|Spinstones look like boulders until you get too close.
Pumpkröten warnen erst: Bläht sich die Kehle, geh lieber ein Stück zurück.|Puff toads warn you first: when the throat swells, step back a little.
Tintenschleier hüllen alles in Dunkel, wenn man sie erschreckt.|Ink veils shroud everything in darkness when startled.
Hallo? Ist da wer?|Hello? Is anyone there?
Hier drüben …|Over here …
Hilf mir hoch …|Help me up …
Komm her …|Come here …
Das warme Wasser tut gut|The warm water does you good
Schwindel|Dizziness
Höhenrausch|Height rapture
Trugbilder|Mirages
Doppelsehen|Double vision
Verblassen|Fading
Große Stille|Great silence
Sternenblind|Star blindness
Ruf der Tiefe|Call of the deep
Hinunter kommt jeder. Hinauf geht man langsam, sonst holt einen der Fluch.|Anyone can get down. You go up slowly, or the curse will catch you.
Rohrpost? Ab 150 Metern kommt nichts mehr an, der Fluch hält sie auf. Nimm Ballons mit!|Tube mail? Nothing arrives from below 150 metres, the curse stops it. Take balloons!
Auf dem Markt gibt es Ballons. Ohne die schleppst du alles selbst nach oben.|The market sells balloons. Without them you haul everything up yourself.
Weiter unten wächst der Wald verkehrt herum. Dort trägt dich der Wind sogar hinauf.|Further down the forest grows upside down. The wind there even carries you up.
In den Dunststufen führen Höhlen durch die Wand. Wer dort wohnt, sieht nicht gut, hört aber alles.|In the mist steps, caves lead through the wall. Those who live there see poorly but hear everything.
Hörst du unten jemanden deinen Namen rufen? Dann geh nicht hin.|Do you hear someone calling your name down there? Then do not go.
Das warme Wasser in den großen Kelchen tut gut. Der Fluch lässt darin schneller nach.|The warm water in the great chalices does you good. The curse fades faster in it.
Es soll eine Wiese geben, auf der der Fluch ruht. Mein Bruder ist einfach dort geblieben.|They say there is a meadow where the curse rests. My brother simply stayed there.
Auf dem Eis im Stillen Wasser steht eine Station. Die Leute sind weg, aber das Licht brennt noch.|There is a station on the ice of the Still Water. The people are gone, but the light is still on.
Vier Arten von Relikten gibt es. Die einzigartigen helfen dir, solange du sie bei dir trägst.|There are four kinds of relics. The unique ones help you as long as you carry them.
Vor dem Säulenwandler musst du keine Angst haben. Manche reiten sogar auf ihm.|You need not fear the pillar walker. Some even ride it.
Der Stachelwart weiß, was du tust, bevor du es tust. Halt lieber Abstand.|The thorn warden knows what you will do before you do it. Better keep your distance.
Schau durchs Fernrohr am Lager. Mit etwas Glück siehst du, was da unten alles steht.|Look through the telescope at the camp. With some luck you will see what stands down there.
Ich war einmal bis zum zweiten Ring. Einmal reicht.|I once went as far as the second ring. Once is enough.
Schnell, ans Fernrohr! Der Riesenvogel kreist gerade über dem Abgrund!|Quick, to the telescope! The giant bird is circling above the abyss right now!
Die vier Siegel|The four seals
Was danach kommt|What comes after
Kräuter gegen das Fieber|Herbs against the fever
Wer das Zeichen berührt hat, liegt jetzt mit Fieber im Bett. Ich brauche Heilkräuter, sie wachsen draußen auf den Wiesen.|Everyone who touched the sign is now in bed with a fever. I need healing herbs, they grow out on the meadows.
Das Fieber sinkt. Im Traum haben sie alle dasselbe gesehen: ein Auge, das aus Glut besteht.|The fever is going down. They all saw the same thing in their dreams: an eye made of embers.
Trommeln in der Nacht|Drums in the night
Hörst du die Trommeln? Ihre Anführer rufen zum Sammeln. Schalte zwei von ihnen aus, dann laufen die anderen auseinander.|Do you hear the drums? Their leaders are calling them together. Take out two of them and the rest will scatter.
Heute Nacht war es still. Zum ersten Mal seit Wochen haben die Kinder durchgeschlafen.|Last night was quiet. For the first time in weeks the children slept through.
Schwarzbart|Blackbeard
Die stumme Mine|The silent mine
Seit drei Tagen kommt niemand mehr aus der Mine nach oben. Man hört nur noch Hämmern, und die Bergleute sind es nicht. Sieh nach.|For three days nobody has come up from the mine. All you hear is hammering, and it is not the miners. Go and look.
Kobolde, die wie Bergleute graben? Dann suchen sie etwas. Und sie haben einen Auftraggeber.|Kobolds digging like miners? Then they are looking for something. And someone is paying them.
Der letzte Bergmann|The last miner
Einer hat überlebt. Er kennt den Weg zum ersten Siegel, redet aber nur mit seiner Familie. Bring ihn sicher nach Hause.|One of them survived. He knows the way to the first seal but will only talk to his family. Bring him home safely.
Er hat uns alles aufgezeichnet. Die vier Siegel halten die Tür zum Fürsten der Glut geschlossen.|He drew it all for us. The four seals keep the door to the Lord of Embers shut.
Der Kriegsfürst|The warlord
Das geschlagene Heer hat sich in die Orkhöhlen zurückgezogen. Ihr Kriegsfürst sammelt schon das nächste. Komm ihm zuvor.|The beaten army has withdrawn into the orc caves. Their warlord is already gathering the next one. Get there first.
Ohne ihn streiten sie sich um seinen Helm. Das verschafft uns Zeit, und die brauchen wir.|Without him they are fighting over his helmet. That buys us time, and we need it.
Ein Schwur unter Burgen|An oath among castles
Allein schaffen wir das nicht. Bring diesen Brief zu einem Hauptmann. Wenn das Horn erklingt, soll seine Burg bereit sein.|We cannot do this alone. Take this letter to a captain. When the horn sounds, his castle must be ready.
Sag deiner Ältesten: Wenn das Horn ruft, reiten wir. Und nimm dich vor dem Labyrinth in Acht.|Tell your elder: when the horn calls, we ride. And beware of the labyrinth.
Die Sprache der Runen|The language of runes
Wer die Siegel lösen will, muss die Runen lesen können. In der Runenhalle stehen sie an jeder Wand, und ein Golem hütet sie.|Whoever wants to open the seals must be able to read the runes. They cover every wall of the rune hall, and a golem guards them.
Jetzt verstehe ich die Reihenfolge. Das Bild über dem Tor ist kein Schmuck, es ist der Schlüssel.|Now I understand the order. The picture above the gate is no ornament, it is the key.
Singende Kristalle|Singing crystals
Seit das Siegel gebrochen ist, singen in einer Mine die Kristalle, und etwas wächst dort heran. Bring es zum Schweigen.|Since the seal broke, the crystals in one mine have been singing, and something is growing down there. Silence it.
Kristalle, die laufen können … Die Macht der Siegel sickert überall in den Boden.|Crystals that can walk … The power of the seals is seeping into the ground everywhere.
Die Hexe, die zu viel wusste|The witch who knew too much
Die Hexenmutter hat vor langer Zeit geholfen, die Siegel zu schmieden. Freiwillig redet sie nicht. Hol dir ihr Buch aus dem Garten.|Long ago the witch mother helped to forge the seals. She will not talk willingly. Fetch her book from the garden.
In ihrem Buch steht es: Das zweite Siegel liegt unter ewigem Eis.|It says so in her book: the second seal lies beneath eternal ice.
Die Jäger des Siegels|The seal hunters
Jemand folgt dir, seit du das Siegel trägst. Ihr Versteck ist jetzt gefunden. Dreh den Spieß um.|Someone has been following you since you carry the seal. Now their hideout has been found. Turn the tables on them.
Sie hatten eine Beschreibung von dir bei sich, bis hin zu den Stiefeln. Er hat Angst vor dir.|They carried a description of you, right down to your boots. He is afraid of you.
Die Siegeljägerin|The seal huntress
Das Horn erklingt|The horn sounds
Das Horn! Eine Burg im Umland wird belagert. Du hast geschworen zu kommen, also geh. Der Hauptmann wartet.|The horn! A castle out there is under siege. You swore you would come, so go. The captain is waiting.
Der Schwur hält. Von jetzt an kämpft keine Burg mehr allein.|The oath holds. From now on no castle fights alone.
Die Vorhut der Glut|The vanguard of embers
Seine stärksten Krieger ziehen durchs Land und verbrennen Ernten. Spüre vier ihrer Anführer auf und besiege sie.|His strongest warriors roam the land and burn the harvest. Track down four of their leaders and defeat them.
Die Felder rauchen noch, aber sie gehören wieder uns.|The fields are still smoking, but they are ours again.
Aus einer tiefen Mine bekommt die Glutschmiede ihr Erz. Schneide ihr den Nachschub ab, dann kühlt sie aus.|The ember forge gets its ore from a deep mine. Cut off its supply and it will cool down.
Der Rauch über dem Berg wird dünner. Jetzt oder nie!|The smoke above the mountain is thinning. Now or never!
hat den Fürsten der Glut besiegt|has defeated the Lord of Embers
Die Krone des Fürsten zerfällt, und in ihrer Asche stehen Schriftzeichen. Bring eine Abschrift zum Hauptmann einer Burg weit draußen, er ist der Letzte, der sie lesen kann.|The lord's crown is crumbling, and there are letters in its ashes. Take a copy to the captain of a castle far out there, he is the last one who can read them.
Es gab ein Lied, das ihn schlafen ließ. Um die Reste lesbar zu machen, brauche ich Tinte aus Pilzen. Viel Tinte.|There was a song that made him sleep. To make what is left of it readable I need ink from mushrooms. A lot of ink.
Da! Siehst du die Zeile? „Und der König der Wüste sang, bis die Erde still war.“|There! Do you see that line? “And the king of the desert sang until the earth was still.”
Überall erscheinen Gestalten, die das Ende ausrufen, und die Monster hören auf sie. Bring fünf ihrer Anführer zum Schweigen.|Figures proclaiming the end are appearing everywhere, and the monsters listen to them. Silence five of their leaders.
Einer von ihnen hat im Sterben gelacht. „Zu spät“, hat er gesagt. Wir werden sehen.|One of them laughed as he died. “Too late,” he said. We shall see.
Etwas frisst sich von unten durch den Berg, und es ist größer als jede Mine. Steig hinab, bevor es oben ankommt.|Something is eating its way up through the mountain, and it is bigger than any mine. Go down before it reaches the top.
Es kam aus derselben Richtung wie die Beben. Der Weltenfresser träumt, und seine Träume haben Zähne.|It came from the same direction as the quakes. The World Eater is dreaming, and his dreams have teeth.
Eine Bande betet den Weltenfresser an und überfällt jeden, der nach dem Lied sucht. Finde ihr Lager und löse es auf.|A gang worships the World Eater and attacks anyone who looks for the song. Find their camp and break it up.
In ihrem Zelt lag ein Name, hundertmal geschrieben. Der Name des Sängers! Er hieß wie unser Dorf.|In their tent lay a name, written a hundred times. The name of the singer! He was called like our village.
Prophet des Endes|Prophet of the End
Alles, was Klauen hat, marschiert. Wenn die Burgen heute fallen, ist es egal, was du morgen tust. Halte das Banner!|Everything with claws is on the march. If the castles fall today, it will not matter what you do tomorrow. Hold the banner!
Sie stehen noch. Alle Burgen stehen noch! Jetzt geh und bring es zu Ende.|They are still standing. All the castles are still standing! Now go and finish it.
Ihr seid zurück! Ihr seid wirklich zurück! Von heute an erzählt man sich in Birkenhain nicht mehr die alten Geschichten, sondern eure.|You are back! You are really back! From today on, people in Birkenhain will no longer tell the old stories but yours.
hat den Weltenfresser besiegt|has defeated the World Eater
Er ist gefallen, aber seine Splitter stecken in allem, was stark ist. Besiege sechs Anführer, bevor sich die Splitter finden.|He has fallen, but his shards are stuck in everything that is strong. Defeat six leaders before the shards find each other.
Die Splitter sind kalt. Bis auf einen. Der zeigt nach unten, immer nach unten.|The shards are cold. All but one. That one points down, always down.
Er setzt sich wieder zusammen, stärker als zuvor. Wecke den Blutstein vor dem Thron der Leere, stell dich ihm noch einmal und sing das Lied zu Ende.|He is putting himself back together, stronger than before. Wake the bloodstone in front of the Throne of the Void, face him once more and sing the song to its end.
Die Erde ist still. Diesmal bleibt sie es. Setz dich, iss etwas. Du hast das Ende der Geschichte erreicht, und es ist ein gutes.|The earth is still. This time it will stay that way. Sit down, eat something. You have reached the end of the story, and it is a good one.
hat die Geschichte von Birkenhain vollendet|has completed the story of Birkenhain
Riesenwespe|Giant Wasp
Wespenkönigin|Wasp Queen
Wurzelwicht|Rootling
Wurzelältester|Root Elder
Kaktling|Cactling
Kaktuskönig|Cactus King
Schlammling|Mudling
Schlammfürst|Mud Lord
Schneeschrat|Snow Imp
Schneekönig|Snow King
Skarabäus|Scarab
Goldener Skarabäus|Golden Scarab
Schnappkraut|Snapweed
Menschenfresser|Man-Eater
Vogelscheuche|Scarecrow
Erntekönig|Harvest King
Riesenkobra|Giant Cobra
Kobrakönigin|Cobra Queen
Harpyie|Harpy
Sturmharpyie|Storm Harpy
Uralter Yeti|Ancient Yeti
Zentaur|Centaur
Zentaurenfürst|Centaur Lord
Greif|Griffin
Königsgreif|Royal Griffin
Hungernder König|Starving King
Uralte Hydra|Ancient Hydra
Ewiger Frost|Eternal Frost
Grubenkobold|Pit Kobold
Kobold-Vorarbeiter|Kobold Foreman
Grubenkönig|King of the Pit
Stollenfledermaus|Tunnel Bat
Blutschwinge|Bloodwing
Grubengeist|Mine Ghost
Verschollener Steiger|Lost Overseer
Kristallkrabbler|Crystal Crawler
Prachtkrabbler|Splendid Crawler
Kristallmutter|Crystal Mother
Felswurm|Rock Worm
Glutwurm|Ember Worm
Felsenfresser|Rock Eater
Bohrkäfer|Drill Beetle
Panzerbohrer|Armoured Borer
Königin des Schlunds|Queen of the Maw
Stillgelegte Mine|Disused Mine
Singende Mine|Singing Mine
Glutstollen|Ember Tunnels
Der nagende Schlund|The Gnawing Maw
Die Esse unter dem Berg|The forge beneath the mountain
Tinte für ein altes Lied|Ink for an old song
Boten ohne Gesicht|Messengers without a face
Was am Fels nagt|What gnaws at the rock
Die das Ende anbeten|Those who worship the end
Die letzte Nacht der Burgen|The last night of the castles
Splitter der Leere|Shards of the Void
Das letzte Lied|The last song
Beschütze das Banner|Protect the banner
Sprich mit dem Hauptmann|Talk to the captain
Besiege alle Gegner im Lager|Defeat every enemy in the camp
Besiege den Anführer mit dem goldenen Namen|Defeat the leader with the golden name
Berühre den Blutstein am Eingang: schwerer Modus|Touch the bloodstone at the entrance: hard mode
anderes Ziel ·|other target ·
alle|all
Weg zeigen|Show the way
🧭 Wird gezeigt|🧭 Being shown
Geschichte|Story
Die Geschichte hat vier Akte. Der nächste beginnt, wenn dieser zu Ende ist.|The story has four acts. The next one begins when this one ends.
Abenteuer: kleine Karte|Adventure: minimap
Zeigt oben rechts die Umgebung, im Dungeon den Grundriss.|Shows your surroundings at the top right, and the floor plan inside dungeons.
Abenteuer: Wegweiser|Adventure: guide
Zeigt das Ziel deines Auftrags im Bild und den Weg durch Dungeons.|Shows the target of your quest on screen and the way through dungeons.
Aufträge & Erfolge · Abenteuer: Aufträge|Quests & achievements · Adventure: quests
Wegkarte · Abenteuer: nächstes Ziel zeigen|Path map · Adventure: show next target
Zum Ausgang|To the exit
Anführer|Leaders
Fähigkeiten|Skills
freier Punkt|free point
freie Punkte|free points
Freie Fähigkeitspunkte|Free skill points
Jedes neue Level bringt einen Punkt.|Every new level gives you one point.
Getragen|Equipped
Wirkt immer|Always active
Nur mit dieser Waffe|Only with this weapon
Wirklich alles verlernen?|Really unlearn everything?
Umlernen: # Gold|Relearn: # gold
Umlernen kostet # Gold.|Relearning costs # gold.
Mitten im Kampf kannst du nicht umlernen.|You cannot relearn in the middle of a fight.
ab # Punkten|from # points
# von # Punkten|# of # points
Dafür müssen # Punkte in diesem Baum stecken|Needs # points spent in this tree
Kein Punkt frei – steige im Level auf|No free point – level up first
Vollständig gelernt|Fully learned
Jetzt|Now
Nächste Stufe|Next rank
Stufe 1|Rank 1
Lernen|Learn
# Ausdauer|# stamina
alle # s|every # s
Deine Fähigkeiten|Your skills
Noch nicht erlernt|Not learned yet
Lerne sie zuerst im Fähigkeitenbaum|Learn it in the skill tree first
Kein Gegner im Fadenkreuz|No enemy in your crosshair
Abgewehrt|Blocked
Letzter Wille|Last Will
Du stehst noch! Bring dich in Sicherheit.|You are still standing! Get to safety.
★ 1 Fähigkeitspunkt|★ 1 skill point
Verborgen|Hidden
Dynamit werfen · Abenteuer: dritte Fähigkeit|Throw dynamite · Adventure: third skill
Rohrpost · Abenteuer: vierte Fähigkeit|Pneumatic tube · Adventure: fourth skill
Fundbuch · Abenteuer: Fähigkeitenbaum|Collection book · Adventure: skill tree
Sturmangriff|Charge
Du stürmst vor und triffst alle auf dem Weg|You charge forward and hit everyone in your path
Klingenwall|Blade Wall
⚔️ Klingenwall|⚔️ Blade Wall
🌫️ Verborgen|🌫️ Hidden
Kurze Zeit prallen Angriffe von vorn ab und treffen den Angreifer selbst|For a short time attacks from the front bounce off and hit the attacker instead
Sprungschlag|Leap Strike
Ein weiter Sprung, der mit voller Wucht endet und betäubt|A long leap that lands with full force and stuns
Erdspalte|Rift
Der Boden bricht vor dir auf und wirft alle in der Linie um|The ground breaks open in front of you and staggers everyone in the line
Rauchbombe|Smoke Bomb
Gegner verlieren dich aus den Augen, dein erster Treffer aus dem Rauch ist verheerend|Enemies lose sight of you, your first hit out of the smoke is devastating
Todesmal|Death Mark
Der Gegner im Fadenkreuz nimmt mehr Schaden; am Ende entlädt sich das Mal auf alle um ihn herum|The enemy in your crosshair takes more damage; in the end the mark bursts and hits everyone around
Absprung|Vault
Du springst zurück und schießt fünf Frostpfeile, die Gegner verlangsamen|You jump back and shoot five frost arrows that slow enemies
Durchschuss|Piercing Shot
Ein mächtiger Pfeil, der alle Gegner in einer Linie durchbohrt|A mighty arrow that pierces every enemy in a line
Frostring|Frost Ring
Eis bricht um dich herum hervor, friert Gegner kurz fest und verlangsamt sie|Ice bursts out around you, freezes enemies briefly and slows them
Kettenblitz|Chain Lightning
Ein Blitz, der von Gegner zu Gegner springt|A bolt that jumps from enemy to enemy
Schwertkunst|Swordsmanship
Rohe Kraft|Raw Strength
Klingenspiel|Bladeplay
Bogenkunst|Archery
Magiekunde|Arcane Lore
+# % Schaden mit dem Schwert|+#% damage with the sword
+# % Schaden mit der schweren Klinge|+#% damage with the heavy blade
+# % Schaden mit dem Dolch|+#% damage with the dagger
+# % Schaden mit dem Bogen|+#% damage with the bow
+# % Schaden mit dem Zauberstab|+#% damage with the staff
Schneller Takt|Quick Rhythm
Mehr Schwung|More Swing
Flinke Finger|Nimble Fingers
Schnelle Hand|Quick Hand
Flinker Zauber|Swift Casting
Du greifst # % schneller an|You attack #% faster
Fester Stand|Firm Stance
Dickes Fell|Thick Hide
Schutzzauber|Warding Spell
Du nimmst # % weniger Schaden|You take #% less damage
Weite Klinge|Wide Blade
Normale Schläge streifen # Gegner mehr|Normal strikes graze # more enemies
Vollendeter Hieb|Perfect Cut
Der dritte Schlag einer Folge trifft # % härter|The third strike of a combo hits #% harder
Wucht des Sturms|Force of the Charge
Sturmangriff: +# % Schaden, # s schneller bereit|Charge: +#% damage, ready # s sooner
Großer Wirbel|Great Whirl
Wirbel: +# % Schaden, lädt # % schneller|Whirl: +#% damage, recharges #% faster
Weite Woge|Far Wave
Klingenwoge: +# % Schaden, # m weiter|Blade Wave: +#% damage, # m farther
Kampffluss|Battle Flow
Jeder besiegte Gegner gibt dir # Ausdauer zurück|Every defeated enemy restores # stamina
Vergeltung|Retribution
Klingenwall: # s länger, # % mehr Schaden zurück|Blade Wall: # s longer, returns #% more damage
Endloser Sturm|Endless Storm
Zusätzliche Treffer beim Klingensturm: #|Extra hits of Blade Storm: #
Schwertmeister|Sword Master
Jeder dritte Schlag einer Folge schickt eine kleine Klingenwoge voraus|Every third strike of a combo sends a small blade wave ahead
Rüstungsbrecher|Armour Breaker
Anführer und Endgegner taumeln # % früher|Leaders and bosses stagger #% sooner
Einschlag|Impact
Sprungschlag: +# % Schaden, # m weiter|Leap Strike: +#% damage, # m wider
Bebende Erde|Trembling Earth
Erdstoß: +# % Schaden, lädt # % schneller|Ground Slam: +#% damage, recharges #% faster
Kampfgebrüll|Battle Roar
Kriegsschrei: # s länger, dabei # % mehr Schaden|War Cry: # s longer, with #% more damage
Kein Erbarmen|No Mercy
+# % Schaden gegen betäubte und taumelnde Gegner|+#% damage against stunned and staggered enemies
Blutdurst|Bloodthirst
Jeder besiegte Gegner heilt dich um # % deines Lebens|Every defeated enemy heals you for #% of your health
Tiefer Riss|Deep Crack
Erdspalte: +# % Schaden, betäubt # s länger|Rift: +#% damage, stuns # s longer
Ende der Welt|End of the World
Weltenbrecher: +# % Schaden, # s schneller bereit|World Breaker: +#% damage, ready # s sooner
Berserker|Berserker
Unter der Hälfte deines Lebens machst du # % mehr Schaden|Below half of your health you deal #% more damage
Starkes Gift|Strong Poison
Dein Gift wirkt # % stärker|Your poison is #% stronger
Hinterhalt|Ambush
Treffer von hinten: +# % Schaden|Hits from behind: +#% damage
Dichter Rauch|Dense Smoke
Rauchbombe: # s schneller bereit, erster Treffer +# % Schaden|Smoke Bomb: ready # s sooner, first hit +#% damage
Tiefer Schatten|Deep Shadow
Schattensprung: +# % Schaden, lädt # % schneller|Shadow Leap: +#% damage, recharges #% faster
Voller Fächer|Full Fan
Zusätzliche Dolche beim Klingenfächer: #, +# % Schaden|Extra daggers of Fan of Blades: #, +#% damage
Flüchtig|Elusive
Du weichst # % der Angriffe von selbst aus|You dodge #% of all attacks by yourself
Wunder Punkt|Sore Spot
Kritische Treffer: +# % Schaden|Critical hits: +#% damage
Tiefes Mal|Deep Mark
Todesmal: # % mehr Schaden, entlädt # % mehr|Death Mark: #% more damage, bursts for #% more
Langer Tanz|Long Dance
Schattentanz dauert # s länger|Shadow Dance lasts # s longer
Meuchler|Assassin
Nach jedem besiegten Gegner ist Schattensprung sofort wieder bereit|After every defeated enemy Shadow Leap is ready again at once
Ruhiges Auge|Calm Eye
Kopftreffer: +# % Schaden|Headshots: +#% damage
Weitschuss|Long Shot
Deine Pfeile fliegen # m weiter und schneller|Your arrows fly # m farther and faster
Eisiger Abschied|Icy Farewell
Absprung: +# % Schaden, # s schneller bereit|Vault: +#% damage, ready # s sooner
Dichte Salve|Dense Volley
Dreifachschuss: +# % Schaden, lädt # % schneller|Triple Shot: +#% damage, recharges #% faster
Langer Hagel|Long Hail
Zusätzliche Schauer beim Pfeilhagel: #|Extra showers of Arrow Hail: #
Leichtfüßig|Light-Footed
Beim Schießen läufst du # % schneller|You walk #% faster while shooting
Zweiter Pfeil|Second Arrow
# % Chance auf einen zweiten Pfeil|#% chance for a second arrow
Schwere Spitze|Heavy Tip
Durchschuss: +# % Schaden, # s schneller bereit|Piercing Shot: +#% damage, ready # s sooner
Himmel voller Pfeile|Sky Full of Arrows
Zusätzliche Salven beim Pfeilsturm: #|Extra volleys of Arrow Storm: #
Jägerblick|Hunter's Gaze
Kopftreffer lassen Dreifachschuss und Pfeilhagel schneller wieder laden|Headshots make Triple Shot and Arrow Hail recharge faster
Lodernde Glut|Blazing Embers
Gegner brennen # % öfter und # % stärker|Enemies burn #% more often and #% stronger
Klarer Geist|Clear Mind
Ausdauer kehrt # % schneller zurück|Stamina returns #% faster
Tiefer Frost|Deep Frost
Frostring: # m weiter, friert # s länger|Frost Ring: # m wider, freezes # s longer
Helles Licht|Bright Light
Lichtwelle heilt # % mehr, lädt # % schneller|Light Wave heals #% more, recharges #% faster
Große Flamme|Great Flame
Feuerkugel: +# % Schaden, # m weiter|Fireball: +#% damage, # m wider
Funkenflug|Flying Sparks
# % Chance, dass ein Treffer auf einen zweiten Gegner überspringt|#% chance that a hit jumps to a second enemy
Langer Blitz|Long Bolt
Zusätzliche Sprünge beim Kettenblitz: #, +# % Schaden|Extra jumps of Chain Lightning: #, +#% damage
Schwerer Meteor|Heavy Meteor
Meteorschlag: +# % Schaden, # s schneller bereit|Meteor Strike: +#% damage, ready # s sooner
Meteorschauer|Meteor Shower
Nach dem Meteor schlagen noch drei kleinere ein|After the meteor three smaller ones strike
Zähigkeit|Toughness
+# % Leben|+#% health
Harte Schale|Hard Shell
+# % Rüstung|+#% armour
Langer Atem|Long Breath
Kräuterkunde|Herbalism
Heiltränke heilen # % mehr|Healing potions heal #% more
Scharfe Sinne|Keen Senses
+# % kritische Treffer|+#% critical hits
Abrollen|Roll
Ausweichen kostet # weniger Ausdauer|Dodging costs # less stamina
Gute Genesung|Good Recovery
Du erholst dich # % schneller|You recover #% faster
Großwildjäger|Big Game Hunter
+# % Schaden gegen Anführer und Endgegner|+#% damage against leaders and bosses
Leichter Schritt|Light Step
Du läufst # % schneller|You run #% faster
Spürnase|Good Nose
Gegner lassen # % mehr Gold fallen|Enemies drop #% more gold
Meisterkonter|Master Counter
Dein Konter trifft # % härter|Your counter hits #% harder
Wissbegier|Thirst for Knowledge
+# % Erfahrung|+#% experience
Reines Blut|Pure Blood
Gift und Feuer brennen # % schwächer|Poison and fire hurt #% less
Ein tödlicher Treffer lässt dir einmal in zwei Minuten noch Leben und macht dich kurz unverwundbar|Once every two minutes a deadly hit leaves you with some health and makes you invulnerable for a moment
`;

export const EN = {};
for (const line of PAIRS.split('\n')) {
  const i = line.indexOf('|');
  if (i > 0) EN[line.slice(0, i).trim()] = line.slice(i + 1).trim();
}

const t = (s) => EN[s] ?? s;
const DIRS = { N: 'N', NO: 'NE', O: 'E', SO: 'SE', S: 'S', SW: 'SW', W: 'W', NW: 'NW' };

/** Muster für Texte mit Zahlen oder Namen: [RegExp, Ersatz] */
export const EN_PATTERNS = [
  // Texte mit Zahlen: im Wörterbuch steht # für jede Zahl („+# % Leben“), die Reihenfolge bleibt gleich
  [/^([\s\S]*\d[\s\S]*)$/, (x) => {
    const n = [],
      e = EN[x.replace(/\d[\d.]*(?:,\d+)?/g, (v) => (n.push(v), '#'))];
    return e === undefined ? x : e.replace(/#/g, () => (n.shift() ?? '').replace(/[.,]/g, (c) => (c === ',' ? '.' : ',')));
  }],
  [/^Lerne zuerst: (.+)$/, (a) => `Learn first: ${t(a)}`],
  [/^Durchs Fernrohr entdeckt: (.+), ([\d.]+) m tief\. Wegpunkt gesetzt\.$/, (p, n) => `Spotted through the telescope: ${t(p)}, ${n.replace(/\./g, ',')} m deep. Waypoint set.`],
  [/^Such dir festen Boden: noch (\d+) m$/, 'Find solid ground: $1 m left'],
  [/^Der Wind wirft dich zurück\. In unbekannter Tiefe trägt er dich nur (\d+) m weit\.$/, 'The wind throws you back. In unknown depth it only carries you $1 m.'],
  [/^Urwesen entdeckt \((\d) von (\d)\): (.+)$/, (a, b, n) => `Ancient discovered (${a} of ${b}): ${t(n)}`],
  [/^(.+): Hier ruht der Fluch\.$/, (p) => `${t(p)}: The curse rests here.`],
  [/^Das Auge der Tiefe funkelt: Ein Relikt liegt (\d+) m entfernt\.$/, 'The eye of the deep sparkles: a relic lies $1 m away.'],
  [/^Der Ballon trägt deine Funde ins Lager\. Noch (\d+) übrig\.$/, 'The balloon carries your finds to the storage. $1 left.'],
  [/^Der nächste Ballon ist gleich startklar \((\d+) s\)\.$/, 'The next balloon is almost ready ($1 s).'],
  [/^Per Ballon ins Lager: (.+) Items$/, 'By balloon to storage: $1 items'],
  [/^(?:🎈 )?Mit Ballon ins Lager \((\d+)\)( \(\d+ s\))?$/, (n, w) => `🎈 To storage by balloon (${n})${w || ''}`],
  [/^Die Große Glocke läutet in etwa (\d+) Minuten wieder\. Dann hält unten alles still\.$/, 'The Great Bell tolls again in about $1 minutes. Then everything down there stands still.'],
  [/^Der Riesenvogel\? Der kommt wohl erst in etwa (\d+) Minuten wieder vorbei\.$/, 'The giant bird? It will probably not come by for another $1 minutes or so.'],
  [/^(Relikt: .+) \((.+)\)$/, (a, b) => `${t(a)} (${t(b)})`],
  [/^(Fundstück|Selten|Kostbar|Einzigartig) · (.+)$/, (a, b) => `${t(a)} · ${t(b)}`],
  [/^„(.+)“ \(rev (\d+)\) importieren\?$/, 'Import “$1” (rev $2)?'],
  [/^Ein älterer Stand \(rev (\d+)\) wird ersetzt und als Backup gesichert\.$/, 'An older version (rev $1) is replaced and backed up.'],
  [/^Gegner: Level (\d+) bis (\d+)$/, 'Enemies: level $1 to $2'],
  [/^In dieses Fenster passen höchstens (\d+) %\.$/, 'This window fits at most $1 %.'],
  [/^(\d+) Titel$/, '$1 tracks'],
  [/^(\d+)\. Ring$/, 'Ring $1'],
  [/^(\d+\. Ring|Grund des Abgrunds): (.+)$/, (a, b) => `${t(a)}: ${t(b)}`],
  [/^Neuer Taucherrang: (.+)\. Der Fluch lässt dir jetzt mehr Spielraum\.$/, (a) => `New diver rank: ${t(a)}. The curse now gives you more leeway.`],
  [/^(\d+) Minuten$/, '$1 minutes'],
  [/^Aufträge \((\d+)\)$/, 'Contracts ($1)'],
  [/^Erfüllte Aufträge insgesamt: (\d+)$/, 'Contracts completed in total: $1'],
  [/^(\d+) Stück$/, '$1 pieces'],
  [/^(\d+)× möglich$/, '$1× possible'],
  [/^Lobby konnte nicht geöffnet werden: (.+)$/, (m) => 'Could not open the lobby: ' + t(m)],
  [/^Verbindung zum Host verloren \((.+)\)\.?$/, (m) => `Connection to the host lost (${t(m)}).`],
  [/^Verbindung verloren – verbinde neu \(Versuch (\d)\/(\d)\)…$/, 'Connection lost – reconnecting (attempt $1/$2)…'],
  [/^(.+) übernimmt vermutlich als Host – verbinde \((\d)\/(\d)\)…$/, '$1 is probably taking over as host – connecting ($2/$3)…'],
  [/^(.+) übernimmt als Host – verbinde \((\d)\/(\d)\)…$/, '$1 is taking over as host – connecting ($2/$3)…'],
  [/^Signalisierungsserver nicht erreichbar: (.+)$/, 'Signaling server not reachable: $1'],
  [/^Für den Erstflug fehlt: (.+)$/, 'Missing for the first flight: $1'],
  [/^Stufe ([IVX]+)$/, 'Level $1'],
  [/^(\d+) % Sonne$/, '$1 % sun'],
  [/^Speicher (\d+) %$/, 'Storage $1 %'],
  [/^([\d.,]+) \/ ([\d.,]+) MJ$/, '$1 / $2 MJ'],
  [/^(\d+) MJ$/, '$1 MJ'],
  [/^(.+) · Wind (\d+) m\/s$/, (w, v) => `${t(w)} · wind ${v} m/s`],
  [/^(.+) · Windstille$/, (w) => `${t(w)} · calm`],
  [/^Stufe (\d+)\/(\d+)$/, 'Level $1/$2'],
  [/^🛒 Stufe (\d+) kaufen$/, '🛒 Buy level $1'],
  [/^Härte (\d+)$/, 'Hardness $1'],
  [/^Härte: (\d+)$/, 'Hardness: $1'],
  [/^Härte (\d+)–(\d+)$/, 'Hardness $1–$2'],
  [/^(.+) · Härte (\d+)$/, (l, n) => `${t(l)} · hardness ${n}`],
  [/^Kraft \+(\d+) %$/, 'Power +$1%'],
  [/^(Terra|Ignis|Glacius|Nexaris): (.+)$/, (p, l) => `${p}: ${t(l)}`],
  [/^Härtet alle (.+) der Welt und voll ausgebaute Abbaumaschinen auf Stufe (\d+)\.$/, (d, n) => `Hardens every ${t(d)} in this world and fully upgraded mining machines to tier ${n}.`],
  [/^Erst den (.+) kaufen$/, (d) => `Buy the ${t(d)} first`],
  [/^Erst den (.+) kaufen – nur er trägt Beschichtungen\.$/, (d) => `Buy the ${t(d)} first – only it takes coatings.`],
  [/^Beschichtung „(.+)“ aufgetragen – ihr schafft jetzt Härte (\d+)\.$/, (c, n) => `Coating “${t(c)}” applied – you can now handle hardness ${n}.`],
  [/^(.+) hat die Beschichtung „(.+)“ aufgetragen: Härte (\d+) für alle\.$/, (p, c, n) => `${p} applied the coating “${t(c)}”: hardness ${n} for everyone.`],
  [/^(.+) braucht mindestens: Beschichtung „(.+)“\.(.*)$/, (b, c, r) => `${t(b)} needs at least the coating “${t(c)}”.${r ? ' ' + t(r.trim()) : ''}`],
  [/^(.+) braucht eine Beschichtung „(.+)“ – (Schaufel|Axt) geht nicht\.(.*)$/, (b, c, k, r) => `${t(b)} needs the coating “${t(c)}” – ${k === 'Axt' ? 'an axe' : 'a shovel'} won't do.${r ? ' ' + t(r.trim()) : ''}`],
  [/^(.+) braucht mindestens: (.+?)\.( .*)?$/, (b, w, r) => `${t(b)} needs at least: ${t(w)}.${r ? ' ' + t(r.trim()) : ''}`],
  [/^benötigt Beschichtung „(.+)“$/, (c) => `requires coating “${t(c)}”`],
  [/^(.+) zu hart \(Stufe (\d+)\) – Beschichtung „(.+)“ nötig$/, (b, n, c) => `${t(b)} too hard (tier ${n}) – coating “${t(c)}” needed`],
  [/^(.+) zu hart \(Stufe (\d+)\) – erst Maschine voll ausbauen$/, (b, n) => `${t(b)} too hard (tier ${n}) – fully upgrade the machine first`],
  [/^Vorherige Stufe nötig(?: \((.+)\))?$/, (n) => `Previous level required${n ? ` (${t(n)})` : ''}`],
  [/^Baut ab: (.+)$/, (x) => `Mines: ${t(x)}`],
  [/^Kraft: (.+)$/, 'Power: $1'],
  [/^Reichweite: (.+)$/, 'Range: $1'],
  [/^Fläche: (.+)$/, 'Area: $1'],
  [/^Fläche (\d)×(\d)$/, 'Area $1×$2'],
  [/^Im Rucksack: (.+)$/, 'In backpack: $1'],
  [/^(\d+) Stück$/, '$1 pcs'],
  [/^(\d+)× im Lager$/, '$1× in storage'],
  [/^Lädt Akkus mit (\d+) kW$/, 'Charges batteries at $1 kW'],
  [/^1 Kohle je ([^·]+)$/, '1 coal per $1'],
  [/^Wert (.+) ¢ pro Stück · zusammen$/, 'Worth $1 ¢ each · total'],
  [/^Im Lager: (.+)$/, 'In storage: $1'],
  [/^\(im Lager: (.+)\)$/, '(in storage: $1)'],
  [/^(\d+ × \d+ × \d+) · (.+) Blöcke$/, '$1 · $2 blocks'],
  [/^\(ein Flug: (.+)\)$/, '(one flight: $1)'],
  [/^→ (\d+) mit Bohrkopf$/, '→ $1 with a drill head'],
  [/^aktuell: (.+)$/, (q) => `current: ${t(q)}`],
  [/^([\d.,]+) s pro Barren$/, '$1 s per bar'],
  [/^([\d.,]+) s pro Durchgang$/, '$1 s per run'],
  [/^Kraft ([\d.,]+) · Härte (\d+)–(\d+)$/, 'Power $1 · hardness $2–$3'],
  [/^bis ([\d.]+) m(?: · Umkreis (\d+) m)?$/, (d, r) => `down to ${d} m${r ? ` · radius ${r} m` : ''}`],
  [/^ab ([\d.]+) m Tiefe$/, 'from $1 m depth'],
  [/^oder (\d+) Forschungen$/, 'or $1 research projects'],
  [/^🏗 Der Shop wurde ausgebaut: (.+?)!( Neues Design unter Einstellungen → Shop-Design wählbar\.)?$/, (n, h) => `🏗 The shop has been expanded: ${t(n)}!${h ? ' Pick the new design under Settings → Shop design.' : ''}`],
  [/^immer die neueste Stufe \(jetzt: (.+)\)$/, (n) => `always the newest stage (now: ${t(n)})`],
  [/^ab (\d+) m Tiefe oder (\d+) Forschungen$/, 'from $1 m depth or $2 research projects'],
  [/^🔒 (.+)$/, (n) => `🔒 ${t(n)}`],
  [/^(.+) – Stufenübersicht$/, (n) => `${t(n)} – level overview`],
  [/^→ (.+) nach Upgrade$/, '→ $1 after upgrade'],
  [/^→ (\d+) ab Stufe (\d+)$/, '→ $1 from level $2'],
  [/^· fertig in (.+)$/, '· done in $1'],
  [/^📮 Per Rohrpost ins Lager \((\d+) s\)$/, '📮 Send to storage by pneumatic post ($1 s)'],
  [/^Per Rohrpost ins Lager: (.+) Items$/, 'Sent to storage by pneumatic post: $1 items'],
  [/^Per Rohrpost verschickt und verkauft: (.+)$/, 'Sent by pneumatic post and sold: $1'],
  [/^(\d+) Maschinen(?: · (\d+) Strommasten)?\. Probleme stehen oben\.$/, (a, b) => `${a} machines${b ? ` · ${b} power poles` : ''}. Problems are listed first.`],
  [/^Eingefüllt: (.+?)(?: · Entnommen: (.+))?$/, (a, b) => 'Filled in: ' + a.split(', ').map((p) => p.replace(/^(\d+)× (.+)$/, (m, n, r) => `${n}× ${t(r)}`)).join(', ') + (b ? ' · Taken: ' + b.split(', ').map((p) => p.replace(/^(\d+)× (.+)$/, (m, n, r) => `${n}× ${t(r)}`)).join(', ') : '')],
  [/^Entnommen: (.+)$/, (a) => 'Taken: ' + a.split(', ').map((p) => p.replace(/^(\d+)× (.+)$/, (m, n, r) => `${n}× ${t(r)}`)).join(', ')],
  [/^Kohle (\d+)\/50$/, 'Coal $1/50'],
  [/^noch (.+ min)$/, '$1 left'],
  [/^Laden (\d+) %$/, 'Charging $1 %'],
  [/^(\d+) leer ·$/, '$1 empty ·'],
  [/^(\d+) geladen$/, '$1 charged'],
  [/^(\d+) Barren im Ausgang$/, '$1 bars in the output'],
  [/^Kiste (.+)\/(.+)$/, 'Chest $1/$2'],
  [/^⚡ Kabel zu: (.+)$/, (x) => '⚡ Cable to: ' + x.split(', ').map((p) => p.replace(/^(.+) (\d+ m)$/, (m, n, d) => `${t(n)} ${d}`)).join(', ')],
  [/^⚡ (Kein Stromanschluss|Kein Strom im Netz|Akku leer)$/, (x) => '⚡ ' + t(x)],
  [/^Kiste · (.+) \/ (.+) · (.+)$/, 'Chest · $1 / $2 · $3'],
  [/^Dein Rucksack · (.+)$/, 'Your backpack · $1'],
  [/^Lager \(alle Spieler\) · (.+)$/, 'Storage (all players) · $1'],
  [/^(.+) zu hart \(Stufe (\d+)\) – Upgrade auf Stufe (\d+) nötig$/, (b, n, l) => `${t(b)} too hard (tier ${n}) – upgrade to level ${l} needed`],
  [/^(.+) zu hart \(Stufe (\d+)\) – für diese Maschine zu hart$/, (b, n) => `${t(b)} too hard (tier ${n}) – too hard for this machine`],
  [/^([^·]+) ·$/, (n) => `${t(n)} ·`],
  [/^Alle Gebäude abbauen \((\d)\)$/, 'Dismantle all buildings ($1)'],
  [/^Nur dieses: (.+)$/, (n) => `Only this one: ${t(n)}`],
  [/^🏗 (.+) hat die Basis abgebaut und stellt sie woanders wieder auf\.$/, '🏗 $1 dismantled the base and is setting it up elsewhere.'],
  [/^🏗 (.+) hat ein Gebäude abgebaut: (.+)\. Es wird woanders wieder aufgestellt\.$/, (p, n) => `🏗 ${p} dismantled a building: ${t(n)}. It will be set up elsewhere.`],
  [/^🏗 (.+) hat ein Gebäude aufgestellt: (.+?)\.( Hier ist jetzt euer Startpunkt\.)?$/, (p, n, h) => `🏗 ${p} set up a building: ${t(n)}.${h ? ' This is your new starting point.' : ''}`],
  [/^🔧 Der (.+) wurde aus dem Spiel genommen: Einer wurde abgebaut und erstattet \((.+?)\)\.(?: (.+))?$/, (n, c, r) => `🔧 The ${t(n)} has been retired: one was removed and refunded (${c}).${r ? ' ' + t(r) : ''}`],
  [/^🔧 Das Upgrade „(.+)“ wurde aus dem Spiel genommen und erstattet \((.+)\)\.$/, '🔧 The “Critical hits” upgrade has been removed and refunded ($2).'],
  [/^(.+) zu hart \(Stufe (\d+)\)$/, (b, n) => `${t(b)} too hard (tier ${n})`],
  [/^Maximale Tiefe \((.+) m\) erreicht$/, 'Maximum depth ($1 m) reached'],
  [/^(\d+) m \(max\. (.+) m\)$/, '$1 m (max. $2 m)'],
  [/^([\d.,]+) s · Stufe (\d+)$/, '$1 s · level $2'],
  [/^([\d.,]+) Kohle$/, '$1 coal'],
  [/^Schneller · (.+)$/, 'Faster · $1'],
  [/^\+40 % Leistung · (.+)$/, '+40 % output · $1'],
  [/^– (.+)$/, (x) => '– ' + t(x)],
  [/^● schmilzt – (.+)$/, (x) => '● smelting – ' + t(x)],
  [/^● sägt – (.+)$/, (x) => '● sawing – ' + t(x)],
  [/^● schneidet – (.+)$/, (x) => '● cutting – ' + t(x)],
  [/^🚀 Countdown: (\d+)$/, (n) => '🚀 Countdown: ' + n],
  [/^Crew \((\d+)\/(\d+)\)$/, (a, b) => `Crew (${a}/${b})`],
  [/^Erstflug: (.+)$/, (x) => 'First flight: ' + x],
  [/^([\d.,]+) kW ·$/, '$1 kW ·'],
  [/^🔋 Akku (\d+) %$/, '🔋 Battery $1 %'],
  [/^\(noch (.+) Laufzeit\)$/, '($1 runtime left)'],
  [/^Netz (\d+) %$/, 'Grid $1 %'],
  [/^\(([\d.,]+) \/ ([\d.,]+) kW\)$/, '($1 / $2 kW)'],
  [/^Stufe (\d+) · unter Tage$/, 'Level $1 · underground'],
  [/^(\d+) Kisten? · (.+) \/ (.+)$/, (n, a, b) => `${n} ${n === '1' ? 'chest' : 'chests'} · ${a} / ${b}`],
  [/^([\d.,]+) kW Erzeugung \/ ([\d.,]+) kW Bedarf ·$/, '$1 kW generated / $2 kW demand ·'],
  [/^(\d+)× (.+)$/, (n, x) => `${n}× ${t(x)}`],
  [/^\(max\. ([\d.,]+) kW\)$/, '(max. $1 kW)'],
  [/^· voll in (.+)$/, '· full in $1'],
  [/^\+40 % Ladeleistung · (.+)$/, '+40 % charging power · $1'],
  [/^Lädt Akkus mit (\d+) kW · nur oberirdisch$/, 'Charges batteries at $1 kW · surface only'],
  [/^In den Slots fehlt: (.+)$/, (x) => 'Missing in the slots: ' + x.split(', ').map((p) => p.replace(/^(\d+)× (.+)$/, (m, n, r) => `${n}× ${t(r)}`)).join(', ')],
  [/^Kisten voll \((.+) Items je Kiste\) – leeren!$/, 'Chests full ($1 items per chest) – empty them!'],
  [/^Die Kiste ist voll \((.+) Items\)\.$/, 'The chest is full ($1 items).'],
  [/^(.+) passt hier nicht hinein\.$/, (x) => `${t(x)} doesn't fit in here.`],
  [/^Kein (.+) im Lager\.$/, (x) => `No ${t(x)} in storage.`],
  [/^(.+) nur an der Oberfläche – unter Tage laufen Maschinen mit Akkus\.$/, (x) => `${t(x)} only on the surface – underground, machines run on batteries.`],
  [/^⚡ (\d+) Maschinen? ohne Strom – Generator\/Strommast in Reichweite\?$/, (n) => `⚡ ${n} ${n === '1' ? 'machine' : 'machines'} without power – generator/power pole within reach?`],
  [/^🔋 (\d+) Akkus? leer – geladene Akkus einlegen$/, (n) => `🔋 ${n} ${n === '1' ? 'battery' : 'batteries'} empty – insert charged batteries`],
  [/^· Versorgung (\d+) %(?: · (\d+) Netze)?$/, (p, n) => `· supply ${p} %${n ? ` · ${n} grids` : ''}`],
  [/^Aus dem Rucksack \((.+)\)$/, 'From the backpack ($1)'],
  [/^Aus dem gemeinsamen Lager \((.+)\)$/, 'From shared storage ($1)'],
  [/^Auftrag (\d+)\/(\d+)$/, 'Quest $1/$2'],
  [/^⚙ (\d+) Maschinen?$/, '⚙ $1 machines'],
  [/^Wert: (.+)$/, 'Value: $1'],
  [/^(.+) \(du\)$/, '$1 (you)'],
  [/^(N|NO|O|SO|S|SW|W|NW) (\d+)° · (.+)$/, (d, deg, rest) => `${DIRS[d]} ${deg}° · ${rest.replace(/^Basis/, 'Base').replace(/ hier/, ' here').replace(/ m tief$/, ' m deep')}`],
  [/^(NO|O|SO)$/, (d) => DIRS[d]],
  [/^gespeichert vor (.+) · zuletzt gehostet von (.+) · rev (\d+)$/, 'saved $1 ago · last hosted by $2 · rev $3'],
  [/^Profil-Slot (.+)$/, 'profile slot $1'],
  [/^Vermögen (.+) · ✦ (\d+) Energiekerne$/, 'Net worth $1 · ✦ $2 energy cores'],
  [/^Biom: (.+)$/, (b) => 'Biome: ' + t(b)],
  [/^Nicht genug: (.+)$/, 'Not enough: $1'],
  [/^Nicht genug für die Rakete: (.+)$/, 'Not enough for the rocket: $1'],
  [/^· Kraft (.+) · 1 Block( \[.+\])?$/, '· Power $1 · 1 block$2'],
  [/^· (\d+) \/ (\d+) aktiv$/, '· $1 / $2 active'],
  [/^(\d+) ausgeschlossen$/, '$1 excluded'],
  [/^🗑 (.+) Ausgeschlossene wegwerfen$/, '🗑 Discard $1 excluded'],
  [/^(.+) hat einen Aufnahme-Filter auf (\d+) weitere Abbaumaschinen übertragen\.$/, '$1 applied a pickup filter to $2 other mining machines.'],
  [/^(\d+) \/ (\d+) behalten$/, '$1 / $2 kept'],
  [/^(.+): wird verworfen$/, (n) => `${t(n)}: discarded`],
  [/^(.+): wird behalten$/, (n) => `${t(n)}: kept`],
  [/^🧲 Filter: (\d+) ausgeschlossen$/, '🧲 Filter: $1 excluded'],
  [/^(.+) geht nicht mit der Hand – nimm ein Werkzeug\.$/, (n) => `${t(n)} can't be mined by hand – use a tool.`],
  [/^Fläche nicht ganz abgebaut: (.+) ist zu hart für dieses Werkzeug\.$/, (n) => `Area not fully mined: ${t(n)} is too hard for this tool.`],
  [/^(.+): wird aufgenommen$/, (n) => `${t(n)}: picked up`],
  [/^(.+): wird nicht aufgenommen$/, (n) => `${t(n)}: not picked up`],
  [/^Abbaufläche: (\d+×\d+)$/, 'Mining area: $1'],
  [/^Speicher voll \(([\d.]+)\) – Ausbeute entnehmen, per Band ableiten oder Speicher ausbauen$/, 'Storage full ($1) – take out the yield, send it away by conveyor or upgrade the storage'],
  [/^Speicher voll \(([\d.]+) Stück\) – entnehmen, per Band ableiten oder Speicher ausbauen$/, 'Storage full ($1 items) – take them out, send them away by conveyor or upgrade the storage'],
  [/^Speicher ([\d.]+)\/([\d.]+)$/, 'Storage $1/$2'],
  [/^📦 Speicher · ([\d.]+) \/ ([\d.]+)$/, '📦 Storage · $1 / $2'],
  [/^⬆ Speicher ×2 \(([\d.]+)\) · ([\d.]+) ¢$/, '⬆ Storage ×2 ($1) · $2 ¢'],
  [/^([\d.]+)\/([\d.]+) Stück im Speicher$/, '$1/$2 items in storage'],
  [/^· Stufe (\d+)\/(\d+)$/, '· level $1/$2'],
  [/^(.+) hat einen Maschinenspeicher ausgebaut \((.+), jetzt ([\d.]+)\)\.$/, (n, m, c) => `${n} upgraded a machine storage (${t(m)}, now ${c}).`],
  [/^AN · (\d+×\d+)$/, 'ON · $1'],
  [/^Abbaufläche umschalten mit \[(.+)\]$/, 'Toggle mining area with [$1]'],
  [/^· Kraft (.+)$/, '· Power $1'],
  [/^(.+) ist beigetreten\.$/, '$1 joined.'],
  [/^(.+) hat Rohstoffe für (.+) ¢ verkauft\.$/, '$1 sold resources for $2 ¢.'],
  [/^(.+) hat Lagerbestände für (.+) ¢ verkauft\.$/, '$1 sold storage stock for $2 ¢.'],
  [/^(.+) hat die Welt verlassen\.$/, '$1 left the world.'],
  [/^Willkommen in „(.+)“! Klicke ins Bild, um zu spielen\. \[F1\] Steuerung$/, 'Welcome to “$1”! Click the screen to play. [F1] Controls'],
  [/^Offline-Produktion: Maschinen haben (\d+) Blöcke abgebaut \((.+)\)\.$/, 'Offline production: machines mined $1 blocks ($2).'],
  [/^(\d+) aktiv$/, '$1 active'],
  [/^([\d.]+) Blöcke$/, '$1 blocks'],
  [/^1 Block$/, '1 block'],
  [/^1 Kohle je (.+) · noch (.+)$/, '1 coal per $1 · $2 left'],
  [/^(\d+) h (\d+) min$/, '$1 h $2 min'],
  [/^Gespeichert vor (.+) · rev (\d+)$/, 'Saved $1 ago · rev $2'],
  [/^gerade eben · rev (\d+)$/, 'just now · rev $1'],
  [/^vor (\d+) (s|min|h)$/, '$1 $2 ago'],
  [/^vor (\d+) (s|min|h) · rev (\d+)$/, '$1 $2 ago · rev $3'],
  [/^gespeichert (.+) · zuletzt gehostet von (.+) · rev (\d+)$/, (at, who, rev) => `saved ${t(at)} · last hosted by ${who} · rev ${rev}`],
  [/^Kopien bei Mitspielern: (.+)$/, 'Copies with other players: $1'],
  [/^⚠ Wiederherstellungspunkt mit neuerem Stand \(rev (\d+), (.+)\) – evtl\. nach Absturz\.$/, (rev, at) => `⚠ Recovery point with a newer state (rev ${rev}, ${t(at).replace(/^vor (.+)/, '$1 ago')}) – possibly after a crash.`],
  [/^(\d+) m entfernt$/, '$1 m away'],
  [/^(.+) m Höhe$/, '$1 m height'],
  [/^von (.+)$/, 'by $1'],
  [/^Punkt (\d+)$/, 'Point $1'],
  [/^Erze: (.+)$/, (list) => 'Ores: ' + list.split(', ').map(t).join(', ')],
  [/^(🚀 )?Reise nach (.+)$/, (r, n) => `${r || ''}Journey to ${n}`],
  [/^🚀 Start! Reise nach (.+)…$/, '🚀 Liftoff! Travelling to $1…'],
  [/^(.+) Willkommen auf (.+)!$/, '$1 Welcome to $2!'],
  [/^Errungenschaft: (.+)$/, (a) => 'Achievement: ' + t(a)],
  [/^Auftrag erledigt: (.+)$/, (a) => 'Quest complete: ' + t(a)],
  [/^Stufe (\d+)$/, 'Level $1'],
  [/^Bohrköpfe (\d+)\/(\d+)$/, 'Drill heads $1/$2'],
  [/^Erst ab Maschinenstufe (\d+)$/, 'Only from machine level $1'],
  [/^Bohrköpfe erst ab Maschinenstufe (\d+)\.$/, 'Drill heads only from machine level $1.'],
  [/^🌡 (\d+) °C · Hitze: Abbau −(\d+) %$/, '🌡 $1 °C · Heat: mining −$2 %'],
  [/^(\d+) \/ (\d+) kW$/, '$1 / $2 kW'],
  [/^Härte (\d+), Bohrtempo ×([\d.,]+)$/, 'hardness $1, drill speed ×$2'],
  [/^Entdeckt: ([^!]+)!$/, (n) => `Discovered: ${t(n)}!`],
  [/^Entdeckt: (.+)! Schau dich nach Truhen um\.$/, (n) => `Discovered: ${t(n)}! Look around for chests.`],
  [/^Der Host hat dir „(.+)“ nicht erlaubt\.$/, (r) => `The host has not given you permission for “${t(r)}”.`],
  [/^„(.+)“ hat keinen Strom\.$/, '“$1” has no power.'],
  [/^Angekommen: (.+)$/, 'Arrived: $1'],
  [/^Gefangen: (.+) \(([\d.,KMB ]+) ¢\)$/, (k, v) => `Caught: ${t(k)} (${v} ¢)`],
  [/^Ein Meteorit ist eingeschlagen! Im Krater steckt (.+)\.$/, (o) => `A meteorite has struck! There is ${t(o)} in the crater.`],
  [/^Ein reisender Händler ist an der Basis – er bleibt (\d+) Minuten\.$/, 'A travelling merchant is at the base – he stays for $1 minutes.'],
  [/^Dafür fehlen (.+) ¢\.$/, 'You are $1 ¢ short.'],
  [/^(.+) kauft beim Händler: (\d+)× (.+)\.$/, (p, n, k) => `${p} buys from the merchant: ${n}× ${t(k)}.`],
  [/^(.+) verkauft dem Händler ([\d.]+)× (.+) für (.+) ¢\.$/, (p, n, k, v) => `${p} sells the merchant ${n}× ${t(k)} for ${v} ¢.`],
  [/^Kein (.+) im gemeinsamen Lager\.$/, (k) => `No ${t(k)} in the shared storage.`],
  [/^Zu groß – ein Plan ist höchstens (.+) Blöcke groß\.$/, 'Too big – a blueprint is at most $1 blocks.'],
  [/^Zu viele Blöcke \((.+)\) – höchstens (.+)\.$/, 'Too many blocks ($1) – at most $2.'],
  [/^Plan (\d+)$/, 'Blueprint $1'],
  [/^(.+) gespeichert: (.+) Blöcke\. Rechtsklick baut ihn auf\.$/, (p, n) => `${t(p)} saved: ${n} blocks. Right-click builds it.`],
  [/^([\d.]+) Blöcke gebaut\.$/, '$1 blocks built.'],
  [/^(.+) füttern \((\d+)\/(\d+)\)$/, (a, n, m) => `Feed ${t(a)} (${n}/${m})`],
  [/^(.+): Das mag dieses Tier nicht\. Tierfutter aus dem Shop mögen alle\.$/, (a) => `${t(a)}: this animal does not like that. They all like animal feed from the shop.`],
  [/^(.+) ist jetzt zahm! Schau es an: \[([^\]]+)\] nimmt es mit, \[Shift\+[^\]]+\] lässt es Platz machen\.$/, (a, k) => `${t(a)} is now tame! Look at it: [${k}] takes it along, [Shift+${k}] makes it stay.`],
  [/^(.+) frisst: (.+) \((\d+)\/(\d+)\)$/, (a, f, n, m) => `${t(a)} eats: ${t(f)} (${n}/${m})`],
  [/^Dieses Tier gehört (.+)\.$/, 'This animal belongs to $1.'],
  [/^Hier leben schon (\d+) gefütterte Tiere\.$/, 'There are already $1 fed animals here.'],
  [/^(.+) nötig \(Shop → Ausrüstung\)$/, (g) => `${t(g)} needed (Shop → Equipment)`],
  [/^Bedarf ([\d.,]+) kW$/, 'Demand $1 kW'],
  [/^Beschichtung „(.+)“$/, (c) => `Coating “${t(c)}”`],
  [/^(\d+) von (\d+) Schichten$/, '$1 of $2 layers'],
  [/^Fläche (.+)$/, 'Area $1'],
  [/^([\d.,]+) s pro Durchgang$/, '$1 s per run'],
  [/^([\d.]+) Stück$/, '$1 pcs'],
  [/^([\d.]+) Stück · noch (\d+)-mal$/, '$1 pcs · $2 left'],
  [/^pro Stück · nimmt noch ([\d.]+)$/, 'each · takes $1 more'],
  [/^Alle \((.+)\)$/, 'All ($1)'],
  [/^Station (\d+)$/, 'Station $1'],
  [/^1 (.+) je (.+) · noch (.+)$/, (k, a, b) => `1 ${t(k)} per ${a} · ${b} left`],
  [/^öffnet (.+) \((.+)\)$/, (l, p) => `opens ${t(l)} (${p})`],
  [/^([\d.,]+ [KMB]) Blöcke$/, '$1 blocks'],
  [/^💧 Wasser per Rohr an eine Seite anschließen: läuft dann (\d+) % schneller \((.+)\)$/, '💧 Connect water to one side by pipe: then runs $1 % faster ($2)'],
  [/^– läuft (\d+) % schneller$/, '– runs $1 % faster'],
  [/^(\+\d+ % .+|Doppelte Kraft|Mehr Kraft) · (.+ ¢)$/, (a, b) => `${t(a)} · ${b}`],
  [/^(.+) · (\d+) m entfernt$/, (a, n) => `${t(a)} · ${n} m away`],
  [/^leuchtet (\d+) m weit$/, 'lights up $1 m'],
  [/^Zurück in die Tiefe \(([\d.]+) m\)$/, 'Back into the depths ($1 m)'],
  [/^(Terra|Ignis|Glacius|Nexaris) · ([\d.]+–[\d.]+ m) · (.+)$/, (p, d, l) => `${p} · ${d} · ${t(l)}`],
  [/^(Schmelzofen|Legierungsofen|Montagewerk|Kreissäge|Steinmetz|Treibstoff-Raffinerie): (.+)$/, (m, l) => `${t(m)}: ${l.replace(/(\d+× )([^+]+?)(?= \+ |$)/g, (a, n, k) => n + t(k))}`],
  // Bewohner abgelegener Orte
  [/^Halte dich nach (\S+): Nach etwa ([\d,.]+) km steigt Rauch über einem alten Tempel auf\.$/, (d, n) => `Head for ${t(d)}: after about ${n.replace(',', '.')} km, smoke rises above an old temple.`],
  [/^Getauscht wird aus dem gemeinsamen Lager\. Neue Angebote in (\d+) Minuten\.$/, 'Goods are swapped from the shared storage. New offers in $1 minutes.'],
  [/^Noch (\d+)×$/, '$1× left'],
  [/^Dafür fehlt (.+) im gemeinsamen Lager\.$/, (k) => `Not enough ${t(k)} in the shared storage.`],
  [/^(.+) tauscht (\d+)× (.+) gegen (\d+)× (.+)\.$/, (p, n, a, m, b) => `${p} swaps ${n}× ${t(a)} for ${m}× ${t(b)}.`],
  [/^(.+) hat den großen Schatz gefunden: (.+)!$/, (p, n) => `${p} has found the great treasure: ${t(n)}!`],
  [/^Halte dich nach (\S+): Nach etwa ([\d,.]+) km blinkt das rote Licht einer verlassenen Station\.$/, (d, n) => `Head for ${t(d)}: after about ${n.replace(',', '.')} km, the red light of an abandoned station is blinking.`],
  [/^Halte dich nach (\S+): Nach etwa ([\d,.]+) km stehen die Türme einer alten Burg\.$/, (d, n) => `Head for ${t(d)}: after about ${n.replace(',', '.')} km you'll find the towers of an old castle.`],
  [/^Halte dich nach (\S+): Nach etwa ([\d,.]+) km ragt eine Säule mitten aus einem See\.$/, (d, n) => `Head for ${t(d)}: after about ${n.replace(',', '.')} km, a column rises from the middle of a lake.`],
  [/^(.+) hat den alten Hebel umgelegt: Tief unter der Burg öffnet sich ein Tor!$/, '$1 pulled the old lever: a gate opens deep below the castle!'],
  [/^Halte dich nach (\S+): Nach etwa ([\d,.]+) km ragt eine Lichtsäule in den Himmel\.$/, (d, n) => `Head for ${t(d)}: after about ${n.replace(',', '.')} km, a pillar of light rises into the sky.`],
  [/^Durchs Fernrohr entdeckt: (.+), etwa ([\d,.]+) km im (\S+)\. Wegpunkt gesetzt\.$/, (p, n, d) => `Spotted through the telescope: ${t(p)}, about ${n.replace(',', '.')} km to the ${t(d)}. Waypoint set.`],
  [/^(.+) hat die Melodie nachgespielt: Der Steinkreis öffnet sich!$/, '$1 played the melody: the stone circle opens!'],
  [/^([\d.]+) m tief$/, (n) => `${n.replace(/\./g, ',')} m deep`],
  [/^Richtung (.+)$/, (d) => `to the ${t(d).toLowerCase().replace(/^the /, '')}`],
  [/^Schlüssel: (\d+)$/, 'Keys: $1'],
  [/^Verkaufen · (.+ ¢)$/, 'Sell · $1'],
  [/^Echolot lädt noch \((\d+) s\)\.$/, 'The echo sounder is still charging ($1 s).'],
  [/^Mineral gefunden: (.+) \((.+)\) · Fundbuch mit \[(.+)\]$/, (n, r, k) => `Mineral found: ${t(n)} (${t(r)}) · find book with [${k}]`],
  [/^(.+) hat ein legendäres Mineral gefunden: (.+)!$/, '$1 has found a legendary mineral: $2!'],
  [/^(.+) hat eine Schatzkarte gefunden: Eine Schatzkammer liegt (\d+) m entfernt in (\d+) m Tiefe\.$/, '$1 has found a treasure map: a treasure chamber lies $2 m away at $3 m depth.'],
  [/^(.+) hat einen Tiefenschlüssel gefunden! \((\d+) am Schlüsselbund\)$/, '$1 has found a deep key! ($2 on the key ring)'],
  [/^(.+) hat eine verborgene Schatzkammer geöffnet!$/, '$1 has opened a hidden treasure chamber!'],
  [/^(.+) hat ein altes Tor aufgeschlossen!$/, '$1 has unlocked an old gate!'],
  [/^(.+) hat das Rätsel der vier Farben gelöst!$/, '$1 has solved the riddle of the four colours!'],
  [/^(.+) hat das Herz des Planeten berührt: (\d+) Energiekerne für das Team!$/, '$1 has touched the heart of the planet: $2 energy cores for the team!'],
  [/^(.+) hat mit (.+) vom Tiefenvolk getauscht\.$/, '$1 has traded with $2 of the Deep Folk.'],
  [/^(.+) hat die Station wieder eingeschaltet!$/, '$1 has switched the station back on!'],
  // Abenteuermodus
  [/^(.+) · (.+) · Level (\d+)$/, (a, b, l) => `${t(a)} · ${t(b)} · Level ${l}`],
  [/^(\S+) · Level (\d+)( · )?$/, (a, l, e) => `${t(a)} · Level ${l}${e || ''}`],
  [/^(.+) · (.+) · Schaden ([\d.–]+)$/, (a, b, d) => `${t(a)} · ${t(b)} · Damage ${d}`],
  [/^(.+) · Schaden ([\d.–]+)$/, (a, d) => `${t(a)} · Damage ${d}`],
  [/^(\S+) · (Schmied|Händler|Dorfälteste|Späherin|Bauer|Jäger|Tierhüterin|Hauptmann|Kutscher|Dorfbewohner)$/, (a, b) => `${t(a)} · ${t(b)}`],
  [/^((?:\+[\d.,]+ (?:% )?(?:Schaden|Leben|Rüstung|kritisch)(?: · )?)+)$/, (a) => a.replace(/Leben/g, 'health').replace(/Schaden/g, 'damage').replace(/Rüstung/g, 'armour').replace(/kritisch/g, 'critical').replace(/(\d),(\d)/g, '$1.$2')],
  [/^Set: (.+)$/, (a) => `Set: ${t(a)}`],
  [/^Level (\d+)$/, 'Level $1'],
  [/^([\d.]+) \/ ([\d.]+) EP$/, '$1 / $2 XP'],
  [/^\+([\d.]+) EP$/, '+$1 XP'],
  [/^([\d.]+) Gold$/, '$1 gold'],
  [/^· ([\d,.]+) Schläge\/s$/, '· $1 hits/s'],
  [/^−(\d+) % Schaden$/, '−$1 % damage'],
  [/^Ab Level (\d+)$/, 'From level $1'],
  [/^Dafür brauchst du Level (\d+)\.$/, 'You need level $1 for that.'],
  [/^Schwächeres zerlegen \((\d+)\)$/, 'Dismantle weaker items ($1)'],
  [/^(\d+) · Heiltrank kaufen$/, '$1 · Buy healing potion'],
  [/^Tasche voll – verkauft für ([\d.]+) Gold$/, 'Bag full – sold for $1 gold'],
  [/^Verloren: ([\d.]+) Gold$/, 'Lost: $1 gold'],
  [/^\+([\d,]+) % Schaden und Leben$/, '+$1 % damage and health'],
  [/^((?:\+?[\d,]+ % (?:Leben|Schaden|kritisch|Ausweichen)(?: · )?)+)( ab 4 Teilen)?$/, (a, b) => a.replace(/Leben/g, 'health').replace(/Schaden/g, 'damage').replace(/kritisch/g, 'critical').replace(/Ausweichen/g, 'dodge') + (b ? ' from 4 pieces' : '')],
  [/^🔨 Hergestellt: (.+)$/, (a) => `🔨 Crafted: ${t(a)}`],
  [/^(\d+) (?:Stück|Stücke) verwertet: (.+)$/, (n, a) => `${n} ${n === '1' ? 'item' : 'items'} recycled: ${a.replace(/Eisen/, 'iron').replace(/Stahl/, 'steel').replace(/Titan/, 'titanium').replace(/Gold/, 'gold')}`],
  [/^⭐ (.+) erreicht Level (\d+)!$/, '⭐ $1 reaches level $2!'],
  [/^👥 (\d+) Helden in der Welt: Die Gegner werden stärker\.$/, '👥 $1 heroes in the world: enemies grow stronger.'],
  [/^👥 Noch (\d+) Helden in der Welt: Die Gegner werden schwächer\.$/, '👥 $1 heroes left in the world: enemies grow weaker.'],
  [/^(Goblinhütte|Goblindorf|Orkdorf|Orkfestung|Ogerhöhle) geräumt$/, (n) => `${t(n)} cleared`],
  [/^Haust mit seiner Bande hier: (.+)\. Besiege dort alle Gegner\.$/, (n) => `Lives here with his gang: ${t(n)}. Defeat all enemies there.`],
  [/^💀 (.+) wurde besiegt\.$/, '💀 $1 was defeated.'],
  [/^(.+) ist zu hart – mit deinem Level werden auch deine Werkzeuge besser\.$/, (a) => `${t(a)} is too hard – your tools improve with your level.`],
  [/^(\D+) · (\d+)$/, (a, l) => `${t(a)} · ${l}`],
  // Siedlungen, Aufträge und Überfälle
  [/^„(.+)“$/, (a) => `“${t(a)}”`],
  [/^(\S+): „(.+)“$/, (a, b) => `${t(a)}: “${t(b)}”`],
  [/^(.+) sammeln$/, (a) => `Gather ${t(a).toLowerCase()}`],
  [/^(.+) besiegen$/, (a) => `Defeat: ${t(a)}`],
  [/^Er haust in: (.+)\. Nimm Heiltränke mit\.$/, (a) => `Lair: ${t(a)}. Bring healing potions.`],
  [/^Hilf den Wachen, das Banner zu schützen: (.+)\.$/, (a) => `Help the guards protect the banner: ${t(a)}.`],
  // Wegweiser (Guide.js)
  [/^Erledigt! Sprich mit (.+)$/, 'Done! Talk to $1'],
  [/^Sprich mit (\p{Lu}\S+)$/u, 'Talk to $1'],
  [/^Geh in den Dungeon: (.+)$/, (n) => `Go to the dungeon: ${t(n)}`],
  [/^Steig in die Mine: (.+)$/, (n) => `Go down the mine: ${t(n)}`],
  [/^Übergib (.+) an (\S+)$/, (w, n) => `Hand ${t(w)} to ${n}`],
  [/^Bring (einen Brief|einen Beutel Saatgut|eine Kiste Medizin|neues Werkzeug) nach (.+)$/, (w, n) => `Take ${t(w)} to ${n}`],
  [/^Bring (\S+) sicher nach (.+)$/, 'Bring $1 safely to $2'],
  [/^Warte auf (\S+)$/, 'Wait for $1'],
  [/^Reise zur Burg: (.+)$/, 'Travel to the castle: $1'],
  [/^Räume das Lager: (.+)$/, (n) => `Clear the camp: ${t(n)}`],
  [/^Sammle (.+): Hebe sie mit E auf$/, (n) => `Collect ${t(n)}: pick them up with E`],
  [/^Sammle (.+): Du findest sie auf Wiesen und im Wald, nicht in Siedlungen$/, (n) => `Collect ${t(n)}: you find them in meadows and forests, not in settlements`],
  [/^(.+): Such hier in der Gegend$/, (n) => `${t(n)}: search around here`],
  [/^(.+): Geh in die Gegend (.+)$/, (n, r) => `${t(n)}: go to the area ${t(r)}`],
  [/^(.+): Zu finden außerhalb der Siedlungen$/, (n) => `${t(n)}: found outside of settlements`],
  [/^Hier ist gerade niemand\. In etwa (\d+) Minuten? kehrt der Endgegner zurück$/, 'Nobody is here right now. The boss returns in about $1 min'],
  [/^Öffne das Tor: Runenstein (\d) von (\d)$/, 'Open the gate: rune stone $1 of $2'],
  [/^Rune (\d): (.+)$/, (n, r) => `Rune ${n}: ${t(r)}`],
  [/^Steig ganz hinab und besiege: (.+)$/, (n) => `Go all the way down and defeat: ${t(n)}`],
  [/^Besiege: (.+)$/, (n) => `Defeat: ${t(n)}`],
  [/^Ab Level (\d+) · dir (?:fehlt|fehlen) noch (\d+) Level$/, 'From level $1 · $2 to go'],
  [/^Ab Level (\d+)\. Dir (?:fehlt|fehlen) noch (\d+) Level\.$/, 'From level $1. You still need $2 more.'],
  [/^📖 Die Geschichte geht ab Level (\d+) weiter: „(.+)“\. Dir (?:fehlt|fehlen) noch (\d+) Level\.$/, (l, n, k) => `📖 The story continues at level ${l}: “${t(n)}”. You still need ${k} more.`],
  [/^Kapitel (\d+)$/, 'Chapter $1'],
  [/^Akt (\d)$/, 'Act $1'],
  [/^ab Level (\d+)$/, 'from level $1'],
  [/^(\d+)\. (.+)$/, (n, c) => `${n}. ${t(c)}`],
  [/^Erledigt! Zurück zu (.+)$/, 'Done! Return to $1'],
  [/^Zurück zu (.+?)( · [\d.]+ m)?$/, (a, m) => `Return to ${a}${m || ''}`],
  [/^Von (.+) \((.+)\)$/, 'From $1 ($2)'],
  [/^(.+) ansprechen$/, 'Talk to $1'],
  [/^🛡️ Ausrüstung ab (.+)$/, (a) => `🛡️ Gear, ${t(a)} or better`],
  [/^Komm wieder, wenn du Level (\d+) erreicht hast\. Hier oben überlebst du sonst keine Nacht\.$/, 'Come back when you reach level $1. Otherwise you will not survive a night up here.'],
  [/^Die Tiere trauen dir noch nicht\. Komm mit Level (\d+) wieder\.$/, 'The animals do not trust you yet. Come back at level $1.'],
  [/^Mehr als (\d+) Aufträge gleichzeitig gehen nicht\.$/, 'You cannot have more than $1 quests at once.'],
  [/^Angriff in (\d+) s$/, 'Attack in $1 s'],
  [/^Nächste Welle in (\d+) s$/, 'Next wave in $1 s'],
  [/^Besetzt – noch (\d+) Gegner$/, 'Occupied – $1 enemies left'],
  [/^Welle (\d+) \/ (\d+) · (\d+) Gegner$/, 'Wave $1 / $2 · $3 enemies'],
  [/^Welle (\d+) von (\d+)$/, 'Wave $1 of $2'],
  [/^Heilt 45 % deines Lebens · du hast (\d+) von (\d+)$/, 'Restores 45 % of your health · you have $1 of $2'],
  [/^Die Ware passt zu deinem Level\. Neue Ware gibt es nach (\d+) weiteren Siegen oder beim nächsten Level\. Größere Siedlungen führen bessere Stücke\.$/, 'The goods match your level. New stock arrives after $1 more victories or at your next level. Larger settlements carry better items.'],
  [/^(\d+) brauchst du für einen Auftrag$/, 'You need $1 for a quest'],
  [/^Hält (\d+) Minuten$/, 'Lasts $1 minutes'],
  [/^Du hast (\d+) von (\d+)$/, 'You have $1 of $2'],
  [/^Du hast gerade gegessen: (.+)\. Ein neues Gericht ersetzt es\.$/, (a) => `You just ate: ${t(a)}. A new meal replaces it.`],
  [/^(\S+) (Bratäpfel|Beerenkuchen|Pilzeintopf|Jägerbraten|Festmahl): (.+)$/, (i, a, b) => `${i} ${t(a)}: ${t(b)}`],
  [/^(\S+) (Bratäpfel|Beerenkuchen|Pilzeintopf|Jägerbraten|Festmahl) (\d+:\d\d)$/, (i, a, b) => `${i} ${t(a)} ${b}`],
  [/^(\S+) (.+) teilt mit dir: (.+)$/, (i, a, b) => `${i} ${a} shares with you: ${t(b)}`],
  [/^💎 (.+): (Feuerrubin|Frostsaphir|Blutstein) Stufe (\d)$/, (a, b, n) => `💎 ${t(a)}: ${t(b)} tier ${n}`],
  [/^(Feuerrubin|Frostsaphir|Blutstein) (★+)$/, (a, b) => `${t(a)} ${b}`],
  [/^(★+ )?(\d+) % Chance, Gegner in Brand zu setzen$/, (a, n) => `${a || ''}${n} % chance to set enemies on fire`],
  [/^(★+ )?Getroffene Gegner sind (\d+) % langsamer$/, (a, n) => `${a || ''}Enemies you hit are ${n} % slower`],
  [/^(★+ )?(\d+) % deines Schadens heilen dich$/, (a, n) => `${a || ''}${n} % of your damage heals you`],
  [/^Auf Stufe (\d)$/, 'To tier $1'],
  [/^(\d+) Edelsteine herauslösen$/, 'Remove $1 gems'],
  [/^Edelstein herauslösen$/, 'Remove gem'],
  [/^Schwächeres verkaufen \((\d+)\)$/, 'Sell weaker items ($1)'],
  [/^Tasche (\d+) \/ (\d+)$/, 'Bag $1 / $2'],
  [/^Gekauft: (.+)$/, (a) => `Bought: ${t(a)}`],
  [/^Im Beutel: (\d+)$/, 'In your pouch: $1'],
  [/^(.+): Öffne jetzt die Truhe$/, (a) => `${t(a)}: now open the chest`],
  [/^Klicke, um wieder aufzustehen: (.+)$/, (a) => `Click to get back up: ${t(a)}`],
  [/^🐾 (.+) hat einen neuen Begleiter: (.+)$/, (a, b) => `🐾 ${a} has a new companion: ${t(b)}`],
  [/^💀 (.+): schwerer Modus\. Gegner sind stärker, die Truhe ist es auch\.$/, (a) => `💀 ${t(a)}: hard mode. Enemies are stronger, and so is the chest.`],
  [/^(.+): wieder normal schwer\.$/, (a) => `${t(a)}: back to normal difficulty.`],
  [/^Der Schrein schöpft neue Kraft: noch (\d+) min\.$/, (n) => `The shrine is gathering strength: ${n} min left.`],
  [/^(.+) · schöpft neue Kraft \((\d+) min\)$/, (a, n) => `${t(a)} · gathering strength (${n} min)`],
  [/^Segen empfangen: (.+)$/, (a) => `Receive blessing: ${t(a)}`],
  [/^Kapitel (\d+): (.+)$/, (n, a) => `Chapter ${n}: ${t(a)}`],
  [/^Kopfgeld: (.+)$/, 'Bounty: $1'],
  [/^Botengang zu (.+)$/, 'Delivery to $1'],
  [/^Geleit für (.+)$/, 'Escort for $1'],
  [/^(.+) jagen$/, (a) => `Hunt: ${t(a)}`],
  [/^Bringe (.+) nach (.+)\. Den Lohn bekommst du dort\.$/, (a, b) => `Take ${t(a)} to ${b}. You will be paid there.`],
  [/^Muss sicher nach (.+)\. Ihr geht zu Fuß, und unterwegs lauern Räuber\.$/, (a) => `Has to reach ${a} safely. You go on foot, and robbers lie in wait along the way.`],
  [/^(.+) ist sicher angekommen$/, '$1 has arrived safely'],
  [/^Beschütze (.+)$/, 'Protect $1'],
  [/^(.+) hat die Flucht ergriffen$/, '$1 has fled'],
  [/^👑 (.+) hat den Fürsten der Glut besiegt!$/, '👑 $1 has defeated the Prince of Embers!'],
  [/^👑 (.+) hat den Weltenfresser besiegt und die Geschichte von Birkenhain vollendet!$/, '👑 $1 has defeated the World Eater and completed the story of Birkenhain!'],
  [/^Dafür musst du in (.+) mindestens „(.+)“ sein\.$/, (a, b) => `You need to be at least "${t(b)}" in ${a} for that.`],
  [/^🏡 (.+) hat ein Haus in (.+) gekauft\.$/, '🏡 $1 bought a house in $2.'],
  [/^Der Garten braucht noch (\d+) min\.$/, 'The garden needs $1 more min.'],
  [/^Garten · reif in (\d+) min$/, 'Garden · ripe in $1 min'],
  [/^Dein Haus in (.+)$/, 'Your house in $1'],
  [/^Haus in (.+)$/, 'House in $1'],
  [/^Truhe (\d+) \/ (\d+) · Tasche (\d+) \/ (\d+)$/, 'Chest $1 / $2 · Bag $3 / $4'],
  [/^Du bist hier jetzt (.+): (\d+) % Nachlass$/, (a, n) => `You are now ${t(a)} here: ${n}% discount`],
  [/^Du bist hier jetzt (.+)$/, (a) => `You are now ${t(a)} here`],
  [/^Ein Haus verkauft man nur Freunden\. Erledige Aufträge für die Bewohner, bis du hier mindestens „(.+)“ bist\.$/, (a) => `Houses are only sold to friends. Complete quests for the residents until you are at least "${t(a)}" here.`],
  [/^🏆 (.+): (.+) ist besiegt!$/, (a, b) => `🏆 ${t(a)}: ${t(b)} is defeated!`],
  [/^🔥 (.+) wird angegriffen! Helft den Wachen am Tor\.$/, (a) => `🔥 ${t(a)} is under attack! Help the guards at the gate.`],
  [/^🏴 (.+) ist gefallen! Vertreibt die Besatzer, um die Burg zu befreien\.$/, (a) => `🏴 ${t(a)} has fallen! Drive out the occupiers to free the castle.`],
  [/^🛡️ (.+) hält stand! Der Überfall ist abgewehrt\.$/, (a) => `🛡️ ${t(a)} holds! The raid has been repelled.`],
  [/^⚔️ (.+) ist befreit!$/, (a) => `⚔️ ${t(a)} is free!`],
  [/^Wehrburg (\S+)$/, 'Fort $1'],
  [/^Ritterburg (\S+)$/, "Knights' Castle $1"],
  [/^Königsburg (\S+)$/, 'Royal Castle $1'],
  [/^(\D+) · ([\d.]+ m)$/, (a, m) => `${t(a)} · ${m}`],
  [/^(.+) wird angegriffen\. Dorthin fährt gerade niemand\.$/, (a) => `${a} is under attack. Nobody is going there right now.`],
  [/^(.+) aufhelfen$/, (a) => `Help ${a} up`],
  [/^(.+) aufhelfen … bleib in der Nähe$/, (a) => `Helping ${a} up … stay close`],
  [/^(.+) hat dir aufgeholfen$/, (a) => `${a} helped you up`],
  [/^🤝 (.+) hat (.+) aufgeholfen\.$/, (a, b) => `🤝 ${a} helped ${b} up.`],
  [/^💀 (.+) liegt am Boden\. Hilf schnell auf!$/, (a) => `💀 ${a} is down. Help them up quickly!`],
  [/^Am Boden · (\d+) s$/, (n) => `Down · ${n} s`],
  [/^In der Siedlung aufstehen kostet ([\d.]+) Gold$/, (n) => `Getting up in the settlement costs ${n} gold`],
  [/^\+(\d+) (Äpfel|Waldbeeren|Pilze|Heilkräuter|Fleisch)$/, (n, a) => `+${n} ${t(a)}`],
  [/^(\d+) (Äpfel|Waldbeeren|Pilze|Heilkräuter|Fleisch)$/, (n, a) => `${n} ${t(a)}`],
  // „Kompass (nicht gekauft) – Zeigt …“: Hinweis beim Zeigen auf die Ausrüstung
  [/^(.+?)( \(nicht gekauft\))? – (.+)$/, (a, no, d) => (EN[d] ? `${t(a)}${no ? ' (not bought)' : ''} – ${EN[d]}` : `${a}${no || ''} – ${d}`)],
  // „Abbaufläche 1“: gekaufte Upgrades mit ihrer Stufe
  [/^(\D+) (\d+)$/, (a, n) => `${t(a)} ${n}`],
  // Aufzählungen von Rohstoffen: „10 Graphit, 5 Molybdän“ und „2× Nickel + 1× Molybdän“
  [/^(\d[\d.]*×? [^,+·–]+(?:(?:, | \+ )\d[\d.]*×? [^,+·–]+)+)$/, (x) => x.replace(/(\d[\d.]*×? )([^,+]+?)(?=, | \+ |$)/g, (a, n, k) => n + t(k))],
];
