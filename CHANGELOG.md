# Änderungen

## 0.6.0 – 2026-12-30
<!-- zusammenfassung -->

Sprung der mittleren Stelle: Diese Version fasst alles seit 0.5.0 zusammen (0.5.1 bis 0.5.14). Die Einzelheiten stehen in den Abschnitten darunter.

**Bild verbessern (neu, Video)**
- Eine eigene Karte auf der Konvertieren-Seite: schwarze Ränder entfernen, Zeilensprung/Telecine beheben, Rauschen mindern, Verläufe glätten, HDR → SDR und ein x265-Feintuning für Realfilm oder Anime. Das Programm untersucht jede Datei und ändert nur, was nötig ist. Zu jeder Zeile gibt es eine Erklärung mit Beispielbild, eine Vorschau an deiner Datei und den Probeclip.

**Quick Sync als Hauptweg**
- Ränder, Zeilensprung und leichtes/mittleres Entrauschen laufen mit Quick Sync (`vpp_qsv`) in der Grafikeinheit; die Hardware-Erkennung bestätigt jeden Filter mit dem echten Treiber. Dazu das **Quick-Sync-Qualitätspaket** (mehr B-Bilder, Vorausschau und mehr), im Probeclip „mit/ohne“ vergleichbar.

**Alles transparent**
- Vor dem Start zeigt die Zeile **„Ablauf“**, was auf der CPU und was in der Hardware läuft, mit Grund; die Startleiste nennt CPU-Schritte. Am Auftrag und im Verlauf stehen jeder **Rückfall** (mit ffmpeg-Meldung) und der tatsächliche Ablauf.

**Weitere Neuerungen seit 0.5.0**
- **Musik als Album:** ein Auftrag mit Gesamtbalken und einem Verlaufseintrag für alle Lieder eines Starts.
- **Verlustfrei prüfen** (Audio) mit Spektrogrammen, **Encoder-Schnelltest**, **Gewonnener Platz je Monat**, **Ordner prüfen** komplett neu gestaltet.
- **Name & Ziel** einfacher: eine Frage mit drei Wegen (neben dem Original, anderer Ordner, Original ersetzen); „Zieldatei überschreiben“ entfällt.
- Sicherheit, Stabilität und innere Aufräumarbeiten (0.5.1 bis 0.5.9).
- README mit neuen Bildern (Startseite, Konvertieren, Bild verbessern, Verlauf, Handy); `tools/make-screenshots.js` erzeugt sie neu.

**Nicht geprüft (nur auf deinen Geräten möglich):** Quick Sync und die `vpp_qsv`-Filter auf echter Hardware, Safari/iOS-Web-App, Windows-App, echtes Filmmaterial (Rauschen, HDR, Zeilensprung).

## 0.5.14 – 2026-12-29

**Geändert: „Name & Ziel“ ist eine Frage statt drei**
- Statt „Speichern“, „Original“ und „Wenn die Datei schon da ist“ gibt es **eine Wahl mit drei Wegen**: **Neben dem Original** (Original bleibt; ist der Name vergeben, wird „(2)“ angehängt), **In einem anderen Ordner** (Original bleibt; hier Zielordner und Struktur) und **Original ersetzen** (nach bestandener Prüfung; keine Ordnerwahl, kein Namenszusatz, deutliche Warnung). Gilt für Video und Ton.
- „Weitere Optionen“ entfällt. Übrig bleibt das Häkchen **„Schon umgewandelte überspringen“**. **„Zieldatei überschreiben“ ist in der Oberfläche nicht mehr wählbar.**
- **Alte Voreinstellungen** und gespeicherte Werte werden weiter richtig gelesen: „eigener Ordner“ mit „Original löschen“ ergibt nur noch „anderer Ordner“ (das Original bleibt), „überschreiben“ wird zu „nummerieren“. In beiden Fällen steht ein Hinweis in der Karte.
- Neuer Info-Text (i) erklärt die drei Wege; Zusammenfassung und Start-Warnungen angepasst.

**Tests**
- Neu: `tools/ui-check-dest.js` (alle fünf Ansichten, Video und Ton: Wege, Ordner, Ersetzen, Überspringen, alter Stand, gesendeter Auftrag). Angepasst: convert, tracks, forced, verify, ui-check.
- **Nicht geprüft:** Safari/iOS-Web-App, Windows-App.

## 0.5.13 – 2026-12-27

**Neu: Quick Sync als Hauptweg für „Bild verbessern“**
- **Filter in der Grafikeinheit:** Mit Quick Sync und „Grafikkarte auch zum Lesen nutzen“ laufen **Schwarze Ränder entfernen**, **Zeilensprung beheben** (Quick-Sync-Entzeilen, „advanced“) und **leichtes/mittleres Rauschen mindern** über `vpp_qsv` in der GPU-Kette. Das Bild bleibt auf der GPU, das Tempo bleibt nah an Quick Sync ohne Filter. Nur Telecine-Rückrechnung, Verläufe glätten, starkes Entrauschen und HDR → SDR brauchen weiter die CPU. Braucht auch nur ein Schritt die CPU, rechnen alle Filter dort (das Bild muss dafür zurückgeholt werden).
- **Bestätigt, nicht geraten:** Beim Erkennen der Hardware probiert das Programm jeden Quick-Sync-Filter und jede Option des Qualitätspakets einzeln mit dem echten Treiber aus (Diagnose unter Einstellungen → Hardware). Angeboten und benutzt wird nur, was lief; sonst übernimmt die CPU, mit Grund.
- **Quick-Sync-Qualitätspaket** (Karte „Bild verbessern“, bei Quick Sync mit H.264/H.265 statt des x265-Feintunings): mehr B-Bilder und Referenzbilder, adaptive Bildtypen, erweiterte Bitratenregelung und Vorausschau; bei „Langsam“ das Preset `veryslow`. Ehrlich beschrieben: nicht die Wirkung der x265-Werte. Der **Probeclip** vergleicht „mit/ohne Qualitätspaket“ an deiner Datei; „Diese nehmen“ übernimmt es. Speicherbar in Voreinstellungen.

**Neu: alles bleibt transparent**
- **Vorab:** Die neue Zeile **„Ablauf“** in der Video-Karte zeigt vor dem Start, was wo läuft (Lesen, Ränder, Zeilensprung, Rauschen, Verkleinern, Schreiben: Quick Sync oder CPU). Läuft trotz Hardware-Encoder ein Schritt auf der CPU, steht er gelb dabei **mit Grund**, und die Startleiste nennt ihn („Teile laufen auf der CPU: …“). Der Plan kommt vom Server (`/api/plan`) und ist derselbe, den der Auftrag später benutzt. Erklärung (i) dazu.
- **Am Auftrag und im Verlauf:** Jeder **Rückfall** steht mit Grund da (z. B. „Quick Sync lesen und filtern ging bei dieser Datei nicht → weiter mit: Bilder zurück in den Arbeitsspeicher, Filter auf der CPU (ffmpeg: …)“), im Verlauf als Chip „↩ Rückfall“ und im aufgeklappten Eintrag. Dazu der **Ablauf mit den CPU-Schritten und ihrem Grund** und die Entscheidungen der Bildoptionen („Schwarze Ränder entfernt: …“). Die Verlaufssuche findet auch den Rückfalltext.

**Geändert**
- Der erste Versuch mit Bildfiltern ist bei Quick Sync wieder die ganze GPU-Kette (vorher gleich Bilder zurückholen). Ist ein Versuch identisch mit dem vorigen (z. B. weil ein Filter die CPU braucht), läuft er nicht doppelt.
- Die Filterliste von ffmpeg wird beim Start bis zu dreimal abgefragt; ist sie nicht lesbar, sperrt der Server keine Option (ffmpeg meldet dann selbst, was fehlt).

**Tests**
- Go: Plan und Kette für Quick Sync (alles in der GPU, gemischt → CPU, nicht bestätigt, Telecine, Paket, Vorab-Plan), Erkennung mit Test-ffmpeg (Filter und Optionen einzeln, Paket zusammen), Aufträge mit Rückfall (Filter abgelehnt, identischer Versuch), `/api/plan`, Verlaufseintrag.
- UI: `tools/ui-check-where.js` in allen fünf Ansichten (Quick Sync im Browser nachgestellt, da die Sandbox keine Intel-Grafik hat).
- **Nicht geprüft (nur dein Server kann das):** Quick Sync und die `vpp_qsv`-Filter auf echter Hardware (i9-9900, UHD 630), ob dein Treiber die Optionen des Pakets annimmt, die Stärke der GPU-Filter (leicht = 20, mittel = 45) und der Qualitätsgewinn des Pakets.

## 0.5.12 – 2026-12-26

**Neu: „Bild verbessern“ (Video, Konvertieren-Seite)**
- Neue Karte mit allem, was das Bild vor oder beim Kodieren besser macht. **Alles ist standardmäßig aus.** Die Ansicht „Einfach“ zeigt sechs Zeilen mit je einer Erklärung (i), „Profi“ zusätzlich die einzelnen x265-Werte (Wahl je Gerät).
- **Datei untersuchen:** beim Öffnen der Karte misst der Server die erste Datei (kurze ffmpeg-Läufe an mehreren Stellen) und sagt, was sich lohnt: schwarze Ränder („spart 28 %“), Zeilensprung oder Telecine, HDR. Die Funde stehen als Empfehlung an der passenden Zeile.
- **Schwarze Ränder entfernen** (`cropdetect`): geschnitten wird nur, was an allen Stellen schwarz ist; jede Datei eines Stapels wird einzeln gemessen. Sehr dunkle Filme werden nicht zerschnitten.
- **Zeilensprung beheben:** erkennt mit `idet` Zeilensprung (→ `bwdif`), Telecine (→ `fieldmatch` + `decimate`, 23,976 Bilder/s) oder Vollbilder (nichts). Sagt die Datei „progressiv“, muss die Messung fast sicher sein, sonst bleibt alles unverändert.
- **Rauschen mindern:** leicht / mittel (`hqdn3d`), stark (`nlmeans`, langsam). **Verläufe glätten** (`deband`, in 10 Bit). **HDR in SDR umrechnen** (`zscale` + `tonemap`, Ausgabe BT.709); bei Dateien ohne HDR wird die Option mit Hinweis ausgelassen.
- **x265-Feintuning „Realfilm“ und „Anime“** (nur H.265 auf der CPU) nach den erprobten Werten aus den Encoding-Notizen: 10 Bit, SAO aus, Deblocking, AQ-Modus 3, `qg-size 16`, `weightb`, `rc-lookahead 80`, `ipratio`/`pbratio`, Chroma-Offsets, `fades`, `repeat-headers`; Anime mit Tuning „animation“. Bei schnelleren Stufen als „Langsam“ gibt es einen Hinweis und `psy-rd` wird auf 1 begrenzt. Hardware-Encoder kennen diese Werte nicht: dort wird das Feintuning mit Hinweis ausgelassen.
- **Profi:** `psy-rd`, `psy-rdoq`, AQ-Stärke, Deblocking und eine freie Liste weiterer x265-Parameter; die Zeile, die an x265 geht, wird angezeigt. Die freie Liste lässt nur bekannte, ungefährliche Namen zu (keine Dateipfade, keine Thread-Einstellungen).
- **Vorschau mit deiner Datei:** Vorher/Nachher an einer wählbaren Stelle mit denselben Filtern und derselben Reihenfolge wie bei der Umwandlung (optional vergrößert, damit Rauschen, Stufen und Kämme sichtbar werden).
- **Erklärungen mit Beispielbildern** zu jeder Option (nachgestellte Bilder, erzeugt mit `tools/make-examples.py`, ehrlich als Beispiel gekennzeichnet).
- **Probeclip** nimmt die Bildoptionen mit und schlägt beim H.265-CPU-Encoder „mit/ohne Feintuning“ zum Vergleichen vor; „Diese nehmen“ übernimmt auch die Bildoptionen. Bei Zuschnitt wird die Quelle für SSIM/PSNR gleich zugeschnitten.
- **10-Bit-Vorschlag** bei H.265 auf der CPU (Hinweis mit „10 Bit nehmen“, kein Zwang). **CRF-Faustregeln** (18–22, ein Punkt ≈ 10–15 %) in der Erklärung der Qualität.
- Optionen, deren Filter das ffmpeg nicht kann, werden gesperrt angezeigt; der Server lehnt sie mit klarer Meldung ab. Mit Hardware-Decoding laufen die Filter über „Bilder zurück in den Arbeitsspeicher“ (die reine GPU-Kette entfällt dann).
- Voreinstellungen speichern die neuen Felder; ältere Voreinstellungen schalten sie aus. Am Auftrag steht, was entschieden wurde („Schwarze Ränder entfernt: 1920×800 statt 1920×1080“).
- Server: neues Paket `internal/prefilter`, Endpunkte `/api/prefilter` und `/api/prefilter/preview`, `/api/info` meldet `enhance` (was dieses ffmpeg kann) und die x265-Bündel.

**Tests**
- Go-Tests mit echtem ffmpeg für jede Option (Ränder, Zeilensprung, Telecine, HDR, Rauschen, Verläufe, Feintuning), für die Prüfliste der x265-Werte, die Auftragsläufe und die API; `tools/ui-check-enhance.js` in allen fünf Ansichten.

## 0.5.11 – 2026-12-02

