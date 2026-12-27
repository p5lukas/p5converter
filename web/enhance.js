import { $, S, api, infoBtn, resolveBackend } from './app.js';
import { CV, cvRender, cvSet } from './convert.js';
import { icon } from './icons.js';
import { fill, h } from './settings.js';
import { fileLabel } from './tracks.js';

'use strict';
/* Bild verbessern: eine Karte im Konverter für alles, was das Bild vor dem Kodieren oder beim Kodieren besser macht (Schwarze Ränder, Zeilensprung,
   Rauschen, Verläufe, HDR → SDR) und für das x265-Feintuning (Realfilm / Anime). Alles ist standardmäßig aus.
   Zwei Ansichten: „Einfach“ (wenige Schalter, je eine Zeile mit Erklärung) und „Profi“ (zusätzlich die einzelnen x265-Werte). Die Wahl gilt je Gerät
   (localStorage). Der Zustand steckt in versteckten Feldern (#vFine, #vCrop, … in index.html), damit Voreinstellungen und Speichern wie sonst laufen.
   Die Untersuchung einer Datei (Ränder, Zeilensprung, HDR) und die Vorschau mit der eigenen Datei kommen vom Server (/api/prefilter, /api/prefilter/preview).
   Nutzt S, $, h(), fill(), api(), icon(), cvSet() usw. (nur zur Laufzeit). */

// ---------- Ansicht: einfach oder Profi ----------
const PRO_KEY = 'p5c.pro';
export function enhPro() { try { return localStorage.getItem(PRO_KEY) === '1'; } catch (e) { return false; } }
function enhSetPro(on) { try { localStorage.setItem(PRO_KEY, on ? '1' : '0'); } catch (e) { /* ignorieren */ } cvRender(); }

const avail = () => (S.info && S.info.enhance) || {};
const fineInfo = () => (S.info && S.info.fine) || {};
// Das x265-Feintuning gibt es nur für H.265 auf der CPU (die Hardware-Encoder kennen diese Werte nicht)
export const enhFineOK = () => $('#vCodec').value === 'hevc' && resolveBackend().id === 'cpu';
// Das Quick-Sync-Qualitätspaket: nur mit Quick Sync, nur mit den Einstellungen, die dein Treiber beim Erkennen bestätigt hat
const qsvBackend = () => (((S.info && S.info.hw && S.info.hw.backends) || []).find(b => b.id === 'qsv')) || null;
export const enhQsvList = () => { const b = qsvBackend(), c = $('#vCodec').value; return resolveBackend().id === 'qsv' && b && b.qsvTune && b.qsvTune[c] ? b.qsvTune[c] : []; };
export const enhQsvOK = () => enhQsvList().length > 0;
const val = id => $('#' + id).value, on = id => $('#' + id).checked;
const num = id => { const v = parseFloat(String(val(id)).replace(',', '.')); return v > 0 ? v : 0; };
const proValues = () => !!(num('vPsyRd') || num('vPsyRdoq') || num('vAq') || val('vDeblock').trim() || val('vX265').trim());

// Was beim Start an den Server geht (Profi-Werte nur in der Profi-Ansicht und nur mit dem passenden Encoder)
export function enhanceCollect() {
  const fine = enhFineOK(), pro = fine && enhPro();
  return {fine: fine ? val('vFine') : '', qsvTune: enhQsvOK() && on('vQsvTune'), crop: on('vCrop'), deint: on('vDeint') ? 'auto' : '', denoise: val('vDenoise'), deband: on('vDeband'), tonemap: on('vTonemap'),
    x265: pro ? {psyRd: num('vPsyRd'), psyRdoq: num('vPsyRdoq'), aqStrength: num('vAq'), deblock: val('vDeblock').trim(), extra: val('vX265').trim()} : {}};
}
export const enhAny = () => { const e = enhanceCollect(); return !!(e.fine || e.qsvTune || e.crop || e.deint || e.denoise || e.deband || e.tonemap || (e.x265 && (e.x265.psyRd || e.x265.psyRdoq || e.x265.aqStrength || e.x265.deblock || e.x265.extra))); };

