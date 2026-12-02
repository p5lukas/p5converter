import { S, api, renderFiles } from './app.js';
import { cvRender } from './convert.js';
import { fill, h } from './settings.js';

'use strict';
/* „Verlustfrei prüfen“ (Audio-Ansicht): auf Knopfdruck prüft der Server (internal/lossless), ob Dateien, die als FLAC/WAV/… vorliegen, wirklich verlustfrei sind:
   echtes Format, unbeschädigt (MD5 im FLAC-Kopf), echte Bittiefe und Spektrum (scharfer MP3/AAC-Abbruch, hochgerechnete Abtastrate). Die Karte steht in der Audio-Ansicht
   (convert.js), die Details (Spektrogramm mit Hinweisen, mittleres Spektrum, Bittiefe) im Fenster #lossDlg. Das Spektrum ist ein Hinweis, kein Beweis. */

export const LOSS_EXT = ['flac', 'wav', 'wave', 'aif', 'aiff', 'ape', 'wv', 'tta', 'w64', 'caf'];
export const LOSS_LEVEL = {
  ok: {label: 'Sieht verlustfrei aus', short: 'in Ordnung', cls: 'ok'},
  hint: {label: 'Auffällig', short: 'auffällig', cls: 'warn'},
  suspect: {label: 'Vermutlich nicht verlustfrei', short: 'vermutlich verlustbehaftet', cls: 'warn sus'},
  fake: {label: 'Nicht verlustfrei', short: 'nicht verlustfrei', cls: 'err'},
  broken: {label: 'Beschädigt', short: 'beschädigt', cls: 'err'},
};
export const LOSS_RANK = {ok: 0, hint: 1, suspect: 2, fake: 3, broken: 4};
// Typische Tiefpässe von MP3 (LAME) zum Vergleich im mittleren Spektrum
export const LOSS_MP3 = [[128, 16800], [192, 18900], [320, 20300]];
const MD5_TEXT = {ok: 'stimmt', bad: 'stimmt nicht', none: 'nicht gespeichert', skip: 'bei diesem Format nicht möglich'};

export const lossEligible = f => LOSS_EXT.includes(((f.path || '').split('.').pop() || '').toLowerCase());
const eligItem = it => lossEligible(it.f);
export const khz = hz => (hz / 1000).toFixed(1).replace('.', ',');
const hzTxt = hz => hz >= 1000 ? khz(hz) + ' kHz' : Math.round(hz) + ' Hz';

// Beschriftung der Frequenzachse: höchstens ~8 Striche in schönen Schritten
export function freqTicks(nyq) {
  const steps = [1000, 2000, 4000, 5000, 8000, 10000, 20000];
  const step = steps.find(s => nyq / s <= 8) || 20000, out = [];
  for (let f = 0; f <= nyq + 1; f += step) out.push(f);
  return out;
}
// Bis wohin müsste bei einer echten Datei noch Signal sein? CD-Ton reicht bis ≈ 22 kHz; bei hoher Abtastrate, die nur hochgerechnet ist, bis zur Obergrenze der Datei
export const expectedTop = (res, nyq) => res.upsampled ? nyq : Math.min(nyq, 22050);
// Inferno-ähnliche Farbskala, v = 0..255
const STOPS = [[0, [0, 0, 4]], [0.2, [40, 11, 84]], [0.4, [101, 21, 110]], [0.6, [159, 42, 99]], [0.8, [212, 72, 66]], [0.9, [245, 125, 21]], [1, [252, 255, 164]]];
export function heatColor(v) {
  const x = Math.max(0, Math.min(1, v / 255));
  for (let i = 1; i < STOPS.length; i++) if (x <= STOPS[i][0]) {
    const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], t = (x - a) / (b - a);
    return ca.map((c, k) => Math.round(c + (cb[k] - c) * t));
  }
  return STOPS[STOPS.length - 1][1].slice();
}
export function specLayout(W, H) {
  const l = 48, r = 62, t = 10, b = 26;
  return {l, r, t, b, pw: W - l - r, ph: H - t - b};
}