**Neu: „Verlustfrei prüfen“ (Audio) mit Spektrogrammen**
- In der Audio-Ansicht gibt es die Karte „Verlustfrei prüfen“. Auf Knopfdruck (nie von selbst) prüft der Server die gewählten FLAC-/WAV-/AIFF-/APE-/WV-Dateien, ohne etwas zu verändern. Je Datei eine Ampel mit Begründung: in Ordnung, auffällig, vermutlich nicht verlustfrei, nicht verlustfrei, beschädigt
- **Sicher erkannt:** eine umbenannte MP3/AAC-Datei (Endung `.flac`, innen verlustbehaftet), beschädigte oder abgeschnittene Dateien (der Ton wird dekodiert und mit der MD5-Prüfsumme im FLAC-Kopf verglichen, dazu die Zahl der Samples) und **hochgeschraubte Bittiefe** („24 Bit“, aber nur 16 Bit Inhalt)
- **Geschätzt aus dem Spektrum (nur ein Hinweis, kein Beweis):** scharfer Abbruch bei 15 bis 20 kHz (typischer Tiefpass von MP3/AAC, mit Schätzung der Bitrate) und eine nur hochgerechnete Abtastrate (z. B. 96 kHz, aber nichts über 22 kHz)
- **Fenster mit Spektrogramm:** Frequenz über Zeit mit Farbskala, einer Linie am Abbruch, einer schraffierten Fläche „Hier müsste noch Signal sein“ und der Obergrenze der Datei; dazu das mittlere Spektrum mit den typischen Grenzen von MP3 (128, 192, 320 kbit/s) und dem Abfall in dB, eine Leiste für die Bittiefe (Container und wirklich genutzt) und eine Erklärung in Worten, warum die Datei auffällt. Dateien, die nicht verlustfrei sind, lassen sich aus der Liste nehmen; der Hinweis „Umwandeln verschlechtert sie weiter“ steht dabei
- Die Grenzen stehen ehrlich im Text: alte Band- und Schallplattenaufnahmen, Hörbücher und manche Klassik-Masters können fälschlich auffallen, ein MP3 mit 320 kbit/s ist kaum zu erkennen
- Server: neues Paket `internal/lossless` (FLAC-Kopf, Dekodieren über ffmpeg, MD5, FFT, Abbruch-Erkennung) und die Endpunkte `/api/lossless/start|{id}|{id}/{n}|{id}/cancel` (Lauf im Hintergrund, zwei Dateien gleichzeitig, abbrechbar)

**Tests**
- Go-Tests mit erzeugten Dateien (echtes FLAC, MP3 mit 128/192 kbit/s als FLAC, umbenannte MP3, 96 kHz hochgerechnet, 24 Bit mit 16 Bit Inhalt, beschädigt, abgeschnitten, WAV) und Prüfungen der Erkennung an künstlichen Spektren; neue Oberflächenprüfung `ui-check-lossless.js` in allen fünf Ansichten; die Testmedien enthalten den Ordner `Lossless/`

## 0.5.10 – 2026-11-27

**Neu: Musik als Album (ein Auftrag für alle Lieder eines Starts)**
- Alle Lieder, die du mit einem Klick auf „Start“ einreihst, sind jetzt ein Auftrag: in der Warteschlange **eine Karte „12 Lieder“** mit einem Gesamtbalken und der Zeile „Lied 5 von 12: Name“, auf der Startseite „Lied 5 von 12“ mit dem Gesamtbalken. „Alles abbrechen“, „Anhalten/Freigeben“ und „Zuerst/nach vorn/nach hinten“ gelten für das ganze Album; ein einzelnes Lied bleibt eine eigene Karte
- Im **Verlauf ein Eintrag je Album** („12 Lieder · fertig · 58 MB → 31 MB · 1:12“), aufgeklappt mit den einzelnen Liedern und ihrem Ergebnis; bei Fehlern „11 von 12 fertig, 1 Fehler“. Solange das Album läuft, steht dort „läuft: 6 von 12 fertig“. Der CSV-Export bleibt je Lied
- **Regen nur noch dort, wo er passt:** Lieder regnen nicht mehr einzeln; ein Album bekommt den Regen-Balken am Gesamtbalken und einen einzigen Schauer, wenn es fertig ist. Einzelne Lieder haben einen dünnen Balken. Video bleibt wie bisher
- Server: Alle Lieder eines Starts tragen eine gemeinsame Kennung (`batch`; sie vergibt nur der Server, auch nach einem Neustart über `queue.json` bleibt das Album zusammen), dazu die Aktionen `/api/batches/{id}/cancel|hold|move`

**Neu: Encoder-Schnelltest (Einstellungen → Hardware)**
- Ein Knopf kodiert ein kurzes synthetisches Testbild (10 Sekunden, 1080p, nichts von deinen Dateien) nacheinander mit jedem erkannten, funktionierenden Encoder und Codec (H.264, H.265, AV1) in der Stufe „Gut“ und zeigt Geschwindigkeit (× Echtzeit, fps), Größe und Bitrate. Dazu die Empfehlung „Bei dir ist … am schnellsten“ mit „Als bevorzugt übernehmen“; gibt es nur einen nutzbaren Encoder, steht das als Hinweis da
- Läuft nie neben Aufträgen (er startet nicht, solange einer läuft, und meldet „Zahlen unsicher“, wenn währenddessen einer anläuft), ist abbrechbar, und das Ergebnis merkt sich der Server für die erkannte Hardware (`bench.json`). Die GPU-Wege sind nur auf echter Hardware prüfbar

**Neu: Gewonnener Platz je Monat**
- Auf der Startseite zeigt die Karte „Gewonnener Platz“ unter den Gesamtzahlen eine Säulengrafik der letzten zwölf Monate, getrennt für Video und Audio, umschaltbar zwischen Platz, Dateien und Dauer; ein Tipp auf eine Säule nennt die genauen Zahlen. „Zurücksetzen“ leert auch die Monate der Art
- Der Server führt die Monatssummen (`stats.json`). Beim ersten Start nach dem Update werden sie einmal aus dem Verlauf vorbefüllt (höchstens die letzten 100 Aufträge je Art), die ersten Monate können daher unvollständig sein; das steht dann dabei

**Tests**
- Neue Prüfungen `ui-check-album.js`, `ui-check-bench.js`, `ui-check-stats.js` (alle fünf Ansichten), neue Node-Tests (`test-statschart.js`) und Go-Tests (Alben, Schnelltest, Monatssummen); `test-library.js` läuft jetzt auch in der CI
- Die Testmedien enthalten ein Album mit sechs Liedern

## 0.5.9 – 2026-11-23

**Neu: „Ordner prüfen“ komplett neu gestaltet**
- Oben eine ruhige Kopfzeile mit **Suche**, **Filter** (mit der Zahl gesetzter Filter) und **Sortierung** samt Richtung (auf-/absteigend; die Wahl wird je Gerät gemerkt). Die Filter öffnen sich in einem Fenster, am Handy als Blatt von unten; gesetzte Filter stehen als entfernbare Kärtchen unter der Kopfzeile
- Neue Filter: **Auflösung** (SD, 720p, 1080p, 4K), **Video-Codec**, **Ton** (DTS, DTS-HD, TrueHD, E-AC-3, AC-3, AAC), **Quelle** (Remux, Bluray, WEB, HDTV, DVD, aus dem Dateinamen) und **Mindest-Ersparnis** (in GB oder in Prozent der Größe). Zwischen den Gruppen gilt „und“, innerhalb einer Gruppe „oder“; an jedem Kärtchen steht, wie viele Ordner übrig bleiben
- Neue Sortierungen: nach Ersparnis, Ersparnis in Prozent, Dateizahl, Auflösung und Änderungsdatum (dazu Ordnerbaum, Größe, Bitrate, Name)
- Die Zeile über der Liste nennt die Summe der **gefilterten** Ordner („12 Ordner von 31 · ≈ 85 GB sparen“) und bietet „Alle gezeigten auswählen“, „Auch Ordner ohne Hinweise zeigen“ und „Filter zurücksetzen“
- **Serien-Übersicht mit Fokus:** „Staffeln ansehen“ bei einer ganzen Serie zeigt nur noch diese Serie, eine Zeile je Staffel mit Dateizahl, Quelle, Auflösung, Codec, Ton, Größe und Ersparnis (zum Beispiel Staffel 1: WEB-DL · 720p · H.264 · AAC, Staffel 2: Bluray · 1080p · H.264 · DTS). Gemischte Staffeln zeigen die Aufschlüsselung („8× 1080p · 2× 720p“). Einzelne Staffeln lassen sich direkt übernehmen. Am Handy stehen die Staffeln als Karten untereinander
- Server: Der Scan liefert je Ordner Auflösung, Ton, Quelle und Änderungsdatum mit. Die Quelle wird aus dem Dateinamen gelesen (`WEBDL`, `WEBRip`, `Bluray`, `Remux`, `HDTV`, `DVD`). Der Zwischenspeicher des Scans hat eine neue Version: Beim ersten Durchlauf nach dem Update werden die Dateien einmal neu gelesen

**Tests**
- Neue Go-Tests (Quelle aus dem Dateinamen, Höhenklassen, Zähler in Sammelzeilen), neue Node-Tests (Filter, Zähler, Sortierung, Profil, Staffeln) und eine neu geschriebene `ui-check-library.js` für alle fünf Ansichten

## 0.5.8 – 2026-11-23

**Geändert**
- Namensliste („N Dateien bekommen einen neuen Namen“ in „Name & Ziel“) und Vorschau auf der Seite „Umbenennen“: Der alte Name steht oben, der neue darunter; lange Namen brechen um und werden nie mehr abgeschnitten. So lassen sich auch Teile hinten im Namen (`[Bluray-1080p][DTS 5.1][x265]`) ersetzen
- „Name & Ziel“ stellt nur noch zwei Fragen: **Speichern** (Neben der Quelle / Eigener Ordner) und **Original** (Behalten (beide Dateien) / Ersetzen (nach bestandener Prüfung)). „Wenn die Zieldatei schon da ist“ (Beide behalten / Überspringen / Zieldatei überschreiben) steht unter **Weitere Optionen**, eingeklappt, und klappt von selbst auf, wenn etwas anderes als „Beide behalten“ gewählt ist. Die Zeile der Karte nennt weiter, was mit dem Original passiert
- „Original: Ersetzen“ meint immer, dass die neue Datei den Platz des Originals einnimmt: bei gleichem Namen wird die Datei nach bestandener Prüfung getauscht (0.5.6), bei anderem Namen wird das Original nach bestandener Prüfung gelöscht. „Zieldatei überschreiben“ betrifft nur noch eine schon vorhandene Zieldatei und lässt das Original in Ruhe (vorher ersetzte es bei gleichem Namen auch die Quelle)
- Info-Texte und README angepasst

**Tests**
- Neue Prüfung `ui-check-longnames.js` (Name & Ziel und Umbenennen mit einem sehr langen Dateinamen, alle fünf Ansichten, nichts abgeschnitten); die Testmedien enthalten dafür eine Datei mit langem Namen
- `ui-check-verify.js`, `-tracks.js` und `-convert.js` an die neue Aufteilung angepasst (zwei sichtbare Fragen, „Weitere Optionen“); Go-Test für „Original: Ersetzen“ und „Zieldatei überschreiben“ getrennt

## 0.5.7 – 2026-11-18

**Geändert**
- „Original danach löschen“ wandert aus der Karte „Prüfen“ nach „Name & Ziel“ und heißt dort „Quelldatei danach: Behalten / Nach bestandener Prüfung löschen“. Die Zeile von „Name & Ziel“ nennt immer, was mit dem Original passiert („Original bleibt“ oder „Original wird gelöscht“); die Karte klappt von selbst auf, wenn Löschen gewählt ist. „Prüfen“ enthält nur noch die Prüfungen
- „Überschreiben“ heißt „Zieldatei überschreiben“; der Hinweis sagt, dass die Quelle dabei erhalten bleibt, außer das Ergebnis heißt genauso (dann siehe 0.5.6)
- Info-Texte entsprechend angepasst