const DENOISE = {light: 'leicht', medium: 'mittel', strong: 'stark'};
export function enhSummary() {
  const e = enhanceCollect(), p = [];
  if (e.fine) p.push('Feintuning ' + (e.fine === 'anime' ? 'Anime' : 'Realfilm'));
  if (e.qsvTune) p.push('Quick-Sync-Qualitätspaket');
  if (e.x265 && (e.x265.psyRd || e.x265.psyRdoq || e.x265.aqStrength || e.x265.deblock || e.x265.extra)) p.push('x265-Werte');
  if (e.crop) p.push('Ränder');
  if (e.deint) p.push('Zeilensprung');
  if (e.denoise) p.push('Rauschen ' + DENOISE[e.denoise]);
  if (e.deband) p.push('Verläufe');
  if (e.tonemap) p.push('HDR → SDR');
  return p.length ? p.join(' · ') : 'nichts verändert (alles aus)';
}

// ---------- Untersuchung der Datei (Ränder, Zeilensprung, HDR) ----------
const PF = {}; // Pfad → {state: 'run' | 'ok' | 'err', r, err}
function pfLoad(path, force) {
  if (PF[path] && !force) return PF[path];
  const st = PF[path] = {state: 'run'};
  api('/api/prefilter', {path}).then(r => { st.state = 'ok'; st.r = r; }).catch(e => { st.state = 'err'; st.err = e.message || String(e); }).finally(() => { if (CV.card && CV.card.image !== false) cvRender(); });
  return st;
}
const px = n => n + ' px';
function cropText(c) {
  const parts = [];
  if (c.top || c.bottom) parts.push('oben ' + px(c.top) + ', unten ' + px(c.bottom));
  if (c.left || c.right) parts.push('links ' + px(c.left) + ', rechts ' + px(c.right));
  return parts.join(' · ');
}

// ---------- Bausteine ----------
const pills = (id, labels, aria, disabledMap) => {
  const cur = val(id);
  return h('div', {class: 'pills', role: 'radiogroup', 'aria-label': aria}, Object.entries(labels).map(([v, t]) => {
    const dis = !!(disabledMap && disabledMap[v]);
    return h('button', {type: 'button', role: 'radio', class: 'pill' + (cur === v ? ' on' : ''), 'aria-checked': cur === v ? 'true' : 'false', disabled: dis, title: dis ? 'Nicht nutzbar' : null, onclick: () => cvSet(id, v)}, t);
  }));
};
const toggle = (id, aria, off) => {
  const c = on(id);
  const b = (v, t) => h('button', {type: 'button', role: 'radio', class: 'pill' + (c === v ? ' on' : ''), 'aria-checked': c === v ? 'true' : 'false', disabled: !!off, onclick: () => { $('#' + id).checked = v; cvSet(id, v); }}, t);
  return h('div', {class: 'pills', role: 'radiogroup', 'aria-label': aria}, b(false, 'Aus'), b(true, 'An'));
};
// eine Zeile: Titel + Erklärung (i), Wahl, Kurztext, optional Fund der Untersuchung
function row(key, title, sub, control, o) {
  o = o || {};
  return h('div', {class: 'enhrow' + (o.active ? ' on' : '') + (o.off ? ' off' : ''), 'data-enh': key},
    h('div', {class: 'enhh'}, h('b', {}, title), infoBtn(o.info || key), o.rec ? h('span', {class: 'chip ok enhrec', title: 'Die Untersuchung deiner Datei empfiehlt das'}, icon('star'), ' ', o.rec) : null),
    h('div', {class: 'enhc'}, control),
    h('div', {class: 'enhs small ' + (o.warn ? 'warn' : 'muted')}, o.off || sub));
}

