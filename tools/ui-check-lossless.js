// Prüfregel: „Verlustfrei prüfen“ (Audio-Ansicht) in allen Ansichten: Karte, Knopf, Fortschritt, Ampel je Datei (echt / MP3-Herkunft / umbenannt / hochgerechnet /
// falsche Bittiefe / beschädigt), Fenster mit Spektrogramm (gezeichnet, nicht leer), Hinweistexten, mittlerem Spektrum und Bittiefe, „aus der Liste nehmen“.
// Voraussetzung: INDIR enthält Lossless/*.flac (tools/make-fixtures.sh); frischer Server. Aufruf: INDIR=/tmp/media SHOTS=/tmp/shots node tools/ui-check-lossless.js
const L = require('./ui-lib.js');
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const FILES = ['echt', 'aus-mp3-128', 'aus-mp3-320', 'umbenannt', 'hochgerechnet-96k', 'bittiefe-24-nur-16', 'kaputt'];
const EXPECT = {echt: ['ok'], 'aus-mp3-128': ['suspect'], 'aus-mp3-320': ['hint', 'suspect'], umbenannt: ['fake'], 'hochgerechnet-96k': ['suspect', 'hint'], 'bittiefe-24-nur-16': ['hint'], kaputt: ['broken']};
(async () => {
  const b = await L.launch();
  for (const [name, opt] of L.views) {
    const ctx = await b.newContext(opt); const p = await ctx.newPage();
    p.on('pageerror', e => fails.push(name + ' JS: ' + e.message));
    p.on('console', m => m.type() === 'error' && !/401|Anmeldung/.test(m.text()) && fails.push(name + ' console: ' + m.text()));
    const ov = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await p.goto(L.url); await p.evaluate(() => localStorage.clear()); await p.goto(L.url); await p.waitForTimeout(1200);
    await L.enter(p, 'audio');
    await p.evaluate(async ([dir, files]) => {
      const {S, cvRender} = window.__p5;
      S.files.audio.length = 0;
      files.forEach(f => S.files.audio.push({path: dir + '/Lossless/' + f + '.flac', rel: f + '.flac', size: 1000, tracks: {}}));
      cvRender();
    }, [L.INDIR, FILES]);
    await p.waitForSelector('[data-card=loss]', {timeout: 20000});
    const card = await L.openCard(p, 'loss');
    ok(await p.locator('#lossStart').count() === 1 && /Jetzt 7 Dateien prüfen/.test(await p.textContent('#lossStart')), name + ': Knopf „Jetzt 7 Dateien prüfen“ fehlt: ' + (await card.textContent()).replace(/\s+/g, ' ').slice(0, 120));
    ok(/Hinweis, kein Beweis/.test(await card.textContent()), name + ': ehrlicher Hinweis zu den Grenzen fehlt');
    ok(await p.locator('#lossRows').count() === 0, name + ': vor dem Start keine Ergebnisliste');
    await p.screenshot({path: `${L.SHOTS}/p5c-loss-${name}-1-vorher.png`, fullPage: true});
    await p.click('#lossStart');
    await p.waitForSelector('#lossCancel', {timeout: 5000});
    await p.waitForSelector('#lossStart', {timeout: 120000}); await p.waitForTimeout(600);
    ok(/Noch einmal prüfen/.test(await p.textContent('#lossStart')), name + ': nach dem Lauf „Noch einmal prüfen“');
    for (const f of FILES) {
      const row = p.locator(`.lossrow[data-path$="/${f}.flac"]`);
      const cls = (await row.getAttribute('class')) || '';
      ok(EXPECT[f].some(l => cls.includes('lvl-' + l)), name + ': ' + f + ' erwartet ' + EXPECT[f].join('/') + ', Klassen: ' + cls + ' – ' + (await row.textContent()).replace(/\s+/g, ' ').slice(0, 120));
    }
    ok(/auffällig/.test(await p.textContent('#lossRows')), name + ': Liste nennt „auffällig“');
    ok(await ov() <= 0, name + ': Überlauf mit Liste ' + await ov() + 'px');
    const vp = p.viewportSize(), rb = await p.locator('#lossRows').boundingBox();
    ok(rb && rb.x + rb.width <= vp.width + 1, name + ': Liste ragt rechts heraus');
    ok(/Karte|aufgeklappt|auffällig/.test(await p.textContent('[data-card=loss] .cvsum') || 'auffällig'), name + ': Kartenzeile');
    await p.screenshot({path: `${L.SHOTS}/p5c-loss-${name}-2-ergebnis.png`, fullPage: true});

    // ---- Fenster: MP3-Herkunft ----
    await p.locator('.lossrow[data-path$="/aus-mp3-128.flac"] [data-act=detail]').click();
    await p.waitForSelector('#lossSpec', {timeout: 15000}); await p.waitForSelector('#lossAvg'); await p.waitForTimeout(600);
    ok(await p.locator('#lossDlg').evaluate(d => d.open), name + ': Fenster offen');
    const t = (await p.textContent('#lossDlg')).replace(/\s+/g, ' ');
    ok(/Scharfer Abbruch bei 1[67],\d kHz/.test(t) && /Tiefpass eines MP3/.test(t), name + ': Erklärung zum Abbruch fehlt: ' + t.slice(0, 300));
    ok(/Hier müsste noch Signal sein|schraffierte Fläche/.test(t), name + ': Hinweis, wo das Spektrum sein müsste, fehlt');
    ok(/Umwandeln verschlechtert/.test(t), name + ': Hinweis zum Umwandeln fehlt');
    // Spektrogramm gezeichnet: unten (tiefe Frequenzen) hell, oben (über dem Abbruch) dunkel
    const px = await p.evaluate(() => {
      const c = document.getElementById('lossSpec'), x = c.getContext('2d'), w = c.width, h = c.height;
      const at = (fx, fy) => { const d = x.getImageData(Math.round(w * fx), Math.round(h * fy), 1, 1).data; return d[0] + d[1] + d[2]; };
      return {w, h, low: at(0.45, 0.8), high: at(0.45, 0.15), nonblank: x.getImageData(0, 0, w, h).data.some((v, i) => i % 4 < 3 && v > 30)};
    });
    ok(px.w > 0 && px.nonblank && px.low > px.high + 60, name + ': Spektrogramm sieht leer aus ' + JSON.stringify(px));
    const cb = await p.locator('#lossSpec').boundingBox(), db = await p.locator('#lossDlg').boundingBox();
    ok(cb && cb.width > 250 && cb.x >= 0 && cb.x + cb.width <= vp.width + 1, name + ': Spektrogramm passt nicht in die Breite ' + JSON.stringify(cb));
    ok(db && db.width <= vp.width + 1 && await p.locator('#lossDlg').evaluate(d => d.scrollWidth <= d.clientWidth + 1), name + ': Fenster läuft seitlich über');
    await p.screenshot({path: `${L.SHOTS}/p5c-loss-${name}-3-fenster.png`});
    await p.locator('#lossAvg').scrollIntoViewIfNeeded(); await p.screenshot({path: `${L.SHOTS}/p5c-loss-${name}-4-fenster-mitte.png`});
    await p.click('#lossClose'); await p.waitForTimeout(300);
    ok(!(await p.locator('#lossDlg').evaluate(d => d.open)), name + ': Fenster schließt');

    // ---- Bittiefe und echtes FLAC ----
    await p.locator('.lossrow[data-path$="/bittiefe-24-nur-16.flac"] [data-act=detail]').click(); await p.waitForTimeout(800);
    ok(/nur 16 Bit Inhalt/.test(await p.textContent('#lossDlg')) && await p.locator('#lossDlg .bitcell.used').count() === 16 && await p.locator('#lossDlg .bitcell').count() === 24, name + ': Bittiefe-Leiste 16 von 24 erwartet');
    await p.click('#lossClose');
    await p.locator('.lossrow[data-path$="/echt.flac"] [data-act=detail]').click(); await p.waitForSelector('#lossSpec', {timeout: 15000}); await p.waitForTimeout(500);
    ok(/Ton unversehrt/.test(await p.textContent('#lossDlg')) && /gleichmäßig bis nach oben/.test(await p.textContent('#lossCaption')), name + ': echtes FLAC: Unversehrt + Bild ohne Abbruch');
    ok(await p.locator('#lossRemove').count() === 0, name + ': für ein echtes FLAC kein „Aus der Liste nehmen“');
    await p.click('#lossClose');
    await p.locator('.lossrow[data-path$="/umbenannt.flac"] [data-act=detail]').click(); await p.waitForTimeout(800);
    ok(/Kein verlustfreies Format/.test(await p.textContent('#lossDlg')) && /MP3/.test(await p.textContent('#lossDlg')), name + ': umbenannte MP3 erklärt');
    // ---- aus der Liste nehmen ----
    await p.click('#lossRemove'); await p.waitForTimeout(800);
    ok(await p.evaluate(() => window.__p5.S.files.audio.length) === 6 && await p.locator('.lossrow[data-path$="/umbenannt.flac"]').count() === 0, name + ': „Aus der Liste nehmen“ entfernt die Datei');
    await p.click('#lossRemoveAll'); await p.waitForTimeout(800);
    const left = await p.evaluate(() => window.__p5.S.files.audio.map(f => f.rel));
    ok(left.length === 4 && left.includes('echt.flac') && !left.includes('aus-mp3-128.flac') && !left.includes('kaputt.flac'), name + ': Rest nach „Verdächtige entfernen“ (nur vermutlich/sicher nicht verlustfrei, „auffällig“ bleibt): ' + left.join(','));
    await ctx.close();
  }
  await b.close();
  console.log(fails.length ? 'FEHLER:\n' + fails.join('\n') : 'ok');
  process.exit(fails.length ? 1 : 0);
})();
