// Prüfregel: Karte „Name & Ziel“ = EINE Frage mit drei Wegen (neben dem Original / anderer Ordner / Original ersetzen), Video und Ton, alle Ansichten.
// Aufruf (Server mit frischem Konfigurationsordner): SHOTS=/tmp/shots node tools/ui-check-dest.js
const L = require('./ui-lib.js');
const fails = [];
const ok = (c, m) => { if (!c) fails.push(m); };
(async () => {
  const b = await L.launch();
  for (const [name, opt] of L.views) {
    if (process.env.ONLY && process.env.ONLY !== name) continue;
    const ctx = await b.newContext(opt); const p = await ctx.newPage();
    p.on('pageerror', e => fails.push(name + ' JS: ' + e.message));
    p.on('console', m => m.type() === 'error' && !/401|Anmeldung/.test(m.text()) && fails.push(name + ' console: ' + m.text()));
    let sent = null;
    await p.route('**/api/jobs', async r => { if (r.request().method() === 'POST') { sent = JSON.parse(r.request().postData()); await r.fulfill({json: {ids: []}}); } else await r.continue(); });
    await p.goto(L.url); await p.evaluate(() => localStorage.clear()); await p.goto(L.url); await p.waitForTimeout(1300);
    for (const kind of ['video', 'audio']) {
      await L.enter(p, kind); await L.addFile(p, kind === 'video' ? 'long.mkv' : 'a.mp3'); await L.toCheck(p); await p.waitForTimeout(800);
      const nc = await L.openCard(p, 'name'); await p.waitForTimeout(300);
      const tag = name + '/' + kind;
      ok(await nc.locator('[data-way]').count() === 3 && await nc.locator('details.cvmore').count() === 0, tag + ': drei Wege, keine „Weitere Optionen“ erwartet');
      ok(await nc.locator('.pill.on[data-way=beside]').count() === 1, tag + ': „Neben dem Original“ sollte vorgewählt sein');
      ok(await nc.locator('.cvskip').count() === 1 && !(await nc.locator('.cvskip input').isChecked()), tag + ': Häkchen „überspringen“ fehlt oder ist an');
      ok(await nc.locator('.pill:has-text("überschreiben")').count() === 0, tag + ': „überschreiben“ darf nicht mehr wählbar sein');
      await p.screenshot({path: `${L.SHOTS}/p5c-dest-${name}-${kind}-1-neben.png`, fullPage: true});
      // anderer Ordner
      await nc.locator('[data-way=folder]').click(); await p.waitForTimeout(300);
      ok(await nc.locator('input[aria-label="Zielordner"]').count() === 1 && await nc.locator('.pill:has-text("Ordnerstruktur")').count() === 1, tag + ': Zielordner/Struktur fehlen bei „anderer Ordner“');
      ok(await p.inputValue('#outMode') === 'custom' && !(await p.isChecked('#deleteSource')), tag + ': Felder für „anderer Ordner“ falsch');
      await nc.locator('input[aria-label="Zielordner"]').fill(''); await nc.locator('input[aria-label="Zielordner"]').press('Enter'); await p.waitForTimeout(300);
      ok(await p.isDisabled('#start'), tag + ': Start sollte ohne Zielordner gesperrt sein');
      await p.screenshot({path: `${L.SHOTS}/p5c-dest-${name}-${kind}-2-ordner.png`, fullPage: true});
      // ersetzen: kein Ordner, kein Namenszusatz, Warnung
      await nc.locator('[data-way=replace]').click(); await p.waitForTimeout(300);
      ok(await nc.locator('input[aria-label="Zielordner"]').count() === 0, tag + ': beim Ersetzen darf es keine Ordnerwahl geben');
      ok(await p.inputValue('#outMode') === 'same' && await p.isChecked('#deleteSource'), tag + ': Felder für „ersetzen“ falsch');
      ok(!(await nc.locator('.cvsuffix').isVisible()), tag + ': Namenszusatz sollte beim Ersetzen weg sein');
      ok(/GELÖSCHT/.test((await p.locator('.banner.warn').allTextContents()).join(' ')) && /Original wird ersetzt/.test(await p.locator('[data-card=name]').textContent()), tag + ': Warnung/Zusammenfassung fehlt');
      await p.screenshot({path: `${L.SHOTS}/p5c-dest-${name}-${kind}-3-ersetzen.png`, fullPage: true});
      // zurück: Namenszusatz wieder da; Überspringen setzt exists
      await nc.locator('[data-way=beside]').click(); await p.waitForTimeout(300);
      ok(await nc.locator('.cvsuffix').isVisible() && !(await p.isChecked('#deleteSource')), tag + ': zurück zu „neben“ falsch');
      await nc.locator('.cvskip input').check(); await p.waitForTimeout(300);
      ok(await p.inputValue('#exists') === 'skip' && /überspringen/.test(await p.locator('[data-card=name]').textContent()), tag + ': „überspringen“ wirkt nicht');
      // alter Stand: eigener Ordner + Löschen + Überschreiben → bereinigt, mit Hinweis
      await p.evaluate(() => { const g = id => document.getElementById(id); g('outMode').value = 'custom'; g('outDir').value = '/tmp'; g('deleteSource').checked = true; g('exists').value = 'overwrite'; window.__p5 && window.__p5.cvRender && window.__p5.cvRender(); });
      await L.goStep(p, 'dest'); await p.waitForTimeout(500);
      const nc2 = await L.openCard(p, 'name');
      ok(await p.inputValue('#exists') === 'rename' && !(await p.isChecked('#deleteSource')) && await nc2.locator('[data-way=folder].on').count() === 1, tag + ': alter Stand nicht bereinigt');
      ok(/gibt es nicht mehr/.test(await nc2.textContent()), tag + ': Hinweis zum alten Stand fehlt');
      await p.screenshot({path: `${L.SHOTS}/p5c-dest-${name}-${kind}-4-alt.png`, fullPage: true});
      // Auftrag: ersetzen schickt deleteSource, ohne Ordner und Zusatz
      await nc2.locator('[data-way=replace]').click(); await p.waitForTimeout(300);
      p.once('dialog', d => d.accept());
      await p.click('#start'); await p.waitForTimeout(800);
      ok(sent && sent.output.deleteSource === true && sent.output.dir === '' && sent.output.suffix === '' && sent.output.exists !== 'overwrite', tag + ': Auftrag falsch: ' + JSON.stringify(sent && sent.output));
      sent = null;
    }
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(ov <= 0, name + ': Überlauf ' + ov + 'px');
    await ctx.close();
  }
  await b.close();
  if (fails.length) { console.log('FEHLER:\n' + fails.join('\n')); process.exit(1); }
  console.log('ui-check-dest: ok');
})();