// ---------- Inhalt der Karte ----------
export function enhBody(items) {
  const ex = items[0], path = ex.f.path, vs = (ex.info.streams || []).find(s => s.type === 'video' && !s.attachedPic) || {}, A = avail(), pro = enhPro();
  const pf = pfLoad(path), r = pf.state === 'ok' ? pf.r : null, hdr = !!(r ? r.hdr : (vs.colorTransfer === 'smpte2084' || vs.colorTransfer === 'arib-std-b67'));
  const fineOK = enhFineOK(), missing = 'In deinem ffmpeg nicht enthalten.';
  const kids = [];

  // Kopf: Ansicht wählen und Datei untersuchen
  kids.push(h('div', {class: 'enhtop'},
    h('div', {class: 'pills', role: 'radiogroup', 'aria-label': 'Ansicht'},
      h('button', {type: 'button', role: 'radio', class: 'pill' + (pro ? '' : ' on'), 'aria-checked': pro ? 'false' : 'true', onclick: () => enhSetPro(false)}, 'Einfach'),
      h('button', {type: 'button', role: 'radio', class: 'pill' + (pro ? ' on' : ''), 'aria-checked': pro ? 'true' : 'false', onclick: () => enhSetPro(true)}, 'Profi'), infoBtn('enhPro')),
    h('div', {class: 'enhbtns'}, h('button', {type: 'button', class: 'small', id: 'enhPreviewBtn', onclick: () => openPreview(ex.f)}, icon('video'), ' Vorschau mit deiner Datei'),
      h('button', {type: 'button', class: 'small ghost', onclick: () => pfLoad(path, true) && cvRender(), disabled: pf.state === 'run'}, pf.state === 'run' ? 'untersucht …' : 'Neu untersuchen'))));
  kids.push(h('p', {class: 'muted small enhintro'}, 'Alles ist aus, solange du nichts wählst. Jede Zeile hat eine Erklärung (i) mit Beispielbild. Ob etwas an deiner Datei wirkt, siehst du mit der Vorschau oder dem Probeclip.'));

  // Fund der Untersuchung
  if (pf.state === 'run') kids.push(h('div', {class: 'enhfind muted small', role: 'status'}, h('span', {class: 'spin'}), ' Untersuche „' + fileLabel(ex.f) + '“ (Ränder, Zeilensprung) …'));
  else if (pf.state === 'err') kids.push(h('div', {class: 'enhfind warn small'}, icon('warn'), ' Die Untersuchung ging nicht: ' + pf.err));
  else if (r) {
    const f = [];
    if (r.crop && r.crop.found) f.push('Schwarze Ränder: ' + cropText(r.crop) + ' (' + r.crop.saved + ' % der Bildfläche)');
    if (r.scan && (r.scan.kind === 'interlaced' || r.scan.kind === 'telecine')) f.push(r.scan.kind === 'interlaced' ? 'Zeilensprung (interlaced)' : 'Telecine (Film als 29,97 Bilder/s)');
    if (r.hdr) f.push('HDR (' + (r.transfer === 'arib-std-b67' ? 'HLG' : 'PQ / HDR10') + ')');
    kids.push(h('div', {class: 'enhfind small'}, icon('info'), ' ', f.length ? 'Gefunden in „' + fileLabel(ex.f) + '“: ' + f.join(' · ') + '.' : 'In „' + fileLabel(ex.f) + '“ wurde nichts Auffälliges gefunden (keine Ränder, kein Zeilensprung, kein HDR). Rauschen und Verläufe lassen sich so nicht messen – dafür gibt es die Vorschau.'));
    if (items.length > 1) kids.push(h('div', {class: 'muted small'}, 'Die Untersuchung gilt für die erste Datei. Beim Umwandeln wird jede Datei einzeln untersucht.'));
  }

  // Material (x265-Feintuning) – für Quick Sync stattdessen das Qualitätspaket des Intel-Encoders
  if (resolveBackend().id === 'qsv') {
    const list = enhQsvList(), codecOK = ['hevc', 'h264'].includes($('#vCodec').value);
    const off = !codecOK ? 'Gilt für H.264 und H.265 mit Quick Sync.' : !list.length ? 'Dein Treiber hat beim Erkennen keine dieser Einstellungen bestätigt – nicht nutzbar.' : '';
    kids.push(row('enhQsv', 'Quick-Sync-Qualitätspaket', list.length ? 'Mehr B-Frames und Referenzbilder, adaptive Bildtypen und Vorausschau – nur, was dein Treiber getestet bestätigt hat (' + list.length + '). Etwas langsamer, oft besser bei gleicher Größe.' : '',
      toggle('vQsvTune', 'Quick-Sync-Qualitätspaket', !!off), {active: on('vQsvTune') && !off, off, warn: !!off && codecOK}));
  } else {
    const fineOff = !fineOK;
    kids.push(row('enhFine', 'Material (x265-Feintuning)', fineOK ? 'Erprobte x265-Werte für diese Art Material, mit 10 Bit. Am besten mit „Langsam“; bei Hardware-Encodern nicht möglich.' : '', pills('vFine', {'': 'Aus', film: 'Realfilm', anime: 'Anime'}, 'Material', fineOff ? {film: true, anime: true} : null),
      {active: fineOK && !!val('vFine'), off: fineOff ? 'Gilt nur für H.265 auf der CPU. Wähle oben „H.265“ und den Encoder „CPU“ (mit Quick Sync gibt es stattdessen das Qualitätspaket).' : '', warn: fineOff,
        rec: null}));
    if (fineOK && val('vFine') && $('#vPreset').value !== 'slow') kids.push(h('div', {class: 'enhwarn small warn'}, icon('warn'), ' Das Feintuning ist für „Langsam“ gedacht. Bei schnelleren Stufen wirkt es nur teilweise.'));
  }

  // Bildkorrekturen
  const cropRec = r && r.crop && r.crop.found ? 'gefunden: spart ' + r.crop.saved + ' %' : null;
  kids.push(row('enhCrop', 'Schwarze Ränder entfernen', 'Erkennt Balken oben, unten oder an den Seiten (je Datei) und schneidet sie ab. Spart Platz, sonst ändert sich nichts.', toggle('vCrop', 'Schwarze Ränder entfernen', !A.crop),
    {active: on('vCrop'), off: !A.crop ? missing : '', warn: !A.crop, rec: cropRec}));
  const scanRec = r && r.scan && (r.scan.kind === 'interlaced' || r.scan.kind === 'telecine') ? (r.scan.kind === 'interlaced' ? 'erkannt: Zeilensprung' : 'erkannt: Telecine') : null;
  kids.push(row('enhDeint', 'Zeilensprung beheben', 'Prüft jede Datei und ändert nur dann etwas, wenn wirklich Zeilensprung oder Telecine drin ist (typisch bei DVDs und Fernsehaufnahmen).', toggle('vDeint', 'Zeilensprung beheben', !A.deint),
    {active: on('vDeint'), off: !A.deint ? missing : '', warn: !A.deint, rec: scanRec}));
  kids.push(row('enhDenoise', 'Rauschen mindern', 'Glättet Filmkorn und Rauschen. Spart oft deutlich Platz, kann aber feine Details weich machen. „Stark“ ist langsam.', pills('vDenoise', {'': 'Aus', light: 'Leicht', medium: 'Mittel', strong: 'Stark'}, 'Rauschen mindern',
    {light: !A.denoise, medium: !A.denoise, strong: !A.denoiseStark}), {active: !!val('vDenoise'), off: !A.denoise ? missing : '', warn: !A.denoise}));
  kids.push(row('enhDeband', 'Verläufe glätten (Banding)', 'Entfernt sichtbare Stufen in Himmel und dunklen Szenen. Sinnvoll vor allem bei stark komprimierten Quellen und zusammen mit „Rauschen mindern“.', toggle('vDeband', 'Verläufe glätten', !A.deband),
    {active: on('vDeband'), off: !A.deband ? missing : '', warn: !A.deband}));
  kids.push(row('enhTonemap', 'HDR in normales Bild umrechnen', hdr ? 'Macht aus HDR ein Bild für normale Bildschirme (BT.709). Dabei gehen die HDR-Daten verloren.' : '', toggle('vTonemap', 'HDR in SDR umrechnen', !A.tonemap || !hdr),
    {active: on('vTonemap'), off: !A.tonemap ? missing : (!hdr ? 'Diese Datei ist kein HDR – nichts zu tun.' : ''), warn: !A.tonemap, rec: hdr && r ? 'HDR-Quelle' : null}));
  const tonesOn = on('vTonemap') && !hdr;
  if (tonesOn) kids.push(h('div', {class: 'enhwarn small warn'}, icon('warn'), ' „HDR umrechnen“ ist an, aber diese Datei ist kein HDR. Bei SDR-Dateien wird die Einstellung ausgelassen.'));

  // Profi: einzelne x265-Werte
  if (pro) kids.push(proBlock(fineOK));
  else if (proValues() && fineOK) kids.push(h('div', {class: 'enhwarn small muted'}, icon('info'), ' Im Profi-Modus sind eigene x265-Werte eingetragen. Sie gelten nur dort.'));
  if (hdr && !on('vTonemap') && fineOK) kids.push(h('div', {class: 'muted small'}, 'Hinweis: HDR bleibt bei der Umwandlung als HDR erhalten (Farbtags und Metadaten werden weitergegeben).'));
  return h('div', {class: 'enhbody'}, kids);
}

