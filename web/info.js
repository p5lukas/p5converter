'use strict';
// Anfänger-Erklärungen für jede Einstellung. Schlüssel = id des Bedienelements (oder data-info).
const exPair = (n, a, b, alt) => `<div class="exrow"><figure><img src="img/ex-${n}-vorher.jpg" alt="${alt[0]}" loading="lazy"><figcaption>${a}</figcaption></figure><figure><img src="img/ex-${n}-nachher.jpg" alt="${alt[1]}" loading="lazy"><figcaption>${b}</figcaption></figure></div>`;
const exNote = '<p class="muted small">Nachgestelltes Beispielbild (selbst gemalt und mit denselben Filtern gerechnet), kein Foto. Wie es bei deiner Datei aussieht, zeigt die Vorschau.</p>';
export const INFO = {
  destWay: {t: 'Speichern: neben dem Original, anderer Ordner oder ersetzen', b: `<p>Eine Frage, drei Wege:</p>
    <ul><li><b>Neben dem Original:</b> Die neue Datei steht im selben Ordner, das Original bleibt. Gibt es den Namen schon, bekommt die neue Datei eine Nummer, z. B. „Lied (2).mp3“, nichts wird überschrieben.</li>
    <li><b>In einem anderen Ordner:</b> Die neue Datei kommt in den Ordner, den du wählst (mit oder ohne Unterordner). Das Original bleibt unberührt, löschen ist hier nicht nötig.</li>
    <li><b>Original ersetzen:</b> Die neue Datei nimmt den Platz des Originals ein. Heißen beide gleich, wird getauscht, sonst wird das Original gelöscht. Beides erst, <b>nachdem</b> die neue Datei fertig ist <b>und die Prüfung bestanden hat</b>. Das ist endgültig (kein Papierkorb). Fällt die Prüfung durch, bleibt das Original liegen.</li></ul>
    <p class="muted small">„Schon umgewandelte überspringen“: Ist die Zieldatei schon da, wird diese Datei nicht noch einmal umgewandelt. Nützlich, wenn du einen Ordner ein zweites Mal startest. Vorhandene Dateien überschreibt das Programm nicht mehr.</p>`},
  outMode: {t: 'Speicherort', b: `<p>Wohin die fertige Datei geschrieben wird.</p>
    <ul><li><b>Neben der Quelldatei:</b> Die neue Datei liegt im selben Ordner wie das Original. Praktisch für ein paar Dateien.</li>
    <li><b>Eigener Ordner:</b> Alles landet in einem Ordner deiner Wahl, z. B. <code>/output</code>. Besser bei großen Sammlungen – dein Original-Ordner bleibt sauber.</li></ul>
    <p class="ex">Das Original wird nie verändert (außer du aktivierst „Quelldatei löschen“).</p>`},
  outDir: {t: 'Zielordner', b: `<p>Der Ordner, in den die Ergebnisse geschrieben werden. Mit <b>…</b> kannst du ihn auf dem Server/Rechner aussuchen. Fehlt er, wird er angelegt.</p>`},
  outStruct: {t: 'Struktur', b: `<p>Nur relevant, wenn du ganze Ordner hinzugefügt hast.</p>
    <ul><li><b>Ordnerstruktur beibehalten:</b> Aus <code>Serien/Staffel1/Folge1.mkv</code> wird <code>Ziel/Serien/Staffel1/Folge1.mkv</code>.</li>
    <li><b>Alles in einen Ordner:</b> Alle Dateien landen direkt im Zielordner. Achtung: gleiche Dateinamen werden dann umbenannt/überschrieben (siehe „Wenn Datei existiert“).</li></ul>`},
  suffix: {t: 'Dateiname-Zusatz', b: `<p>Text, der an den Dateinamen vor der Endung angehängt wird. Hilft, Original und Kopie zu unterscheiden.</p>
    <p class="ex">Beispiel: Zusatz <code>_x265</code> → aus <code>Film.mkv</code> wird <code>Film_x265.mkv</code>.</p>
    <p>Leer lassen ist ok: Haben Quelle und Ziel denselben Namen, hängt das Programm automatisch „(konvertiert)“ an, damit nichts überschrieben wird. Wählst du „Original: Ersetzen“, nimmt das Ergebnis stattdessen den Platz der Quelle ein, aber erst nach bestandener Prüfung.</p>`},
  pattern: {t: 'Namensmuster', b: `<p>Legt fest, wie die neue Datei heißt – aus Variablen wie Titel, Jahr, Auflösung oder Codec. Leer = Originalname. Klicke unter dem Feld auf eine Variable, um sie einzufügen.</p>
    <p class="ex">Video: <code>{title} ({year}) [{res}][{codec}]</code><br>→ <code>Der Flug (2023) [720p][x265].mkv</code></p>
    <p class="ex">Audio: <code>{artist}/{album}/{track} - {title}</code><br>→ <code>Die Ärzte/Jazz ist anders/03 - Lied.mp3</code> (mit <code>/</code> entstehen Ordner)</p>
    <p><code>{res}</code>, <code>{codec}</code> und <code>{bit}</code> zeigen den <b>Zielwert</b> deiner Einstellungen (z. B. 720p, x265, 10bit); bei „Remux/kopieren“ den Wert der Quelle. Fehlt ein Tag, steht „Unbekannt“ (beim Titel der Dateiname).</p>`},
  renReplace: {t: 'Suchen und Ersetzen', b: `<p>Ändert Teile des Dateinamens, nachdem das Muster angewendet wurde – wie in einem Texteditor. Mehrere Ersetzungen laufen von oben nach unten.</p>
    <p class="ex">Suchen <code>WEBDL</code>, Ersetzen durch <code>WEB</code> → aus <code>Film [WEBDL-1080p]</code> wird <code>Film [WEB-1080p]</code>. „Ersetzen durch“ leer = Text löschen.</p>
    <p>Es wird genau der Text gesucht, den du eingibst (Sonderzeichen wie <code>[</code> oder <code>(</code> sind ganz normale Zeichen). Groß- und Kleinschreibung ist egal.</p>
    <p>Die Vorschau zeigt sofort das Ergebnis; Endung und Ordner bleiben unberührt.</p>`},
  exists: {t: 'Wenn Datei existiert', b: `<p>Was passieren soll, wenn es die Zieldatei schon gibt.</p>
    <ul><li><b>Beide behalten, neue Datei nummerieren:</b> Die vorhandene Datei bleibt, die neue bekommt eine Nummer, z. B. <code>Film (2).mkv</code>. Nichts geht verloren – die sicherste Wahl.</li>
    <li><b>Überspringen, vorhandene Datei nicht anfassen:</b> Die Datei wird nicht erneut umgewandelt. Gut, wenn du einen Ordner nach einem Abbruch noch einmal startest.</li>
    <li><b>Zieldatei überschreiben, vorhandene Datei ersetzen:</b> Eine schon vorhandene Zieldatei wird durch die neue ersetzt. Das Original bleibt davon unberührt (dafür gibt es oben „Original“). Das lässt sich nicht rückgängig machen.</li></ul>
    <p class="muted small">Diese Frage steht unter „Weitere Optionen“, weil sie nur selten nötig ist, zum Beispiel wenn du einen Ordner ein zweites Mal startest.</p>`},
  deleteSource: {t: 'Original', b: `<p>Unter „Name &amp; Ziel“ legst du fest, was mit dem Original passiert: <b>Behalten (beide Dateien)</b> oder <b>Ersetzen (nach bestandener Prüfung)</b>.</p>
    <p>Beim Ersetzen nimmt die neue Datei den Platz des Originals ein: Heißen beide gleich, wird die Datei getauscht; heißt die neue anders (zum Beispiel durch Ersetzungen im Namen), wird das Original <b>nachdem</b> die neue Datei fertig ist <b>und die Prüfung bestanden hat</b> gelöscht. Das ist <b>endgültig</b> (kein Papierkorb).</p>
    <p>Fällt die Prüfung durch, bleibt das Original liegen und am Auftrag steht eine Warnung.</p>
    <p>Empfehlung für Anfänger: aus lassen, erst Ergebnis ansehen/anhören, dann selbst aufräumen.</p>`},
  vfInfo: {t: 'Ergebnis prüfen & Original', b: `<p>Jede neue Datei wird immer geprüft: lässt sie sich lesen und ist sie (fast) genauso lang wie das Original?</p>
    <ul><li><b>Spuren &amp; Größe:</b> Sind alle gewählten Video-, Audio- und Untertitelspuren drin? Ist die Datei nicht absurd klein? Kostet fast keine Zeit.</li>
    <li><b>Komplett durchlesen (Decode-Test):</b> ffmpeg liest die ganze neue Datei einmal durch, ohne etwas zu speichern, und meldet beschädigte Stellen. Das geht schneller als abspielen, dauert bei langen Videos aber merklich (grob 5–10 Minuten für einen 2-Stunden-Film in 1080p, bei 4K mehr).</li></ul>
    <p>Fällt eine Prüfung durch, bleibt das Original unangetastet und der Auftrag zeigt eine Warnung. Die Zeitangaben sind Schätzwerte.</p>
    <p class="ex">Die Standardauswahl legst du in Einstellungen → Allgemein fest, getrennt für Audio und Video.</p>`},

  aFormat: {t: 'Audio-Format', b: `<ul><li><b>MP3:</b> läuft überall (Auto, Handy, alte Geräte). Sicherste Wahl.</li>
    <li><b>Opus:</b> bei kleiner Bitrate die beste Qualität, ideal für Sprache/Podcasts. Nicht jedes ältere Gerät kann es.</li>
    <li><b>AAC (M4A):</b> Standard bei Apple/iTunes, gute Qualität.</li>
    <li><b>Ogg Vorbis:</b> freies Format, gute Qualität, auf Handys seltener unterstützt.</li>
    <li><b>FLAC:</b> verlustfrei – klingt wie das Original, Dateien ca. halb so groß wie WAV. Zum Archivieren von CDs.</li>
    <li><b>WAV:</b> unkomprimiert, riesig. Nur für Audio-Bearbeitung.</li></ul>
    <p class="ex">Wichtig: Aus einer MP3 wieder eine MP3/FLAC zu machen verbessert die Qualität <b>nicht</b> – jede verlustbehaftete Umwandlung (MP3, AAC, Opus, Ogg) verschlechtert sie etwas. Wenn möglich von FLAC/WAV/CD ausgehen.</p>`},
  aMode: {t: 'Qualitätsmodus', b: `<ul><li><b>Variable Bitrate (VBR):</b> Das Programm nimmt mehr Daten für schwierige Stellen, weniger für einfache. Bei gleicher Größe meist bessere Qualität. <b>Empfohlen.</b></li>
    <li><b>Konstante Bitrate (CBR):</b> Immer gleich viele kbit/s. Nur nötig, wenn ein altes Gerät oder Streaming es verlangt – oder du die Dateigröße genau planen willst.</li></ul>`},
  aQuality: {t: 'Qualität (VBR)', b: `<p>Regler für die Qualität. Bei MP3 gilt „V“-Stufen: <b>kleiner = besser</b>.</p>
    <ul><li>V0 ≈ 245 kbit/s – sehr hoch</li><li><b>V2 ≈ 190 kbit/s – sehr gut, guter Standard</b></li><li>V4 ≈ 165 kbit/s – gut</li><li>V6 ≈ 115 kbit/s – ok für Hörbücher/Unterwegs</li></ul>
    <p>Bei Ogg Vorbis ist es umgekehrt (0–10, <b>größer = besser</b>, ca. 5 ≈ 160 kbit/s).</p>`},
  aBitrate: {t: 'Bitrate', b: `<p>Wie viele Daten pro Sekunde für den Ton benutzt werden. Mehr = besser, aber größere Datei.</p>
    <ul><li>96–128 kbit/s: Sprache, Podcasts, Hörbücher</li><li><b>192 kbit/s: gute Musik-Qualität</b></li><li>256–320 kbit/s: höchste Qualität (MP3 max. 320)</li></ul>
    <p class="ex">Ein 4-Minuten-Lied hat bei 192 kbit/s etwa 5,5 MB, bei 320 kbit/s etwa 9 MB. Opus klingt schon bei 96–128 kbit/s sehr gut.</p>`},
  aFlac: {t: 'FLAC-Kompression', b: `<p>0 = schnell, Datei etwas größer · 8 = langsamer, Datei etwas kleiner.</p>
    <p><b>Die Klangqualität ist immer identisch</b> (verlustfrei) – es ändert sich nur Zeit und Dateigröße. 5 ist ein guter Standard.</p>`},
  aWav: {t: 'WAV Bit-Tiefe', b: `<ul><li><b>16 Bit:</b> wie eine Audio-CD. Reicht für alles zum Hören.</li><li><b>24 Bit:</b> für Studio/Bearbeitung, Dateien 50 % größer.</li><li>32 Bit: nur für Spezialfälle.</li></ul>
    <p>Eine 16-Bit-Quelle auf 24 Bit zu stellen bringt keine bessere Qualität.</p>`},
  aRate: {t: 'Samplerate', b: `<p>Wie oft pro Sekunde der Ton gemessen wird.</p>
    <ul><li><b>Wie Quelle:</b> nichts ändern – <b>meist richtig</b>.</li><li>44,1 kHz: Audio-CD/Musik</li><li>48 kHz: Ton von Videos/Filmen</li></ul>
    <p>Nur ändern, wenn ein Gerät es verlangt. Höher stellen verbessert nichts.</p>
    <p class="ex">Opus unterstützt kein 44,1 kHz – dort wird automatisch 48 kHz verwendet.</p>`},
  aCh: {t: 'Kanäle', b: `<ul><li><b>Wie Quelle:</b> unverändert (meist richtig).</li><li><b>Mono:</b> ein Kanal – halbiert ungefähr die Größe. Gut für Sprache/Podcasts/Hörbücher, schlecht für Musik.</li><li><b>Stereo:</b> links/rechts. Wandelt z. B. 5.1-Surround in Stereo um.</li></ul>`},
  aCover: {t: 'Cover-Bild', b: `<p>Übernimmt das eingebettete Albumcover in die neue Datei (bei MP3, M4A und FLAC). Titel, Interpret, Album usw. werden immer übernommen.</p>`},

  vContainer: {t: 'Container (Dateityp)', b: `<p>Der „Karton“, in dem Bild, Ton und Untertitel liegen. Hat nichts mit der Bildqualität zu tun.</p>
    <ul><li><b>MKV:</b> kann alles aufnehmen (viele Tonspuren, alle Untertitel-Arten, Kapitel). <b>Empfohlen</b> für Plex/Jellyfin/Kodi/PC.</li>
    <li><b>MP4:</b> läuft auf den meisten Smart-TVs, Handys, Apple-Geräten. Aber: Bild-Untertitel (z. B. von Blu-rays/PGS) passen nicht hinein und werden entfernt, Text-Untertitel werden umgewandelt.</li></ul>`},
  vCodec: {t: 'Video-Codec', b: `<p>Die Methode, mit der das Bild komprimiert wird. Neuere Methode = kleinere Datei bei gleicher Qualität, aber langsamer und nicht überall abspielbar.</p>
    <ul><li><b>Kopieren:</b> Bild bleibt unverändert, nichts wird neu berechnet – sehr schnell, kein Qualitätsverlust. Gut, um nur in MKV zu verpacken oder Spuren zu entfernen.</li>
    <li><b>H.264:</b> läuft auf wirklich jedem Gerät. Größte Dateien der Auswahl.</li>
    <li><b>H.265 (HEVC):</b> ca. 30–50 % kleiner als H.264 bei gleicher Qualität. Läuft auf fast allen Geräten ab ca. 2016. <b>Guter Allround-Tipp.</b></li>
    <li><b>AV1:</b> noch etwas kleiner, aber auf der CPU sehr langsam; nur neue Geräte spielen es flüssig ab. Eher für Archiv und Zukunft.</li>
    <li><b>VP9:</b> ähnlich HEVC, vor allem im Web (YouTube) verbreitet.</li></ul>
    <p class="ex">Beispiel: 8 GB Film in H.264 → ca. 4–5 GB in H.265, ohne sichtbaren Unterschied.</p>`},
  vBackend: {t: 'Encoder / Hardware', b: `<p>Wer die Rechenarbeit macht.</p>
    <ul><li><b>CPU (Software):</b> beste Qualität pro Dateigröße, aber langsam und belastet den Prozessor stark. Gut für Archiv und Dinge, die du nur einmal machst.</li>
    <li><b>Hardware (Intel Quick Sync – ein Teil der Intel-CPU –, NVIDIA NVENC, AMD AMF, VAAPI):</b> oft 5–20× schneller und schont die CPU. Bei gleicher Qualität werden die Dateien aber meist etwas größer.</li></ul>
    <p><b>Automatisch</b> nimmt die schnellste Hardware, die wirklich funktioniert. Nur Einträge mit ✓ lassen sich nutzen – das Programm testet das beim Start mit einem echten Mini-Encode.</p>
    <p class="ex">Tipp: Ganze Bibliothek schnell verkleinern → Hardware. Lieblingsfilm in bester Qualität archivieren → CPU.</p>`},
  vResolved: {t: 'Wird verwendet', b: `<p>Zeigt den Encoder, den das Programm mit deinen Einstellungen einsetzt, z. B. <code>hevc_qsv</code> mit dem Schild „Intel Quick Sync“ oder <code>libx265</code> mit „CPU“. Bei „Automatisch“ gilt der bevorzugte Encoder aus Einstellungen → Hardware, sonst der schnellste verfügbare.</p>
    <p>Beim laufenden Auftrag zeigt die Warteschlange zwei getrennte Angaben: <b>Schreiben</b> (Encoder, z. B. „Quick Sync · hevc_qsv ✓“ – das Häkchen heißt: ffmpeg hat die Nutzung bestätigt) und <b>Lesen</b> (Decoder: Hardware oder CPU).</p>`},
  vCrf: {t: 'Qualität (CRF)', b: `<p>Der wichtigste Wert: Er bestimmt Bildqualität und Dateigröße. <b>Kleinerer Wert = bessere Qualität, größere Datei.</b> Meist reichen die vier Stufen; den Wert selbst stellst du mit dem Regler darunter ein.</p>
    <ul><li>H.264: 18 (sehr hoch) – <b>21–23 (gut)</b> – 28 (sichtbar schlechter)</li>
    <li>H.265: 20 – <b>23–26</b> – 30</li>
    <li>AV1: 24 – <b>28–32</b> – 38</li></ul>
    <p class="ex">Faustregeln aus der Praxis (H.265, 10 Bit, „Langsam“): Unter 18 verschenkst du Platz, ohne dass man es sieht. Etwa 20 ist bei sauberem Material kaum von der Quelle zu unterscheiden. Ab 22 fallen Fehler auf. Ein CRF-Punkt ändert die Dateigröße um etwa 10–15 %, sechs Punkte verdoppeln oder halbieren sie.</p>
    <p><b>Faustregel:</b> alle ca. +6 halbiert etwa die Dateigröße.</p>
    <p>Bei Grafikchips ist der Wert ein ähnlicher „Qualitätswert“, aber nicht 1:1 vergleichbar (ca. 20–28 üblich).</p>
    <p class="ex">Unsicher? Probier den Probeclip aus (30 Sekunden aus der Mitte) und schau dir das Ergebnis an.</p>`},
  vPreset: {t: 'Geschwindigkeit', b: `<p>Wie viel Mühe sich der Encoder gibt.</p>
    <ul><li><b>Langsam:</b> kleinere Datei bei <i>gleicher</i> Qualität, dauert länger.</li><li><b>Mittel:</b> guter Kompromiss.</li><li><b>Schnell:</b> zügig fertig, Datei etwas größer.</li><li><b>Sehr schnell:</b> am schnellsten, Datei am größten.</li></ul>
    <p>Wie das Bild aussieht, bestimmt <b>nur die Qualität</b>, nicht diese Einstellung. Bei Hardware-Encodern ist der Unterschied klein.</p>`},
  vDepth: {t: 'Bit-Tiefe (8 / 10 Bit)', b: `<p>Wie fein Farbverläufe gespeichert werden: 8 Bit = 256 Stufen pro Farbe, 10 Bit = 1024 Stufen. Fast alle Filme/DVDs/Blu-rays sind 8 Bit; 4K-Blu-rays und HDR-Material sind 10 Bit.</p>
    <p><b>Mit H.265 sind 10 Bit fast immer die bessere Wahl, auch bei 8-Bit-Quellen:</b> weniger Stufen in Verläufen (Banding), bei gleicher Qualität oft etwas kleinere Dateien, dafür rund 15 % mehr Rechenzeit. Einzige Sorge: sehr alte Fernseher und Player, die kein 10 Bit abspielen. Moderne Geräte, Plex und Jellyfin können es.</p>
    <ul><li><b>Wie Quelle (empfohlen):</b> 8-Bit-Film bleibt 8 Bit, 10-Bit/HDR bleibt 10 Bit.</li>
    <li><b>8-Bit-Datei → 10 Bit umwandeln?</b> Geht, es entstehen aber <b>keine neuen Farben</b>. Trotzdem sinnvoll bei H.265/AV1: Der Encoder rechnet genauer, es gibt weniger „Streifen“ in Himmel/Nebel/dunklen Szenen und die Datei wird oft etwas kleiner. Gut fürs Archiv. Bei H.264 bringt es kaum etwas.</li>
    <li><b>10-Bit/HDR → 8 Bit:</b> nur wenn ein Gerät nichts anderes kann. Bei HDR werden die Farben dann blass/falsch, außerdem kann Banding auftreten.</li></ul>
    <p><b>Abspielen:</b> 10-Bit-H.265 läuft auf den meisten Geräten ab ca. 2016, 10-Bit-H.264 dagegen auf vielen TVs/Handys <b>nicht</b>. Für maximale Kompatibilität: 8 Bit.</p>
    <p><b>Hardware:</b> 10 Bit geht per Grafikchip nur mit H.265/AV1 und nur bei neueren GPUs – sonst ist die Option ausgegraut.</p>
    <p class="ex">Faustregel: H.265/AV1 fürs Archiv → 10 Bit. Für alte Fernseher/Player → 8 Bit. Sonst „Wie Quelle“.</p>`},
  vHeight: {t: 'Auflösung (max. Höhe)', b: `<p>Verkleinert das Bild auf höchstens diese Höhe in Pixeln. Das Seitenverhältnis bleibt erhalten. <b>Kleineres Bild = viel kleinere Datei.</b></p>
    <ul><li>2160p = 4K · 1080p = Full HD · 720p = HD · 480p = DVD-Qualität</li></ul>
    <p class="ex">Beispiel: 4K-Film (60 GB) auf 1080p → oft nur 8–12 GB. Ein 720p-Video bei Wahl „1080p“ wird <b>nicht</b> aufgeblasen.</p>
    <p>Original = keine Änderung der Größe.</p>`},
  vHwDec: {t: 'Hardware-Decoding', b: `<p>Ein Umwandeln besteht aus <b>Lesen</b> (Quelle entpacken = Decodieren) und <b>Schreiben</b> (neu verpacken = Encodieren). Mit dieser Option macht auch beim Lesen die Hardware (z. B. Quick Sync) die Arbeit. Das entlastet die CPU.</p>
    <p>Klappt es bei einer Datei nicht, probiert das Programm automatisch andere Wege (zuletzt: die CPU liest) – du musst nichts tun und bekommst keine Fehlermeldung. In der Warteschlange steht dann „Lesen: CPU“. Im Zweifel angehakt lassen.</p>`},
  vAudioMode: {t: 'Audiospuren', b: `<ul><li><b>Passthrough:</b> Der Ton wird 1:1 kopiert – keine Qualitätsverluste, geht blitzschnell (auch Dolby/DTS-Surround). <b>Empfohlen.</b></li>
    <li><b>Neu kodieren:</b> Ton wird in ein anderes Format umgerechnet, z. B. um Platz zu sparen (DTS-HD/TrueHD sind riesig) oder weil ein Gerät das Format nicht kann.</li></ul>
    <p class="ex">Beispiel: Blu-ray mit 4 GB Ton → „AAC“ oder „Opus“ spart mehrere GB.</p>`},
  vAudioCodec: {t: 'Audio-Codec / Bitrate', b: `<ul><li><b>AAC:</b> läuft überall, guter Standard.</li><li><b>Opus:</b> sehr effizient, kleine Dateien (MKV ok, manche TVs nicht).</li><li><b>AC-3 / E-AC-3:</b> Dolby-Formate, nötig für manche Heimkino-Receiver.</li><li><b>FLAC:</b> verlustfrei, groß.</li></ul>
    <p>Die Bitrate gilt <b>je Stereo-Paar</b> (Empfehlung: AAC 160 kbit/s). Spuren mit mehr Kanälen bekommen automatisch mehr: Wert × Kanäle ÷ 2, höchstens 640. Bei 160 kbit/s sind das für Stereo 160, für 5.1 (6 Kanäle) <b>480</b> und für 7.1 (8 Kanäle) 640 kbit/s. Unter dem Feld steht, was bei dir herauskommt.</p>`},
  vSubMode: {t: 'Untertitel', b: `<ul><li><b>Passthrough:</b> alle Untertitel werden übernommen (in MKV ohne Verlust).</li><li><b>Alle entfernen:</b> keine Untertitel in der neuen Datei.</li></ul>
    <p>Einzelne Untertitel änderst du in den Ansichten darunter. Welche Sprachen bleiben, legst du in Einstellungen → Audio &amp; Untertitel fest.</p>
    <p class="ex">Hinweis: In MP4 gehen Bild-Untertitel (Blu-ray/PGS, DVD) nicht – nimm dafür MKV.</p>`},
  trkPrefs: {t: 'Sprach-Wünsche', b: `<p>Hier legst du einmal fest, welche Sprachen du haben willst. In der Tabelle „Vorher → Nachher“ wird das dann bei jeder Datei automatisch angewendet (mit dem Funkel-Zeichen markiert) – und die Tipps berücksichtigen es.</p>
    <ul><li><b>Behalten:</b> andere Sprachen werden entfernt (leer = nichts entfernen). Hat eine Datei keine deiner Sprachen, bleibt sie unverändert.</li>
    <li><b>Standard:</b> eine Rangliste. Die erste Sprache, die in der Datei vorkommt, wird zur Spur, die der Player automatisch startet (z. B. Deutsch, sonst Englisch).</li>
    <li><b>Forced:</b> „Deutsch (Forced)“ heißt: der erzwungene Untertitel, der nur bei fremdsprachigen Stellen erscheint.</li></ul>
    <p>Reihenfolge ändern: ziehen oder ▲ ▼. Die Wünsche gelten für Video.</p>`},
  conc: {t: 'Parallel', b: `<p>Wie viele Dateien gleichzeitig umgewandelt werden.</p>
    <ul><li><b>Video mit CPU: 1</b> – ein Auftrag nutzt schon alle Kerne.</li><li>Video mit Hardware: 1–2.</li><li>Audio: 2–4, geht deutlich schneller.</li></ul>`},
  setPresets: {t: 'Voreinstellungen', b: `<p>Eine Voreinstellung ist ein gespeicherter Satz von Video-Einstellungen, z. B. „H.265, Qualität Gut, 1080p“. Ein Klick auf die Kachel auf der Startseite stellt alles auf einmal ein. Für Audio gibt es keine Voreinstellungen.</p><ul><li><b>Vorschlag:</b> zeigt die Voreinstellung als Kachel auf der Startseite.</li><li><b>Bearbeiten:</b> öffnet alle Einstellungen der Voreinstellung auf einer Seite. Dateien brauchst du dafür nicht.</li></ul><p class="ex">Neu anlegen: auf der Startseite „+ Neue Voreinstellung“ wählen (der Assistent fragt alles Nötige) oder beim Konvertieren unten auf „Als Voreinstellung speichern“ klicken.</p>`},
  setBackend: {t: 'Bevorzugter Encoder', b: `<p>Welche Hardware im Konverter vorausgewählt ist. „Automatisch“ nimmt die schnellste, die wirklich funktioniert. Wählst du hier z. B. VAAPI, ist es beim nächsten Öffnen vorausgewählt (sofern du im Konverter nicht schon selbst etwas gewählt hast).</p>`},
  setAuth: {t: 'Anmeldung', b: `<p>Schützt p5converter mit Benutzername und Passwort. Das Passwort wird nur als Hash auf dem Server gespeichert.</p><p>Bei vergessenem Passwort: Befehl im Container ausführen oder die Datei in /config löschen (siehe „Passwort vergessen?“).</p><p class="ex">Im reinen Heimnetz ist die Anmeldung optional. Ist die Oberfläche von außen erreichbar, sollte sie an sein.</p>`},
  savedInfo: {t: 'Gewonnener Platz', b: `<p>Zeigt, wie viel Speicherplatz du durch das Konvertieren insgesamt gewonnen hast, getrennt für <b>Video</b> und <b>Audio</b>: Größe der Originale minus Größe der Ergebnisse. </p>
    <p>Gezählt wird jede erfolgreich fertige Datei. Wird eine Datei größer (z. B. MP3 → FLAC), zählt das als Mehrbedarf. Die Summe bleibt gespeichert (Pfad <code>/config</code>), solange dieser Pfad eingehängt ist.</p>
    <p>Mit „Zurücksetzen“ beginnt die Zählung dieser Art bei 0.</p>`},
  hwInfo: {t: 'Hardware', b: `<p>Zeigt, welche Hardware (Intel-CPU-Videoeinheit, Grafikkarte) für schnelles Umwandeln nutzbar sind. Das Programm prüft das mit echten Mini-Umwandlungen.</p>
    <p>„nicht nutzbar“ heißt: nicht vorhanden, Treiber fehlt, oder (Docker) das Gerät wurde nicht durchgereicht. Der Grund steht darunter.</p>`},
  // Ablauf und Kontrolle (0.3.2)
  stepFiles: {t: 'Dateien wählen', b: `<p>Wähle zuerst den <b>Quellordner</b> (z. B. „Filme 4K“): Der Datei-Browser öffnet sich gleich dort.</p>
    <ul><li><b>Suche:</b> tippst du mindestens zwei Buchstaben, durchsucht das Programm <b>immer auch alle Unterordner</b>. Umlaute darfst du so oder so tippen (Müller oder Mueller).</li>
    <li><b>Diesen Ordner (rekursiv):</b> nimmt alle Videos oder Lieder des Ordners samt Unterordnern mit.</li></ul>
    <p class="ex">Du kannst auch oben eine Voreinstellung wählen. Dann geht es nach der Dateiwahl direkt zu Schritt 2, „Konvertieren“.</p>`},
  tileCheck: {t: 'Danach prüfen', b: `<p>Jede neue Datei wird immer geprüft: lässt sie sich lesen, und ist sie (fast) genauso lang wie das Original? Hier wählst du mehr dazu:</p>
    <ul><li><b>Spuren &amp; Größe:</b> sind alle gewählten Spuren drin, und ist die Datei nicht absurd klein? Kostet kaum Zeit.</li>
    <li><b>Komplett durchlesen:</b> ffmpeg liest die ganze neue Datei einmal durch und meldet beschädigte Stellen. Dauert bei langen Videos merklich.</li>
    </ul><p>Ob das Original danach gelöscht wird, stellst du unter „Name &amp; Ziel“ ein („Original“). Gelöscht wird nur, wenn alle Prüfungen bestanden sind.</p>
    <p>Wird das Ergebnis bei einem neu kodierten Video <b>nicht kleiner</b> als die Quelle, schlägt die Prüfung an und dein Original bleibt in jedem Fall erhalten.</p>`},
  cardImage: {t: 'Bild verbessern', b: `<p>Alles, was das Bild <b>vor</b> dem Kodieren aufräumt, und das Feintuning für H.265. <b>Alles ist standardmäßig aus.</b> Du schaltest nur ein, was du brauchst.</p>
    <ul><li><b>Einfach:</b> wenige Schalter mit Erklärung.</li><li><b>Profi:</b> zusätzlich die einzelnen x265-Werte (psy-rd, AQ, Deblocking …).</li></ul>
    <p>Mit <b>„Vorschau mit deiner Datei“</b> siehst du ein Bild vorher und nachher, mit <b>„30 Sekunden testen“</b> (Probeclip) siehst du, was es an Größe und Zeit bringt. Zuerst wird deine Datei untersucht: Das Programm findet Ränder, Zeilensprung und HDR selbst und sagt es dir.</p>
    <p class="ex">Jede Bildkorrektur kostet Rechenzeit und greift ins Bild ein. Mehr ist nicht automatisch besser: Wenn die Quelle sauber ist, bleibt alles aus.</p>`},
  enhPro: {t: 'Einfach oder Profi', b: `<p><b>Einfach</b> zeigt nur die Schalter, die fast jeder braucht. <b>Profi</b> blendet zusätzlich die einzelnen x265-Werte ein und zeigt, welche Zeile am Ende an x265 geht.</p>
    <p>Die Profi-Werte ersetzen einzelne Werte des gewählten Materials (Realfilm / Anime). Leere Felder lassen den Wert des Materials oder den x265-Standard. Die Ansicht merkt sich dieses Gerät; die Werte selbst gehören zur Einstellung und lassen sich in Voreinstellungen speichern.</p>
    <p class="muted small">Die Werte gelten nur für H.265 auf der CPU (x265).</p>`},
  enhFine: {t: 'Material (x265-Feintuning)', b: `<p>x265 ist der Encoder, der bei „H.265 auf der CPU“ arbeitet. Er hat Dutzende Stellschrauben. Hier wählst du zwischen zwei erprobten Sätzen:</p>
    <ul><li><b>Realfilm:</b> Filme und Serien. Erhält Filmkorn und feine Details (psy-rd 1,5), Deblocking leicht schwächer.</li>
    <li><b>Anime:</b> Zeichentrick. Glättet Flächen und schützt Linien (psy-rd 0,7), mehr B-Bilder, Tuning „animation“.</li></ul>
    <p>Beide schalten <b>10 Bit</b> ein (weniger Banding), lassen das SAO-Filter aus (es verwischt Details), nutzen AQ-Modus 3 (mehr Bits für dunkle, flache Stellen) und weitere Feinheiten. Sie gelten für <b>H.265 auf der CPU</b> und sind für die Geschwindigkeit <b>„Langsam“</b> gedacht.</p>
    <p class="ex">Ehrlich: Der Unterschied ist meist klein (etwas schärfer bei gleicher Größe oder ein paar Prozent kleiner bei gleichem Eindruck) und kostet Rechenzeit. Ob es bei deiner Datei lohnt, zeigt der Probeclip.</p>
    <p class="muted small">Bei sehr körnigem Material ist H.265 ohnehin ineffizient: Dort lohnt „Rauschen mindern“ oder H.264.</p>`},
  enhQsv: {t: 'Quick-Sync-Qualitätspaket', b: `<p>Der Intel-Encoder hat nicht die vielen Stellschrauben von x265, aber ein paar, die Qualität bei gleicher Größe bringen. Das Paket schaltet sie zusammen ein:</p>
    <ul><li><b>Mehr B-Bilder und Referenzbilder</b> (<code>bf</code>, <code>refs</code>): bessere Vorhersage, kleinere Datei.</li>
    <li><b>Adaptive Bildtypen</b> (<code>adaptive_i</code>, <code>adaptive_b</code>, <code>b_strategy</code>): der Encoder wählt Bildtypen nach dem Inhalt.</li>
    <li><b>Erweiterte Bitratenregelung und Vorausschau</b> (<code>extbrc</code>, <code>look_ahead</code>): verteilt die Bits klüger über die Szenen.</li>
    <li>Bei „Langsam“ nimmt der Encoder sein Preset <code>veryslow</code>.</li></ul>
    <p>Beim Erkennen der Hardware wird <b>jede Einstellung einzeln mit deinem Treiber ausprobiert</b>. Es wird nur angeboten, was wirklich lief; was dein Treiber ablehnt, fehlt. Welche es bei dir sind, steht in „Einstellungen → Hardware → Diagnose“.</p>
    <p class="ex">Ehrlich: Das ist <b>nicht</b> die Wirkung der x265-Werte (kein psy-rd, kein SAO-Aus). Der Gewinn ist meist moderat und kostet etwas Tempo. Ob es bei deiner Datei lohnt, zeigt der Probeclip mit „mit/ohne Qualitätspaket“.</p>`},
  planWhere: {t: 'Ablauf: wo wird gerechnet?', b: `<p>Eine Umwandlung hat mehrere Schritte: <b>Lesen</b> der Datei, <b>Filter</b> (Ränder, Zeilensprung, Rauschen …), <b>Verkleinern</b> und <b>Schreiben</b>. Jeder Schritt läuft entweder auf der <b>Grafikeinheit</b> (Quick Sync) oder auf der <b>CPU</b>. Diese Zeile zeigt es vor dem Start, mit demselben Plan, den der Auftrag später benutzt.</p>
    <ul><li><b>Grün:</b> läuft in der Hardware.</li>
    <li><b>Gelb:</b> läuft auf der CPU, obwohl ein Hardware-Encoder gewählt ist. Der Grund steht dabei. Dann ist die Umwandlung langsamer, das Ergebnis aber nicht schlechter.</li></ul>
    <p>Mit Quick Sync laufen <b>Ränder entfernen, Zeilensprung (bwdif-Ersatz) und leichtes Entrauschen</b> in der Grafikeinheit, wenn dein Treiber sie beim Erkennen bestätigt hat. <b>Telecine, Verläufe glätten, starkes Entrauschen und HDR → SDR</b> brauchen die CPU. Braucht auch nur ein Schritt die CPU, rechnen alle Filter dort, weil das Bild dafür zurückgeholt werden muss.</p>
    <p class="muted small">Geht bei einer Datei ein Weg nicht (zum Beispiel lehnt der Treiber einen Filter ab), fällt das Programm zurück und schreibt das mit Grund an den Auftrag und in den Verlauf.</p>`},
  enhCrop: {t: 'Schwarze Ränder entfernen', b: `<p>Kinofilme haben oft schwarze Balken oben und unten (oder links und rechts). Sie enthalten kein Bild, kosten aber Platz und Rechenzeit. Das Programm misst die Balken an mehreren Stellen der Datei und schneidet sie ab.</p>${exPair('crop','Vorher: schwarze Balken','Nachher: abgeschnitten',['Bild mit schwarzen Balken oben und unten','Dasselbe Bild ohne Balken'])}${exNote}
    <ul><li>Geschnitten wird nur, was <b>überall</b> schwarz ist. Dunkle Szenen verfälschen das Ergebnis nicht.</li>
    <li>Jede Datei wird einzeln gemessen, auch in einem Stapel.</li>
    <li>Das Bild wird nicht verzerrt: Das Seitenverhältnis ändert sich, der Inhalt bleibt.</li></ul>`},
  enhDeint: {t: 'Zeilensprung beheben', b: `<p>Ältere Fernsehbilder (DVD, Aufnahmen vom Fernseher) bestehen aus zwei ineinander verschränkten Halbbildern. Bei Bewegung sieht man <b>Kämme</b> an den Kanten. Dieser Schalter findet das selbst heraus:</p>${exPair('deint','Vorher: Kämme an den Kanten','Nachher: bwdif',['Bewegte Kante mit Kammmuster','Dieselbe Kante ohne Kamm'])}${exNote}
    <ul><li><b>Zeilensprung (interlaced):</b> wird mit bwdif entfernt.</li>
    <li><b>Telecine</b> (Kinofilm auf 29,97 Bilder/s gestreckt): wird zurückgerechnet auf die echten 23,976 Bilder/s.</li>
    <li><b>Vollbilder:</b> nichts passiert.</li></ul>
    <p class="ex">Ist die Prüfung nicht eindeutig oder sagt die Datei „progressiv“, ändert das Programm lieber nichts: Ein falsches Entfernen würde ein sauberes Bild verschlechtern.</p>`},
  enhDenoise: {t: 'Rauschen mindern', b: `<p>Filmkorn und Rauschen sind für Encoder teuer: Sie sehen aus wie Details und fressen Bits. Weniger Rauschen heißt <b>oft deutlich kleinere Dateien</b>.</p>${exPair('noise','Vorher: Rauschen','Nachher: Rauschen gemindert (Mittel)',['Himmel mit Rauschen','Derselbe Himmel glatter'])}${exNote}
    <ul><li><b>Leicht:</b> nimmt nur das gröbste Rauschen. Fast immer unsichtbar.</li>
    <li><b>Mittel:</b> merklich glatter; feine Strukturen können weicher werden.</li>
    <li><b>Stark:</b> der aufwendigere Filter (nlmeans). Für sehr verrauschte Quellen. <b>Langsam</b>, in Full HD grob Faktor 5–10 gegenüber „Mittel“.</li></ul>
    <p class="ex">Das ist die Option mit dem größten Einfluss auf das Aussehen. Prüfe sie mit „Vorschau“ und Probeclip, bevor du einen ganzen Stapel startest.</p>`},
  enhDeband: {t: 'Verläufe glätten (Banding)', b: `<p>Bei dunklen Szenen und Himmel sieht man manchmal <b>Stufen</b> statt eines weichen Verlaufs. Das passiert bei stark komprimierten Quellen und beim Entrauschen. Dieser Filter glättet die Übergänge.</p>${exPair('band','Vorher: sichtbare Stufen','Nachher: weicher Verlauf',['Himmel mit Farbstufen','Himmel mit sanftem Verlauf'])}${exNote}
    <p>Er arbeitet in 10 Bit und ist mild eingestellt; feine Strukturen können dabei leicht weicher werden. Am besten zusammen mit „Rauschen mindern“ und 10 Bit.</p>`},
  enhTonemap: {t: 'HDR in normales Bild umrechnen', b: `<p>HDR-Filme (4K-Blu-ray, Streaming) haben einen viel größeren Helligkeits- und Farbumfang. Auf einem normalen Bildschirm ohne HDR wirken sie <b>blass und grau</b>. Mit diesem Schalter rechnet das Programm das Bild in ein normales (SDR, BT.709) um.</p>${exPair('hdr','Vorher: HDR ohne Umrechnung (blass)','Nachher: umgerechnet',['Blasses graues Bild','Dasselbe Bild mit normalen Farben'])}${exNote}
    <ul><li>Für Geräte ohne HDR (alte Fernseher, Handys, manche Player).</li>
    <li>Die HDR-Daten gehen verloren. Wer HDR behalten will, lässt es aus: Dann bleibt das Bild HDR.</li></ul>
    <p class="ex">Bei Dateien, die kein HDR sind, tut der Schalter nichts.</p>`},
  enhPsy: {t: 'psy-rd und psy-rdoq', b: `<p>Der Encoder kann Fehler nach Zahlen minimieren (sauber, aber etwas weich) oder so, dass es für das Auge gut aussieht. <b>psy-rd</b> bestimmt, wie stark er Details und Korn bevorzugt. <b>psy-rdoq</b> tut dasselbe an einer anderen Stelle (nur ab „Langsam“ aktiv).</p>
    <ul><li>Realfilm: psy-rd 0,7–1,6 (Profil: 1,5)</li><li>Anime: psy-rd selten über 0,8 (Profil: 0,7)</li><li>psy-rdoq passend dazu 0,8–1,2</li></ul>
    <p class="ex">Hohes psy-rd mit psy-rdoq 0 und CRF ab 20 führt zu Fleckigkeit. Beide gemeinsam ändern.</p>`},
  enhAq: {t: 'AQ-Stärke', b: `<p>„Adaptive Quantisierung“ verteilt die Bits je nach Bildinhalt: mehr für flache, dunkle Flächen, wo Fehler auffallen, weniger für unruhige Stellen. Modus 3 ist dafür gedacht. <b>Die Stärke</b> sagt, wie weit.</p>
    <p>Realfilm 1,0, Anime etwa 0,85; sinnvoll sind 0,7–1,0.</p>`},
  enhDeblock: {t: 'Deblocking', b: `<p>Ein Filter, der die Blockkanten der Kompression glättet. Die zwei Zahlen sind Stärke und Schwelle. Kleinere Werte (−1/−1) lassen mehr Detail stehen, 0/0 glättet stärker. Positive Werte verwischen sichtbar und werden nicht angeboten.</p>`},
  enhExtra: {t: 'Weitere x265-Parameter', b: `<p>Eine Liste im Format <code>name=wert</code>, getrennt durch Leerzeichen oder Doppelpunkt. <code>no-sao</code> schaltet etwas aus, ein Name allein schaltet es ein. Sie ersetzen Werte des Materials.</p>
    <p class="ex">Beispiel: <code>rect=1 limit-refs=3 no-sao</code></p>
    <p>Erlaubt sind nur bekannte Einstellungen für Bildqualität und Tempo. Dateipfade, Thread-Einstellungen und Ähnliches werden abgelehnt.</p>`},
  cardVideo: {t: 'Video', b: `<p>Alles zum Bild: Codec, Auflösung, Bit-Tiefe, Container (Dateityp), Qualität, Geschwindigkeit und Encoder. Links steht die Quelle, rechts das Ergebnis. Geänderte Zeilen sind grün hervorgehoben. Mit dem Probeclip siehst du vorab, was die Einstellungen bringen.</p>`},
  cardAudio: {t: 'Audio', b: `<p>Alle Tonspuren der Datei, eine Zeile je Spur (orange). Pro Spur wählst du <b>unverändert</b>, <b>umwandeln</b> oder <b>entfernen</b>; dazu, welche Spur Standard ist.</p>`},
  cardSubs: {t: 'Untertitel', b: `<p>Alle Untertitel der Datei, eine Zeile je Spur. <b>behalten</b> oder <b>entfernen</b>; dazu „Forced“ und „Standard“.</p>`},
  cardName: {t: 'Dateiname', b: `<p>Hier legst du fest, wohin die neue Datei kommt und wie sie heißt. Darunter stehen alle Dateien mit altem und neuem Namen. Ohne Muster, Zusatz oder Ersetzung ändert sich nur die Endung, falls der Container wechselt.</p>`},
  cardLoss: {t: 'Verlustfrei prüfen', b: `<p>Prüft auf Knopfdruck (nie von selbst), ob Dateien, die als FLAC, WAV oder ähnlich vorliegen, wirklich verlustfrei sind. Sicher erkannt werden: eine umbenannte MP3/AAC-Datei, beschädigte oder abgeschnittene Dateien (Prüfsumme im FLAC-Kopf) und eine falsche Bittiefe (zum Beispiel „24 Bit“, aber nur 16 Bit Inhalt).</p><p>Dazu kommt eine Schätzung aus dem Spektrum: bricht es bei 16 bis 20 kHz scharf ab, stammt die Datei vermutlich aus einer MP3/AAC-Datei; endet es weit unter der halben Abtastrate, wurde sie hochgerechnet. Das ist ein Hinweis, kein Beweis. Es wird nichts verändert; „aus der Liste nehmen“ entfernt die Datei nur aus dieser Auswahl.</p>`},
  cardAudioFile: {t: 'Audio-Datei', b: `<p>Format, Qualität, Samplerate und Kanäle der neuen Datei, daneben die Werte der Quelle. Tags (Titel, Interpret, Album …) werden immer übernommen.</p>`},
  groups: {t: 'Gruppen', b: `<p>Dateien mit gleichen Rahmendaten (Video, Tonspuren, Sprachen, Formate) bilden eine <b>Gruppe</b>; eine Entscheidung gilt für die ganze Gruppe (die zweite Tonspur ist überall die zweite).</p>
    <p>Abweichend aufgebaute Dateien sind eine eigene Gruppe und müssen <b>kontrolliert</b> werden. Entscheidungen einer kontrollierten Gruppe werden bei gleichen Spuren anderer Gruppen übernommen („Übernommen“).</p>`},
  trkGlobal: {t: 'Voreingestellte Regeln', b: `<p>Allgemeine Regeln aus Einstellungen → Regeln, zum Beispiel „DTS → E-AC-3, 256 kbit/s je Stereo-Paar“. Sie gelten bei jedem Lauf. Mit dem Haken schaltest du eine Regel für <b>diesen Lauf</b> aus.</p>
    <p>Rechts steht, wie viele deiner Dateien die Regel betrifft. Die Bitrate gilt je Stereo-Paar; eine 5.1-Spur bekommt mehr (Wert × Kanäle ÷ 2), höchstens 640 kbit/s.</p>`},
  libScan: {t: 'Platz sparen: Ordner untersuchen', b: `<p>Prüft einen Ordner samt allen Unterordnern und zeigt, <b>bei welchen Ordnern</b> sich das Umwandeln eher lohnt. Es werden nie einzelne Dateien vorgeschlagen, immer nur ganze Ordner (zum Beispiel eine Staffel, und darüber die ganze Serie).</p>
    <p>Die Dateien werden nur <b>gelesen</b> (ffprobe, zwei gleichzeitig), nichts wird verändert. Was gelesen wurde, merkt sich der Server (mit Größe und Änderungsdatum): ein zweiter Durchlauf liest nur <b>neue oder geänderte</b> Dateien und ist deshalb viel schneller. Die Ersparnis (≈) ist eine <b>grobe Schätzung</b> für H.265 in der Stufe „Gut“, nur fürs Bild. Dazu kommen Fakten und Hinweise:</p>
    <ul><li><b>Älterer Codec:</b> H.264, MPEG-4 und Ähnliches statt H.265/AV1.</li><li><b>Hohe Bitrate:</b> die Datei ist für ihre Auflösung sehr groß (ab etwa 8 Mbit/s bei 1080p).</li>
    <li><b>Schwerer Ton / DTS:</b> DTS-HD und TrueHD sind riesig, DTS spielen viele Fernseher nicht.</li><li><b>Bild-Untertitel:</b> PGS und VobSub sind groß und nicht überall abspielbar.</li>
    <li><b>Schon klein:</b> Neukodieren spart hier kaum Platz.</li></ul>
    <p>Oben stehen <b>Suche</b>, <b>Filter</b> und <b>Sortierung</b>. Im Filter-Fenster wählst du die Hinweise (ein Ordner erscheint, sobald <b>mindestens ein</b> gewählter Hinweis zutrifft) und kannst zusätzlich nach <b>Auflösung</b> (zum Beispiel nur 1080p), <b>Video-Codec</b>, <b>Ton</b> und <b>Quelle</b> (WEB, Bluray, Remux … aus dem Dateinamen) filtern und eine <b>Mindest-Ersparnis</b> verlangen. Zwischen den Gruppen gilt „und“, innerhalb einer Gruppe „oder“. Gesetzte Filter stehen als Kärtchen unter der Kopfzeile und lassen sich einzeln entfernen. Sortieren kannst du unter anderem nach Ersparnis (auch in Prozent), Größe, Dateizahl, Auflösung und Änderungsdatum, auf- oder absteigend.</p>
    <p>Bei einer ganzen Serie öffnet „Staffeln ansehen“ eine <b>Übersicht</b>: eine Zeile je Staffel mit Quelle, Auflösung, Codec und Ton, damit du siehst, welche Staffel zum Beispiel nur 720p vom Web und welche 1080p von der Bluray ist.</p>
    <p>„Ordner übernehmen“ legt den ganzen Ordner mit allen Unterordnern in Schritt 1 ab.</p>`},
  setRules: {t: 'Regeln', b: `<p>Allgemeine Regeln für Tonspuren von Videos, auf dem Server gespeichert und für alle Geräte gültig. Beim Konvertieren erscheinen sie als voreingestellte Regeln, jede lässt sich je Lauf abwählen.</p>
    <p>Die Regeln laufen von oben nach unten, die erste passende gewinnt. Beispiel: „DTS → umwandeln in E-AC-3 mit 256 kbit/s je Stereo-Paar“.</p>
    <p class="ex">E-AC-3 (und AC-3) schafft höchstens 640 kbit/s. Bei 5.1 ergeben 256 je Stereo-Paar rechnerisch 768; das Programm deckelt dann auf 640 und zeigt „Maximum“.</p>`},
};