// Zusammenfassung über alle Ergebnisse (für die Kartenzeile und die Liste)
export function lossCounts(results) {
  const c = {ok: 0, hint: 0, suspect: 0, fake: 0, broken: 0, n: 0};
  results.forEach(r => { if (r && r.level) { c[r.level]++; c.n++; } });
  return c;
}
export function lossSummaryLine(counts, total) {
  if (!counts.n) return 'Prüft auf Knopfdruck, ob die Dateien wirklich verlustfrei sind';
  const bad = counts.hint + counts.suspect + counts.fake + counts.broken;
  if (!bad) return counts.n === 1 ? 'Geprüft: sieht verlustfrei aus' : 'Alle ' + counts.n + ' geprüften Dateien sehen verlustfrei aus';
  return bad + ' von ' + counts.n + (counts.n < total ? ' geprüften' : '') + ' Dateien auffällig';
}

// ---------- Zustand ----------
const LOSS = {id: null, run: null, timer: 0, err: '', box: null, spec: {}, items: [], sel: null};
const runFiles = () => (LOSS.run && LOSS.run.files) || [];
const resultOf = path => { const f = runFiles().find(x => x.path === path); return f && f.result ? f.result : null; };
export function lossSummaryText(items) {
  const eligible = items.filter(eligItem);
  return lossSummaryLine(lossCounts(eligible.map(it => resultOf(it.f.path))), eligible.length);
}
const running = () => !!LOSS.id;

async function poll() {
  clearTimeout(LOSS.timer);
  if (!LOSS.id) return;
  try {
    LOSS.run = await api('/api/lossless/' + LOSS.id);
    if (LOSS.run.status !== 'läuft') LOSS.id = null;
  } catch (e) { LOSS.err = e.message; LOSS.id = null; }
  render();
  if (LOSS.id) LOSS.timer = setTimeout(poll, 600);
  else document.dispatchEvent(new CustomEvent('loss-done'));
}
async function start() {
  const paths = LOSS.items.filter(eligItem).map(it => it.f.path);
  if (!paths.length) return;
  LOSS.err = ''; LOSS.spec = {};
  try { const r = await api('/api/lossless/start', {paths}); LOSS.id = r.id; LOSS.run = null; }
  catch (e) { LOSS.err = e.message; render(); return; }
  render(); poll();
}
const cancel = () => { if (LOSS.id) api('/api/lossless/' + LOSS.id + '/cancel', {}).catch(() => {}); };

function removeFromList(paths) {
  const set = new Set(paths), list = S.files.audio;
  for (let i = list.length - 1; i >= 0; i--) if (set.has(list[i].path)) list.splice(i, 1);
  if (LOSS.run) LOSS.run.files = LOSS.run.files.filter(f => !set.has(f.path));
  renderFiles();
}