// ---------- Profi: x265-Werte ----------
function bundleMap() {
  const f = fineInfo()[val('vFine')], m = {};
  if (f) (f.params || []).forEach(p => { const [k, v] = p.split('='); m[k] = v; });
  return m;
}
// die Zeile, wie der Server sie bildet (Spiegel von x265Args in internal/build/enhance.go, nur zur Anzeige)
export function enhX265Line() {
  const f = fineInfo()[val('vFine')], map = new Map(((f && f.params) || []).map(p => p.split('=')));
  const set = (k, v) => map.set(k, v);
  if (num('vPsyRd')) set('psy-rd', String(num('vPsyRd'))); if (num('vPsyRdoq')) set('psy-rdoq', String(num('vPsyRdoq'))); if (num('vAq')) set('aq-strength', String(num('vAq')));
  if (val('vDeblock').trim()) set('deblock', val('vDeblock').trim());
  val('vX265').toLowerCase().split(/[\s:;]+/).filter(Boolean).forEach(t => {
    t = t.replace(/^--/, ''); let [k, v] = t.split('='); if (k.startsWith('no-')) { k = k.slice(3); v = v === '0' ? '1' : '0'; } else if (v === undefined) v = '1'; set(k, v);
  });
  const parts = [...map].map(([k, v]) => k + '=' + v);
  return (f && f.tune ? '-tune ' + f.tune + ' ' : '') + (parts.length ? '-x265-params ' + parts.join(':') : '(x265-Standard)');
}
function proField(key, label, el, hint) {
  return h('label', {class: 'enhpf'}, h('span', {class: 'lt'}, label, infoBtn(key)), el, hint ? h('small', {class: 'muted'}, hint) : null);
}
function proBlock(fineOK) {
  if (!fineOK) return h('div', {class: 'enhpro'}, h('h4', {}, 'x265 im Detail'), h('p', {class: 'muted small'}, 'Die einzelnen x265-Werte gibt es nur für H.265 auf der CPU.'));
  const b = bundleMap(), ph = k => b[k] ? 'Profil: ' + b[k] : 'x265-Standard';
  const numIn = (id, key, step) => h('input', {type: 'number', step, min: '0', class: 'cvnum', value: val(id), placeholder: ph(key), 'aria-label': key, onchange: ev => cvSet(id, ev.target.value)});
  const dbl = h('select', {'aria-label': 'Deblocking', onchange: ev => cvSet('vDeblock', ev.target.value)}, [['', b.deblock ? 'Profil: ' + b.deblock : 'x265-Standard'], ['-2,-2', '−2 / −2 (sehr hohe Bitrate)'], ['-1,-1', '−1 / −1 (Standard-Empfehlung)'], ['-1,0', '−1 / 0'], ['0,0', '0 / 0 (stärkere Kompression, Anime)']]
    .map(([v, t]) => h('option', {value: v, selected: val('vDeblock') === v}, t)));
  const extra = h('input', {type: 'text', value: val('vX265'), placeholder: 'z. B. rect=1 limit-refs=3', 'aria-label': 'Weitere x265-Parameter', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', onchange: ev => cvSet('vX265', ev.target.value)});
  const line = h('code', {class: 'enhline'}, enhX265Line());
  return h('div', {class: 'enhpro'}, h('h4', {}, 'x265 im Detail', infoBtn('enhPro')),
    h('div', {class: 'enhgrid'}, proField('enhPsy', 'Psycho-visuell (psy-rd)', numIn('vPsyRd', 'psy-rd', '0.05'), 'Detail- und Kornerhalt. Real 0,7–1,6; Anime selten über 0,8'),
      proField('enhPsy', 'psy-rdoq', numIn('vPsyRdoq', 'psy-rdoq', '0.05'), 'Muss zu psy-rd passen (0,8–1,2); wirkt erst ab „Langsam“'),
      proField('enhAq', 'AQ-Stärke (aq-strength)', numIn('vAq', 'aq-strength', '0.05'), 'Verteilt Bits auf flache Flächen; 0,7–1,0'),
      proField('enhDeblock', 'Deblocking', dbl, 'Eher niedrig lassen; positive Werte verwischen')),
    proField('enhExtra', 'Weitere Parameter', extra, 'Nur bekannte, ungefährliche Namen; „no-…“ schaltet etwas aus'),
    h('div', {class: 'enhres'}, h('span', {class: 'muted small'}, 'Das bekommt x265: '), line),
    h('div', {class: 'muted small'}, 'Tipp: CRF 18–22 reicht fast immer. Unter 18 wird die Datei groß, ohne dass man es sieht. Ein CRF-Punkt ist etwa 10–15 % Dateigröße.'));
}

// ---------- Vorschau mit der eigenen Datei ----------
const PV = {file: null, at: 0.4, zoom: true, busy: false, res: null, err: '', token: 0};
async function pvRun() {
  const my = ++PV.token;
  PV.busy = true; PV.err = ''; pvRender();
  try {
    const r = await api('/api/prefilter/preview', {path: PV.file.path, at: PV.at, zoom: PV.zoom, enhance: enhanceCollect()});
    if (my !== PV.token) return;
    PV.res = r;
  } catch (e) { if (my !== PV.token) return; PV.err = e.message || String(e); PV.res = null; }
  PV.busy = false; pvRender();
}
function pvRender() {
  const box = document.getElementById('enhBox'); if (!box) return;
  const e = enhanceCollect(), idle = !(e.crop || e.deint || e.denoise || e.deband || e.tonemap);
  const img = (src, cap) => h('figure', {class: 'enhfig'}, src ? h('img', {src, alt: cap}) : h('div', {class: 'enhph'}, PV.busy ? h('span', {class: 'spin'}) : '–'), h('figcaption', {class: 'small muted'}, cap));
  fill(box, [
    h('div', {class: 'libdlgh'}, h('h2', {}, 'Vorschau: ' + fileLabel(PV.file)), h('button', {type: 'button', class: 'ghost small', onclick: () => document.getElementById('enhDlg').close()}, icon('close'), ' Schließen')),
    h('div', {class: 'enhpvbody'},
      h('div', {class: 'enhpvctl'},
        h('label', {class: 'enhpos'}, h('span', {class: 'muted small'}, 'Stelle im Film: ' + Math.round(PV.at * 100) + ' %'),
          h('input', {type: 'range', min: 5, max: 95, value: Math.round(PV.at * 100), 'aria-label': 'Stelle im Film', oninput: ev => { PV.at = ev.target.value / 100; ev.target.previousSibling.textContent = 'Stelle im Film: ' + ev.target.value + ' %'; }, onchange: pvRun})),
        h('label', {class: 'check'}, h('input', {type: 'checkbox', checked: PV.zoom, onchange: ev => { PV.zoom = ev.target.checked; pvRun(); }}), h('span', {}, 'Ausschnitt vergrößern (macht Rauschen, Stufen und Kämme sichtbar)')),
        h('button', {type: 'button', class: 'small', disabled: PV.busy, onclick: pvRun}, PV.busy ? 'rechnet …' : 'Neu berechnen')),
      idle ? h('p', {class: 'muted small'}, 'Es ist noch keine Bildkorrektur gewählt – beide Bilder sind gleich. Wähle Ränder, Rauschen, Verläufe oder HDR in der Karte und komm wieder.') : null,
      PV.err ? h('div', {class: 'banner warn'}, icon('warn'), ' ' + PV.err) : null,
      h('div', {class: 'enhpair'}, img(PV.res && PV.res.before, 'Original'), img(PV.res && PV.res.after, 'Mit deinen Einstellungen')),
      PV.res && PV.res.notes && PV.res.notes.length ? h('ul', {class: 'small muted enhnotes'}, PV.res.notes.map(n => h('li', {}, n))) : null,
      h('p', {class: 'muted small'}, 'Das ist ein einzelnes Bild. Feintuning und „Verlustfrei“-Fragen wie die Dateigröße zeigt der Probeclip („30 Sekunden testen“).'))]);
}
function openPreview(f) {
  const d = document.getElementById('enhDlg'); if (!d) return;
  PV.file = f; PV.res = null; PV.err = '';
  if (!d.open) d.showModal();
  pvRun();
}
export function wireEnhance() {
  const d = document.getElementById('enhDlg'); if (!d) return;
  d.append(h('div', {class: 'dlg wizbox', id: 'enhBox'}));
  d.addEventListener('click', ev => { if (ev.target === d) d.close(); });
  d.addEventListener('close', () => { PV.token++; PV.busy = false; });
}

// ---------- Wo wird gerechnet? (vorab, vor dem Start) ----------
// Der Server baut denselben Plan wie später der Auftrag (POST /api/plan) und sagt je Schritt: CPU oder Hardware, und warum.
const PLAN = {}; // Schlüssel → {state: 'run' | 'ok' | 'err', r, err}
function planVideo() {
  const r = resolveBackend();
  return {container: $('#vContainer').value, codec: $('#vCodec').value, backend: r.id === 'copy' ? 'cpu' : r.id, crf: +$('#vCrf').value, preset: $('#vPreset').value,
    bitDepth: +$('#vDepth').value, height: +$('#vHeight').value, hwDecode: $('#vHwDec').checked, enhance: enhanceCollect()};
}
export function planState(path) {
  if (!path || $('#vCodec').value === 'copy') return null;
  const video = planVideo(), key = JSON.stringify([path, video]);
  if (PLAN[key]) return PLAN[key];
  const keys = Object.keys(PLAN); if (keys.length > 40) delete PLAN[keys[0]];
  const st = PLAN[key] = {state: 'run'};
  api('/api/plan', {path, video}).then(r => { st.state = 'ok'; st.r = r; }).catch(e => { st.state = 'err'; st.err = e.message || String(e); }).finally(() => { if (JSON.stringify([path, planVideo()]) === key) cvRender(); });
  return st;
}
// Hat der Plan Schritte, die trotz Hardware-Encoder auf der CPU laufen?
export function planCpuSteps(path) { const st = planState(path); return st && st.state === 'ok' ? (st.r.cpu || []) : []; }
// kurze Zeile für die Startleiste
export function planBarNote(path) {
  const c = planCpuSteps(path);
  return c.length ? h('span', {class: 'warn', title: c.map(p => p.step + ': ' + (p.why || 'CPU')).join('\n')}, ' · Teile laufen auf der CPU: ' + c.map(p => p.step).join(', ')) : null;
}
// die Zeile „Ablauf“ in der Video-Karte
export function planEl(path) {
  const st = planState(path);
  if (!st) return null;
  if (st.state === 'run') return h('div', {class: 'enhplan muted small', role: 'status'}, h('span', {class: 'spin'}), ' Prüfe, wo gerechnet wird …');
  if (st.state === 'err') return h('div', {class: 'enhplan muted small'}, 'Ablauf nicht ermittelbar: ' + st.err);
  const r = st.r, cpuJob = r.backend === 'cpu', cpu = r.cpu || [];
  const chip = p => h('span', {class: 'chip enhstep ' + (p.cpu && !cpuJob ? 'warn' : p.cpu ? '' : 'ok'), title: p.why || ''}, p.step + ': ' + p.where);
  const kids = [h('div', {class: 'enhsteps'}, (r.where || []).map(chip))];
  if (cpuJob) kids.push(h('div', {class: 'muted small'}, 'Alles läuft auf der CPU (so eingestellt).'));
  else if (!cpu.length) kids.push(h('div', {class: 'okc small'}, '✓ Alles läuft in der Hardware (' + (r.where.find(p => p.step === 'Schreiben') || {where: ''}).where.split(' · ')[0] + ').'));
  else kids.push(h('div', {class: 'enhwarn small warn'}, icon('warn'), ' Diese Schritte laufen auf der CPU und sind langsamer als der Rest:',
    h('ul', {class: 'enhcpu'}, cpu.map(p => h('li', {}, h('b', {}, p.step), p.why ? ' – ' + p.why : '')))));
  if (!cpuJob) kids.push(h('div', {class: 'muted small'}, 'Geht ein Weg bei einer Datei nicht, fällt das Programm zurück (erst Bilder zurückholen, dann die CPU lesen lassen). Das steht dann am Auftrag und im Verlauf.'));
  (r.warnings || []).forEach(w => kids.push(h('div', {class: 'small warn'}, icon('warn'), ' ' + w)));
  return h('div', {class: 'enhplan', 'data-plan': 'ok'}, kids);
}