**CI**
- Die ffmpeg-Installation hält langsame Ubuntu-Spiegel aus (mit PR #54 schon auf `dev`): ohne Empfehlungs-Pakete, 300 statt 150 Sekunden je Versuch (apt setzt unfertige Downloads fort), größere Zeitlimits. Anlass: Zwei Läufe scheiterten, weil der Download auf dem Runner in allen Versuchen zu langsam war

**Tests**
- `ui-check-verify.js` prüft die neue Wahl in allen fünf Ansichten (Vorauswahl „Behalten“, Zusammenfassung, Warnhinweis) und dass „Prüfen“ nur noch zwei Auswahlen hat

## 0.5.6 – 2026-11-18

**Behoben**
- „Überschreiben“ und „Original danach löschen“ ersetzten die Quelle nicht, wenn das Ergebnis denselben Namen hatte (Standard bei „Neben der Quelle“ ohne Namensänderung): Das Programm hängte „(konvertiert)“ an, und danach lagen beide Dateien im Ordner, obwohl die Oberfläche das Ersetzen versprach. Jetzt entsteht das Ergebnis als `.part` neben der Quelle, wird geprüft und ersetzt die Quelle erst dann in einem Schritt. Fällt eine Prüfung durch (zum Beispiel Ergebnis größer als die Quelle), bleibt das Original unverändert und das Ergebnis steht als „… (konvertiert)“ daneben, mit Warnung im Verlauf
- Mit „Beide behalten“ und ohne Löschen ändert sich nichts: Das Ergebnis heißt weiter „… (konvertiert)“

**Geändert**
- Die Hinweise zu „Überschreiben“ (Name & Ziel, Info-Fenster, README) erklären das Ersetzen der Quelle

**Tests**
- Neue Tests: Ersetzen mit „Überschreiben“ und mit „Original danach löschen“ (nur noch eine Datei), „Beide behalten“ (zwei Dateien), und der Fall mit durchgefallener Prüfung (Original unverändert, Ergebnis daneben)

## 0.5.5 – 2026-11-16

**Behoben**
- Verlauf: Bei laufenden Aufträgen wanderte die Seite alle paar Sekunden um 16 Pixel nach oben, bis man oben ankam. Ursache: Die Warteschlange über dem Verlauf wird neu gezeichnet, ihre Balken waren danach kurz dünn (6 statt 22 Pixel) und wurden erst im nächsten Schritt wieder dick. Die Korrektur der Scrollposition glich nur den ersten Sprung aus. Jetzt läuft die Balken-Darstellung im selben Durchgang

**Tests**
- Neue Prüfung `ui-check-histdrift.js`: 40 Einträge im Verlauf, ein laufender und zwei wartende Aufträge, die Seite darf sich in 8 Sekunden nicht bewegen. Ohne den Fix scheitert sie in allen fünf Ansichten
- Die CI-Kurzsatz-Prüfung enthält sie

## 0.5.4 – 2026-11-14

**Sicherheit**
- Die Content-Security-Policy erlaubt keine Inline-Styles mehr (`style-src 'self'`, kein `'unsafe-inline'`). Dafür gibt es jetzt Hilfsklassen in `style.css`; Balkenbreiten stehen als `data-w` im Markup und werden per CSSOM gesetzt, Stil-Angaben der Oberfläche (`h(…, {style})`) ebenfalls. Ein Test prüft, dass die Richtlinie keine `unsafe-`-Quelle enthält

**Neu**
- Docker-Image für amd64 und arm64 (die Intel-Treiber für Quick Sync gibt es nur auf amd64; die CPU- und VAAPI-Wege laufen auf beiden). Gebaut wird per Cross-Kompilierung, der arm64-Bau wird schon im Pull Request geprüft
- `tools/make-fixtures.sh` erzeugt alle Testmedien für die Oberflächen-Prüfungen mit ffmpeg; `tools/run-ui-checks.sh` startet pro Prüfung einen frischen Server (ohne Argumente die ganze Suite)
- Die CI führt einen Kurzsatz der Oberflächen-Prüfungen in Chromium aus (alle fünf Ansichten)
- Dependabot: einmal im Monat ein Sammel-Pull-Request für Go-Module, GitHub Actions und das Docker-Basisimage, jeweils nach `dev`

**Geändert**
- CI: Die ffmpeg-Installation steckt in einer eigenen Aktion (`.github/actions/ffmpeg`) und wird übersprungen, wenn ffmpeg schon da ist
- `tools/precheck.sh` prüft auch die Syntax der Shell-Skripte
- Das Limit für Auftrags-Anfragen steht als Konstante `maxJobBody`, der Test dazu prüft die echte Grenze

## 0.5.3 – 2026-11-13

**Behoben**
- Aufträge: Die Obergrenze für eine Anfrage lag bei 1 MB. Ein Stapel mit mehreren tausend Dateien kann das überschreiten und wurde dann abgelehnt. Jetzt sind es 16 MB; größere Anfragen gibt es weiterhin mit Fehler 400 zurück

**Tests**
- Neuer Test für die Obergrenze (3-MB-Stapel wird gelesen, über 16 MB wird abgelehnt)
- Komplette UI-Prüfung nach den Umbauten von 0.5.1 und 0.5.2 neu durchlaufen lassen (Ergebnis siehe Pull Request)

## 0.5.2 – 2026-11-13

**Geändert: Oberfläche weiter geteilt**
- `convert.js` gibt die Spur-Zeilen, den Editor, die kleinen Fenster am Satz und die Namensliste an `convert-tracks.js` ab (570 → 410 Zeilen). Die Karten selbst bleiben, wo sie sind
- `tracks.js` gibt Regel-Vorschläge, voreingestellte Regeln und den Regel-Editor an `tracks-rules.js` ab (278 → 210 Zeilen); die Spur-Logik bleibt unverändert
- Importe aufgeräumt, ungenutztes `tok()` entfernt; die neuen Dateien stehen im Einbett-Verzeichnis

**Sicherheit**
- CSP enger: `object-src` und `frame-src` aus, Bilder und Medien nur aus der eigenen Quelle (plus `data:`/`blob:`), `worker-src`/`manifest-src` eigen
- `Cross-Origin-Opener-Policy` und `Cross-Origin-Resource-Policy: same-origin`, `Permissions-Policy` ohne Kamera, Mikrofon, Standort, Zahlung und USB
- HSTS nur, wenn die Verbindung wirklich verschlüsselt ist (direkt über TLS oder `X-Forwarded-Proto: https`) – sonst bliebe ein reiner HTTP-Zugriff im Browser hängen
- Anmelde-Begrenzung und Logrotation waren schon da; jetzt mitgetestet (429 mit `Retry-After`, höchstens drei Sicherungen)

**Tests**
- Startseiten-Prüfung wiederholbar: Verlauf leeren, Warteschlange vor dem Einreihen pausieren, für den Hardware-Chip kurz starten. Alle fünf Ansichten grün
- Neue Tests für die zusätzlichen Header, den HSTS-Fall, `Retry-After` und die Rotationsgrenze
- UI-Prüfungen grün: Gesamtlauf, Einstellungen, Spuren (mit echter Umwandlung) und Regeln

## 0.5.1 – 2026-11-13

**Geändert: innen aufgeräumt**
- Server, Auftragsverwaltung und Video-Aufbau in kleinere Dateien und Schritte geteilt; das Verhalten bleibt gleich
- Die Oberfläche lädt als ES-Module: `index.html` bindet nur noch `app.js` ein, jede Datei importiert selbst, was sie braucht. Damit gibt es keine Reihenfolge-Fallen mehr, und `node --check` prüft jede Datei einzeln
- Docker-Kontext kleiner: Dokumentation, Werkzeuge und die versehentlich eingecheckten Python-Räder gehören nicht ins Image

**Behoben**
- Tonspur bearbeiten (Sprache oder Format ändern): `normLang`, `noLang` und `REC_KBPS` wurden ohne `TP.` benutzt und waren nicht definiert
- Anmeldeseite: die zuletzt benutzte Farbe wurde nie gesetzt, weil `themeOf()` nicht existiert

**Sicherheit und Stabilität**
- Freigaben: ein Symlink innerhalb einer Freigabe konnte aus dem erlaubten Ordner herausführen; jetzt werden die aufgelösten Pfade verglichen
- Auftrags-Annahme liest höchstens 1 MB Body
- HTTP-Timeouts; Strg+C/SIGTERM beendet den Server sauber. Laufende Aufträge werden abgebrochen, die Warteschlange bleibt für den nächsten Start erhalten

**Tests**
- neue Go-Tests: Symlink-Flucht, Sicherheits-Header, Body-Limit, `StopForRestart`, Hardware-Erkennung mit ffmpeg-Ersatz
- UI-Prüfungen und Node-Tests an die Module angepasst (Zustand über `window.__p5`)

## 0.5.0 – 2026-11-06
<!-- zusammenfassung -->

Mit 0.5.0 ist p5converter von vorne bis hinten durchgesehen: Oberfläche, Texte, Hilfen und Dokumentation. Diese Version fasst alles seit 0.3.0 zusammen.

**Einfacher bedienen**
- Video geht jetzt in zwei Schritten: erst Dateien wählen, dann auf einer Seite alles ansehen, ändern und starten. Video, Ton, Untertitel, Regeln, Name & Ziel und Prüfen sind aufklappbare Karten. Das alte Fenster „Details“ gibt es nicht mehr, alles steht dort, wo man es vermutet.
- „Wie Quelle“ zeigt, was die Quelle tatsächlich hat (zum Beispiel „wie Quelle (1080p)“).
- Die Qualität hat vier Stufen mit der Zahl dahinter (zum Beispiel „CRF 20“) und einen Regler für einen eigenen Wert, der immer sichtbar ist. Geschwindigkeit und Encoder stehen direkt daneben.
- Die Dateiliste mit altem und neuem Namen steht unter „Name & Ziel“ immer direkt unter den Feldern.

**Neu**
- **Voreinstellungen für Video** als Kacheln auf der Startseite. Der Assistent „+ Neue Voreinstellung“ fragt alle Einstellungen ab, und „Bearbeiten“ ändert sie später auf einer Seite, ohne dass du Dateien wählen musst.
- **Probeclip:** 30 Sekunden aus der Mitte mit deinen Einstellungen umwandeln und vergleichen (Größe, Bildähnlichkeit, vergrößerter Ausschnitt).
- **Platz sparen:** „Ordner untersuchen“ schätzt ordnerweise, wie viel das Umwandeln bringen könnte. Verändert wird dabei nichts.
- **Warteschlange verwalten:** Reihenfolge ändern, einzelne Aufträge anhalten, alles pausieren. Die Warteschlange übersteht einen Neustart.
- **Fortschrittsbalken mit Matrix-Regen** (abschaltbar) und der Knopf „Verwerfen“ in jedem Schritt.
- **Windows:** Quick Sync klappt auch auf PCs mit zwei Grafikeinheiten (zum Beispiel Intel und NVIDIA), weil die Erkennung die Adapter durchprobiert.

**Besser**
- Forced-Untertitel werden auch an Titeln wie „[ForcedNarrative]“ erkannt.
- MKV-Dateien mit eingebetteten Schriftarten (typisch bei ASS-Untertiteln) lassen sich wieder umwandeln.
- Das Verlaufs- und Warteschlangen-Fenster springt nicht mehr, geöffnete Details bleiben offen, und Befehl und Log lassen sich kopieren.
- „Ordner untersuchen“ zeigt das Ergebnis wieder an (ein Fehler seit 0.4.0).
- Am Handy sind die Voreinstellungs-Kacheln kompakter (zwei nebeneinander), und in „Name & Ziel“ stehen alter und neuer Dateiname untereinander, damit man den Unterschied sieht. Die Info-Punkte sitzen dort neben den Beschriftungen, und „+ Dateien“ bricht nicht mehr um.
- „Gewonnener Platz“ zeigt „12,3 GB gewonnen“ oder „Mehrbedarf“ statt eines verwirrenden Minuszeichens. Pfade bei „Namen der Quellordner“ stehen nicht mehr in Großbuchstaben.
- Alle Texte, die Hilfen hinter den **i**-Punkten und die README wurden durchgesehen und auf den neuen Stand gebracht.

**Hinter den Kulissen**
- Der Build installiert ffmpeg jetzt mit Zeitlimit und bis zu drei Versuchen. Ein hängendes `apt` auf dem Runner hatte schon mehrmals einen Lauf blockiert.
- Der Release-Text kommt aus diesem Abschnitt der CHANGELOG.
- Alle UI-Tests laufen grün (der Test für den Regen-Balken war zeitabhängig und ist robuster, der News-Test klappt das Feld „Gewonnener Platz“ auf).


## 0.4.4 – 2026-11-05

**Behoben: „Ordner untersuchen“ zeigte kein Ergebnis**
- Nach dem Untersuchen eines Ordners (Platz sparen) erschien nichts, im Log stand `Fehler in der Oberfläche: Promise: fmtSizeLib is not defined`. Ursache (seit 0.4.0): die Summenzeile „≈ … GB von … GB ließen sich sparen“ rief die Größenformatierung auf, die nur innerhalb der Bibliothek-Funktionen sichtbar war. Sie wird nur ab 50 MB geschätzter Ersparnis gezeichnet, deshalb fiel es in den kleinen Testordnern nicht auf. Jetzt ist die Funktion von außen erreichbar (`LIB.fmtSizeLib`)

**Tests**
- `ui-check-library.js`: neuer Durchlauf mit großer Ersparnis in allen Ansichten (schlägt ohne den Fix mit demselben Fehler fehl)

## 0.4.3 – 2026-10-30

**Neu: Wert hinter der Qualitätsstufe**
- An jeder Stufe (Sehr gut / Gut / Normal / Klein) steht die Zahl dahinter (CRF/CQ/ICQ/QP je nach Encoder, z. B. „CRF 20“): in der Video-Karte der Konvertieren-Seite, im Assistenten und im Bearbeiten-Fenster. Die Zahl hängt von Encoder und Codec ab und ändert sich mit der Auswahl

**Tests**
- `ui-check-verify.js` (Werte aller vier Stufen), `ui-check-settings.js`, `ui-check-wizard.js`

## 0.4.2 – 2026-10-30

**Neu: Qualität per Schieberegler**
- Unter den Qualitätsstufen steht jetzt **immer** ein Schieberegler für den eigenen Wert (CRF/CQ, je nach Encoder); er war hinter „Erweitert“ versteckt. Das Ziehen setzt die Stufe auf „Eigener Wert“
- **Assistent und Bearbeiten-Fenster:** die Qualitätsfrage hat die Wahl „Eigener Wert“ mit Regler (Startwert: die bisherige Stufe); der Wert wird in der Voreinstellung gespeichert und beim Bearbeiten wieder gezeigt
- Auf dem Handy bricht die Beschriftung des Reglers um, damit er im Kasten bleibt

**Tests**
- `ui-check-verify.js` (Regler ziehen), `ui-check-settings.js` (Eigener Wert im Bearbeiten-Fenster)

## 0.4.1 – 2026-10-29

**Behoben: Voreinstellung bearbeiten**
- „Bearbeiten“ (Einstellungen → Voreinstellungen) verlangte, Dateien zu wählen (die Seite sprang ohne Dateien zurück zu Schritt 1). Jetzt öffnet sich ein Fenster mit **allen Einstellungen auf einer Seite** (Auswahllisten mit Hinweis, Name der Kachel); es braucht keine Dateien. Nicht abgefragte Werte der Voreinstellung (Dateiname, Muster, Ersetzungen) bleiben erhalten

**Geändert: Assistent fragt alles**
- Der Assistent „Neue Voreinstellung“ stellt jetzt alle Einstellungen aus **Video, Ton und Untertitel**: Format (H.265, H.264, AV1, VP9, nur neu verpacken), Container, Qualität, Geschwindigkeit, Encoder (Automatisch, CPU, erkannte Grafikeinheiten), Auflösung, Bit-Tiefe, Ton unverändert/kleiner machen (mit Format und Bitrate), Untertitel behalten/entfernen und Sprach-Regeln. Fragen, die nicht passen (z. B. Qualität beim bloßen Neu-Verpacken), entfallen. „Geschwindigkeit“ und „Encoder“ sind jetzt getrennte Fragen; „Langsam“ ist vorgeschlagen

**Geändert: Dateiliste unter den Namensfeldern**
- In „Name & Ziel“ stehen die Dateien (alt → neu) jetzt **immer** direkt unter den Namensfeldern, auch bevor etwas umbenannt wird („behalten ihren Namen“), damit man sieht, was man ändern kann

**Tests**
- `ui-check-settings.js` (Bearbeiten ohne Dateien), `ui-check-wizard.js`, `ui-check-tracks.js` angepasst

## 0.4.0 – 2026-10-29

**Neu: einfachere Oberfläche (zwei Schritte, Karten)**
- Video hat nur noch **zwei Schritte**: 1 Dateien, 2 Konvertieren. Auf der Konvertieren-Seite stehen **Video, Ton, Untertitel, Regeln, Name & Ziel und Prüfen** als kompakte Karten, die sich an Ort und Stelle auf- und zuklappen (was Aufmerksamkeit braucht, ist offen). Das Fenster „Details“ ist weg; alles ist dort einstellbar, wo man es vermutet
- Bei **„Wie Quelle“** steht darunter, was die Quelle hat (Codec, Bit-Tiefe, …)
- **Qualität und Geschwindigkeit** (Schnell … Langsam) stehen sichtbar nebeneinander; der **Encoder** (CPU, NVIDIA, Intel, AMD) ist eine eigene Zeile. Hardware wird weiter erkannt und genutzt
- Weniger Text: lange Erklärungen sind kürzer oder hinter den Info-Punkten

**Neu: Voreinstellungen nur für Video, mit Assistent**
- Voreinstellungen erscheinen als Kacheln auf der Startseite und gelten nur für **Video** (Audio ist immer individuell). „+ Neue Voreinstellung“ startet einen kurzen **Assistenten** (fünf Fragen)

**Neu: Probeclip**
- 30 Sekunden aus der Mitte mit den gewählten Einstellungen umwandeln und vergleichen (Größe, SSIM/PSNR, vergrößerter Bildausschnitt). Ein Lauf gleichzeitig; Aufräumen nach 30 Minuten. **Mit Hardware-Encoder nur auf echter Hardware prüfbar** (in der Sandbox nur CPU getestet)

**Neu: Bibliothek „Platz sparen“**
- „Ordner untersuchen“ zeigt je Ordner eine **grobe Ersparnis-Schätzung** (≈, H.265 „Gut“, nur Bild); nichts wird verändert

**Behoben**
- **Forced-Untertitel** mit Titel wie „[ForcedNarrative]“ wurden nicht als Forced erkannt und daher nicht als Standard gewählt; der Titel zählt jetzt wie die Größen-Schätzung

**Intern**
- Neu: `web/wizard.js`, `web/clip.js`, `internal/server/clip.go`, `estimate.go` (mit Tests); alte Einzel-/Gruppen-/Matrix-Ansichten in `tracks.js` entfernt; UI-Tests auf die neue Oberfläche umgestellt (`ui-check-trkgroups.js` entfällt, abgedeckt durch `ui-check-tracks.js`)

## 0.3.7 – 2026-10-28

**Behoben: Windows, Quick Sync „Lesen“ bei Intel + NVIDIA im selben PC**
- Auf einem PC mit zwei Grafikeinheiten (Log: RTX 3050 + Intel UHD 770) scheiterte das Lesen mit Quick Sync bei jedem Auftrag („Hardware device setup failed for decoder“, danach zwei Fehlversuche, dann las die CPU). Ursache (vermutet, aus dem Code und dem Log): ohne Angabe öffnet ffmpeg für das Lesen den Direct3D-Adapter 0, und das ist hier nicht die Intel-Einheit; das Schreiben fand die Intel-Einheit selbst
- Die Hardware-Erkennung testet unter Windows jetzt auch das **Lesen**: Standard-Adapter, dann Direct3D-11-Adapter 0 bis 3 (mit einem kleinen Testvideo); der erste Weg, der klappt, wird für die Aufträge übernommen. Klappt keiner, liest die CPU gleich von Anfang an (keine Fehlversuche mehr, „Lesen: CPU“). Unter Linux/Docker und macOS ändert sich nichts. Die Diagnose (Einstellungen → Hardware → „Diagnose“ und „Diagnose kopieren“) zeigt jede Probe mit der ffmpeg-Meldung und „Lesen: <Adapter>“
- **Nur mit einem Windows-PC mit Intel + NVIDIA prüfbar:** ein neues Log bzw. die kopierte Diagnose zeigt, welcher Adapter geklappt hat. In der Sandbox sind die Befehle und die Auswahl mit einem ffmpeg-Ersatz getestet

**Geändert: weniger Warnungen im Log**
- „AMD AMF nicht nutzbar“ (und ähnlich NVIDIA/Intel) steht nur noch als **Warnung** (gelber Knopf), wenn eine passende Grafikeinheit da ist; ohne AMD-Grafik ist es eine Info. Kann das Programm die Grafikeinheiten nicht ermitteln (z. B. im Container), bleibt es bei der Warnung

**Geändert: Releases aufgeräumt (wie bei p5assets)**
- **Eine Version, ein Release:** `vX.Y.Z` von `main` (mit Windows-exe und Unraid-Vorlage). Es gibt keine `vX.Y.Z-dev`-Releases mehr; zum Testen von `dev` bleibt `dev-latest`
- Der **Release-Text kommt aus dem CHANGELOG** (alle Versionen seit dem letzten Release, neueste zuerst, `tools/release-notes.sh`) mit einer kurzen Download-Zeile, statt einer langen Standardbeschreibung plus automatischer Liste der Pull Requests
- Neuer Workflow `tidy-releases` (nur von Hand, mit Bestätigung „ja“): löscht die alten `-dev`-Releases samt Tags und schreibt die Texte der vorhandenen Releases neu
- `build.yml`: Zeitgrenzen für die Jobs und `apt` mit Wiederholung/Sperr-Wartezeit, damit ein hängender Schritt (zweimal beim Installieren von ffmpeg erlebt) nach Minuten scheitert statt nach Stunden

**Doku**
- Reste des Wortes „Videowelt“ in Texten entfernt

**Intern**
- `hw.qsvDecodeVariantsFor`, `Detector.detectQSVDecodeFor`, `hw.MaybePresent`, `useDetected` (Server), `VideoOpts.HWDecodeInit`; Tests mit ffmpeg-Ersatz (`TestDetectQSVDecodePicksWorkingAdapter` u. a.)

## 0.3.6 – 2026-10-22

**Behoben: Verlauf und Warteschlange**
- **Geöffnete Details bleiben offen:** „ffmpeg-Befehl und Log“ schloss sich im Verlauf sofort wieder (die Liste wurde alle 3 Sekunden komplett neu aufgebaut, das innere Fenster merkte sich seinen Zustand nicht). Jetzt bleiben unveränderte Einträge als Knoten stehen: offene Details, der Scrollstand in den Textfeldern und eine **Textauswahl** bleiben erhalten (Kopieren und Ansehen sind möglich); Gleiches gilt für die Karten der Warteschlange (Kopf und Balken werden laufend aktualisiert, die Details nur bei neuem Log)
- **Die Seite wanderte von selbst weiter:** nachgestellt (Scrollposition 500 → 379 → 327 px, während Aufträge liefen und fertig wurden): Warteschlange und Liste änderten ihre Höhe über dem sichtbaren Teil, der Browser rückte die Seite mit dem Scroll-Anker nach. Jetzt merkt sich die Seite das erste sichtbare Element und hält es nach jedem Neuzeichnen an derselben Stelle (in allen Browsern gleich, auch Safari)

**Neu: Kopieren-Knöpfe**
- Bei „ffmpeg-Befehl und Log“ (Verlauf) und in den Details der Warteschlange: **Befehl kopieren**, **Log kopieren**, **Alles kopieren**; mit Ausweg ohne Zwischenablage-Schnittstelle (z. B. über `http` im LAN)

**Neu: Übersicht der Quelldateien in den Schritten „Regeln“ und „Wie umwandeln?“**
- Eine Zeile unter der Schrittleiste: Dateien, Größe, Video-Codec, Auflösung, Bit-Tiefe, Ton- und Untertitelformate („6 Dateien · 25,6 GB · Video: H.264 · 1080p · Ton: DTS-HD MA ×5 · Untertitel: SRT, ASS“); ein Klick zeigt jede Datei. Nur Fakten
- In Schritt 3 steht an der Codec-Wahl ein **Hinweis zur Quelle**: „Deine Quelle: H.264 → H.265. Das spart meist Platz.“ bzw. „Deine Quelle ist schon H.265. Neu kodieren spart kaum Platz …“, ohne Schätzung der Ersparnis

**Geändert**
- **Untertitel-Regeln entfernt:** keine Regeln „Wenn der Untertitel … → entfernen“ mehr in Einstellungen → Regeln, in Schritt 2 und in den Details, und der Vorschlag „Bild-Untertitel entfernen“ ist weg. Untertitel entscheidest du je Datei oder Gruppe (Schritt 4) und über „Meine Sprach-Wünsche“; Regeln für **Ton** bleiben. Bereits gespeicherte Untertitel-Regeln werden **ignoriert, aber nicht gelöscht**
- Statt des Sterns steht für „Meine Sprach-Wünsche“ und die Einstellungsseite „Audio & Untertitel“ eine **Weltkugel** (neues Symbol `lang`); der Stern bleibt bei „Voreinstellungen“

**Doku**
- README-Bilder neu (Startseite mit Regen-Balken, Kontrolle & Start, Verlauf mit Warteschlange, Handy), englische Kurzfassung und Windows-Abschnitt aktualisiert, Release-Text ohne veralteten Hinweis auf eine fehlende Windows-App

**Intern**
- Hilfen `keepView`, `syncChildren`, `reconcileCards` (`web/app.js`); `LIB.sourceFacts/sourceLine/convertHint` mit Node-Tests; neue UI-Prüfungen `ui-check-historyscroll.js` (Details, Scrollstand, Auswahl, Seitenposition, Kopieren) und `ui-check-source.js`; `ui-check-rules.js` prüft, dass gespeicherte Untertitel-Regeln ignoriert und erhalten bleiben

## 0.3.5 – 2026-10-21

**Behoben: Umwandeln brach bei Dateien mit Anhängen (Schriftarten) ab**
- MKV-Dateien mit eingebetteten Schriften (typisch bei ASS-Untertiteln, z. B. Chernobyl S01E01) scheiterten mit „Received a packet for an attachment stream“ → „Error submitting a packet to the muxer: Invalid argument“ → „Conversion failed“, nach 0 Bildern; die Rückfälle (Quick Sync lesen) halfen deshalb nie. Ursache: die Anhänge (`-map 0:t?`) standen **vor** den kopierten Tonspuren, das lehnt der Matroska-Muxer von ffmpeg 6.1 ab. Jetzt stehen sie als **letzte Spur**; Regressionstest mit echter ffmpeg-Datei (Anhang, Ton kopieren und umwandeln, Video kopieren und kodieren)

**Neu: „Wo lohnt sich das Umwandeln?“ (vorher „Ordner prüfen“)**
- In Schritt 1 (Video) gibt es eine **eigene Karte** unter den Dateien: Überschrift „Tipps: Wo lohnt sich das Umwandeln?“, zwei Sätze Erklärung (schaut in einen Ordner samt Unterordnern, zeigt, welche Ordner sich eher lohnen; verändert nichts; nur ganze Ordner) und der Knopf **„Ordner untersuchen …“**. Der alte Knopf in der Dateien-Karte entfällt; das Ergebnis heißt „Ergebnis: Wo lohnt sich das Umwandeln?“

**Geändert: Ergebnisliste verständlicher**
- Staffelordner (Season 01, Staffel 2, Specials …) zeigen jetzt die **Serie davor: „Chernobyl (2019) › Season 01“**, auch in der Liste nach Bitrate oder Größe; im Ordnerbaum nur, wenn die Sammelzeile der Serie nicht direkt darüber steht (bisher fehlte der Serienname bei Serien mit nur einer Staffel, außer im Tooltip). Zusätze wie `{tvdb-123}` fallen in der Anzeige weg (Tooltip: voller Pfad)
- In der flachen Liste steht der Ort („in Serien“); eine **Erklärzeile** über der Liste sagt, was die Zeilen und die grünen/grauen Kärtchen bedeuten; Zahlen mit Tausenderpunkt (15.360 Dateien); auf dem Handy brechen die Kartenüberschriften um

**Intern**
- `TestAttachmentsDoNotBreakMuxing`; Node-Test für Anzeigenamen (`LIB.title`, `seasonLike`, `clean`, `nf`); `ui-check-library.js` prüft Erklär-Karte, Serie › Staffel, Tooltip und Erklärzeile

## 0.3.4 – 2026-10-21

**Neu: Fortschrittsbalken mit Matrix-Regen**
- Laufende Aufträge zeigen einen **dickeren Balken (22 px statt 6 px)**, dessen Füllung aus dichtem, fallendem Regen besteht; eine helle Kante läuft vorn mit („Regenfront“). Auf der Startseite (aktueller Auftrag) und im Verlauf (jede laufende Karte). Dazu bleibt der Regen bei erfolgreich fertigem Auftrag
- Abschaltbar über „Matrix-Regen“; aus bei „Bewegung reduzieren“ und im versteckten Tab; fertige, fehlerhafte und wartende Aufträge haben den normalen Balken; höchstens 6 Balken werden gleichzeitig gezeichnet, nur sichtbare

**Neu: „Verwerfen“ in der Fußleiste (Wizard sauber beenden)**
- In jedem Schritt (Video 1–4 und Audio) steht in der Fußleiste ein roter Knopf **„✕ Verwerfen“**: er setzt Dateien, Schritt, Regeln, Ziel und Einstellungen dieser Art zurück und führt zur Startseite. Eine Rückfrage kommt nur, wenn schon etwas gewählt ist („Abbrechen und verwerfen?“ mit „Weitermachen“ / „Verwerfen“); ohne Auswahl geht es sofort zur Startseite. Der frühere Knopf „Zurücksetzen“ in Schritt 4 ist dieser Knopf; „Startseite“ lässt die Auswahl wie bisher stehen

**Geändert: Ordnerstruktur im Ziel ab dem Quellordner**
- „Struktur beibehalten“ rechnet jetzt ab dem **Quellordner (Wurzel, z. B. `/video2`)** statt ab dem im Datei-Browser geöffneten Ordner: aus `/video2/The Lost Room (2006) {tvdb-79637}/Season 01/Datei.mkv` wird im Ziel `The Lost Room (2006) {tvdb-79637}/Season 01/Datei.mkv`, egal ob einzelne Dateien, `Season 01`, die Serie oder „Diesen Ordner (rekursiv)“ gewählt wurde. Ohne Quellordner (Desktop-App) bleibt es beim Elternordner der Auswahl
- Enthält das Namensmuster selbst Unterordner (z. B. `Serien/…`), **ersetzen** sie die beibehaltene Struktur, damit keine Ordner doppelt entstehen

**Neu: Ordner prüfen – Hinweise als Filter, schneller beim zweiten Mal**
- Die Hinweise stehen als **Kärtchen** über der Liste (Älterer Codec, Hohe Bitrate, Schwerer Ton / DTS, Bild-Untertitel, Schon klein, je mit Zähler) und lassen sich einzeln an- und abwählen; ein Ordner erscheint, wenn **mindestens ein** gewählter Hinweis zutrifft („Schon klein“ ist standardmäßig aus). Nur „Hohe Bitrate“ gewählt: nach Bitrate sortiert (solange nicht von Hand sortiert)
- **Merker:** was `ffprobe` über eine Datei gefunden hat, wird mit Größe und Änderungsdatum in `/config/library-cache.json` gemerkt. Ein zweiter Durchlauf liest nur neue oder geänderte Dateien (Anzeige „N von M Dateien kamen aus dem Merker“), gelöschte Dateien werden vergessen; die Ergebnisse sind dieselben Fakten. Ein schnelleres `ffprobe` (kleinere Analyse-Grenzen) wurde **nicht** eingebaut: ohne echte DTS-HD-Dateien lässt sich nicht beweisen, dass die Ergebnisse gleich bleiben

**Intern**
- `internal/server/library_cache.go`, `relFrom`/`rootOf` in `server.go`; Tests: `TestScanRelFromRoot`, `TestScanRelWithoutRoots`, `TestOutputPathKeepStructure`, `TestLibraryScanCache`, Filter in `tools/test-library.js`; UI-Prüfungen `ui-check-discard.js`, `ui-check-rainbar.js`, Filter und Merker in `ui-check-library.js`

## 0.3.3 – 2026-10-20

**Neu: Warteschlange verwalten**
- **Reihenfolge ändern:** bei wartenden Aufträgen „Zuerst“, nach vorn und nach hinten (je Art). Die Warteschlange steht jetzt in der Reihenfolge, in der die Aufträge drankommen (oben: läuft oder kommt als Nächstes), nicht mehr „neueste oben“
- **Anhalten und freigeben** je wartendem Auftrag (er startet erst nach „Freigeben“) und **„Pausieren“ für die ganze Warteschlange**: laufende Aufträge werden fertig, es startet kein neuer; Hinweis im Verlauf und auf der Startseite
- **Neustart-fest:** wartende und laufende Aufträge stehen in `queue.json` (in `/config`). Nach einem Neustart des Containers fragt das Programm einmal: **„N Aufträge wurden unterbrochen – fortsetzen?“**; unfertige Zieldateien sind schon gelöscht, die Quellen unberührt. Bis zur Entscheidung bleiben sie in der Datei

**Neu: Ordner prüfen („Was lohnt sich?“), nur Video, nur ordnerweise**
- In Schritt 1 gibt es den Knopf **„Ordner prüfen …“**: ein Ordner wird rekursiv im Hintergrund gelesen (ffprobe, zwei Dateien gleichzeitig, mit Fortschritt und Abbruch) und als **Liste von Ordnern** gezeigt, **nie einzelne Dateien**: je Ordner Dateien, Größe, Codec-Mix, Ø Bitrate, Höhe und **Hinweise** (älterer Codec, hohe Bitrate, schwerer Ton DTS-HD/TrueHD, DTS, Bild-Untertitel, „schon klein“). Über mehreren Ordnern steht eine Sammelzeile („ganzer Ordner · 2 Ordner“, z. B. eine ganze Serie). **Keine Schätzung der Ersparnis**
- „Nur Ordner mit Hinweisen“ (Standard), Sortierung (Ordnerbaum, Größe, Bitrate, Name); „Ordner übernehmen“ legt den ganzen Ordner rekursiv in Schritt 1 ab (schon vorhandene Dateien doppeln sich nicht)

**Neu: alle neuen Dateinamen einzeilig in der Kontrolle**
- Wird umbenannt (Namensmuster, Zusatz oder Ersetzung), zeigt die Karte „Dateiname“ alle Dateien einzeilig als „alt → neu“ (lange Namen gekürzt, voller Name als Tooltip, scrollbar); Fehler und doppelte Namen sind rot. Ohne Umbenennen bleibt es bei „bleibt“. Gilt für Video und Audio

**Neu: Matrix-Regen**
- Ein kurzer Regen (etwa eine Sekunde) läuft über die Karte des aktuellen Auftrags auf der Startseite bzw. über die Warteschlange im Verlauf, wenn ein Auftrag **erfolgreich** beendet ist (Kontrolle bestanden). Abschaltbar unter Einstellungen → Allgemein → „Matrix-Regen“; bei „Bewegung reduzieren“ und bei Fehlern gibt es keinen

**Behoben**
- Die Seite „Audio & Untertitel“ in den Einstellungen stürzte bei frischen Einstellungen ab (leere Listen kamen als `null`); neue Tests

**Intern**
- Neu: `internal/jobs/queue.go` (mit Tests), `internal/server/library.go` (mit Tests), `web/library.js`, `web/rain.js`, `noRain` in den Einstellungen, Verlauf `kind=all`; neue UI-Prüfungen `ui-check-library.js`, `ui-check-queue.js`, `ui-check-rain.js`, Node-Test `tools/test-library.js`

## 0.3.2 – 2026-10-20

**Neu: Startseite mit zwei Kacheln statt „Welten“**
- Die Startseite fragt **„Was möchtest du umwandeln?“** mit den Kacheln **Video** (grün) und **Audio** (orange). Die Umschaltung in der Kopfzeile, der Weltenübergang, die Seite „Welten & Farben“ und die Einstellung „Startansicht“ sind **weg**; es gibt eine Grundfarbe (p5-Grün), nur der Audio-Bereich ist orange
- **Warteschlange und Verlauf sind eine gemeinsame Liste** mit Abzeichen „Video“/„Audio“; „Alle abbrechen“ gilt für beide, „Parallel“ gibt es je Art. „Gewonnener Platz“ zeigt Video und Audio nebeneinander, getrennt gezählt und getrennt zurücksetzbar. Eine begonnene Auswahl zeigt die Kachel als „weiter“

**Neu: geführter Ablauf für Video in vier Schritten**
- **1 Dateien:** zuerst der **Quellordner** (Knöpfe mit den Anzeigenamen, z. B. „Filme 4K“; der Datei-Browser öffnet gleich dort). Die **Suche durchsucht immer auch alle Unterordner** (ab 2 Zeichen, ohne Haken). Hier stehen auch die Voreinstellungen: wer eine wählt, **springt direkt zur Kontrolle**
- **2 Regeln:** die **voreingestellten Regeln** (siehe unten) mit Haken je Regel und „betrifft N Dateien“, Sprach-Wünsche, Regel-Vorschläge zu den gewählten Dateien („Regel: DTS → E-AC-3“ nur für diesen Lauf oder „Immer anwenden“) und eigene Regeln für diesen Lauf
- **3 Wie umwandeln?:** drei Kacheln **Hardware** (Video-Codec und Encoder als Pillen), **Speichern** (Ort, Struktur, „Wenn die Datei schon da ist“) und **Danach prüfen** (Kästchen mit Erklärung, „Original danach löschen“ rot), darunter die Zusammenfassung als Satz
- **4 Kontrolle & Start:** die Tabelle „Vorher → Nachher“ mit Startleiste. Oben eine **Schrittleiste** (am Handy nur der aktuelle Schritt beschriftet); alle Schritte lassen sich anklicken, die Auswahl bleibt erhalten
- Audio bleibt eine einzige Ansicht (Dateien, Satz, Tabelle), jetzt komplett orange

**Neu: Tabelle in vier Karten**
- **Video** (Video, Container, Qualität), **Audio** (alle Tonspuren, orange), **Untertitel** und **Dateiname** sind eigene Karten mit Symbol, Titel und Kurzfassung („3 Tonspuren · 2 umgewandelt“)
- **Info-Punkte (i)** an Schritten, Karten, Zeilen, Kacheln und Gruppen (Texte in `web/info.js`; neu u. a. Stufen, Funkel-Markierung, Gruppen, Kontrolle)

**Neu: Einstellungen → Regeln**
- Allgemeine Regeln für Ton und Untertitel (z. B. „DTS → E-AC-3, 256 kbit/s je Stereo-Paar“, „Bild-Untertitel entfernen“) mit demselben Editor, **auf dem Server in `/config`**, für alle Geräte. Im Ablauf erscheinen sie als voreingestellte Regeln und lassen sich je Lauf abwählen (die Abwahl wandert mit in Voreinstellungen). Hinweis: die Bitrate gilt je Stereo-Paar, **E-AC-3/AC-3 höchstens 640 kbit/s**; bei 5.1 zeigt die Tabelle „Maximum“ mit Erklärung der Rechnung

**Neu: Codec-Kennung mit Bitrate**
- Spuren heißen jetzt **„Englisch · E-AC-3 (Dolby Digital Plus) 5.1 · 640 kbit/s“** (Kennung zuerst, Markenname in Klammern, bei AAC/FLAC/Opus/MP3 nur einmal; DTS-HD MA/HRA, TrueHD, PGS/VobSub/SRT/ASS sinngemäß). Die Bitrate liest das Programm bei MKV auch aus dem Tag `BPS`, wenn ffprobe sie nicht meldet

**Geändert: Qualität einfacher und sicherer**
- **„Art des Materials“ ist gestrichen.** Es bleiben die vier festen Stufen (x265 auf der CPU: 17 / 20 / 23 / 27) und der Regler unter „Erweitert“; die Abzüge für Anime, Korn und kleine Auflösung entfallen (sie konnten z. B. CRF 14 ergeben und die Datei größer als die Quelle machen). Die Einstellung „Qualität nach Material“ ist entfernt
- **Schutz vor größerem Ergebnis:** wird ein neu kodiertes Video **nicht kleiner** als die Quelle, schlägt die Kontrolle an („Ergebnis ist größer als die Quelle (112 %) …, wähle eine kleinere Stufe“), und das **Original wird nie gelöscht**
- **Hinweis vorher:** ist die Quelle schon klein (unter etwa 4 Mbit/s bei 1080p), steht in der Zeile „Qualität“ ein Hinweis, dass Neukodieren kaum Platz spart

**Geändert**
- Ziel einer umzuwandelnden Tonspur („→ E-AC-3 … 640 kbit/s“) ist **direkt anklickbar**: kleines Fenster für Format und Bitrate, ohne „⋯“
- Regel-Vorschläge nennen jetzt E-AC-3 mit 256 kbit/s je Stereo-Paar (statt AC-3 192)

**Behoben**
- **Standard-Tonspur:** eine zweite Spur ließ sich als Standard markieren, aber nicht wieder abwählen (beide zeigten „Standard“). Jetzt gibt es höchstens eine; ein Klick auf eine andere setzt sie und nimmt allen übrigen den Standard (auch dem aus der Quelldatei oder der Rangliste), ein Klick auf die gesetzte nimmt die eigene Wahl zurück

**Intern**
- Neu: `trackRules` in den Einstellungen (mit Prüfung und Tests), Verlauf `kind=all`, `checkBigger` in der Kontrolle, `web/planets.js` entfernt; neue UI-Prüfung `tools/ui-check-rules.js`; die UI-Prüfungen laufen durch die vier Schritte

## 0.3.1 – 2026-10-19

**Neu: Suche im Datei-Browser** („+ Dateien“, „+ Ordner“, Zielordner)
- **Suchfeld** im Fenster: ohne Haken filtert es beim Tippen die Einträge des aktuellen Ordners („3 von 12“); „Alle auswählen“ gilt dann nur für die Treffer
- **„Auch in Unterordnern“:** sucht ab 2 Zeichen im ganzen Ordner darunter (in der Liste der Quellordner in allen), zeigt den Pfad der Treffer, Dateien lassen sich direkt abhaken und hinzufügen, ein Ordner öffnet sich per Klick. Beim Wählen von Ordnern werden nur Ordner gefunden. Höchstens 300 Treffer, versteckte Ordner werden übersprungen
- Groß/Klein ist egal, **Umlaute dürfen so oder so getippt werden** („muller“ und „mueller“ finden „Müller“)

**Neu: Anzeigenamen für Quellordner** (Einstellungen → Allgemein → „Namen der Quellordner“)
- Statt `/video1` steht im Datei-Browser z. B. **„Filme 4K“** (der echte Pfad bleibt als kleiner Zusatz und im Pfadfeld); „Angezeigt als: …“ zeigt den Namen auch in Unterordnern, der Satz „gespeichert …“ nutzt ihn für den Zielordner. Das Template muss dafür nicht geändert werden

**Geändert**
- Im Datei-Browser führt „hoch“ in einem Quellordner jetzt zur Liste aller Quellordner (vorher war der Knopf dort gesperrt)

**Intern**
- Neu: `/api/fs/search` (`internal/server/fssearch.go`, mit Tests), `rootNames` in den Einstellungen (mit Test); neue UI-Prüfung `tools/ui-check-browser.js`

## 0.3.0 – 2026-10-19

**Neu: eine Ansicht statt sechs Schritte („Konvertieren“)**
- **Oben die Dateien, darunter ein Satz zum Antippen, darunter die Tabelle „Vorher → Nachher“.** Links steht, wie die Datei jetzt ist (Video, Container, Bitrate, jede Tonspur, jeder Untertitel, Dateiname), rechts, was nach dem Umwandeln herauskommt; jede Zeile lässt sich direkt ändern (Auswahl, Standard, Forced, „⋯“ für Titel, Sprache, Format und Bitrate). Geändertes ist farbig, entfernte Spuren sind durchgestrichen
- **Der Satz** („Die Dateien werden mit [Hardware] umgewandelt, gespeichert [neben der Quelle] und danach geprüft: [Spuren und Decode-Test]“) öffnet bei Antippen kleine Fenster für Hardware, Ziel (inkl. „Wenn Datei existiert“) und Prüfen; am Handy erscheinen sie als Blatt unten
- **Gruppen nach Rahmendaten:** Dateien mit gleichem Aufbau (Video, Spuren, Sprachen, Formate, Kanäle) bilden eine Gruppe, eine Entscheidung gilt für alle. Abweichende Dateien bilden eine **eigene Gruppe, die kontrolliert werden muss** („noch nicht kontrolliert“, Knopf „✓ Gruppe ist kontrolliert“, Rückfrage beim Start). Ist eine Gruppe kontrolliert, **übernimmt das Programm ihre Entscheidungen bei gleichen Spuren** der anderen Gruppen (als „Übernommen“ markiert)
- **Funkel-Markierung nur für Automatisches** (Regeln, Sprach-Wünsche, Forced-Erkennung, Übernahme): mit Begründung und „rückgängig“ bzw. „Als Forced markieren“ bei reinen Vorschlägen; Standardvorschläge leuchten nicht
- **Details** (Knopf unten): Ziel & Name, Video (bzw. Audio-Einstellungen), Audio & Untertitel (Regeln, Sprach-Wünsche, Einzelspuren), Prüfen & Original – die früheren Schritte als Reiter eines seitlichen Blattes. Voreinstellungen stehen oben, „Als Voreinstellung speichern“ und „Zurücksetzen“ in der Startleiste, die zusammenfasst, was passiert
- Audio-Welt: dieselbe Ansicht mit den Zeilen Format, Qualität/Bitrate, Samplerate, Kanäle, Cover, Dateiname

**Neu: Qualität in Stufen statt einer CRF-Zahl**
- **Sehr gut / Gut (empfohlen) / Normal / Klein**; das Programm rechnet je Encoder (CPU, Intel Quick Sync, NVIDIA, VAAPI, AMD) und Codec in die passende Zahl um, denn dieselbe Zahl bedeutet bei CRF, CQ, ICQ und QP nicht dasselbe (Quick Sync liegt bei gleicher Zahl deutlich kleiner als NVENC). Die Stufe bleibt beim Encoder-Wechsel, die Zahl passt sich an
- **Erweitert** zeigt den Regler mit der echten Zahl und dem Namen (CRF, CQ, ICQ, QP); bewegt man ihn, steht „Eigener Wert“. Art des Materials (Anime −4, Korn −2) und 720p oder kleiner (−1) verschieben alle Stufen. Bei Bereichen aus Anleitungen gilt der niedrigere Wert. **Die Zahlen sind Startwerte, nicht auf echter Hardware gemessen**
- Voreinstellungen speichern die Stufe (`vQuality`); ältere Voreinstellungen und gespeicherte Werte werden zur passenden Stufe

**Geändert**
- Die Schritt-Reiter und „Zurück/Weiter“ entfallen; die Konvertieren-Ansicht ist über die Kopfzeile erreichbar. Das Fenster „Details“ schließt, wenn man zu einer anderen Seite (z. B. Einstellungen) wechselt
- Handy: Kopfzeile scrollt in der Konvertieren-Ansicht mit weg, Startleiste kompakter („Starten“, Symbole)
- Suchfelder (Verlauf, Logs) sind im Theme gestaltet

**Intern**
- Neu: `web/convert.js` (Ansicht), `web/quality.js` (Stufen, mit Node getestet: `tools/test-quality.js`, auch in CI und `precheck.sh`); `web/trkplan.js` um Rahmendaten-Schlüssel, Übernahme und Gründe für die Markierung erweitert (31 Tests)
- Neue UI-Prüfung `tools/ui-check-convert.js` (Gruppen, Kontrolle, Übernahme, Markierung, echter Lauf); `ui-check`, `-forced`, `-verify`, `-home`, `-tracks`, `-settings`, `-world`, `-encoder` an die neue Ansicht angepasst; 60 Dateien: Tabelle nach etwa 1,3 s, Änderungen unter 100 ms

## 0.2.0 – 2026-10-18

**Neu**
- **Forced-Untertitel nach Größe erkennen:** Ist ein Untertitel in derselben Sprache viel kleiner als die vollständige Spur (unter 20 %, z. B. „38 statt 1.240 Zeilen“), schlägt das Programm „Als Forced markieren“ vor (Hinweis mit Begründung und Schild „Forced?“). Gelesen werden die Größenangaben, die mkvmerge in MKV-Dateien ablegt; fehlen sie, bleibt es beim Hinweis nach dem Titel. Es wird **nie still gesetzt**; nur wenn in den Sprach-Wünschen „Deutsch (Forced)“ als Standard-Untertitel steht, ist der erkannte Untertitel gleich vorausgewählt (in der Vorschau „Was passiert“ sichtbar, änderbar)
- README: Hinweis auf [ULDAS](https://github.com/netplexflix/ULDAS) für Spuren ohne Sprachangabe

**Schneller**
- **Weboberfläche:** Dateien kommen mit ETag (unveränderte nur noch als „304“) und gzip (Skripte und Styles etwa 65 % kleiner)
- **`/api/state` (jede Sekunde abgefragt):** beendete Aufträge tragen kein Log/Befehl mehr (steht im Verlauf), höchstens 500 beendete Aufträge im Speicher; ein Zähler „beendet“ löst das Neuladen des Verlaufs aus. Bei großen Staffeln bleibt die Oberfläche flüssig
- Beim Start werden die Dateien höchstens 6 gleichzeitig gelesen (statt alle auf einmal); ein Reiter im Hintergrund fragt nur alle 5 Sekunden ab

**Design**
- Kopfzeile am Handy kompakter (etwa 15 px niedriger)

**Tests**
- Neu: Go-Tests für Auftragsliste (Strippen, Begrenzen, Zähler), ETag/gzip, Größenangaben der Untertitel; 6 weitere Fälle in `test-trkplan.js` (Forced erraten, Vorauswahl, eigene Entscheidung gewinnt)

## 0.1.7 – 2026-10-18

**Geändert: Startseite aufgeräumt**
- **Kopfzeile:** „Konvertieren“, „Umbenennen“ und „Verlauf“ sitzen jetzt dort und gelten in jeder Ansicht (am Handy als eigene Zeile unter den Welten); am Verlauf-Knopf zeigt ein Zähler die laufenden und wartenden Aufträge
- **Start und Schritte 1–6 sind auf der Startseite ausgeblendet** und erscheinen erst, wenn man den Assistenten startet
- **Oben auf der Startseite statt des Kreises mit den Zahlen: der aktuelle Auftrag** („Datei 4 von 13“, Dateiname, Fortschrittsbalken, Speed/fps/Restzeit, Schreiben/Lesen mit den grünen Haken, bei mehr als einem Auftrag zusätzlich „Gesamt“); bei parallelen Aufträgen nur die gerade aktuelle Datei. Ohne Auftrag steht dort „Gerade nichts los“; die Live-Auslastung bleibt daneben
- **Hardware** und **Gewonnener Platz** sind gleich groß
- **Die Warteschlange ist in den Verlauf umgezogen** (Seite „Verlauf“: oben laufende und wartende Aufträge mit „Parallel“ und „Alle abbrechen“, darunter die beendeten). Beendete Aufträge verlassen die Warteschlange sofort und stehen im Verlauf; „Fertige entfernen“ entfällt. Der Verlauf zeigt jetzt auch die Bestätigung (✓) für Hardware-Schreiben und -Lesen

## 0.1.6 – 2026-10-18

**Neu: „Audio & Untertitel“ neu gebaut (Videowelt)**
- **Gruppen statt Einzeldateien:** alle Dateien werden nach ihren **Sprachen** zusammengefasst (z. B. „22 Folgen: Deutsch, Englisch, Untertitel Deutsch/Englisch“ und „2 Folgen: nur Englisch“). Je Gruppe stehen die Sprachen als Haken (gilt für die ganze Gruppe), eine Vorschau „Was passiert“ (Beispiel-Datei) und die Dateiliste. Abweichende Gruppen sind markiert. Oben steht die Gesamtwirkung („12 Spuren entfernt, 5 umgewandelt …“)
- **Umschalter Gruppen / Tabelle / Einzelne Dateien:** die **Tabelle** zeigt alle Dateien als Zeilen und alle Sprachen als Spalten mit Haken (Spaltenhaken gilt für alle Dateien); „Einzelne Dateien“ sind die bisherigen Spurkarten
- **Regeln nach Format** (Ton und Untertitel): z. B. „nur DTS → umwandeln in AC-3 192 kbit/s je Stereo-Paar, alles andere unverändert“, auch nach Kanälen (Surround/Stereo), „entfernen“ und für Untertitel „Bild-Untertitel (PGS/VobSub) entfernen“. Die erste passende Regel gewinnt, eigene Änderungen gehen vor. Das Programm **schlägt Regeln vor**, wenn es passende Spuren findet (DTS, TrueHD, Bild-Untertitel). Die Regeln sind als **Voreinstellung speicherbar**
- **Sprach-Wünsche** (Einstellungen → Audio & Untertitel): Rangliste wie bei p5assets (Ziehgriff, ▲ ▼, ✕, „Sprache hinzufügen“) für: Ton behalten, Standard-Ton („Deutsch, sonst Englisch“), Untertitel behalten, Standard-Untertitel (z. B. „Deutsch (Forced)“ zuerst). Das Programm setzt das im Schritt automatisch (abschaltbar, jede Spur änderbar); die Tipps berücksichtigen es. Hat eine Datei keine der gewünschten Sprachen, wird nichts entfernt (Hinweis)
- „Nur diese Sprachen behalten“ am Anfang des Schritts entfällt (steckt in den Sprach-Wünschen); die Wirkung steht auch in der Zusammenfassung
- Beschriftung: „Forced (erzwungene Untertitel)“ statt „Nur bei fremdsprachigen Stellen zeigen (Forced)“

**Behoben**
- **Bevorzugter Encoder** (Einstellungen → Hardware) wirkte nur beim allerersten Besuch: „Automatisch“ nimmt jetzt den bevorzugten Encoder, wenn er für den Codec nutzbar ist (Auswahl heißt dann „Automatisch (bevorzugt: Intel Quick Sync)“); eine bewusst gewählte Hardware im Assistenten gilt immer. Auch „Zurücksetzen“ stellt nicht mehr auf „schnellste verfügbare“ zurück
- „Wird verwendet“ zeigt den Encoder zusammen mit dem Hardware-Namen (z. B. `hevc_qsv` · Intel Quick Sync)

**Intern**
- `web/trkplan.js`: die Berechnung (Regeln, Wünsche, Standard-Spur, Gruppen) ist reine Logik und wird mit `tools/test-trkplan.js` getestet (auch in der CI); neue UI-Prüfung `tools/ui-check-trkgroups.js`
## 0.1.5 – 2026-10-17

**Neu**
- **Verlauf der Konvertierungen** (Startseite → „Verlauf“, Adresse `#history`): die letzten **100** beendeten Aufträge je Welt (Audio und Video getrennt), gespeichert in `/config` (`history.json`), bleibt nach „Fertige entfernen“ und nach einem Neustart erhalten. Je Eintrag: Datum, Dateiname, Ergebnis (fertig, Fehler, abgebrochen, übersprungen), Größe vorher/nachher, Dauer; aufklappbar mit Quelle, Ziel, Encoder, Prüfergebnis, Warnungen und bei Fehlern ffmpeg-Befehl und Log. Suche, Filter nach Ergebnis und Zeitraum, **CSV-Export** (für Excel), „Verlauf leeren“ (mit Rückfrage, nur die gewählte Welt). Ohne beschreibbares `/config` bleibt der Verlauf nur im Arbeitsspeicher (Hinweis auf der Seite)

**Geändert**
- **Schonfrist („Papierkorb“) für Quelldateien wieder entfernt** (aus 0.1.4): „Quelldatei löschen“ löscht nach bestandener Prüfung sofort und endgültig. Die Prüfungen A (Spuren & Größe) und B (Decode-Test) bleiben
- **Ersetzen (Benennen und Umbenennen): „Regex“ und „Aa“ entfernt**: gesucht wird genau der eingegebene Text (Sonderzeichen wie `[` oder `(` sind normale Zeichen), Groß-/Kleinschreibung ist egal. Gespeicherte Regeln mit den alten Feldern werden weiter geladen, die Felder werden ignoriert

## 0.1.4 – 2026-10-17

**Neu**
- **Kontrolle der fertigen Datei, bevor das Original gelöscht wird** (Zusammenfassung → „Ergebnis prüfen & Original“, je Welt getrennt, Standardauswahl in Einstellungen → Allgemein):
  - Immer: die neue Datei muss lesbar sein und (fast) die gleiche Laufzeit haben (wie bisher, jetzt auch ohne „Quelldatei löschen“)
  - **A – Spuren & Größe** (standardmäßig an): alle gewählten Video-/Audio-/Untertitelspuren sind im Ergebnis, die Datei ist nicht absurd klein
  - **B – Decode-Test** (standardmäßig an): ffmpeg liest das ganze Ergebnis einmal durch und meldet beschädigte Stellen; die Warteschlange zeigt dabei „prüfe Ergebnis …“
  - **C – Schonfrist** (nur mit „Quelldatei löschen“, sonst ausgegraut): das Original wird nicht sofort gelöscht, sondern in den Ordner „p5converter-gelöscht“ neben der Quelle verschoben und nach 1–90 Tagen (einstellbar, Standard 7) endgültig entfernt (stündlich geprüft, auch nach einem Neustart)
  - Neben jeder Kontrolle steht in Worten, wie viel länger es dauert („kaum länger“, „etwas länger“, „viel länger“, Schätzwerte)
  - Fällt eine Prüfung durch, bleibt das Original liegen und der Auftrag zeigt eine Warnung; bestandene Prüfungen stehen als „✓ geprüft“ am Auftrag
- **Automatischer CRF-Vorschlag** im Video-Schritt: Auswahl „Art des Materials“ (Standard, aktueller Film, altes Material mit Korn, Anime, Zeichentrick, Heimvideo); der Regler wird mit einem Startwert vorausgefüllt, mit kurzer Begründung und „Empfehlung setzen“. Werte aus Anleitungen und Foren (bei Bereichen der niedrigere Wert): x265 20, x264 18, AV1 24; Anime/Zeichentrick −4, Material mit Korn −2, 720p und kleiner −1. Abschaltbar in Einstellungen → Allgemein
- `tools/precheck.sh`: Vorprüfung vor jedem Push (gofmt, vet, Windows-Build, go.mod, JS-Syntax, eingebettete Dateien, Versionsstellen, YAML, Tests)

**Geändert**
- „Quelldatei löschen“ steht jetzt im letzten Schritt (Zusammenfassung) und wird bewusst **nicht mehr gemerkt**: bei jedem Besuch aus, je Welt getrennt
- CI: ein neuer Push auf denselben Pull Request bricht den veralteten Lauf ab

## 0.1.3 – 2026-10-16

**Behoben (Windows-App, nur `dev`)**
- **Hardware wurde nicht angezeigt, beim Start erschien „Start fehlgeschlagen: Cannot read properties of null (reading 'find')“**: Das App-Fenster fragt schon, bevor die Hardware-Erkennung fertig ist (Windows: ca. 3 s); der Server lieferte dann `null` statt leerer Listen und die Oberfläche brach ab. Jetzt liefert der Server immer leere Listen, die Oberfläche kommt auch mit unvollständigen Antworten zurecht und zeigt „Erkennung läuft …“
- **„Beenden“ erschien erst sehr spät**: Der Knopf und die Fußzeile erscheinen jetzt sofort beim Start, unabhängig von der Hardware-Erkennung
- **NVIDIA: ältere ffmpeg-Version** (6.1.1 von gyan.dev, dieselbe Reihe wie im getesteten Docker-Image) statt der neuesten (9.0): sie braucht nur die NVENC-Schnittstelle 12.1 (Treiber ab ca. 531) statt 13.1 und läuft mit viel mehr NVIDIA-Treibern
- **Verständliche Meldung, wenn der NVIDIA-Treiber zu alt ist** („Dein NVIDIA-Treiber ist zu alt für NVENC: er kann NVENC 12.0, dieses ffmpeg braucht … Bitte den Treiber aktualisieren“) und wenn keine NVIDIA-Grafik/kein Treiber da ist, statt der rohen ffmpeg-Zeilen

**Neu**
- Fehler der Oberfläche werden ins Protokoll des Programms geschrieben („Fehler in der Oberfläche: …“), damit sie auch ohne Entwicklerwerkzeuge sichtbar sind
- Tests: UI-Prüfung mit unvollständiger Hardware-Antwort (hätte den Fehler gefunden), Go-Tests für leere Listen und die NVIDIA-Meldung; der GUI-Test in der CI verzögert die Erkennung künstlich und prüft, dass kein Fehler auftritt

## 0.1.2 – 2026-10-16

**Neu (nur Branch `dev`)**
- **Windows: Symbol im Infobereich (Tray)** mit „p5converter öffnen“ und „Beenden“ (Rückfrage, wenn noch Aufträge laufen); Klick auf das Symbol zeigt das Fenster
- **Das Schließen-Kreuz versteckt nur das Fenster**: p5converter und laufende Aufträge laufen im Infobereich weiter; ein zweiter Start oder das Symbol holt das Fenster zurück; beendet wird über das Symbol oder den Knopf „Beenden“ in der Oberfläche
- **GUI-Test in der CI unter echtem Windows**: startet die App mit Fenster, prüft über die WebView2-Schnittstelle, dass die Oberfläche geladen ist (inkl. Bild als Artefakt `gui-test`), dass Schließen nur versteckt und dass der zweite Start das Fenster zurückholt
- Bei einer Versions-Vorabversion vom Branch `dev` (z. B. `v0.2.0-dev`) hängt die CI die `p5converter-setup.exe` als Anhang an; sonst liegt sie immer in der laufenden Vorabversion `dev-latest`

## 0.1.1 – 2026-10-16

**Neu (nur Branch `dev`)**
- **Windows-App** (Variante B): `p5converter-setup.exe` – **eine einzige Datei** mit Programm, ffmpeg und Installer; die Weboberfläche läuft in einem **eigenen App-Fenster** (Microsoft Edge WebView2, gleiches Aussehen wie im Browser), eigenes Programmsymbol, Installation nur für den Benutzer ohne Administrator-Abfrage (Startmenü, optional Desktop-Symbol und Autostart), die WebView2-Komponente wird nur bei Fehlen nachinstalliert
- Hardware wird automatisch erkannt (Intel Quick Sync, NVIDIA NVENC, AMD AMF per echtem Test-Encode; für Quick Sync zusätzliche Windows-Startvarianten über Direct3D 11/DXVA2)
- Links nach außen (z. B. GitHub) öffnen im Standardbrowser; ein zweiter Start holt das vorhandene Fenster nach vorn; beim Beenden werden laufende ffmpeg-Prozesse mit beendet
- Die CI baut den Installer auf Windows, testet Server, Hardware-Erkennung und Laufwerksliste unter echtem Windows sowie Installation und Deinstallation und veröffentlicht die Datei als laufende Vorabversion **`dev-latest`** (nur vom Branch `dev`)
- Einstellungen → Hardware: Hilfetext für Windows

**Geändert**
- Hilfsprogramme (ffmpeg, ffprobe, …) starten unter Windows ohne aufblitzendes Konsolenfenster

## 0.1.0 – 2026-10-16

**Erste getestete Vorabversion (Pre-Release)** – Quick Sync und VAAPI laufen auf echter Hardware; Ablauf, Spuren-Editor, Statistik, Neuigkeiten und Oberfläche sind abgenommen.

**Neu**
- **Zwei Kanäle wie bei p5assets**: Image `:dev` (Branch `dev`, zum Testen) und `:latest` (Branch `main`, stabil); eigene Unraid-Vorlage `unraid/p5converter-dev.xml` für `:dev`
- Neue Funktionen kommen zuerst auf `dev` und werden erst nach Freigabe nach `main` übernommen

**Geändert**
- Version 0.1.0 (Sprung der mittleren Stelle) → Tag und Pre-Release; zusätzlich Pre-Release `v0.1.0-dev` vom Branch `dev`

## 0.0.10 – 2026-10-16

**Neu**
- **Audio & Untertitel verständlich** (Variante C): Der Schritt sagt zuerst, dass nichts geändert werden muss. Jede Spur ist eine Karte mit Klartext („Deutsch · Dolby Digital 5.1 · 6 Kanäle“), Behalten-Häkchen und bei Ton „So lassen (empfohlen) / Kleiner machen (neu kodieren)“; Titel, Sprache (Auswahl mit Namen), Forced und „startet automatisch“ stehen hinter „Erweitert“. **Tipps zu dieser Datei** per Knopfdruck: nur Deutsch und Englisch behalten, Forced-Untertitel ohne Markierung markieren, fehlende Sprache festlegen
- Beim Kleinermachen sind **Format und Bitrate vorausgefüllt** (AAC 160 kbit/s je Stereo-Paar) und die **Zielbitrate wird angezeigt** (z. B. 5.1 → 480 kbit/s); Warnung bei verlustfreiem Ton (TrueHD, FLAC, DTS-HD)
- **Gewonnener Platz strikt je Welt**: Audio zeigt nur Audio, Video nur Video; „Zurücksetzen“ (mit Rückfrage) je Welt; „seit“-Datum je Welt (alte Zählung wird übernommen)
- **Neuigkeiten wie bei p5assets**: nach einem Update einmal pro Version ein kurzer Hinweis („Neu in Version X“ mit den Überschriften, „Alle ansehen“/„Schließen“); der Merker liegt auf dem Server (alle Geräte); bei frischer Installation kein Hinweis; die Liste bleibt in der Fußzeile, der rote Punkt entfällt
- **GPU-Anleitung** in der Unraid-Vorlage, in der README und unter Einstellungen → Hardware („Wie schalte ich meine GPU frei?“): Intel/AMD brauchen `/dev/dri` (schon eingetragen), NVIDIA zusätzlich `--runtime=nvidia`

**Geändert**
- Beschriftungen im Schritt „Audio & Untertitel“ in Alltagssprache („Was soll mit dem Ton passieren?“, „Unverändert lassen (empfohlen)“, Codec-Namen mit Erklärung, Sprachcodes-Hinweis)
- Weitere Sprachcodes werden erkannt (da, no, fi, cs, hu, el, ar, hi)

**Behoben**
- Info-Text zur Audio-Bitrate nannte für 5.1 fälschlich „2,5×“; tatsächlich Wert × Kanäle ÷ 2 (5.1 = 3×)

## 0.0.9 – 2026-10-16

**Neu**
- **Audio & Untertitel in einem Schritt**: Regeln für alle Dateien (Standard Passthrough) plus **Spurtabelle** je Datei mit Behalten, Aktion (Standard / kopieren / **einzelne Tonspur neu kodieren** mit Codec und kbit/s), **Titel**, **Sprache** (ISO 639-2, wie Plex sie liest), **Forced**, **Standard**; „Alle auswählen/abwählen“, „Auf alle Dateien anwenden“, Warnungen (kein Ton mehr, Forced in MP4). Der Dialog „Spuren“ entfällt, die Dateiliste zeigt nur noch „n Spuren geändert“
- **Alles zurücksetzen** (je Welt, mit Rückfrage): Dateien, Ziel, Benennung und Einstellungen zurück auf „Remux als MKV“ bzw. „Remux als FLAC“; laufende Aufträge bleiben
- **Ziehen zum Aktualisieren** in der Home-Bildschirm-Web-App (wie p5assets)
- **Lesen per VAAPI und NVIDIA nachweisbar**: durchgängige Hardware-Kette (`scale_vaapi`/`scale_cuda`), bei Fehlschlag Ausweichkette (Bilder zurück in den Arbeitsspeicher → CPU); gelingt der erste Weg, zeigt die Warteschlange „Lesen: … ✓“
- „Alle auswählen/abwählen“ auch im Datei-Browser und bei den Vorschlägen der Voreinstellungen
- Erklärzeile unter „Wenn Datei existiert“; Überschreiben in Warnfarbe

**Geändert**
- „Wenn Datei existiert“: verständliche Texte („Beide behalten, neue Datei nummerieren“ …) auch in Zusammenfassung, Hilfe und README
- Voreinstellungen nur noch im Schritt „Video“ bzw. „Einstellungen“ wählbar; Hinweis, dass sie auch Benennen setzen
- **Hardware-Kachel** aufgeräumt (Startseite und Einstellungen): eine Zeile je Hardware, Nutzbares zuerst, „Nicht nutzbar“ eingeklappt, Gründe unter „Warum?“, Plattformfremdes ausgeblendet
- **Intel-Anzeige**: Status „Quick Sync: Leerlauf/aktiv“ statt Prozentzahl, mit Glättung
- „Neuigkeiten“ nur noch in der Fußzeile (mit rotem Punkt bei Neuem)
- **Tab-Icon**: versionierte Icon-Adressen (`?v=<Version>`), `/favicon.ico`, eigene 32/48-px-Tab-Icons, Seite und Icons ohne Zwischenspeicher

**Behoben**
- Farbflackern (kurz Grün) beim Laden: die Weltfarbe wird jetzt vor dem ersten Zeichnen gesetzt

## 0.0.8 – 2026-10-15

**Geändert**
- **App-Icon**: Abzeichen unten rechts sind jetzt **zwei exakt zentrierte Scheiben** – silberne Audio-CD und blaue Blu-ray – statt der zwei Pfeile; alle Größen neu (Favicon, 192/512, Apple-Touch-Icon für die iPhone/iPad-Web-App, Unraid-Icon `unraid/icon.png`)
- Das Icon steht auch in **Einstellungen → Info**, in der **README** und im **Release-Text**
- Icon-Skript `tools/icons/make_icons.py` erzeugt beide Apps (p5converter: Discs, p5assets: oranger Flammen-Komet)

## 0.0.7 – 2026-10-15

**Neu**
- **Log-Seite wie bei p5assets** (Kopfzeile: Terminal-Symbol): Logdatei wählen (aktuelle + rotierte), Stufenfilter (DEBUG/INFO/WARNING/ERROR), Suche, Live-Nachladen, Auto-Scroll, „Ganze Datei laden“, Download, „Leeren“; **Zähler** am Symbol für neue Warnungen/Fehler seit dem letzten Besuch
- **Protokoll** in `/config/logs/p5converter.log` (rotierend, 2 MB × 4; ohne `/config` nur im Speicher): Start und Ordner, Hardware-Erkennung, Aufträge (eingereiht/gestartet/fertig/abgebrochen/Fehler, Ausweichversuche mit ffmpeg-Meldung), Anmeldung, Einstellungen, Umbenennen, Aufräumen; **Passwörter, Sitzungs-Cookies und Tokens werden geschwärzt**
- **App-Icon** im Aufbau von p5assets (Matrix-Regen, Poster-Rahmen, „p5“, etwas kleiner) mit **Abzeichen aus zwei Pfeilen** unten rechts; alle Größen (Favicon, 192/512, Apple-Touch-Icon für iPhone/iPad-Web-App, Unraid-Icon); SVG-Quelle und Erzeugungs-Skript in `tools/icons/`

**Geändert**
- Kopfzeile: Log- und Einstellungen-Knopf nur noch als Symbol (wie bei p5assets)
- Die Konsole schreibt im selben Format wie das Log

## 0.0.6 – 2026-10-15

**Neu**
- **Ablauf in Schritten je Welt** (Variante C: Reiter + Zurück/Weiter): Startseite → Dateien → Ziel → Benennen → Einstellungen → Zusammenfassung; Video: Video-Einstellungen und Audio & Untertitel als eigene Schritte, Audio: ein Schritt „Einstellungen“; ein Schritt pro Bildschirm auf Handy/iPad
- **Startseite**: Statistik, Auslastung, Hardware (Video), **gewonnener Platz**, Warteschlange und die Knöpfe „Konvertierung starten“ und „Umbenennen starten“; nach dem Start geht es automatisch zurück zur Startseite
- **Zusammenfassung** vor dem Start (Dateien, Ziel, Benennen mit Beispielname, Einstellungen, Warnungen, „Ändern“ springt zum Schritt) mit „Als Voreinstellung speichern“ und „Konvertierung starten“
- **Gewonnener Platz**: Summe aus Größe vorher minus nachher aller fertigen Dateien, getrennt für Audio und Video, dauerhaft in `/config/stats.json` (zählt ab diesem Update)

**Geändert**
- „Umbenennen“ wandert aus der Kopfzeile auf die Startseite („Umbenennen starten“)
- Voreinstellungs-Chips stehen als Leiste über den Schritten (nicht auf der Startseite und Zusammenfassung)
- „Dateiname-Zusatz“ gehört jetzt zum Schritt „Benennen“
- UI-Prüfungen (`tools/ui-*.js`) laufen über die Schritte und prüfen alle Ansichten

## 0.0.5 – 2026-10-15

**Neu**
- **Warteschlange je Welt**: Audio und Video haben je eine eigene Warteschlange (eigene Anzahl paralleler Aufträge, Zähler und Fortschrittsring, „Alle abbrechen“/„Fertige entfernen“ nur für die gewählte Welt); Zähler am Welt-Knopf für Aufträge der anderen Welt
- **Farben der Auftragskarten und Kacheln**: grün = geklappt, gelb = Hinweis/Ausweichweg/abgebrochen, rot = Fehler; „Lesen“ bekommt wie „Schreiben“ einen Haken, wenn ffmpeg den Hardware-Decoder bestätigt hat (z. B. `hevc_qsv`)
- **Aufräumen**: beim Abbrechen/Fehler werden `.part`-Datei und vom Auftrag neu angelegte leere Ordner entfernt; `.part`-Reste eines Absturzes werden beim nächsten Start entfernt (`/config/partials.json`, nur selbst angelegte Dateien); Hinweis am „Abbrechen“-Knopf

**Geändert**
- **Auslastungsanzeige** wird dauernd live gemessen (auch im Leerlauf, alle 3 s), Balken gleiten statt zu springen; ohne aktuelle Messung steht „keine Messung“; Intel-Wert heißt ehrlich „Grafik aktiv“ (gesamte Grafik, nicht nur Video)
- **Parallele Aufträge** je Welt in den Einstellungen (Audio/Video)
- Namensmuster, Dateiname-Zusatz und Ersetzungen gelten **je Welt getrennt** (Audio/Video) und gehören zu den Voreinstellungen

**Behoben**
- **„+ Ersetzung“** brachte gelöschte Zeilen wieder zurück (alte Liste im Knopf); Audio und Video teilten sich dieselben Ersetzungen
- Die Auslastung blieb nach einem Auftrag auf dem letzten Wert stehen (CPU 14 %, Videoeinheit 100 % im Leerlauf), weil nur während Aufträgen gemessen wurde

## 0.0.4 – 2026-10-15

**Neu**
- **Umbenennen**: Namensmuster mit Variablen (`{title}`, `{year}`, `{res}`, `{codec}`, `{bit}`, `{container}`, `{date}`, `{filename}` und Audio-Tags) und **Suchen & Ersetzen** (mehrere Regeln, optional Regex und Groß-/Kleinschreibung) im Bereich „Ziel“ – für Audio und Video, mit Live-Vorschau; Muster und Regeln gehören zu den Voreinstellungen
- **Seite „Umbenennen“** (Kopfzeile): Dateien ohne Konvertierung umbenennen, mit Vorschau; überschreibt nie, verschiebt nie, bleibt innerhalb der erlaubten Ordner
- **Quick Sync lesen und schreiben**: Hardware-Decoding mit durchgängiger Hardware-Kette (`vpp_qsv` für Verkleinern/10 Bit); danach zwei weitere Wege (Bilder zurück in den Arbeitsspeicher, CPU liest); Anzeige „Schreiben: Quick Sync · … ✓“ und „Lesen: Hardware/CPU“ getrennt
- Symbole als einfarbige SVGs im Theme (größeres Zahnrad, Stern bei Neuigkeiten, Matrix-Diskette)

**Geändert**
- Standard-Voreinstellungen auf je eine reduziert: „Remux als MKV“ (Video) und „Remux als FLAC“ (Audio)
- „Neu“ in der Kopfzeile heißt jetzt „Neuigkeiten“
- Keine bunten Emojis mehr in der Oberfläche (Ausnahme: die Planeten); „GPU“ durch verständlichere Begriffe ersetzt (Quick Sync steckt in der Intel-CPU)
- Fehlgeschlagene Zwischenversuche (z. B. HW-Decoding) erscheinen nicht mehr als roter Fehler, sondern unter „Details → Frühere Versuche“; ein Fehler wird nur angezeigt, wenn alle Wege scheitern

**Behoben**
- Quick-Sync-Decoding scheiterte bei h265-Quellen mit Verkleinern/10 Bit mit „Function not implemented“ (Software-Filter bekamen GPU-Bilder)
- Die Fehlermeldung des ersten Versuchs blieb beim laufenden zweiten Versuch stehen

**Hinweis (Unraid)**: Zeigt ein bestehender Container noch „Passwort (optional)“ (`P5_PASSWORD`), den Eintrag mit REMOVE löschen – die Variable wird nicht mehr benutzt.

## 0.0.3 – 2026-10-15

**Neu**
- **Einstellungen** (Zahnrad oben rechts, am Handy als Liste mit Gruppen): Allgemein (Startansicht, Standard-Zielordner, parallele Aufträge, Neuigkeiten), Welten & Farben (Name, Farbe/Planet, Reihenfolge), Voreinstellungen, Hardware (bevorzugter Encoder, Erkennung, Diagnose), Anmeldung, Info
- **Voreinstellungen** für Audio und Video: Knopf „💾 Als Voreinstellung speichern“ neben „Konvertierung starten“; in den Einstellungen anlegen/umbenennen/sortieren/duplizieren/löschen, „Vorschlag“ an/aus (erscheint oben im Einstellungs-Panel), „✎ Werte“ bearbeitet eine Voreinstellung im Konverter, „Standard wiederherstellen“; neue Audio-Voreinstellungen
- **Anmeldung wie bei p5assets**, im Browser angelegt (Einstellungen → Anmeldung): Anmeldefenster mit „Angemeldet bleiben (30 Tage)“, Spaßmeldung nach falschem Passwort (abschaltbar), Passwort nur als Hash, Sitzungs-Cookie, Bremse bei Fehlversuchen, „Passwort vergessen?“ (`p5converter auth reset`, `P5_AUTH_RESET=1` oder `/config/auth.json` löschen)
- **Einstellungen dauerhaft auf dem Server** im neuen Pfad `/config` (gilt auf allen Geräten); ohne diesen Pfad zeigt die Oberfläche einen Hinweis
- **Hardware-Diagnose**: Ergebnis jedes Test-Encodes, `vainfo`-Zusammenfassung, GPUs und Render-Geräte; „📋 Diagnose kopieren“

**Geändert**
- **Quick Sync auf älteren Intel-Chips** (Gen 8–11, z. B. i9-9900): das Image enthält jetzt zusätzlich die Media-SDK-Runtime `libmfx1`; die Erkennung probiert mehrere Startvarianten (automatisch, `qsv=hw`, über VAAPI-Gerät) und nutzt die funktionierende auch beim Konvertieren; verständlichere Fehlermeldung
- **Unraid-Template**: neuer Pfad „Einstellungen“ (`/config`), sichtbarer Device-Eintrag `/dev/dri` statt Extra-Parameter; Eintrag „Passwort (optional)“ und `P5_PASSWORD` entfernt
- Parallele Aufträge bis 8; Farben und Welten-Namen stammen aus den Einstellungen
- Passwortfelder im Stil der Oberfläche

**Entfernt**
- `P5_PASSWORD` (Basic-Auth) – ersetzt durch die Anmeldung in der Oberfläche

## 0.0.2 – 2026-10-15

**Neu**
- Neues Design in der Linie von p5assets: Matrix-Theme mit Leuchteffekten, Farbe und Planet pro Welt (Audio grün, Video violett) mit Wurmloch-Flug beim Wechsel
- Übersicht oben: Fortschrittsring, Zähler (In Liste, Wartet, Läuft, Fertig, Fehler) und Live-Auslastung von CPU und GPU
- Handy und iPad: eigene Anordnung für Hoch- und Querformat, schwebende Startleiste, Spurenliste als Karten; als Web-App zum Home-Bildschirm hinzufügbar (Manifest, Icons, Safe-Areas)
- Fußzeile mit Version, Branch, Commit und ffmpeg-Version; Neuigkeiten-Anzeige (Knopf „Neu“ mit Punkt bei neuer Version)
- Meldungen als Toasts statt Text neben dem Knopf
- `CHANGELOG.md`, Versionsdatei (`internal/version`), Arbeitsregeln (`CLAUDE.md`) und Aufgabenliste (`TODO.md`)

**Geändert**
- Unraid-Template: bis zu **2 Audio-Ordner** (`/audio1`, `/audio2`) und **4 Video-Ordner** (`/video1` … `/video4`), alle optional; nicht eingehängte Ordner werden in der Dateiauswahl ausgeblendet
- Standard-Port ist jetzt **8787** (Programm, Docker, Unraid-Template; im Template Container-Port und Mapping anpassen)
- Info-Punkte (ⓘ) im neuen Stil, Popover bleibt beim leichten Scrollen auf dem Handy stehen
- Docker-Build übernimmt Branch, Tag und Commit in die Versionsanzeige
- Die CI prüft im Smoke-Test zusätzlich Version, Neuigkeiten, Manifest und Icons

**Behoben**
- Abgebrochene Aufträge zeigten einen ffmpeg-Logtext als Fehler an

## 0.0.1 – 2026-10-15 (Pre-Release)

**Neu**
- Erste Version: Audio-Welt (MP3, Ogg, Opus, AAC, FLAC, WAV) und Video-Welt (MKV/MP4, x264/x265/AV1/VP9, CRF, 10 Bit, Auflösung, Audio-/Untertitel-Spuren)
- Hardware-Erkennung per Test-Encode (Quick Sync, NVENC, VAAPI, AMF) mit Nachweis der Nutzung
- Info-Hilfe zu jeder Einstellung, Docker-Image und Unraid-Template