// ---------- Karte ----------
const chip = lvl => h('span', {class: 'chip losschip ' + LOSS_LEVEL[lvl].cls}, LOSS_LEVEL[lvl].short);
function row(it) {
  const path = it.f.path, f = runFiles().find(x => x.path === path), res = f && f.result;
  const name = h('span', {class: 'lossname', title: path}, it.f.rel || path);
  if (!f) return h('div', {class: 'lossrow'}, name, h('span', {class: 'muted small lossstate'}, 'noch nicht geprüft'));
  if (f.status === 'wartet') return h('div', {class: 'lossrow', 'data-path': path}, name, h('span', {class: 'muted small lossstate'}, 'wartet …'));
  if (f.status === 'läuft') return h('div', {class: 'lossrow', 'data-path': path}, name, h('div', {class: 'bar lossbar'}, h('i', {'data-w': (f.progress * 100).toFixed(0)})), h('span', {class: 'muted small lossstate'}, 'prüft …'));
  if (f.status === 'fehler' || !res) return h('div', {class: 'lossrow', 'data-path': path}, name, h('span', {class: 'warn small lossstate'}, 'Fehler: ' + (f.error || 'unbekannt')));
  const bad = LOSS_RANK[res.level] >= 1;
  return h('div', {class: 'lossrow lvl-' + res.level, 'data-path': path},
    h('div', {class: 'lossmain'}, chip(res.level), name),
    h('div', {class: 'losssum small ' + (bad ? '' : 'muted')}, res.summary),
    h('div', {class: 'lossbtns'},
      h('button', {type: 'button', class: 'small', 'data-act': 'detail', onclick: () => openDetail(path)}, 'Spektrogramm & Erklärung'),
      LOSS_RANK[res.level] >= 2 ? h('button', {type: 'button', class: 'small ghost', 'data-act': 'remove', title: 'Nimmt die Datei nur aus der Liste, die Datei bleibt unverändert', onclick: () => removeFromList([path])}, 'aus der Liste nehmen') : null));
}

function render() {
  const box = LOSS.box; if (!box || !box.isConnected) return;
  const items = LOSS.items.filter(eligItem), run = LOSS.run, runs = running();
  const done = runFiles().filter(f => f.status === 'fertig' || f.status === 'fehler').length;
  const bad = items.filter(it => { const r = resultOf(it.f.path); return r && LOSS_RANK[r.level] >= 2; });
  const kids = [
    h('p', {class: 'muted small'}, 'Prüft nur auf Wunsch und verändert nichts. Gesucht wird: ist es wirklich ein FLAC (und nicht eine umbenannte MP3), ist die Datei unversehrt, stimmt die Bittiefe, und bricht das Spektrum bei 16 bis 20 kHz scharf ab (typisch für MP3/AAC) oder ist die Abtastrate nur hochgerechnet?'),
    h('div', {class: 'btns'},
      runs ? h('button', {type: 'button', id: 'lossCancel', onclick: cancel}, 'Abbrechen')
        : h('button', {type: 'button', id: 'lossStart', class: 'primary', onclick: start}, run && run.files.length ? 'Noch einmal prüfen' : items.length === 1 ? 'Jetzt prüfen' : 'Jetzt ' + items.length + ' Dateien prüfen'),
      runs ? h('span', {class: 'muted small', id: 'lossProg'}, done + ' von ' + (run ? run.files.length : items.length) + ' geprüft …') : null,
      !runs && bad.length ? h('button', {type: 'button', class: 'ghost', id: 'lossRemoveAll', onclick: () => removeFromList(bad.map(it => it.f.path))}, 'Verdächtige (' + bad.length + ') aus der Liste nehmen') : null)];
  if (LOSS.err) kids.push(h('p', {class: 'warn small', id: 'lossErr'}, LOSS.err));
  if (run && run.status === 'abgebrochen') kids.push(h('p', {class: 'muted small'}, 'Abgebrochen.'));
  if (run) kids.push(h('div', {class: 'lossrows', id: 'lossRows'}, items.map(row)));
  if (!runs && run && bad.length) kids.push(h('p', {class: 'small lossnote', id: 'lossNote'}, 'Eine Datei, die schon verlustbehaftet war, wird durch das Umwandeln noch weiter schlechter (und als FLAC nur größer, nicht besser). Nimm für solche Dateien besser das Original oder lass sie, wie sie sind.'));
  kids.push(h('p', {class: 'muted small'}, 'Das Spektrum ist ein Hinweis, kein Beweis: alte Band- und Schallplattenaufnahmen, Hörbücher und manche Klassik-Masters haben von Natur aus wenig Höhen und können fälschlich auffallen; ein MP3 mit 320 kbit/s ist kaum zu erkennen. Sicher sind nur „kein echtes FLAC“ und „beschädigt“.'));
  fill(box, ...kids);
}

