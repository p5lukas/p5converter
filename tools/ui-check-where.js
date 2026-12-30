// Prüfregel: „Wo wird gerechnet?“ (Ablauf-Zeile in der Video-Karte, Hinweis in der Startleiste), das Quick-Sync-Qualitätspaket in der Karte „Bild
// verbessern“, und im Verlauf/an der Warteschlange: Rückfälle und CPU-Schritte – in allen Ansichten.
// Die Sandbox hat keine Intel-Grafik: für die Quick-Sync-Fälle werden /api/info (Hardware) und /api/plan (Antwort) im Browser nachgestellt; der
// CPU-Fall läuft gegen den echten Server. Voraussetzung: INDIR/Bild/balken.mkv (tools/make-fixtures.sh), frischer Server.
// Aufruf: INDIR=/tmp/media SHOTS=/tmp/shots node tools/ui-check-where.js
const L = require('./ui-lib.js');
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
const QSV = {id: 'qsv', label: 'Intel Quick Sync (QSV)', codecs: {h264: true, hevc: true}, tenBit: {hevc: true}, compiled: true,
  vpp: ['crop', 'deint', 'denoise'], qsvTune: {hevc: ['bf', 'refs', 'look_ahead'], h264: ['bf', 'refs']}};
const PLAN_GPU = {where: [{step: 'Lesen', where: 'Quick Sync', cpu: false}, {step: 'Schwarze Ränder', where: 'Quick Sync', cpu: false}, {step: 'Schreiben', where: 'Quick Sync · hevc_qsv', why: 'Quick-Sync-Qualitätspaket', cpu: false}],
  cpu: [], warnings: [], backend: 'qsv', encoder: 'hevc_qsv', hwDecode: true};
const PLAN_MIX = {where: [{step: 'Lesen', where: 'Quick Sync', cpu: false}, {step: 'Verläufe glätten', where: 'CPU', why: 'dafür gibt es keinen Quick-Sync-Filter, das Bild wird zurück in den Arbeitsspeicher geholt', cpu: true}, {step: 'Schreiben', where: 'Quick Sync · hevc_qsv', cpu: false}],
  cpu: [{step: 'Verläufe glätten', where: 'CPU', why: 'dafür gibt es keinen Quick-Sync-Filter, das Bild wird zurück in den Arbeitsspeicher geholt', cpu: true}], warnings: [], backend: 'qsv', encoder: 'hevc_qsv', hwDecode: true};
