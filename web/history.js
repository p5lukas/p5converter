import { $, BACKEND_NAMES, S, api, fmtSize, fmtTime, keepView, syncChildren, toast } from './app.js';
import { icon } from './icons.js';
import { debounce } from './rename.js';
import { W, copyText, fill, h } from './settings.js';

'use strict';
/* Verlauf der Konvertierungen (Seite #history): eine gemeinsame Liste für Video und Audio (je Art bleiben die letzten 100), jeder Eintrag mit Abzeichen,
   mit Suche, Filter nach Ergebnis und Zeitraum, Details, CSV-Export und „Verlauf leeren“.
   Nutzt h(), fill(), icon(), api(), toast(), debounce(), fmtSize(), fmtTime(), W(), S aus den anderen Dateien. */

let histTimer = null;
export function stopHistory() { clearInterval(histTimer); histTimer = null; if (typeof S !== 'undefined') S.histReload = null; }

const HIST_STATUS = {done: ['fertig', 'ok'], error: ['Fehler', 'err'], canceled: ['abgebrochen', 'warn'], skipped: ['übersprungen', 'warn']};
const HIST_RANGE = [['all', 'Alle', 0], ['today', 'Heute', -1], ['7', 'Letzte 7 Tage', 7], ['30', 'Letzte 30 Tage', 30]];
const fmtDateTime = d => { const x = new Date(d); return x.toLocaleDateString('de-DE') + ' ' + x.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'}); };

export async function historyPage() {
  const root = $('#historyBody');
  stopHistory();
  const st = {kind: 'all', items: [], max: 100, persistent: true, q: '', status: 'all', range: 'all', open: new Set(), openLog: new Set(), cache: new Map()};
  const list = h('div', {class: 'histlist'}), count = h('span', {class: 'muted small'}), chips = h('div', {class: 'lvlchips'}),
    q = h('input', {type: 'search', placeholder: 'Dateiname, Ordner, Meldung …', autocomplete: 'off'}),
    range = h('select', {onchange: () => { st.range = range.value; render(); }}, HIST_RANGE.map(r => h('option', {value: r[0]}, r[1]))),
    note = h('div');

  const visible = () => {
    const now = new Date(), start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const rg = HIST_RANGE.find(r => r[0] === st.range)[2], min = rg === -1 ? start : rg > 0 ? Date.now() - rg * 864e5 : 0;
    const t = st.q.trim().toLowerCase();
    return st.items.filter(e => (st.status === 'all' || e.status === st.status) && new Date(e.ended).getTime() >= min &&
      (!t || [e.name, e.input, e.output, e.error, e.encoder, ...(e.warnings || []), ...(e.fallbacks || [])].join(' ').toLowerCase().includes(t)));
  };
  function entry(e) {
    const [lbl, cls] = HIST_STATUS[e.status] || [e.status, ''];
    const checks = (e.checks || []).map(c => h('div', {class: 'small ' + (c.ok ? 'okc' : 'warn')}, (c.ok ? '✓ ' : '✗ ') + c.note));
    const det = h('details', {class: 'histentry', open: st.open.has(e.id), ontoggle: ev => { ev.target.open ? st.open.add(e.id) : st.open.delete(e.id); }},
      h('summary', {},
        h('span', {class: 'hname', title: e.input}, h('span', {class: 'kindbadge ' + e.kind}, W(e.kind).name), e.name),
        h('span', {class: 'chip ' + cls}, lbl),
        e.checkFailed ? h('span', {class: 'chip warn', title: 'Eine Prüfung nach dem Umwandeln ist durchgefallen'}, 'Prüfung ✗') : null,
        (e.fallbacks || []).length ? h('span', {class: 'chip warn', title: e.fallbacks.join('\n')}, '↩ Rückfall') : null,
        h('span', {class: 'muted small hmeta'}, fmtDateTime(e.ended),
          e.status === 'done' && e.sizeOut ? ' · ' + fmtSize(e.sizeIn) + ' → ' + fmtSize(e.sizeOut) + (e.sizeIn ? ' (' + Math.round(e.sizeOut / e.sizeIn * 100) + ' %)' : '') : '',
          e.seconds ? ' · ' + fmtTime(e.seconds) : '')),
      h('div', {class: 'hdet small'},
        h('div', {}, h('span', {class: 'muted'}, 'Quelle: '), e.input),
        e.output ? h('div', {}, h('span', {class: 'muted'}, 'Ziel: '), e.output) : null,
        e.encoder ? h('div', {}, h('span', {class: 'muted'}, 'Schreiben: '), (BACKEND_NAMES[e.backend] ? BACKEND_NAMES[e.backend] + ' · ' : '') + e.encoder + (e.encoderOk ? ' ✓' : ''),
          e.decoder ? [h('span', {class: 'muted'}, '  ·  Lesen: '), e.decoder === 'hardware' ? 'Hardware' + (e.decoderOk ? ' ✓' : '') : 'CPU'] : null) : null,
        (e.where || []).length ? h('div', {class: 'histwhere'}, h('span', {class: 'muted'}, 'Ablauf: '), e.where.map((p, i) => [i ? ' · ' : '', h('span', {class: p.cpu && e.backend && e.backend !== 'cpu' && e.backend !== 'copy' ? 'warn' : '', title: p.why || ''}, p.step + ': ' + p.where)])) : null,
        (e.where || []).filter(p => p.cpu && p.why && e.backend && e.backend !== 'cpu' && e.backend !== 'copy').map(p => h('div', {class: 'small warn'}, 'Auf der CPU: ' + p.step + ' – ' + p.why)),
        (e.fallbacks || []).map(f => h('div', {class: 'warn'}, '↩ Rückfall: ' + f)),
        (e.enhance || []).map(n => h('div', {class: 'muted'}, n)),
        checks,
        (e.warnings || []).map(w => h('div', {class: 'warn'}, w)),
        e.error ? h('div', {style: 'color:var(--bad)'}, e.error) : null,
        e.cmd ? h('details', {open: st.openLog.has(e.id), ontoggle: ev => { ev.stopPropagation(); ev.target.open ? st.openLog.add(e.id) : st.openLog.delete(e.id); }},
          h('summary', {}, 'ffmpeg-Befehl und Log'),
          h('div', {class: 'copyrow'},
            h('button', {type: 'button', class: 'small ghost', onclick: () => copyText(e.cmd)}, icon('copy'), ' Befehl kopieren'),
            h('button', {type: 'button', class: 'small ghost', onclick: () => copyText((e.log || []).join('\n'))}, icon('copy'), ' Log kopieren'),
            h('button', {type: 'button', class: 'small ghost', onclick: () => copyText(e.cmd + '\n\n' + (e.log || []).join('\n'))}, icon('copy'), ' Alles kopieren')),
          h('pre', {}, e.cmd), h('pre', {}, (e.log || []).join('\n'))) : null));
    return det;
  }
  // Ein Album (Audio, mehrere Lieder eines Starts) ist EIN Eintrag mit der Summe; aufgeklappt stehen die einzelnen Lieder darunter
  function albumEl(batch, songs) {
    const id = 'album-' + batch, n = songs.length, ok = songs.filter(x => x.status === 'done' && !x.checkFailed).length;
    const bad = songs.filter(x => x.status === 'error').length, warn = songs.filter(x => x.status === 'canceled' || x.status === 'skipped' || (x.status === 'done' && (x.checkFailed || (x.warnings || []).length))).length;
    const live = S.jobs.filter(x => x.batch === batch), active = live.some(x => x.status === 'queued' || x.status === 'running'); // das Album läuft noch
    const cls = active ? '' : bad ? 'err' : warn ? 'warn' : 'ok';
    const lbl = active ? 'läuft: ' + n + ' von ' + live.length + ' fertig' : !bad && !warn ? 'fertig' : ok + ' von ' + n + ' fertig' + (bad ? ', ' + bad + (bad === 1 ? ' Fehler' : ' Fehler') : '') + (warn ? ', ' + warn + ' mit Hinweis' : '');
    const sizeIn = songs.reduce((a, x) => a + (x.status === 'done' ? x.sizeIn || 0 : 0), 0), sizeOut = songs.reduce((a, x) => a + (x.status === 'done' ? x.sizeOut || 0 : 0), 0);
    const ends = songs.map(x => new Date(x.ended).getTime()), starts = songs.map(x => new Date(x.ended).getTime() - (x.seconds || 0) * 1000);
    const secs = Math.round((Math.max(...ends) - Math.min(...starts)) / 1000);
    const first = songs.slice().sort((a, b) => new Date(a.ended) - new Date(b.ended))[0];
    const det = h('details', {class: 'histentry histalbum', 'data-batch': batch, open: st.open.has(id), ontoggle: ev => { if (ev.target !== det) return; ev.target.open ? st.open.add(id) : st.open.delete(id); }},
      h('summary', {},
        h('span', {class: 'hname', title: first ? first.input : ''}, h('span', {class: 'kindbadge audio'}, W('audio').name), active ? live.length + ' Lieder' : n + ' Lieder'),
        h('span', {class: 'chip ' + cls}, lbl),
        h('span', {class: 'muted small hmeta'}, fmtDateTime(Math.max(...ends)), sizeIn && sizeOut ? ' · ' + fmtSize(sizeIn) + ' → ' + fmtSize(sizeOut) + ' (' + Math.round(sizeOut / sizeIn * 100) + ' %)' : '', secs > 0 ? ' · ' + fmtTime(secs) : '')),
      h('div', {class: 'hdet small histsongs'}, songs.slice().sort((a, b) => new Date(a.ended) - new Date(b.ended)).map(x => entry(x))));
    return det;
  }
  function render() {
    const rows = visible();
    keepView(() => {
      if (!rows.length) { st.cache.clear(); fill(list, h('div', {class: 'empty', style: 'padding:24px'}, st.items.length ? 'Keine Einträge für diesen Filter.' : 'Es wurde noch nichts umgewandelt.')); return; }
      // Einträge, die sich nicht geändert haben, bleiben als Knoten stehen (geöffnete Details, Scrollstand und Textauswahl bleiben erhalten)
      const next = new Map();
      // Lieder desselben Albums zu einem Eintrag zusammenfassen (an der Stelle des neuesten Lieds)
      const albums = {};
      rows.forEach(e => { if (e.batch) (albums[e.batch] = albums[e.batch] || []).push(e); });
      const seenAlbum = new Set(), items = [];
      rows.forEach(e => {
        if (e.batch && albums[e.batch].length > 1) { if (!seenAlbum.has(e.batch)) { seenAlbum.add(e.batch); items.push({album: e.batch, songs: albums[e.batch]}); } } else items.push({e});
      });
      const els = items.map(it => {
        if (it.album) {
          const aid = 'album-' + it.album, asig = JSON.stringify(it.songs) + S.jobs.filter(x => x.batch === it.album && (x.status === 'queued' || x.status === 'running')).length, aold = st.cache.get(aid);
          if (aold && aold.sig === asig) { next.set(aid, aold); return aold.el; }
          const ael = albumEl(it.album, it.songs); next.set(aid, {sig: asig, el: ael}); return ael;
        }
        const e = it.e;
        const sig = JSON.stringify(e), old = st.cache.get(e.id);
        if (old && old.sig === sig) { next.set(e.id, old); return old.el; }
        const el = entry(e);
        if (old) { const pos = [...old.el.querySelectorAll('pre')].map(x => x.scrollTop); requestAnimationFrame(() => el.querySelectorAll('pre').forEach((x, i) => { if (pos[i]) x.scrollTop = pos[i]; })); }
        next.set(e.id, {sig, el}); return el;
      });
      st.cache = next;
      syncChildren(list, els);
    });
    count.textContent = `${rows.length} von ${st.items.length} Einträgen (es bleiben die letzten ${st.max} je Art: Video und Audio)`;
    const n = k => st.items.filter(e => e.status === k).length;
    fill(chips, h('button', {type: 'button', class: 'lvl-chip all' + (st.status === 'all' ? ' on' : ''), onclick: () => { st.status = 'all'; render(); }}, 'Alle', h('small', {}, st.items.length)),
      Object.entries(HIST_STATUS).map(([k, [lbl]]) => h('button', {type: 'button', class: 'lvl-chip' + (st.status === k ? ' on' : ''), onclick: () => { st.status = k; render(); }}, lbl, h('small', {}, n(k)))));
    fill(note, st.persistent ? null : h('div', {class: 'banner warn'}, icon('warn'), ' Ohne beschreibbaren Ordner /config bleibt der Verlauf nur im Arbeitsspeicher und ist nach einem Neustart weg.'));
  }
  async function load() {
    if (location.hash !== '#history') return stopHistory();
    try {
      const r = await api('/api/history?kind=' + st.kind);
      st.items = r.items || []; st.max = r.max; st.persistent = r.persistent;
      render();
    } catch (e) { toast(e.message, 'bad'); }
  }
  q.oninput = debounce(() => { st.q = q.value; render(); }, 150);

  fill(root,
    note,
    h('div', {class: 'logcard'},
      h('div', {class: 'row wrap', style: 'align-items:flex-end'},
        h('div', {style: 'min-width:220px;flex:1;max-width:440px'}, h('label', {}, 'Suchen', q)),
        h('div', {}, h('label', {}, 'Zeitraum', range)),
        h('div', {class: 'spacer'}),
        h('button', {onclick: load}, icon('sync'), ' Aktualisieren'),
        h('a', {class: 'btnlink', href: '#', onclick: e => { e.currentTarget.href = '/api/history.csv?kind=' + st.kind; }}, icon('download'), ' CSV'),
        h('button', {class: 'danger', onclick: async () => {
          if (!confirm('Den ganzen Verlauf (Video und Audio) wirklich leeren? Das kann nicht rückgängig gemacht werden.')) return;
          try { await api('/api/history/clear', {kind: 'all'}); await load(); toast('Verlauf geleert', 'ok'); } catch (e) { toast(e.message, 'bad'); }
        }}, icon('trash'), ' Verlauf leeren')),
      h('div', {style: 'margin-top:14px;border-top:1px solid var(--line);padding-top:12px'}, h('label', {}, 'Nach Ergebnis filtern'), chips)),
    h('div', {class: 'logcard', style: 'padding:0;margin-top:18px'},
      h('div', {class: 'row loghead'}, h('b', {}, 'Konvertierungen'), h('div', {class: 'spacer'}), count),
      list));
  S.histReload = load;
  await load();
  histTimer = setInterval(load, 3000);
}
