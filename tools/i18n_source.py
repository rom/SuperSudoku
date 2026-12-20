# Source of the UI translations: run `python3 tools/i18n_source.py` to write
# web/i18n/en.json and web/i18n/sv.json. Each entry is key: (English, Swedish).
import json, os
S = {}
def add(d):
    S.update(d)

add({
 'lang.en': ('English', 'Engelska'), 'lang.sv': ('Swedish', 'Svenska'),
 'lang.short.en': ('EN', 'EN'), 'lang.short.sv': ('SV', 'SV'),
 'title.tagline': ('Fifteen kinds of Sudoku. One year in Japan.', 'Femton sorters sudoku. Ett år i Japan.'),
 'menu.campaign': ('Campaign', 'Kampanj'), 'menu.campaignSub': ('40 levels through Japan', '40 nivåer genom Japan'),
 'menu.continue': ('Continue campaign', 'Fortsätt kampanjen'), 'menu.runAt': ('Level {level} · {difficulty}', 'Nivå {level} · {difficulty}'),
 'menu.free': ('Free play', 'Fritt spel'), 'menu.freeSub': ('Any variant, size and rule set', 'Valfri variant, storlek och regler'),
 'menu.daily': ('Daily puzzle', 'Dagens pussel'), 'menu.scores': ('Top 10', 'Topp 10'), 'menu.settings': ('Settings', 'Inställningar'),
 'menu.help': ('Help', 'Hjälp'), 'menu.demo': ('Demo', 'Demo'), 'menu.intro': ('Watch the intro', 'Se introt'),
 'menu.exit': ('Exit', 'Avsluta'), 'menu.exitArcade': ('Exit to the arcade', 'Tillbaka till arkaden'),
 'ui.back': ('Back', 'Tillbaka'), 'ui.cancel': ('Cancel', 'Avbryt'), 'ui.ok': ('OK', 'OK'), 'ui.skip': ('Skip', 'Hoppa över'),
 'ui.menu': ('Menu', 'Meny'), 'ui.retry': ('Try again', 'Försök igen'), 'ui.resume': ('Resume', 'Fortsätt'), 'ui.restart': ('Restart puzzle', 'Börja om pusslet'),
 'ui.quit': ('Quit to menu', 'Avsluta till menyn'), 'ui.pause': ('Pause', 'Paus'), 'ui.paused': ('Paused', 'Pausat'), 'ui.rules': ('Rules of this puzzle', 'Reglerna för pusslet'),
 'ui.loading': ('Loading…', 'Laddar…'), 'ui.preparing': ('Preparing the puzzle…', 'Förbereder pusslet…'), 'ui.puzzleError': ('Could not get a puzzle', 'Kunde inte hämta ett pussel'),
 'ui.scene': ('Scene', 'Miljö'), 'ui.variant': ('Variant', 'Variant'), 'ui.difficulty': ('Difficulty', 'Svårighetsgrad'), 'ui.ruleset': ('Rule set', 'Regeluppsättning'), 'ui.auto': ('Automatic', 'Automatiskt'),
 'difficulty.super-easy': ('Super easy', 'Superlätt'), 'difficulty.easy': ('Easy', 'Lätt'), 'difficulty.normal': ('Normal', 'Normal'),
 'difficulty.hard': ('Hard', 'Svår'), 'difficulty.super-hard': ('Super hard', 'Supersvår'), 'difficulty.insane': ('Insane', 'Galen'),
 'ruleset.standard': ('Standard', 'Standard'), 'ruleset.paper': ('Paper', 'Papper'), 'ruleset.zen': ('Zen', 'Zen'), 'ruleset.timeattack': ('Time attack', 'Mot klockan'),
 'ruleset.hint': ('Standard: mistakes cost hearts. Paper: no checking until the grid is full. Zen: no hearts, no clock. Time attack: beat the clock.', 'Standard: fel kostar hjärtan. Papper: ingen kontroll förrän rutnätet är fullt. Zen: inga hjärtan, ingen klocka. Mot klockan: hinn före tiden.'),
 'season.spring': ('Spring', 'Vår'), 'season.summer': ('Summer', 'Sommar'), 'season.autumn': ('Autumn', 'Höst'), 'season.winter': ('Winter', 'Vinter'),
 'family.sizes': ('Sizes', 'Storlekar'), 'family.shapes': ('Extra regions', 'Extra områden'), 'family.extra': ('Extra rules', 'Extra regler'),
 'variant.classic': ('Classic', 'Klassisk'), 'variant.mini4': ('Mini 4×4', 'Mini 4×4'), 'variant.mini6': ('Mini 6×6', 'Mini 6×6'),
 'variant.big12': ('Big 12×12', 'Stor 12×12'), 'variant.mega16': ('Mega 16×16', 'Mega 16×16'), 'variant.diagonal': ('Diagonal (X)', 'Diagonal (X)'),
 'variant.windoku': ('Windoku', 'Windoku'), 'variant.centerdot': ('Centre dot', 'Mittpunkt'), 'variant.jigsaw': ('Jigsaw', 'Pussel'),
 'variant.jigsaw6': ('Jigsaw 6×6', 'Pussel 6×6'), 'variant.killer': ('Killer', 'Killer'), 'variant.killer6': ('Killer 6×6', 'Killer 6×6'),
 'variant.evenodd': ('Even-odd', 'Jämn-udda'), 'variant.antiknight': ('Anti-knight', 'Antispringare'), 'variant.antiking': ('Anti-king', 'Antikung'),
 'rules.basic': ('Fill every empty cell so that every row, every column and every bold region contains each digit exactly once.', 'Fyll varje tom ruta så att varje rad, varje kolumn och varje fetmarkerat område innehåller varje siffra exakt en gång.'),
 'rules.classic': ('The original: a 9×9 grid with nine 3×3 boxes. Every row, column and box holds 1 to 9 once.', 'Originalet: ett 9×9-rutnät med nio 3×3-rutor. Varje rad, kolumn och ruta innehåller 1 till 9 en gång.'),
 'rules.mini4': ('A 4×4 grid with 2×2 boxes and the digits 1 to 4. Perfect for learning.', 'Ett 4×4-rutnät med 2×2-rutor och siffrorna 1 till 4. Perfekt för att lära sig.'),
 'rules.mini6': ('A 6×6 grid with 3×2 boxes and the digits 1 to 6.', 'Ett 6×6-rutnät med 3×2-rutor och siffrorna 1 till 6.'),
 'rules.big12': ('A 12×12 grid with 4×3 boxes. Digits 1 to 9 and the letters A, B and C (for 10, 11 and 12).', 'Ett 12×12-rutnät med 4×3-rutor. Siffrorna 1 till 9 och bokstäverna A, B och C (för 10, 11 och 12).'),
 'rules.mega16': ('The giant: 16×16 with 4×4 boxes. Digits 1 to 9 and the letters A to G (10 to 16).', 'Jätten: 16×16 med 4×4-rutor. Siffrorna 1 till 9 och bokstäverna A till G (10 till 16).'),
 'rules.diagonal': ('Classic rules, and both long diagonals must also hold 1 to 9 once each.', 'Klassiska regler, och båda långa diagonalerna måste också innehålla 1 till 9 en gång var.'),
 'rules.windoku': ('Classic rules plus four extra shaded 3×3 windows that must each hold 1 to 9 once.', 'Klassiska regler plus fyra extra skuggade 3×3-fönster som vart och ett måste innehålla 1 till 9 en gång.'),
 'rules.centerdot': ('Classic rules, and the nine circled centre cells of the boxes together hold 1 to 9 once.', 'Klassiska regler, och boxarnas nio inringade mittrutor innehåller tillsammans 1 till 9 en gång.'),
 'rules.jigsaw': ('Instead of square boxes, the grid is cut into nine irregular coloured regions of nine cells. Each region holds 1 to 9 once.', 'I stället för fyrkantiga rutor delas rutnätet i nio oregelbundna färgade områden med nio rutor var. Varje område innehåller 1 till 9 en gång.'),
 'rules.jigsaw6': ('A 6×6 grid with six irregular regions of six cells, each holding 1 to 6 once.', 'Ett 6×6-rutnät med sex oregelbundna områden om sex rutor, vart och ett med 1 till 6 en gång.'),
 'rules.killer': ('Few or no digits are given. Dashed cages show a sum: the digits in a cage add up to it, and no digit repeats inside a cage.', 'Få eller inga siffror är givna. Streckade burar visar en summa: siffrorna i en bur blir tillsammans summan, och ingen siffra upprepas i en bur.'),
 'rules.killer6': ('Killer Sudoku on a 6×6 grid with the digits 1 to 6.', 'Killer-sudoku på ett 6×6-rutnät med siffrorna 1 till 6.'),
 'rules.evenodd': ('Classic rules. A shaded square means the cell holds an even digit, a shaded circle an odd digit.', 'Klassiska regler. En skuggad kvadrat betyder att rutan har en jämn siffra, en skuggad cirkel en udda siffra.'),
 'rules.antiknight': ('Classic rules, and two cells a chess knight\u2019s move apart may never hold the same digit.', 'Klassiska regler, och två rutor som ligger ett springardrag isär får aldrig ha samma siffra.'),
 'rules.antiking': ('Classic rules, and equal digits may never touch, not even diagonally (a chess king\u2019s move).', 'Klassiska regler, och lika siffror får aldrig nudda varandra, inte ens diagonalt (ett kungadrag).'),
 'campaign.title': ('Campaign: a year in Japan', 'Kampanj: ett år i Japan'), 'campaign.pick': ('Pick a level to start a new run. Each chapter is a season; a boss waits at every tenth level.', 'Välj en nivå för att börja en ny omgång. Varje kapitel är en årstid; en boss väntar på var tionde nivå.'),
 'campaign.chapter1': ('The cherry blossom path', 'Körsbärsblommornas stig'), 'campaign.chapter2': ('Summer festival', 'Sommarfestivalen'), 'campaign.chapter3': ('Maple moon', 'Lönnmånen'), 'campaign.chapter4': ('Lanterns in the snow', 'Lyktor i snön'),
 'campaign.runScore': ('Score {score}', 'Poäng {score}'), 'campaign.levelOf': ('Next: level {level}', 'Nästa: nivå {level}'), 'campaign.play': ('Play level {level}', 'Spela nivå {level}'),
 'campaign.endRun': ('End run', 'Avsluta omgången'), 'campaign.endRunText': ('End this run and submit your score to the top 10?', 'Avsluta omgången och skicka in poängen till topp 10?'), 'campaign.endRunYes': ('End and submit', 'Avsluta och skicka'),
 'campaign.newRun': ('New run', 'Ny omgång'), 'campaign.newRunText': ('Start a new run at level {level}. The difficulty you choose sets the puzzles, your hearts and the score multiplier.', 'Börja en ny omgång på nivå {level}. Svårighetsgraden du väljer styr pusslen, dina hjärtan och poängmultiplikatorn.'),
 'campaign.heartsInfo': ('Hearts: 6 on Super easy, 5 on Easy, 4 on Normal, 3 on Hard and Super hard, 2 on Insane. Each mistake costs one.', 'Hjärtan: 6 på Superlätt, 5 på Lätt, 4 på Normal, 3 på Svår och Supersvår, 2 på Galen. Varje fel kostar ett.'),
 'campaign.start': ('Start', 'Starta'), 'campaign.level': ('Level {n}', 'Nivå {n}'), 'campaign.go': ('Begin', 'Börja'),
 'campaign.bossRule': ('Boss race: {name} solves the same puzzle. Finish before the bar is full! Completing rows, columns and boxes wounds the boss; mistakes speed it up, and it will throw ink at your grid.', 'Bosskapplöpning: {name} löser samma pussel. Bli klar innan stapeln är full! Fullständiga rader, kolumner och rutor skadar bossen; fel gör den snabbare, och den kastar bläck på ditt rutnät.'),
 'free.start': ('Start puzzle', 'Starta pusslet'), 'free.resume': ('Resume the saved puzzle', 'Fortsätt det sparade pusslet'),
 'hud.hearts': ('Hearts', 'Hjärtan'), 'hud.time': ('Time', 'Tid'),
 'pad.digit': ('Digit {d}', 'Siffra {d}'), 'pad.notes': ('Notes', 'Anteckn.'), 'pad.erase': ('Erase', 'Sudda'), 'pad.undo': ('Undo', 'Ångra'), 'pad.hint': ('Hint', 'Tips'), 'pad.auto': ('Candidates', 'Kandidater'),
 'game.paperWrong': ('The grid is full, but {n} cells are wrong. Keep looking!', 'Rutnätet är fullt, men {n} rutor är fel. Leta vidare!'),
 'game.notesFilled': ('All candidates pencilled in. Press again to clear them.', 'Alla kandidater inskrivna. Tryck igen för att rensa dem.'), 'game.notesToggled': ('Candidates updated.', 'Kandidaterna uppdaterade.'),
 'hint.naked': ('{cell}: only {digit} fits here.', '{cell}: bara {digit} passar här.'), 'hint.hidden': ('{cell}: this is the only place for {digit} in its {house}.', '{cell}: det här är enda platsen för {digit} i sin {house}.'),
 'hint.cage': ('{cell}: the last cell of the cage must make up the sum: {digit}.', '{cell}: burens sista ruta måste fylla upp summan: {digit}.'),
 'hint.reveal': ('{cell}: a tricky spot. It is {digit}.', '{cell}: en knepig ruta. Det är {digit}.'), 'hint.wrong': ('{cell} is wrong. It should be {digit}.', '{cell} är fel. Det ska vara {digit}.'),
 'house.row': ('row', 'rad'), 'house.col': ('column', 'kolumn'), 'house.box': ('region', 'område'), 'house.diagonal': ('diagonal', 'diagonal'), 'house.windoku': ('window', 'fönster'), 'house.centerdot': ('centre group', 'mittgrupp'),
 'results.solved': ('Solved!', 'Löst!'), 'results.dailyDone': ('Daily puzzle solved!', 'Dagens pussel löst!'), 'results.record': ('A new personal best!', 'Nytt personbästa!'),
 'results.levelDone': ('Level {n} cleared!', 'Nivå {n} klar!'), 'results.bossDown': ('{name} is defeated!', '{name} är besegrad!'),
 'results.mistakes': ('Mistakes', 'Fel'), 'results.hints': ('Hints', 'Tips'), 'results.best': ('Best time', 'Bästa tid'), 'results.another': ('Another puzzle', 'Ett pussel till'),
 'results.base': ('Level', 'Nivå'), 'results.hearts': ('Hearts left ({n})', 'Hjärtan kvar ({n})'), 'results.flawless': ('Flawless', 'Felfritt'), 'results.time': ('Time bonus ({time})', 'Tidsbonus ({time})'),
 'results.multiplier': ('Difficulty multiplier', 'Svårighetsmultiplikator'), 'results.total': ('Level score', 'Poäng för nivån'), 'results.next': ('Next level', 'Nästa nivå'), 'results.finale': ('The finale', 'Finalen'),
 'results.fail.hearts': ('Out of hearts', 'Slut på hjärtan'), 'results.fail.time': ('Time is up', 'Tiden är ute'), 'results.fail.boss': ('The boss finished first', 'Bossen blev klar först'),
 'results.failSub': ('Every master was once a beginner. Try again!', 'Varje mästare var en gång nybörjare. Försök igen!'),
 'scores.title': ('Top 10', 'Topp 10'), 'scores.all': ('All', 'Alla'), 'scores.name': ('Name', 'Namn'), 'scores.score': ('Score', 'Poäng'), 'scores.level': ('Level', 'Nivå'), 'scores.date': ('Date', 'Datum'),
 'scores.empty': ('No scores yet. Be the first!', 'Inga poäng än. Bli först!'), 'scores.newEntry': ('Your run is over', 'Din omgång är slut'), 'scores.yourScore': ('You scored {score} points. Enter your name for the top 10:', 'Du fick {score} poäng. Skriv ditt namn till topp 10:'),
 'scores.submit': ('Submit', 'Skicka'), 'scores.badName': ('1-16 letters, digits, spaces, - _ .', '1-16 bokstäver, siffror, mellanslag, - _ .'), 'scores.rank': ('You are number {rank} on the list!', 'Du är nummer {rank} på listan!'), 'scores.savedLocal': ('Saved on this device.', 'Sparat på den här enheten.'),
 'settings.tab.general': ('General', 'Allmänt'), 'settings.tab.display': ('Display', 'Utseende'), 'settings.tab.sound': ('Sound', 'Ljud'), 'settings.tab.controls': ('Controls', 'Kontroller'), 'settings.tab.data': ('Data', 'Data'),
 'settings.language': ('Language', 'Språk'), 'settings.name': ('Player name', 'Spelarnamn'), 'settings.difficulty': ('Difficulty', 'Svårighetsgrad'),
 'settings.autoRemoveNotes': ('Remove notes automatically', 'Ta bort anteckningar automatiskt'), 'settings.characters': ('Show characters', 'Visa figurer'), 'settings.bubbles': ('Speech bubbles', 'Pratbubblor'),
 'settings.skipIntro': ('Skip films', 'Hoppa över filmer'), 'settings.demoSpeed': ('Demo speed', 'Demohastighet'),
 'settings.theme': ('Board theme', 'Brädtema'), 'settings.inkColor': ('Ink colour', 'Bläckfärg'), 'settings.accent': ('Highlight colour', 'Markeringsfärg'), 'settings.reset': ('Reset', 'Återställ'),
 'settings.scene': ('Free play scene', 'Miljö i fritt spel'), 'settings.highlightPeers': ('Highlight row, column and region', 'Markera rad, kolumn och område'), 'settings.highlightSame': ('Highlight equal digits', 'Markera lika siffror'),
 'settings.showConflicts': ('Show conflicts', 'Visa konflikter'), 'settings.showTimer': ('Show the clock', 'Visa klockan'), 'settings.quality': ('Graphics quality', 'Grafikkvalitet'),
 'settings.reducedMotion': ('Reduce motion', 'Mindre rörelse'), 'settings.fullscreen': ('Full screen', 'Helskärm'), 'settings.toggleFullscreen': ('Toggle', 'Växla'), 'settings.fps': ('Show frame rate', 'Visa bildfrekvens'),
 'settings.master': ('Master volume', 'Huvudvolym'), 'settings.music': ('Music', 'Musik'), 'settings.sfx': ('Sound effects', 'Ljudeffekter'), 'settings.mute': ('Mute', 'Ljud av'),
 'settings.muted': ('Sound off', 'Ljudet av'), 'settings.unmuted': ('Sound on', 'Ljudet på'),
 'settings.keyRemove': ('Remove this key', 'Ta bort tangenten'), 'settings.pressKey': ('Press a key…', 'Tryck en tangent…'), 'settings.resetKeys': ('Reset all keys', 'Återställ alla tangenter'),
 'settings.digitsNote': ('Digits are typed with 1-9 (and A-G on 12×12 and 16×16). Shift + digit writes a note. Click a key to remove it, + to add one.', 'Siffror skrivs med 1-9 (och A-G på 12×12 och 16×16). Skift + siffra skriver en anteckning. Klicka på en tangent för att ta bort den, + för att lägga till.'),
 'settings.gamepadNote': ('Gamepad: d-pad moves, A writes the current digit, B erases, X notes, Y hint, LB/RB change digit, LT undo, RT candidates, Start pauses.', 'Handkontroll: styrkorset flyttar, A skriver aktuell siffra, B suddar, X anteckningar, Y tips, LB/RB byter siffra, LT ångra, RT kandidater, Start pausar.'),
 'settings.dataText': ('Your settings and progress are stored in this browser.', 'Dina inställningar och framsteg sparas i den här webbläsaren.'),
 'settings.resetSettings': ('Reset settings', 'Återställ inställningar'), 'settings.resetProgress': ('Reset progress', 'Nollställ framsteg'),
 'settings.resetProgressConfirm': ('Really forget all campaign progress?', 'Vill du verkligen glömma alla kampanjframsteg?'), 'settings.done': ('Done.', 'Klart.'),
 'quality.auto': ('Auto', 'Auto'), 'quality.low': ('Low', 'Låg'), 'quality.medium': ('Medium', 'Medel'), 'quality.high': ('High', 'Hög'),
 'action.up': ('Move up', 'Flytta upp'), 'action.down': ('Move down', 'Flytta ned'), 'action.left': ('Move left', 'Flytta vänster'), 'action.right': ('Move right', 'Flytta höger'),
 'action.place': ('Write the current digit', 'Skriv aktuell siffra'), 'action.erase': ('Erase', 'Sudda'), 'action.notes': ('Notes on/off', 'Anteckningar av/på'), 'action.hint': ('Hint', 'Tips'),
 'action.undo': ('Undo', 'Ångra'), 'action.autoNotes': ('Pencil in candidates', 'Skriv in kandidater'), 'action.digitNext': ('Next digit', 'Nästa siffra'), 'action.digitPrev': ('Previous digit', 'Föregående siffra'),
 'action.pause': ('Pause / back', 'Paus / tillbaka'), 'action.mute': ('Sound on/off', 'Ljud av/på'), 'action.fullscreen': ('Full screen', 'Helskärm'), 'action.help': ('Help', 'Hjälp'),
 'help.play': ('How to play', 'Så spelar du'), 'help.rules': ('Sudoku rules', 'Sudokuregler'), 'help.variants': ('Variants', 'Varianter'), 'help.rulesets': ('Rule sets', 'Regeluppsättningar'),
 'help.campaign': ('Campaign and scoring', 'Kampanj och poäng'), 'help.controls': ('Controls', 'Kontroller'), 'help.tips': ('Solving tips', 'Lösningstips'), 'help.about': ('About', 'Om spelet'),
})

