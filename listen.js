// Gemeinsamer Baustein für alle Listen: ankreuzen, Leiste mit „Ändern“, Fenster für Massenänderungen,
// dazu Suchen und Sortieren für einfache Tabellen. So bedient sich jede Liste gleich.
(function () {
  'use strict';
  const FCC = window.FCC = window.FCC || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = FCC.listen = {};

  // Kästchen für Kopf und Zeile (Spalte .bh-x, siehe behandlungen.js)
  L.kopf = (ids, wahl) => `<th class="bh-x"><label><input type="checkbox" data-walle aria-label="Alle gezeigten ankreuzen" ${ids.length && ids.every(i => wahl.has(i)) ? 'checked' : ''} ${ids.length ? '' : 'disabled'}></label></th>`;
  L.zelle = (id, wahl, name) => `<td class="bh-x">${id ? `<label><input type="checkbox" data-wahl="${esc(id)}" aria-label="${esc(name)} ankreuzen" ${wahl.has(id) ? 'checked' : ''}></label>` : ''}</td>`;
  L.leiste = (wahl, sichtbar, zusatz) => { const n = wahl.size, s = sichtbar.filter(i => wahl.has(i)).length; return n ? `<div class="bh-leiste"><span><b>${n} angekreuzt</b>${zusatz ? ` <span class="cmeta">${esc(zusatz)}</span>` : ''}${n > s ? ` <span class="cmeta">(${n - s} gerade nicht zu sehen)</span>` : ''}</span><span class="row"><button type="button" class="btn ghost small" data-wleer>Aufheben</button><button type="button" class="btn small" data-wtun>Ändern</button></span></div>` : ''; };
  L.binden = (el, wahl, ids, neu, tun) => {
    el.querySelectorAll('.bh-x').forEach(x => { x.onclick = e => e.stopPropagation(); x.onkeydown = e => e.stopPropagation(); });
    el.querySelectorAll('[data-wahl]').forEach(b => b.onchange = () => { if (b.checked) wahl.add(b.dataset.wahl); else wahl.delete(b.dataset.wahl); neu(); });
    const a = el.querySelector('[data-walle]'); if (a) a.onchange = () => { ids.forEach(i => { if (a.checked) wahl.add(i); else wahl.delete(i); }); neu(); };
    const l = el.querySelector('[data-wleer]'); if (l) l.onclick = () => { wahl.clear(); neu(); };
    const t = el.querySelector('[data-wtun]'); if (t) t.onclick = tun;
  };

  // Fenster: genau eine Änderung wählen, Vorschau lesen, bestätigen.
  // o: { titel, zeilen: [{ id, name }], aktionen: [{ id, l, art: 'datum'|'wahl'|'text'|'', opt, vor, max, hinweis, passt(z) → '' oder Grund, sofort }], tun(aktion, wert, zeile), fertig(okIds) }
  L.fenster = o => {
    const root = document.getElementById('sheetRoot'); const S = { a: o.aktionen.length === 1 ? o.aktionen[0] : null, w: '', laeuft: false, fehler: {}, weg: new Set() };
    if (S.a) S.w = S.a.vor || '';
    const zu = () => { if (S.laeuft) return; root.innerHTML = ''; document.body.style.overflow = ''; };
    document.body.style.overflow = 'hidden';
    const offen = () => o.zeilen.filter(z => !S.weg.has(z.id));
    const grund = z => S.fehler[z.id] || (S.a && S.a.passt ? S.a.passt(z) : '') || '';
    const geht = () => offen().filter(z => !(S.a && S.a.passt && S.a.passt(z)));
    const wertOk = () => !!S.a && (!S.a.art || (S.a.art === 'datum' ? /^\d{4}-\d\d-\d\d$/.test(S.w) && (!S.a.max || S.w <= S.a.max) : !!String(S.w).trim()));
    function mal() {
      const alt = root.querySelector('.sheet'), y = alt ? alt.scrollTop : 0, n = S.a ? geht().length : 0, a = S.a;
      root.innerHTML = `<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(o.titel)}"><div class="sheet-head"><div class="wrap"><div><span class="label">${offen().length} ausgewählt</span><h2>${esc(o.titel)}</h2></div><button class="btn ghost small" id="lsZu">Schließen</button></div></div>
        <div class="wrap sec"><h3>Was soll sich ändern?</h3><div class="chips">${o.aktionen.map(x => `<button type="button" class="chip ${a === x ? 'on' : ''}" data-lsa="${esc(x.id)}" aria-pressed="${a === x}">${esc(x.l)}</button>`).join('')}</div>
          ${a && a.art === 'datum' ? `<div class="field" style="margin-top:12px;max-width:260px"><label for="lsW">Datum</label><input type="date" id="lsW" value="${esc(S.w)}" ${a.max ? `max="${esc(a.max)}"` : ''}></div>` : ''}
          ${a && a.art === 'text' ? `<div class="field" style="margin-top:12px"><label for="lsW">Text</label><textarea id="lsW" rows="2">${esc(S.w)}</textarea></div>` : ''}
          ${a && a.art === 'wahl' ? `<div class="chips" style="margin-top:12px">${a.opt.map(([k, t]) => `<button type="button" class="chip ${S.w === k ? 'on' : ''}" data-lsw="${esc(k)}" aria-pressed="${S.w === k}">${esc(t)}</button>`).join('')}</div>` : ''}
          ${a && a.hinweis ? `<p class="cmeta" style="margin:12px 0 0">${esc(a.hinweis)}</p>` : ''}</div>
        <div class="wrap sec"><h3>Betrifft</h3><ul class="docs">${offen().map(z => { const g = grund(z); return `<li><span>${esc(z.name)}${z.zusatz ? `<br><span class="cmeta">${esc(z.zusatz)}</span>` : ''}${g ? `<br><span class="fo-st fehlt">${esc(g)}</span>` : ''}</span></li>`; }).join('')}</ul></div>
        <div class="sheet-foot"><div class="wrap"><button class="btn ghost" id="lsAb">Abbrechen</button><button class="btn" id="lsOk" ${n && wertOk() ? '' : 'disabled'}>${!a ? 'Erst auswählen' : a.sofort ? esc(a.l) : n ? `Bei ${n} ändern` : 'Passt bei keinem Eintrag'}</button></div></div></div></div>`;
      const $ = s => root.querySelector(s); $('.sheet').scrollTop = y; $('#lsZu').onclick = $('#lsAb').onclick = zu;
      root.querySelectorAll('[data-lsa]').forEach(b => b.onclick = () => { S.a = o.aktionen.find(x => x.id === b.dataset.lsa); S.w = S.a.vor || ''; S.fehler = {}; mal(); });
      root.querySelectorAll('[data-lsw]').forEach(b => b.onclick = () => { S.w = b.dataset.lsw; mal(); });
      const w = $('#lsW'); if (w) w.oninput = () => { S.w = w.value; $('#lsOk').disabled = !(geht().length && wertOk()); };
      $('#lsOk').onclick = los;
    }
    async function los() {
      if (S.laeuft || !S.a) return; const l = geht();
      if (S.a.sofort) { zu(); S.a.sofort(l); return; }
      S.laeuft = true; S.fehler = {}; const k = root.querySelector('#lsOk'), ok = []; root.querySelectorAll('input,textarea,.chip').forEach(x => { x.disabled = true; }); k.disabled = true;
      for (let i = 0; i < l.length; i++) { k.textContent = `${i + 1} von ${l.length} …`; try { await o.tun(S.a.id, S.w, l[i]); ok.push(l[i].id); } catch (e) { S.fehler[l[i].id] = 'Nicht geändert: ' + (e.message || e); } }
      S.laeuft = false; ok.forEach(id => S.weg.add(id));
      if (ok.length === l.length) zu(); else mal();
      if (FCC.toast) FCC.toast(ok.length === l.length ? (ok.length === 1 ? '1 Eintrag geändert' : ok.length + ' Einträge geändert') : `${ok.length} geändert, ${l.length - ok.length} nicht. Der Grund steht dabei.`, ok.length !== l.length);
      if (o.fertig) await o.fertig(ok);
    }
    mal();
  };

  const css = document.createElement('style');
  css.textContent = `@media(max-width:600px){.re-liste.mit-x th:nth-child(1),.re-liste.mit-x tbody td:nth-child(1){display:table-cell}.re-liste.mit-x th:nth-child(3),.re-liste.mit-x tbody td:nth-child(3){display:none}.re-liste.mit-x tfoot td:nth-child(1){display:table-cell}.re-liste.mit-x tfoot td:nth-child(2){display:none}.re-liste.mit-x tfoot td:nth-child(2)::before{content:none}.re-liste.mit-x td{padding-inline:4px}.re-liste.mit-x tbody td:nth-child(4),.re-liste.mit-x .re-nrm{white-space:normal}.re-liste.mit-x th button{padding-inline:4px;letter-spacing:.04em}.re-liste.mit-x tfoot td:nth-child(3){text-align:left}.re-liste.mit-x tfoot td:nth-child(3)::before{content:"Summe  ";font-weight:600}}`;
  document.head.append(css);

  // Einfache Tabellen (z. B. im Marketing): Spaltenköpfe sortieren, ab sechs Zeilen auch ein Suchfeld. Stand je Tabelle gemerkt.
  const merk = {};
  const zahlAus = t => { const s = t.replace(/\s/g, ''); return /^-?[\d.]+(,\d+)?(€|%)?$/.test(s) ? parseFloat(s.replace(/[€%]/g, '').replace(/\./g, '').replace(',', '.')) : null; };
  const wert = t => { t = t.trim(); const d = /^(\d\d)\.(\d\d)\.(\d{4})/.exec(t); if (d) return d[3] + d[2] + d[1]; const z = zahlAus(t); return z == null ? t.toLowerCase() : z; };
  L.tabellen = (el, schluessel) => el.querySelectorAll('table.ktab').forEach((t, nr) => {
    if (!t.tHead || t.tHead.querySelector('button,input') || !t.tBodies[0]) return;
    const k = schluessel + nr, m = merk[k] = merk[k] || { s: -1, d: 1, q: '' }, B = t.tBodies[0], R = [...B.rows], K = [...t.tHead.rows[0].cells];
    const zeig = () => {
      const l = m.s < 0 ? R : R.slice().sort((a, b) => { const x = wert(a.cells[m.s].textContent), y = wert(b.cells[m.s].textContent); return (typeof x === typeof y && typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'de', { numeric: true })) * m.d; });
      l.forEach(r => B.append(r)); const w = m.q.toLowerCase().split(/\s+/).filter(Boolean); let n = 0; R.forEach(r => { const an = w.every(x => r.textContent.toLowerCase().includes(x)); r.hidden = !an; if (an) n++; });
      leer.hidden = n > 0 || !R.length; K.forEach((c, i) => { c.setAttribute('aria-sort', m.s === i ? (m.d > 0 ? 'ascending' : 'descending') : 'none'); const p = c.querySelector('span'); if (p) p.textContent = m.s === i ? (m.d > 0 ? ' ↑' : ' ↓') : ''; });
    };
    const leer = document.createElement('p'); leer.className = 'empty'; leer.textContent = 'Nichts gefunden.'; leer.hidden = true; t.after(leer);
    K.forEach((c, i) => { const n = c.textContent; if (!n.trim()) return; const b = document.createElement('button'); b.type = 'button'; b.textContent = n; b.append(document.createElement('span')); c.textContent = ''; c.append(b); b.onclick = () => { if (m.s === i) m.d *= -1; else { m.s = i; m.d = 1; } zeig(); }; });
    if (R.length > 5 || m.q) { const q = document.createElement('input'); q.type = 'search'; q.className = 'search'; q.placeholder = 'In dieser Liste suchen'; q.setAttribute('aria-label', 'In dieser Liste suchen'); q.style.margin = '12px 0'; q.value = m.q; q.oninput = () => { m.q = q.value; zeig(); }; (t.parentElement.classList.contains('panel') ? t : t.parentElement).before(q); }
    zeig();
  });
})();