// Inhalt der Karte (convert.js hängt ihn ein)
export function lossBody(items) {
  LOSS.items = items;
  LOSS.box = h('div', {class: 'lossbox', id: 'lossBox'});
  setTimeout(render, 0);
  if (LOSS.id) { clearTimeout(LOSS.timer); poll(); }
  return LOSS.box;
}
export const lossAvailable = items => items.some(eligItem);

// ---------- Fenster mit Spektrogramm ----------
const dlg = () => document.getElementById('lossDlg');
async function openDetail(path) {
  const d = dlg(); if (!d) return;
  LOSS.sel = path;
  detailRender();
  if (!d.open) d.showModal();
  const idx = runFiles().findIndex(x => x.path === path);
  if (idx >= 0 && !LOSS.spec[path]) {
    try { LOSS.spec[path] = await api('/api/lossless/' + LOSS.run.id + '/' + idx); } catch (e) { LOSS.spec[path] = {error: e.message}; }
    if (LOSS.sel === path) detailRender();
  }
}

function bitsBar(res) {
  const bps = res.bitDepth, eff = res.effBits || bps;
  if (!bps) return null;
  const cells = [];
  for (let i = 0; i < bps; i++) cells.push(h('i', {class: 'bitcell' + (i < eff ? ' used' : '')}));
  return h('div', {class: 'lossbits'},
    h('div', {class: 'bitrow', role: 'img', 'aria-label': bps + ' Bit im Container, ' + eff + ' Bit genutzt'}, cells),
    h('div', {class: 'small muted'}, 'Container: ' + bps + ' Bit' + (res.effBits ? ' · wirklich genutzt: ' + res.effBits + ' Bit' : res.silent ? ' · nur Stille' : '') + (res.effBits && res.effBits < bps ? ' (die Lücke rechts ist immer null)' : '')));
}

function caption(res, nyq) {
  const c = res.cut;
  if (!c || !c.found) return 'Das Spektrum reicht gleichmäßig bis nach oben und fällt nur langsam ab. So sieht ein echtes, unverarbeitetes Signal aus: es gibt keinen Abbruch, nichts ist abgeschnitten.';
  const top = expectedTop(res, nyq);
  return 'Die helle Linie zeigt, wo das Signal abbricht (' + hzTxt(c.hz) + '). Die schraffierte Fläche darüber ist der Bereich, in dem bei einer echten Aufnahme noch Signal sein müsste (bis ' + khz(top) + ' kHz); hier ist er leer (' + Math.round(c.drop) + ' dB leiser). Der Abbruch ist ' + (c.sharp ? 'so glatt wie ein Filter, nicht wie Musik.' : 'eher weich.');
}

const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function hatch(ctx, x, y, w, hgt, label) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hgt); ctx.clip();
  ctx.fillStyle = 'rgba(0,229,255,0.08)'; ctx.fillRect(x, y, w, hgt);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1;
  for (let k = -hgt; k < w; k += 9) { ctx.beginPath(); ctx.moveTo(x + k, y + hgt); ctx.lineTo(x + k + hgt, y); ctx.stroke(); }
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,229,255,0.7)'; ctx.setLineDash([5, 4]); ctx.strokeRect(x + .5, y + .5, w - 1, hgt - 1); ctx.setLineDash([]);
  if (label && hgt > 44) tag(ctx, label, x + 8, y + hgt / 2, 'left', w - 16);
}
function tag(ctx, text, x, y, align, maxW) {
  ctx.font = '600 12px system-ui,sans-serif';
  const lines = wrap(ctx, text, maxW || 260), lh = 15, w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 12, hh = lines.length * lh + 6;
  const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x, y0 = y - hh / 2;
  ctx.fillStyle = 'rgba(8,12,16,0.82)'; ctx.fillRect(x0, y0, w, hh);
  ctx.fillStyle = '#e8faff'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, x0 + 6, y0 + 3 + lh * (i + .5)));
}
function wrap(ctx, text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  return lines;
}

