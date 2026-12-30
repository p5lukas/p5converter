// Prüfregel: die Karte „Bild verbessern“ (Video, Konvertieren-Seite) in allen Ansichten – Karte und Kurzfassung, Untersuchung der Datei (schwarze Ränder, Zeilensprung,
// HDR, saubere Datei), Schalter, Einfach/Profi, x265-Zeile, Erklärungen mit Beispielbildern, Vorschau mit der eigenen Datei, Start mit den gewählten Werten.
// Voraussetzung: INDIR enthält Bild/balken.mkv, zeilensprung.mkv, hdr.mkv, sauber.mkv (tools/make-fixtures.sh); frischer Server.
// Aufruf: INDIR=/tmp/media SHOTS=/tmp/shots node tools/ui-check-enhance.js
const L = require('./ui-lib.js');
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
(async () => {
  const b = await L.launch();
  for (const [name, opt] of L.views) {
    const ctx = await b.newContext(opt); const p = await ctx.newPage();
    p.on('pageerror', e => fails.push(name + ' JS: ' + e.message));
    p.on('console', m => m.type() === 'error' && !/401|Anmeldung/.test(m.text()) && fails.push(name + ' console: ' + m.text()));
    const ov = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    await p.goto(L.url); await p.evaluate(() => localStorage.clear()); await p.goto(L.url); await p.waitForTimeout(1300);

    // eine Datei aus Bild/ laden und zur Konvertieren-Seite gehen
    const load = async file => {
      await p.evaluate(() => { const {S} = window.__p5; S.files.video.length = 0; });
      await L.enter(p, 'video');
      await p.click('#addFiles'); await p.waitForTimeout(300);
      await p.fill('#bPath', L.INDIR + '/Bild'); await p.click('#bGo'); await p.waitForTimeout(500);
      await p.click(`#bList .bi:has-text("${file}")`); await p.click('#bAddSel'); await p.waitForTimeout(700);
      await L.toCheck(p);
      await p.evaluate(() => { const {CV, cvRender, cvSet} = window.__p5; if (document.querySelector('#vCodec').value === 'copy') cvSet('vCodec', 'hevc'); CV.card.image = true; cvRender(); });
      await p.waitForSelector('[data-card=image] .enhrow', {timeout: 15000});
      // die Untersuchung läuft im Hintergrund: warten, bis sie fertig ist
      await p.waitForFunction(() => !document.querySelector('[data-card=image] .enhfind .spin'), null, {timeout: 60000});
      await p.waitForTimeout(300);
      return p.locator('[data-card=image]');
    };
    const row = (card, key) => card.locator(`.enhrow[data-enh=${key}]`);
    const pill = (r, text) => r.locator('.pill', {hasText: new RegExp('^' + text + '$')});

    // ---- balken.mkv: Ränder gefunden ----
    let card = await load('balken.mkv');
    ok(/Bild verbessern/.test(await card.locator('h2').first().textContent()), name + ': Titel „Bild verbessern“');
    ok(/nichts verändert/.test(await card.locator('.cvsum').textContent()), name + ': Kurzfassung ohne Auswahl: ' + await card.locator('.cvsum').textContent());
    ok(await card.locator('.enhrow').count() === 6, name + ': 6 Zeilen erwartet, ' + await card.locator('.enhrow').count());
    ok(await pill(card.locator('.enhtop'), 'Einfach').getAttribute('aria-checked') === 'true', name + ': „Einfach“ ist die Standardansicht');
    ok(await card.locator('.enhpro').count() === 0, name + ': in „Einfach“ keine x265-Felder');
    ok(/Gefunden in „Bild\/balken.mkv“: Schwarze Ränder: oben 50 px, unten 50 px/.test(await card.locator('.enhfind').textContent()), name + ': Fund der Untersuchung: ' + await card.locator('.enhfind').textContent());
    ok(/spart 28 %/.test(await row(card, 'enhCrop').locator('.enhrec').textContent()), name + ': Empfehlung „spart 28 %“ fehlt');
    ok(await row(card, 'enhTonemap').getAttribute('class').then(c => /off/.test(c)), name + ': HDR-Zeile bei einer SDR-Datei ausgegraut');
    ok(await pill(row(card, 'enhTonemap'), 'An').isDisabled(), name + ': HDR „An“ sollte gesperrt sein');
    ok(/kein HDR/.test(await row(card, 'enhTonemap').textContent()), name + ': Hinweis „kein HDR“');
    ok(await ov() <= 0, name + ': Überlauf Einfach ' + await ov() + 'px');
    await p.screenshot({path: `${L.SHOTS}/p5c-enh-${name}-1-einfach.png`, fullPage: true});

    // Schalter → Kurzfassung und Feld
    await pill(row(card, 'enhCrop'), 'An').click(); await p.waitForTimeout(300);
    card = p.locator('[data-card=image]');
    ok(await p.isChecked('#vCrop'), name + ': #vCrop sollte gesetzt sein');
    ok(/Ränder/.test(await card.locator('.cvsum').textContent()), name + ': Kurzfassung nennt Ränder');
    await pill(row(card, 'enhDenoise'), 'Mittel').click(); await p.waitForTimeout(300);
    await pill(row(card, 'enhDeband'), 'An').click(); await p.waitForTimeout(300);
    ok(/Rauschen mittel/.test(await p.locator('[data-card=image] .cvsum').textContent()) && /Verläufe/.test(await p.locator('[data-card=image] .cvsum').textContent()), name + ': Kurzfassung: ' + await p.locator('[data-card=image] .cvsum').textContent());
    ok(await p.inputValue('#vDenoise') === 'medium', name + ': #vDenoise');

    // x265-Feintuning: nur mit H.265 auf der CPU
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCodec', 'hevc'); cvSet('vBackend', 'cpu'); }); await p.waitForTimeout(500);
    card = p.locator('[data-card=image]');
    await pill(row(card, 'enhFine'), 'Realfilm').click(); await p.waitForTimeout(300);
    ok(await p.inputValue('#vFine') === 'film', name + ': #vFine = film');
    ok(/Feintuning Realfilm/.test(await p.locator('[data-card=image] .cvsum').textContent()), name + ': Kurzfassung nennt Feintuning');
    ok(await p.locator('[data-card=image] .enhwarn').filter({hasText: 'Langsam'}).count() === 1, name + ': Hinweis „für Langsam gedacht“ bei Geschwindigkeit ≠ Langsam');

    // Profi: x265-Felder und die Zeile, die an x265 geht
    await pill(p.locator('[data-card=image] .enhtop'), 'Profi').click(); await p.waitForTimeout(400);
    const pro = p.locator('[data-card=image] .enhpro');
    ok(await pro.count() === 1, name + ': Profi zeigt x265-Felder');
    ok(/psy-rd=1\.5/.test(await pro.locator('.enhline').textContent()) && /sao=0/.test(await pro.locator('.enhline').textContent()), name + ': Zeile zeigt das Profil: ' + await pro.locator('.enhline').textContent());
    await pro.locator('input[aria-label="psy-rd"]').fill('1.1'); await pro.locator('input[aria-label="psy-rd"]').dispatchEvent('change'); await p.waitForTimeout(400);
    ok(/psy-rd=1\.1:/.test(await p.locator('[data-card=image] .enhline').textContent()) && !/psy-rd=1\.5/.test(await p.locator('[data-card=image] .enhline').textContent()), name + ': psy-rd 1,1 ersetzt den Wert: ' + await p.locator('[data-card=image] .enhline').textContent());
    await p.locator('[data-card=image] input[aria-label="Weitere x265-Parameter"]').fill('rect=1 no-sao'); await p.locator('[data-card=image] input[aria-label="Weitere x265-Parameter"]').dispatchEvent('change'); await p.waitForTimeout(400);
    ok(/rect=1/.test(await p.locator('[data-card=image] .enhline').textContent()), name + ': weitere Parameter erscheinen in der Zeile');
    ok(await ov() <= 0, name + ': Überlauf Profi ' + await ov() + 'px');
    await p.screenshot({path: `${L.SHOTS}/p5c-enh-${name}-2-profi.png`, fullPage: true});

    // Start: die Anfrage trägt alles (abgefangen, es läuft nichts)
    let body = null;
    await p.route('**/api/jobs', route => { if (route.request().method() === 'POST') { body = JSON.parse(route.request().postData()); route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({ids: []})}); } else route.continue(); });
    await p.click('#start'); await p.waitForTimeout(1200);
    const e = body && body.video && body.video.enhance;
    ok(e && e.fine === 'film' && e.crop === true && e.denoise === 'medium' && e.deband === true && e.deint === '' && e.tonemap === false, name + ': Anfrage enhance: ' + JSON.stringify(e));
    ok(e && e.x265 && e.x265.psyRd === 1.1 && /rect=1/.test(e.x265.extra), name + ': Profi-Werte in der Anfrage: ' + JSON.stringify(e && e.x265));
    await p.unroute('**/api/jobs');

    // Einfach: Profi-Werte gelten nicht (Anfrage ohne x265-Werte), Hinweis bleibt
    await p.evaluate(() => { localStorage.setItem('p5c.pro', '0'); });
    const simple = await p.evaluate(async () => { const m = await import('./enhance.js'); return m.enhanceCollect(); });
    ok(simple && simple.x265 && !simple.x265.psyRd && simple.fine === 'film', name + ': in Einfach keine Profi-Werte: ' + JSON.stringify(simple));

    // ---- Erklärungen mit Beispielbildern ----
    await p.evaluate(() => { const {S} = window.__p5; S.files.video.length = 0; });
    card = await load('balken.mkv');
    for (const [key, img] of [['enhCrop', 'ex-crop'], ['enhDeband', 'ex-band'], ['enhDenoise', 'ex-noise'], ['enhDeint', 'ex-deint'], ['enhTonemap', 'ex-hdr']]) {
      await row(card, key).locator('button.info').click(); await p.waitForTimeout(400);
      const pop = p.locator('#infoPop');
      ok(await pop.isVisible(), name + ': Erklärung ' + key + ' sichtbar');
      ok(await pop.locator('img[src*="' + img + '-"]').count() === 2, name + ': ' + key + ' zeigt zwei Beispielbilder');
      await p.waitForFunction(() => [...document.querySelectorAll('#infoPop img')].every(i => i.complete && i.naturalWidth > 100), null, {timeout: 8000}).catch(() => {});
      const bad = await pop.locator('img').evaluateAll(l => l.filter(i => !(i.complete && i.naturalWidth > 100)).length);
      ok(bad === 0, name + ': ' + key + ': Beispielbild nicht geladen');
      if (key === 'enhDeband') await p.screenshot({path: `${L.SHOTS}/p5c-enh-${name}-3-erklaerung.png`});
      await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    }
    await row(card, 'enhFine').locator('button.info').click(); await p.waitForTimeout(300);
    ok(/10 Bit/.test(await p.textContent('#infoPop')) && /Ehrlich/.test(await p.textContent('#infoPop')), name + ': Erklärung Feintuning (10 Bit, ehrlicher Hinweis)');
    await p.keyboard.press('Escape');

    // ---- Vorschau mit der eigenen Datei (Ränder: das Bild wird flacher) ----
    await pill(row(card, 'enhCrop'), 'An').click(); await p.waitForTimeout(300);
    await p.click('#enhPreviewBtn'); await p.waitForSelector('#enhDlg[open] .enhfig img', {timeout: 30000});
    await p.waitForFunction(() => document.querySelectorAll('#enhDlg .enhfig img').length === 2, null, {timeout: 30000});
    const dims = await p.locator('#enhDlg .enhfig img').evaluateAll(l => l.map(i => [i.naturalWidth, i.naturalHeight]));
    ok(dims.length === 2 && dims[0][0] > 100 && dims[1][0] > 100 && dims[1][1] < dims[0][1], name + ': Vorschau vorher/nachher (nachher flacher): ' + JSON.stringify(dims));
    ok(/Schwarze Ränder entfernt/.test(await p.textContent('#enhDlg .enhnotes')), name + ': Hinweis der Vorschau');
    ok(await ov() <= 0, name + ': Überlauf mit Vorschau ' + await ov() + 'px');
    await p.screenshot({path: `${L.SHOTS}/p5c-enh-${name}-4-vorschau.png`});
    await p.locator('#enhDlg button:has-text("Schließen")').click(); await p.waitForTimeout(300);
    ok(!(await p.locator('#enhDlg').evaluate(d => d.open)), name + ': Vorschau schließt');

    // ---- hdr.mkv: HDR erkannt, Umrechnen möglich ----
    card = await load('hdr.mkv');
    ok(/HDR/.test(await card.locator('.enhfind').textContent()), name + ': HDR gefunden: ' + await card.locator('.enhfind').textContent());
    ok(!(await pill(row(card, 'enhTonemap'), 'An').isDisabled()) && await row(card, 'enhTonemap').locator('.enhrec').count() === 1, name + ': HDR-Zeile nutzbar mit Empfehlung');
    await pill(row(card, 'enhTonemap'), 'An').click(); await p.waitForTimeout(300);
    ok(/HDR → SDR/.test(await p.locator('[data-card=image] .cvsum').textContent()), name + ': Kurzfassung HDR → SDR');

    // ---- zeilensprung.mkv ----
    card = await load('zeilensprung.mkv');
    ok(/Zeilensprung/.test(await card.locator('.enhfind').textContent()) && await row(card, 'enhDeint').locator('.enhrec').count() === 1, name + ': Zeilensprung erkannt: ' + await card.locator('.enhfind').textContent());

    // ---- sauber.mkv: nichts Auffälliges ----
    card = await load('sauber.mkv');
    ok(/nichts Auffälliges/.test(await card.locator('.enhfind').textContent()) && await card.locator('.enhrec').count() === 0, name + ': saubere Datei: ' + await card.locator('.enhfind').textContent());

    // ---- Hardware-Codec: Feintuning gesperrt, Erklärung nennt den Grund ----
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCodec', 'h264'); }); await p.waitForTimeout(500);
    card = p.locator('[data-card=image]');
    ok(await pill(row(card, 'enhFine'), 'Realfilm').isDisabled() && /nur für H\.265 auf der CPU/.test(await row(card, 'enhFine').textContent()), name + ': Feintuning bei H.264 gesperrt');
    await ctx.close();
  }
  await b.close();
  if (fails.length) { console.log('FEHLER:\n' + fails.join('\n')); process.exit(1); }
  console.log('ui-check-enhance: ok');
})();