(async () => {
  const b = await L.launch();
  for (const [name, opt] of L.views.filter(v => !process.env.ONLY || v[0] === process.env.ONLY)) {
    const ctx = await b.newContext(opt); const p = await ctx.newPage();
    p.on('pageerror', e => fails.push(name + ' JS: ' + e.message));
    p.on('console', m => m.type() === 'error' && !/401|Anmeldung|Failed to load resource/.test(m.text()) && fails.push(name + ' console: ' + m.text()));
    const ov = () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    let planAnswer = null; // null = echter Server
    await p.route('**/api/info', async route => {
      const r = await route.fetch(); const j = await r.json();
      j.hw = j.hw || {}; j.hw.done = true; j.hw.backends = (j.hw.backends || []).filter(x => x.id !== 'qsv').concat([QSV]);
      route.fulfill({response: r, json: j});
    });
    await p.route('**/api/plan', route => planAnswer ? route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(planAnswer)}) : route.continue());
    await p.goto(L.url); await p.evaluate(() => localStorage.clear()); await p.goto(L.url); await p.waitForTimeout(1500);

    await L.enter(p, 'video');
    await p.click('#addFiles'); await p.waitForTimeout(300);
    await p.fill('#bPath', L.INDIR + '/Bild'); await p.click('#bGo'); await p.waitForTimeout(500);
    await p.click('#bList .bi:has-text("balken.mkv")'); await p.click('#bAddSel'); await p.waitForTimeout(700);
    await L.toCheck(p);
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCodec', 'hevc'); cvSet('vBackend', 'cpu'); }); await p.waitForTimeout(800);

    // ---- CPU-Auftrag (echter Server): die Ablauf-Zeile sagt „alles auf der CPU“, kein Warnhinweis in der Startleiste ----
    await p.waitForSelector('.enhplan[data-plan=ok]', {timeout: 20000});
    let plan = p.locator('.enhplan[data-plan=ok]');
    ok(/Schreiben: CPU/.test(await plan.textContent()) && /Alles läuft auf der CPU \(so eingestellt\)/.test(await plan.textContent()), name + ': CPU-Ablauf: ' + await plan.textContent());
    ok(!/Teile laufen auf der CPU/.test(await p.textContent('#startInfo')), name + ': Startleiste warnt bei CPU-Auftrag');
    ok(await p.locator('.cvk:has-text("Ablauf") button.info').count() === 1, name + ': Erklärung (i) zu „Ablauf“ fehlt');
    await p.locator('.cvk:has-text("Ablauf") button.info').click(); await p.waitForTimeout(300);
    ok(/Grafikeinheit/.test(await p.textContent('#infoPop')) && /CPU/.test(await p.textContent('#infoPop')), name + ': Erklärung „Ablauf“');
    await p.keyboard.press('Escape');

    // ---- Quick Sync, alles in der Hardware ----
    planAnswer = PLAN_GPU;
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vBackend', 'qsv'); }); await p.waitForTimeout(800);
    await p.waitForSelector('.enhplan[data-plan=ok]', {timeout: 10000});
    plan = p.locator('.enhplan[data-plan=ok]');
    ok(/Alles läuft in der Hardware \(Quick Sync\)/.test(await plan.textContent()), name + ': GPU-Ablauf: ' + await plan.textContent());
    ok(await plan.locator('.chip.ok').count() === 3 && await plan.locator('.chip.warn').count() === 0, name + ': Schritte grün');
    ok(!/Teile laufen auf der CPU/.test(await p.textContent('#startInfo')), name + ': Startleiste ohne Warnung');
    await p.screenshot({path: `${L.SHOTS}/p5c-where-${name}-1-gpu.png`, fullPage: true});

    // ---- Quick Sync mit einem CPU-Schritt: Hinweis mit Grund, auch in der Startleiste ----
    planAnswer = PLAN_MIX;
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vDeband', true); }); await p.waitForTimeout(900);
    await p.waitForFunction(() => /laufen auf der CPU/.test(document.querySelector('.enhplan')?.textContent || ''), null, {timeout: 10000});
    ok(await p.locator('.enhplan .chip.warn').count() === 1 && /Verläufe glätten: CPU/.test(await p.locator('.enhplan .chip.warn').textContent()), name + ': gelber Schritt');
    ok(/keinen Quick-Sync-Filter|keinen Quick-Sync/.test(await p.locator('.enhcpu').textContent()) || /gibt es keinen Quick-Sync-Filter/.test(await p.locator('.enhcpu').textContent()), name + ': Grund fehlt: ' + await p.locator('.enhcpu').textContent());
    ok(/Teile laufen auf der CPU: Verläufe glätten/.test(await p.textContent('#startInfo')), name + ': Startleiste: ' + await p.textContent('#startInfo'));
    ok(/fällt das Programm zurück/.test(await p.locator('.enhplan').textContent()), name + ': Hinweis auf den Rückfall');
    ok(await ov() <= 0, name + ': Überlauf Ablauf ' + await ov() + 'px');
    await p.screenshot({path: `${L.SHOTS}/p5c-where-${name}-2-cpu-schritt.png`, fullPage: true});
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vDeband', false); }); await p.waitForTimeout(400);

    // ---- Qualitätspaket (Quick Sync) statt x265-Feintuning ----
    await p.evaluate(() => { const {CV, cvRender} = window.__p5; CV.card.image = true; cvRender(); }); await p.waitForTimeout(600);
    let card = p.locator('[data-card=image]');
    ok(await card.locator('.enhrow[data-enh=enhQsv]').count() === 1 && await card.locator('.enhrow[data-enh=enhFine]').count() === 0, name + ': Quick-Sync-Zeile statt x265-Zeile');
    ok(/hat \(3\)/.test(await card.locator('.enhrow[data-enh=enhQsv]').textContent()), name + ': Zeile nennt die Zahl der bestätigten Einstellungen: ' + await card.locator('.enhrow[data-enh=enhQsv]').textContent());
    await card.locator('.enhrow[data-enh=enhQsv] .pill', {hasText: /^An$/}).click(); await p.waitForTimeout(400);
    ok(await p.isChecked('#vQsvTune') && /Quick-Sync-Qualitätspaket/.test(await p.locator('[data-card=image] .cvsum').textContent()), name + ': Schalter und Kurzfassung');
    await p.locator('.enhrow[data-enh=enhQsv] button.info').click(); await p.waitForTimeout(300);
    ok(/veryslow/.test(await p.textContent('#infoPop')) && /Ehrlich/.test(await p.textContent('#infoPop')), name + ': Erklärung zum Paket');
    await p.keyboard.press('Escape');
    // H.264 mit Quick Sync: 2 bestätigte Einstellungen; Codec AV1 hat keine → Zeile gesperrt
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCodec', 'h264'); }); await p.waitForTimeout(600);
    ok(/hat \(2\)/.test(await p.locator('.enhrow[data-enh=enhQsv]').textContent()), name + ': H.264: zwei Einstellungen');
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCodec', 'hevc'); cvSet('vBackend', 'cpu'); }); await p.waitForTimeout(600);
    ok(await p.locator('.enhrow[data-enh=enhFine]').count() === 1, name + ': mit der CPU wieder die x265-Zeile');
    ok(await p.locator('.enhrow[data-enh=enhQsv]').count() === 0, name + ': mit der CPU keine Quick-Sync-Zeile');
    ok(!/Quick-Sync-Qualitätspaket/.test(await p.locator('[data-card=image] .cvsum').textContent()), name + ': das Paket gilt mit der CPU nicht: ' + await p.locator('[data-card=image] .cvsum').textContent());
    await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vBackend', 'qsv'); }); await p.waitForTimeout(600);
    // die Anfrage trägt das Paket
    let body = null;
    await p.route('**/api/jobs', route => { if (route.request().method() === 'POST') { body = JSON.parse(route.request().postData()); route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({ids: []})}); } else route.continue(); });
    await p.click('#start'); await p.waitForTimeout(1000);
    ok(body && body.video && body.video.backend === 'qsv' && body.video.enhance.qsvTune === true && body.video.enhance.fine === '', name + ': Anfrage: ' + JSON.stringify(body && body.video && body.video.enhance));
    await p.unroute('**/api/jobs');
    ok(await ov() <= 0, name + ': Überlauf Qualitätspaket ' + await ov() + 'px');
    await p.screenshot({path: `${L.SHOTS}/p5c-where-${name}-3-paket.png`, fullPage: true});

    // ---- Verlauf: Rückfall und CPU-Schritt sind sichtbar ----
    const now = new Date().toISOString();
    const entry = {id: 'x1', kind: 'video', name: 'Film.mkv', input: '/in/Film.mkv', output: '/out/Film.mkv', status: 'done', ended: now, seconds: 90, sizeIn: 4e9, sizeOut: 2e9, backend: 'qsv', encoder: 'hevc_qsv', decoder: 'software', encoderOk: true,
      fallbacks: ['Quick Sync lesen und filtern (alles auf der Hardware) ging bei dieser Datei nicht → weiter mit: Quick Sync lesen (Bilder zurück in den Arbeitsspeicher, Filter auf der CPU) (ffmpeg: Error initializing filter vpp_qsv)'],
      where: [{step: 'Lesen', where: 'Quick Sync', cpu: false}, {step: 'Rauschen mindern', where: 'CPU', why: 'andere Optionen brauchen die CPU, dann rechnen alle Filter dort', cpu: true}, {step: 'Schreiben', where: 'Quick Sync · hevc_qsv', cpu: false}],
      enhance: ['Schwarze Ränder entfernt: 1920×800 statt 1920×1080']};
    await p.route('**/api/history?kind=*', route => route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({items: [entry], max: 100, persistent: true})}));
    await p.goto(L.url + '/#history'); await p.waitForTimeout(1200);
    ok(await p.locator('.histentry .chip.warn:has-text("Rückfall")').count() === 1, name + ': Chip „Rückfall“ im Verlauf fehlt');
    await p.locator('.histentry summary').first().click(); await p.waitForTimeout(300);
    const det = await p.locator('.histentry .hdet').first().textContent();
    ok(/Ablauf: Lesen: Quick Sync · Rauschen mindern: CPU · Schreiben: Quick Sync · hevc_qsv/.test(det), name + ': Ablauf im Verlauf: ' + det);
    ok(/Auf der CPU: Rauschen mindern – andere Optionen/.test(det) && /↩ Rückfall: Quick Sync lesen und filtern/.test(det) && /vpp_qsv/.test(det) && /Schwarze Ränder entfernt/.test(det), name + ': Rückfall, CPU-Grund und Bildentscheidung im Verlauf');
    ok(await ov() <= 0, name + ': Überlauf Verlauf ' + await ov() + 'px');
    await p.screenshot({path: `${L.SHOTS}/p5c-where-${name}-4-verlauf.png`, fullPage: true});
    // Suche findet auch den Rückfall
    await p.fill('#viewHistory input[type=search]', 'vpp_qsv'); await p.waitForTimeout(400);
    ok(await p.locator('.histentry').count() === 1, name + ': Suche nach dem Rückfalltext');
    await ctx.close();
  }
  await b.close();
  if (fails.length) { console.log('FEHLER:\n' + fails.join('\n')); process.exit(1); }
  console.log('ui-check-where: ok');
})();