export function drawSpectrogram(cv, sp, res) {
  const dpr = 2, W = Math.max(300, Math.min(900, cv.parentElement.clientWidth || 600)), H = Math.round(Math.max(240, Math.min(380, W * 0.55)));
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const L = specLayout(W, H), muted = css('--muted') || '#9ab', text = css('--text') || '#eee';
  ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, W, H);
  // Bild: eine Spalte je Zeitfenster, unten die tiefen Frequenzen
  const off = document.createElement('canvas'); off.width = sp.cols; off.height = sp.rows;
  const octx = off.getContext('2d'), img = octx.createImageData(sp.cols, sp.rows), bin = atob(sp.data);
  for (let c = 0; c < sp.cols; c++) for (let r = 0; r < sp.rows; r++) {
    const v = bin.charCodeAt(c * sp.rows + r), [R, G, B] = heatColor(v), o = ((sp.rows - 1 - r) * sp.cols + c) * 4;
    img.data[o] = R; img.data[o + 1] = G; img.data[o + 2] = B; img.data[o + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.drawImage(off, L.l, L.t, L.pw, L.ph);
  const yOf = hz => L.t + L.ph * (1 - hz / sp.nyquist);
  // Raster und Achsen
  ctx.font = '11px system-ui,sans-serif'; ctx.fillStyle = muted; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
  freqTicks(sp.nyquist).forEach(f => { const y = yOf(f); ctx.fillText(f / 1000 + ' k', L.l - 6, Math.max(L.t + 5, Math.min(L.t + L.ph - 3, y))); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(L.l, y); ctx.lineTo(L.l + L.pw, y); ctx.stroke(); });
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  const secs = sp.secs || 0, step = [10, 30, 60, 120, 300, 600].find(s => secs / s <= 8) || 900;
  for (let t = 0; t <= secs + 0.1; t += step) { const x = L.l + L.pw * (secs ? t / secs : 0); ctx.fillText(Math.floor(t / 60) + ':' + String(Math.round(t % 60)).padStart(2, '0'), Math.min(x, L.l + L.pw - 8), L.t + L.ph + 6); }
  // Farbskala
  const cx = L.l + L.pw + 14, cw = 10;
  for (let i = 0; i < L.ph; i++) { const [R, G, B] = heatColor(255 * (1 - i / L.ph)); ctx.fillStyle = `rgb(${R},${G},${B})`; ctx.fillRect(cx, L.t + i, cw, 1.5); }
  ctx.fillStyle = muted; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (let db = sp.dbHi; db >= sp.dbLo; db -= 25) ctx.fillText(String(db), cx + cw + 4, L.t + L.ph * (sp.dbHi - db) / (sp.dbHi - sp.dbLo));
  ctx.fillText('dB', cx, L.t + L.ph + 14);
  // Hinweise
  const c = res.cut;
  if (c && c.found) {
    const top = expectedTop(res, sp.nyquist), yTop = yOf(top), yCut = yOf(c.hz);
    hatch(ctx, L.l, yTop, L.pw, yCut - yTop, res.upsampled ? 'Hier könnte Signal sein, ist aber leer' : 'Hier müsste noch Signal sein');
    ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2; ctx.setLineDash([8, 5]); ctx.beginPath(); ctx.moveTo(L.l, yCut); ctx.lineTo(L.l + L.pw, yCut); ctx.stroke(); ctx.setLineDash([]);
    tag(ctx, 'Abbruch bei ' + khz(c.hz) + ' kHz', L.l + L.pw - 8, yCut + 14, 'right');
  }
  if (res.upFrom) {
    const y = yOf(res.upFrom / 2);
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(L.l, y); ctx.lineTo(L.l + L.pw, y); ctx.stroke();
    tag(ctx, 'Obergrenze einer ' + khz(res.upFrom) + '-kHz-Datei', L.l + 8, y + 16, 'left');
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.strokeRect(L.l + .5, L.t + .5, L.pw, L.ph);
  ctx.fillStyle = text; ctx.font = '11px system-ui,sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  tag(ctx, 'Obergrenze ' + khz(sp.nyquist) + ' kHz', L.l + L.pw - 8, L.t + 12, 'right');
}

export function drawAverage(cv, sp, res) {
  const dpr = 2, W = Math.max(300, Math.min(900, cv.parentElement.clientWidth || 600)), H = Math.round(Math.max(190, Math.min(260, W * 0.36)));
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
  const L = specLayout(W, H), muted = css('--muted') || '#9ab', acc = css('--accent') || '#3ddc84', lo = sp.dbLo - 20, hi = sp.dbHi;
  ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, W, H);
  const xOf = hz => L.l + L.pw * hz / sp.nyquist, yOf = db => L.t + L.ph * (hi - Math.max(lo, Math.min(hi, db))) / (hi - lo);
  ctx.font = '11px system-ui,sans-serif'; ctx.fillStyle = muted; ctx.textBaseline = 'middle'; ctx.textAlign = 'right';
  for (let db = hi; db >= lo; db -= 20) { ctx.fillText(db + '', L.l - 6, yOf(db)); ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.beginPath(); ctx.moveTo(L.l, yOf(db)); ctx.lineTo(L.l + L.pw, yOf(db)); ctx.stroke(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  freqTicks(sp.nyquist).forEach(f => ctx.fillText(f / 1000 + (f === 0 ? '' : ' k'), xOf(f), L.t + L.ph + 6));
  const c = res.cut;
  if (c && c.found) { const top = expectedTop(res, sp.nyquist); hatch(ctx, xOf(c.hz), L.t, xOf(top) - xOf(c.hz), L.ph, ''); }
  // typische MP3-Grenzen zum Vergleich
  if (!res.upFrom) { ctx.setLineDash([2, 4]); ctx.strokeStyle = 'rgba(255,210,74,0.55)'; ctx.fillStyle = 'rgba(255,210,74,0.9)'; ctx.font = '10px system-ui,sans-serif';
    LOSS_MP3.filter(m => m[1] < sp.nyquist - 400).forEach(([kb, hz], i) => { const x = xOf(hz); ctx.beginPath(); ctx.moveTo(x, L.t + 24); ctx.lineTo(x, L.t + L.ph); ctx.stroke(); ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('MP3 ' + kb + 'k', x, L.t + 1 + (i % 2) * 11); });
    ctx.setLineDash([]); }
  ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.beginPath();
  sp.avg.forEach((db, i) => { const x = xOf((i + .5) / sp.avg.length * sp.nyquist), y = yOf(db); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.stroke();
  if (c && c.found) {
    ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(xOf(c.hz), L.t); ctx.lineTo(xOf(c.hz), L.t + L.ph); ctx.stroke(); ctx.setLineDash([]);
    const xm = xOf(c.hz) + 10, y1 = yOf(c.body), y2 = yOf(Math.max(lo, c.floor));
    ctx.strokeStyle = '#ff6b7a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xm, y1); ctx.lineTo(xm, y2); ctx.stroke();
    tag(ctx, '−' + Math.round(c.drop) + ' dB', xm + 6, (y1 + y2) / 2, 'left');
  }
  ctx.fillStyle = muted; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = '11px system-ui,sans-serif';
  ctx.fillText('Pegel (dB) über Frequenz (kHz), Mittel über das ganze Stück', L.l, 0);
}

function detailRender() {
  const d = dlg(), box = document.getElementById('lossBox2'); if (!d || !box) return;
  const f = runFiles().find(x => x.path === LOSS.sel), res = f && f.result;
  if (!res) { fill(box, h('p', {class: 'muted'}, 'Keine Daten.')); return; }
  const sp = LOSS.spec[LOSS.sel], lvl = LOSS_LEVEL[res.level];
  const facts = [res.format && res.codec ? res.codec.toUpperCase() : null, res.sampleRate ? khz(res.sampleRate) + ' kHz' : null, res.bitDepth ? res.bitDepth + ' Bit' : null, res.channels ? res.channels + ' Kanäle' : null, res.duration ? Math.floor(res.duration / 60) + ':' + String(Math.round(res.duration % 60)).padStart(2, '0') : null].filter(Boolean);
  const bad = LOSS_RANK[res.level] >= 2;
  const cv1 = h('canvas', {class: 'losscv', id: 'lossSpec', role: 'img', 'aria-label': 'Spektrogramm: Frequenz über Zeit'}), cv2 = h('canvas', {class: 'losscv', id: 'lossAvg', role: 'img', 'aria-label': 'Mittleres Spektrum'});
  fill(box,
    h('div', {class: 'libdlgh'}, h('h2', {class: 'lossh'}, h('span', {class: 'chip losschip ' + lvl.cls}, lvl.label), h('span', {class: 'lossfile', title: LOSS.sel}, f.name)),
      h('button', {type: 'button', class: 'ghost small', id: 'lossClose', onclick: () => d.close(), 'aria-label': 'Schließen'}, '✕')),
    h('div', {class: 'libdlgbody lossbody'},
      h('div', {class: 'small muted lossfacts'}, facts.join(' · '), res.md5 !== 'skip' ? ' · Prüfsumme (MD5): ' + MD5_TEXT[res.md5] : ''),
      h('div', {class: 'lossfinds', id: 'lossFinds'}, res.findings.map(x => h('div', {class: 'lossfind lvl-' + x.level}, h('b', {}, x.title), h('p', {class: 'small'}, x.text)))),
      sp && sp.data ? [h('h3', {class: 'losssec'}, 'Spektrogramm'), h('div', {class: 'losscvbox'}, cv1), h('p', {class: 'small muted', id: 'lossCaption'}, caption(res, sp.nyquist)),
        h('h3', {class: 'losssec'}, 'Mittleres Spektrum'), h('div', {class: 'losscvbox'}, cv2),
        h('p', {class: 'small muted'}, 'Gelb gepunktet: wo MP3-Dateien mit 128, 192 und 320 kbit/s typischerweise enden. Liegt der Abbruch der Datei genau auf einer dieser Linien, ist das ein starker Hinweis auf ihre Herkunft.')]
        : sp && sp.error ? h('p', {class: 'warn small'}, sp.error) : h('p', {class: 'muted small'}, f.result.silent ? 'Zu leise für ein Spektrogramm.' : 'Spektrogramm wird geladen …'),
      bitsBar(res) ? [h('h3', {class: 'losssec'}, 'Bittiefe'), bitsBar(res)] : null,
      bad ? h('p', {class: 'small lossnote'}, 'Umwandeln verschlechtert diese Datei weiter: in MP3, AAC oder Opus geht noch einmal Qualität verloren, und als FLAC wird sie nur größer, ohne besser zu klingen. Besser: das Original verwenden oder die Datei so lassen.') : null),
    h('div', {class: 'libdlgf btns'}, bad ? h('button', {type: 'button', id: 'lossRemove', onclick: () => { d.close(); removeFromList([LOSS.sel]); }}, 'Aus der Liste nehmen') : null, h('button', {type: 'button', class: 'primary', onclick: () => d.close()}, 'Schließen')));
  if (sp && sp.data) { drawSpectrogram(cv1, sp, res); drawAverage(cv2, sp, res); }
}
let rsz = 0;
export function wireLossless() {
  const d = dlg(); if (!d) return;
  const box = h('div', {class: 'dlg wizbox', id: 'lossBox2'});
  d.append(box);
  addEventListener('resize', () => { if (d.open) { clearTimeout(rsz); rsz = setTimeout(detailRender, 150); } });
  d.addEventListener('click', ev => { if (ev.target === d) d.close(); });
  document.addEventListener('loss-done', () => cvRender());
}