add({
 'help.text.play': (
  "Pick a cell, then a digit. Tap or click a cell to select it and press a digit on the pad (or type it). To write small **notes** (candidates) instead, turn on Notes or hold Shift while typing.\n\n"
  "You can also work digit-first: with no cell selected, tap a digit on the pad to arm it, then tap every cell where it belongs.\n\n"
  "- **Erase** removes a digit or the notes of a cell.\n- **Undo** takes back your last change.\n- **Hint** shows the easiest next step and explains it.\n- **Candidates** pencils in every possible digit; press it again to clear them.\n\n"
  "When a row, column, region or cage is complete it glows gold. Solve the whole grid to win.",
  "Välj en ruta och sedan en siffra. Tryck eller klicka på en ruta för att välja den och tryck på en siffra på knappsatsen (eller skriv den). Vill du skriva små **anteckningar** (kandidater) i stället, slå på Anteckningar eller håll Skift när du skriver.\n\n"
  "Du kan också börja med siffran: utan vald ruta, tryck på en siffra för att välja den och tryck sedan på alla rutor där den hör hemma.\n\n"
  "- **Sudda** tar bort en siffra eller rutans anteckningar.\n- **Ångra** tar tillbaka din senaste ändring.\n- **Tips** visar det enklaste nästa steget och förklarar det.\n- **Kandidater** skriver in alla möjliga siffror; tryck igen för att rensa dem.\n\n"
  "När en rad, kolumn, ett område eller en bur är klar lyser den guld. Lös hela rutnätet för att vinna."),
 'help.text.rules': (
  "Sudoku is a logic puzzle: no arithmetic and no guessing needed. The grid is divided into rows, columns and bold regions (boxes).\n\n"
  "**The rule:** fill every empty cell so that each row, each column and each region contains every digit exactly once. On a 9×9 grid the digits are 1 to 9; smaller and larger grids use 1 to their size (letters A-G stand for 10-16).\n\n"
  "Every puzzle in SuperSudoku has exactly one solution, and it can always be found by logic. Harder puzzles give fewer digits and need cleverer techniques.",
  "Sudoku är ett logikpussel: ingen räkning och ingen gissning behövs. Rutnätet är indelat i rader, kolumner och fetmarkerade områden (rutor).\n\n"
  "**Regeln:** fyll varje tom ruta så att varje rad, varje kolumn och varje område innehåller varje siffra exakt en gång. På ett 9×9-rutnät är siffrorna 1 till 9; mindre och större rutnät använder 1 upp till sin storlek (bokstäverna A-G betyder 10-16).\n\n"
  "Varje pussel i SuperSudoku har exakt en lösning, och den går alltid att hitta med logik. Svårare pussel ger färre siffror och kräver smartare tekniker."),
 'help.text.rulesets': (
  "Choose a rule set in free play:\n\n"
  "- **Standard:** a wrong digit is shown in red and costs a heart. Lose all hearts and the puzzle is lost.\n- **Paper:** like solving with a pen on paper. Nothing is checked until the grid is full; then the wrong cells flash.\n- **Zen:** no hearts and no clock. Relax and solve.\n- **Time attack:** standard rules against a countdown based on the puzzle's size and difficulty.\n\n"
  "The six difficulties, from **Super easy** to **Insane**, change how many digits are given and which techniques you need. Super easy and Easy need only singles; Insane puzzles are nearly minimal and may need advanced logic.",
  "Välj regeluppsättning i fritt spel:\n\n"
  "- **Standard:** en felaktig siffra visas i rött och kostar ett hjärta. Förlorar du alla hjärtan är pusslet förlorat.\n- **Papper:** som att lösa med penna på papper. Inget kontrolleras förrän rutnätet är fullt; då blinkar de felaktiga rutorna.\n- **Zen:** inga hjärtan och ingen klocka. Slappna av och lös.\n- **Mot klockan:** standardregler mot en nedräkning som beror på pusslets storlek och svårighet.\n\n"
  "De sex svårighetsgraderna, från **Superlätt** till **Galen**, ändrar hur många siffror som är givna och vilka tekniker som behövs. Superlätt och Lätt kräver bara singlar; galna pussel är nästan minimala och kan kräva avancerad logik."),
 'help.text.campaign': (
  "The campaign is a year in Japan: forty levels in four seasons, from the cherry blossoms of the garden to lanterns in the snow. Each scene has a host who cheers you on, and every tenth level is a boss: Akaoni the ogre, the Grand Kappa, the Tengu Master and, at level 40, the dragon Ryujin.\n\n"
  "**Boss levels are races.** The boss solves the same puzzle; finish before its bar is full. Every completed row, column or region wounds the boss, every mistake speeds it up, and it throws blots of ink at your grid.\n\n"
  "**Score per level:** 100 + 20 × level (doubled for bosses), plus 25 per heart left, 100 for a flawless solve and up to 200 for speed, all multiplied by the difficulty (×0.5 Super easy, ×0.75 Easy, ×1 Normal, ×1.5 Hard, ×2 Super hard, ×3 Insane). Each hint costs 20 points.\n\n"
  "A run continues until you end it or beat level 40; then your total goes to the top 10. Losing a level does not end the run: try again as often as you like.",
  "Kampanjen är ett år i Japan: fyrtio nivåer under fyra årstider, från trädgårdens körsbärsblommor till lyktor i snön. Varje miljö har en värd som hejar på dig, och var tionde nivå är en boss: jätten Akaoni, Store Kappan, Tengumästaren och, på nivå 40, draken Ryujin.\n\n"
  "**Bossnivåer är kapplöpningar.** Bossen löser samma pussel; bli klar innan dess stapel är full. Varje färdig rad, kolumn eller område skadar bossen, varje fel gör den snabbare, och den kastar bläckplumpar på ditt rutnät.\n\n"
  "**Poäng per nivå:** 100 + 20 × nivån (dubbelt för bossar), plus 25 per hjärta kvar, 100 för en felfri lösning och upp till 200 för snabbhet, allt gånger svårighetsgraden (×0,5 Superlätt, ×0,75 Lätt, ×1 Normal, ×1,5 Svår, ×2 Supersvår, ×3 Galen). Varje tips kostar 20 poäng.\n\n"
  "En omgång fortsätter tills du avslutar den eller klarar nivå 40; då hamnar din summa på topp 10. Att förlora en nivå avslutar inte omgången: försök igen så ofta du vill."),
 'help.text.controls': (
  "Mouse and touch: tap a cell, then a digit on the pad. Keyboard: the arrow keys move, 1-9 (A-G) write, Shift + digit writes a note. All keys below can be changed in Settings → Controls.",
  "Mus och pekskärm: tryck på en ruta och sedan på en siffra. Tangentbord: piltangenterna flyttar, 1-9 (A-G) skriver, Skift + siffra skriver en anteckning. Alla tangenter nedan kan ändras i Inställningar → Kontroller."),
 'help.text.gamepad': (
  "**Gamepad:** d-pad or stick moves, A writes the current digit, B erases, X toggles notes, Y gives a hint, LB and RB choose the digit, LT undoes, RT pencils in candidates and Start pauses. Inside the arcade launcher, hold Esc (or Select + Start) to leave.",
  "**Handkontroll:** styrkorset eller spaken flyttar, A skriver aktuell siffra, B suddar, X växlar anteckningar, Y ger ett tips, LB och RB väljer siffra, LT ångrar, RT skriver in kandidater och Start pausar. I arkadstartaren håller du in Esc (eller Select + Start) för att lämna."),
 'help.text.tips': (
  "- **Singles first.** Look for a cell where only one digit fits (a naked single), or a digit that fits only one place in a row, column or region (a hidden single).\n"
  "- **Locked candidates.** If a digit's only places in a region all lie in one row, it cannot be anywhere else in that row.\n"
  "- **Pairs.** Two cells in a unit that can only hold the same two digits claim them; remove those digits from the rest of the unit.\n"
  "- **Killer cages.** A two-cell cage of 3 must be 1 and 2; a cage of 17 must be 8 and 9. The sum of a whole row, column or box is always 45 on 9×9.\n"
  "- **Even-odd.** Even cells take 2, 4, 6 or 8; odd cells 1, 3, 5, 7 or 9.\n"
  "- **Anti-knight and anti-king.** Use the extra rule to remove candidates from the cells around a placed digit.\n"
  "- Use **Candidates** to pencil in everything, then remove notes as you go.",
  "- **Singlar först.** Leta efter en ruta där bara en siffra passar (naken singel), eller en siffra som bara passar på ett ställe i en rad, kolumn eller ett område (dold singel).\n"
  "- **Låsta kandidater.** Om en siffras enda platser i ett område ligger i samma rad kan den inte stå någon annanstans i den raden.\n"
  "- **Par.** Två rutor i en enhet som bara kan ha samma två siffror gör anspråk på dem; ta bort de siffrorna från resten av enheten.\n"
  "- **Killer-burar.** En bur med två rutor och summan 3 måste vara 1 och 2; summan 17 måste vara 8 och 9. Summan av en hel rad, kolumn eller ruta är alltid 45 på 9×9.\n"
  "- **Jämn-udda.** Jämna rutor tar 2, 4, 6 eller 8; udda rutor 1, 3, 5, 7 eller 9.\n"
  "- **Antispringare och antikung.** Använd extraregeln för att stryka kandidater runt en placerad siffra.\n"
  "- Använd **Kandidater** för att skriva in allt och ta sedan bort anteckningar efter hand."),
 'help.text.about': (
  "SuperSudoku is free software under the GNU GPL 3.0. The server is written in Go and generates every puzzle itself, with exactly one solution and a difficulty graded by the techniques a person needs. All pictures, characters, films, music and sound are drawn and synthesised live in your browser.\n\n"
  "Fonts: Fredoka and Patrick Hand (SIL Open Font License).",
  "SuperSudoku är fri programvara under GNU GPL 3.0. Servern är skriven i Go och skapar varje pussel själv, med exakt en lösning och en svårighetsgrad som bestäms av de tekniker en människa behöver. Alla bilder, figurer, filmer, all musik och allt ljud ritas och syntetiseras direkt i din webbläsare.\n\n"
  "Typsnitt: Fredoka och Patrick Hand (SIL Open Font License)."),
})

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'i18n')
for i, lang in enumerate(['en', 'sv']):
    with open(os.path.join(root, lang + '.json'), 'w', encoding='utf-8') as f:
        json.dump({k: v[i] for k, v in sorted(S.items())}, f, ensure_ascii=False, indent=1)
        f.write('\n')
print(len(S), 'keys')
