// Erzeugt die Bilder der README (docs/images/start, konvertieren, bild-verbessern, verlauf, mobil) aus einem laufenden Testserver mit den Testmedien.
// Voraussetzung: Server mit frischem Konfigurationsordner, P5_ROOTS enthält INDIR (Ordner „season“ aus tools/make-fixtures.sh) und OUTDIR.
// Aufruf: INDIR=/tmp/p5c-fixtures/season OUTDIR=/tmp/p5c-ui/out DOCS=docs/images node tools/make-screenshots.js
const L = require('./ui-lib.js');
const DOCS = process.env.DOCS || 'docs/images', OUT = process.env.OUTDIR || '/tmp/out';
const wait = (p, ms) => p.waitForTimeout(ms);
// klebende Leisten (Kopfzeile, Startleiste) für Ganzseitenbilder an Ort und Stelle lassen, sonst stehen sie mitten im Bild
const unstick = p => p.evaluate(() => document.querySelectorAll('header.top,.startbar,.stepnav').forEach(e => e.style.setProperty('position', 'static', 'important')));
const clearLogs = p => p.evaluate(() => fetch('/api/logs/clear', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: '{}'}));
(async () => {
  const b = await L.launch();
  const ctx = await b.newContext({viewport: {width: 1280, height: 800}, deviceScaleFactor: 1.5});
  const p = await ctx.newPage();
  await p.goto(L.url); await p.evaluate(() => localStorage.clear()); await p.goto(L.url); await wait(p, 1500);
  // Video: Staffel wählen
  await L.enter(p, 'video');
  for (const f of ['ep01', 'ep02', 'ep03']) await L.addFile(p, f + '.mkv');
  await L.toCheck(p); await wait(p, 1500);
  await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCodec', 'hevc'); cvSet('vContainer', 'mkv'); });
  await wait(p, 600);
  // Bild verbessern: Ränder, Zeilensprung, Rauschen
  await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCrop', true); cvSet('vDeint', true); cvSet('vDenoise', 'light'); });
  await wait(p, 800);
  const ic = await L.openCard(p, 'image'); await wait(p, 800); await clearLogs(p); await wait(p, 1500);
  await unstick(p); await ic.screenshot({path: DOCS + '/bild-verbessern.png'});
  // Name & Ziel (anderer Ordner)
  await p.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCrop', false); cvSet('vDeint', false); cvSet('vDenoise', ''); });
  const nc = await L.openCard(p, 'name'); await nc.locator('[data-way=folder]').click(); await wait(p, 300);
  await nc.locator('input[aria-label="Zielordner"]').fill(OUT); await nc.locator('input[aria-label="Zielordner"]').press('Enter'); await wait(p, 500);
  await L.openCard(p, 'video'); await wait(p, 600);
  await unstick(p); await p.screenshot({path: DOCS + '/konvertieren.png', fullPage: true});
  // Handy
  const m = await b.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
  const q = await m.newPage();
  await q.goto(L.url); await wait(q, 1200);
  await L.enter(q, 'video'); await L.addFile(q, 'ep01.mkv'); await L.toCheck(q); await wait(q, 1200);
  await q.evaluate(() => { const {cvSet} = window.__p5; cvSet('vCodec', 'hevc'); }); await wait(q, 800); await q.evaluate(() => window.scrollTo(0, 0));
  await q.screenshot({path: DOCS + '/mobil.png'});
  await m.close();
  // starten
  await p.click('#start'); await wait(p, 600);
  const dlg = p.locator('.modal button:has-text("Starten"), dialog button.primary'); if (await dlg.count()) await dlg.first().click().catch(() => {});
  await wait(p, 1500); await L.home(p); await wait(p, 600);
  await p.screenshot({path: DOCS + '/start-laufend.png'});
  await wait(p, 15000);
  await p.goto(L.url + '/#history'); await wait(p, 1500);
  await clearLogs(p); await wait(p, 1200);
  await p.screenshot({path: DOCS + '/verlauf.png', fullPage: true});
  await L.home(p); await wait(p, 800);
  await p.screenshot({path: DOCS + '/start.png'});
  await b.close(); console.log('fertig');
})().catch(e => { console.error(e); process.exit(1); });
