// Liste aller Behandlungen (Kundenkartei, Ansicht „Behandlungen“): suchen, filtern, sortieren, ankreuzen und
// Datum oder TFP für eine oder mehrere Behandlungen ändern.
// Schutz: Gehört eine Rechnung dazu, ist die Behandlung gesperrt. Jede Änderung steht mit altem und neuem Wert im Bogen (b.verlauf).
(function () {
  'use strict';
  const FCC = window.FCC = window.FCC || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = d => d ? String(d).slice(0, 10).split('-').reverse().join('.') : '–';
  const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const name = e => `${e.nachname || ''}, ${e.vorname || ''}`.replace(/^, |, $/g, '') || '(ohne Namen)';
  const toast = (m, lang) => FCC.toast && FCC.toast(m, lang);
  const ARTS = ['PMU', 'Lash Lift', 'Brow Lift', 'Waxing'];
  const datumOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && d >= '2000-01-01' && d <= heute();

  // ---------- Regeln, die auch der Behandlungsbogen (app.js) nutzt ----------
  FCC.behDatumOk = datumOk;
  // Warum ist die Behandlung gesperrt? '' = nicht gesperrt. b braucht id und d (Datum)
  FCC.behSperre = (kid, b) => {
    const z = FCC.rechnungZu ? FCC.rechnungZu(kid, b) : null;
    if (!z) return '';
    if (z.extern) return `Schon abgerechnet${z.nr ? ' (' + z.nr + ')' : ''}.`;
    if (z.entwurf) return 'Dazu gibt es einen Rechnungsentwurf. Bitte erst den Entwurf löschen.';
    if (z.storniert) return `Dazu gehört die stornierte Rechnung ${z.nr}, für die keine neue nötig ist.`;
    return `Dazu gibt es die Rechnung ${z.nr}. Datum und Rechnung müssen zusammenpassen.`;
  };
  // Vor jeder Änderung den aktuellen Stand der Rechnungen holen. Klappt das nicht, wird nichts geändert.
  FCC.behRechnungenFrisch = async () => {
    if (!FCC.rechnungenLaden) return;
    try { await FCC.rechnungenLaden(true); }
    catch (e) { throw new Error('Die Rechnungen konnten nicht geprüft werden. Es wurde nichts geändert, bitte noch einmal versuchen.'); }
  };
  // Änderung festhalten: alt = { datum, tfp } vor der Änderung
  FCC.behVermerk = (b, alt) => {
    const am = new Date().toISOString(), v = [];
    if (alt.datum !== b.datum) v.push({ am, was: 'Datum', alt: alt.datum, neu: b.datum });
    if (!!alt.tfp !== !!b.tfp) v.push({ am, was: 'TFP', alt: alt.tfp ? 'ja' : 'nein', neu: b.tfp ? 'ja' : 'nein' });
    if (v.length) b.verlauf = [...(b.verlauf || []), ...v];
    return v.length;
  };
  FCC.behVerlaufText = b => (b.verlauf || []).map(v => `${fmt(v.am)}: ${v.was} von ${v.was === 'Datum' ? fmt(v.alt) : v.alt} auf ${v.was === 'Datum' ? fmt(v.neu) : v.neu} geändert`);
  // „Nr.“ nach Datum ordnen, aber nur, wenn die Nummern je Behandlung lückenlos 1 bis n sind (sonst hat Kati sie selbst vergeben)
  FCC.behNummern = (list, art) => {
    const l = list.filter(b => b.art === art);
    const nr = l.map(b => Number(b.nr)).sort((a, b) => a - b);
    if (!nr.every((n, i) => n === i + 1)) return;
    [...l].sort((a, b) => a.datum.localeCompare(b.datum) || a.nr - b.nr).forEach((b, i) => { b.nr = i + 1; });
  };

  // ---------- Liste ----------
  const st = { q: '', arts: [], abr: [], sort: 'd', dir: -1, wahl: new Set() };
  const ABR = [['tfp', 'TFP'], ['re', 'Mit Rechnung'], ['ohne', 'Ohne Rechnung']];
  const abrVon = x => x.b.tfp ? 'tfp' : x.z && !x.z.entwurf ? 're' : 'ohne';
  function alle() {
    const out = [];
    (window.Store && Store.list ? Store.list(true) : []).filter(e => !e.nurKontakt).forEach(e => (e.b || []).forEach(b => {
      if (b.id) out.push({ e, b, k: e.id + '|' + b.id, z: FCC.rechnungZu ? FCC.rechnungZu(e.id, b) : null });
    }));
    return out;
  }
  const COLS = [
    { k: 'd', t: 'Datum', v: x => x.b.d || '' }, { k: 'n', t: 'Kundin', v: x => name(x.e).toLowerCase() },
    { k: 'a', t: 'Behandlung', v: x => x.b.a || '' }, { k: 'r', t: 'Abrechnung', v: x => abrVon(x) + ((x.z && x.z.nr) || '') }
  ];
  const pille = x => x.b.tfp ? '<span class="pill bh-tfp">TFP</span>' : x.z ? `<span class="pill ok">${esc(x.z.nr || (x.z.entwurf ? 'Entwurf' : 'abgerechnet'))}</span>` : '<span class="cmeta">ohne Rechnung</span>';

  function render() {
    const el = document.getElementById('behView'); if (!el) return;
    const A = alle(); const da = new Set(A.map(x => x.k));
    st.wahl.forEach(k => { if (!da.has(k)) st.wahl.delete(k); });
    const w = st.q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const l = A.filter(x => {
      const h = `${x.e.vorname} ${x.e.nachname} ${x.b.a} ${fmt(x.b.d)} ${(x.z && x.z.nr) || ''} ${x.b.tfp ? 'tfp' : ''}`.toLowerCase();
      return w.every(y => h.includes(y)) && (!st.arts.length || st.arts.includes(x.b.a)) && (!st.abr.length || st.abr.includes(abrVon(x)));
    });
    const c = COLS.find(y => y.k === st.sort);
    l.sort((a, b) => String(c.v(a)).localeCompare(String(c.v(b)), 'de') * st.dir || b.b.d.localeCompare(a.b.d));
    const gefiltert = st.q || st.arts.length || st.abr.length;
    const sichtbar = l.filter(x => st.wahl.has(x.k)).length, n = st.wahl.size;
    const chip = (attr, v, an, t) => `<button type="button" class="chip${an ? ' on' : ''}" ${attr}="${esc(v)}" aria-pressed="${an}">${esc(t)}</button>`;
    el.innerHTML = `<div class="panel card">
      <div class="row between"><div class="row" style="gap:8px"><h2>Behandlungen</h2><button class="qhelp" data-hilfe="tfp" aria-label="Hilfe zu Datum und TFP" title="Hilfe">?</button></div></div>
      <p class="cmeta" style="margin:4px 0 12px">Tippe auf ein Datum, um es zu ändern. Für mehrere auf einmal: links ankreuzen.</p>
      <input class="search" id="bhQ" type="search" placeholder="Name, Behandlung, Datum …" aria-label="Behandlungen suchen" value="${esc(st.q)}">
      <div class="chips">${ARTS.map(a => chip('data-bha', a, st.arts.includes(a), a)).join('')}</div>
      <div class="chips">${ABR.map(([k, t]) => chip('data-bhr', k, st.abr.includes(k), t)).join('')}</div>
      <div class="row between" style="margin-top:12px"><span class="label">${l.length} ${l.length === 1 ? 'Behandlung' : 'Behandlungen'}${gefiltert ? ' · gefiltert' : ''}</span>${gefiltert ? '<button class="btn ghost small" id="bhReset">Filter zurücksetzen</button>' : ''}</div>
      <div class="tscroll"><table class="ktab bh-tab"><thead><tr>
        <th class="bh-x"><label><input type="checkbox" id="bhAlle" aria-label="Alle gezeigten ankreuzen" ${l.length && sichtbar === l.length ? 'checked' : ''} ${l.length ? '' : 'disabled'}></label></th>
        ${COLS.map(y => `<th scope="col" class="bh-${y.k}" aria-sort="${st.sort === y.k ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button data-bhs="${y.k}">${y.t}<span aria-hidden="true">${st.sort === y.k ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</span></button></th>`).join('')}</tr></thead>
        <tbody>${l.length ? l.map(x => `<tr class="${st.wahl.has(x.k) ? 'on' : ''}">
          <td class="bh-x"><label><input type="checkbox" data-bhw="${esc(x.k)}" aria-label="${esc(name(x.e))}, ${esc(x.b.a)} am ${esc(fmt(x.b.d))} ankreuzen" ${st.wahl.has(x.k) ? 'checked' : ''}></label></td>
          <td class="num"><button class="bh-link" data-bhd="${esc(x.k)}" title="Datum ändern">${esc(fmt(x.b.d))}</button></td>
          <td><button class="bh-link bh-name" data-bhk="${esc(x.e.id)}" title="Akte öffnen">${esc(name(x.e))}</button><span class="bh-klein">${esc(x.b.a)} ${x.b.tfp || x.z ? pille(x) : ''}</span></td>
          <td class="bh-a">${esc(x.b.a)}</td><td class="bh-rz">${pille(x)}</td></tr>`).join('') : `<tr><td colspan="5" class="empty">${A.length ? 'Keine Behandlung passt zu diesen Filtern.' : 'Noch keine Behandlung.'}</td></tr>`}</tbody></table></div>
      ${n ? `<div class="bh-leiste"><span><b>${n} angekreuzt</b>${n > sichtbar ? ` <span class="cmeta">(${n - sichtbar} gerade nicht zu sehen)</span>` : ''}</span><span class="row"><button class="btn ghost small" id="bhLeer">Aufheben</button><button class="btn small" id="bhAendern">Ändern</button></span></div>` : ''}
    </div>`;
    const $$ = s => el.querySelectorAll(s), $ = s => el.querySelector(s);
    const um = (a, v) => { const i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); render(); };
    const q = $('#bhQ'); q.oninput = () => { st.q = q.value; const p = q.selectionStart; render(); const m = document.getElementById('bhQ'); m.focus(); try { m.setSelectionRange(p, p); } catch (e) {} };
    $$('[data-hilfe]').forEach(b => b.onclick = () => FCC.hilfe && FCC.hilfe(b.dataset.hilfe));
    $$('[data-bha]').forEach(b => b.onclick = () => um(st.arts, b.dataset.bha));
    $$('[data-bhr]').forEach(b => b.onclick = () => um(st.abr, b.dataset.bhr));
    $$('[data-bhs]').forEach(b => b.onclick = () => { const k = b.dataset.bhs; if (st.sort === k) st.dir *= -1; else { st.sort = k; st.dir = k === 'd' ? -1 : 1; } render(); });
    $$('[data-bhw]').forEach(b => b.onchange = () => { if (b.checked) st.wahl.add(b.dataset.bhw); else st.wahl.delete(b.dataset.bhw); render(); });
    $('#bhAlle').onchange = ev => { l.forEach(x => { if (ev.target.checked) st.wahl.add(x.k); else st.wahl.delete(x.k); }); render(); };
    $$('[data-bhd]').forEach(b => b.onclick = () => aendern([b.dataset.bhd]));
    $$('[data-bhk]').forEach(b => b.onclick = () => FCC.openCustomer && FCC.openCustomer(b.dataset.bhk));
    if ($('#bhReset')) $('#bhReset').onclick = () => { st.q = ''; st.arts = []; st.abr = []; render(); };
    if ($('#bhLeer')) $('#bhLeer').onclick = () => { st.wahl.clear(); render(); };
    if ($('#bhAendern')) $('#bhAendern').onclick = () => aendern([...st.wahl]);
  }
  FCC.behandlungenListe = render;
  FCC.behandlungenFilter = f => { st.q = ''; st.arts = []; st.abr = (f && f.abr) || []; };

  // ---------- Ändern: alt und neu nebeneinander, dann speichern ----------
  function aendern(keys) {
    const A = alle();
    const zeilen = keys.map(k => A.find(x => x.k === k)).filter(Boolean).sort((a, b) => b.b.d.localeCompare(a.b.d))
      .map(x => ({ ...x, datum: x.b.d, tfp: !!x.b.tfp, sperre: FCC.behSperre(x.e.id, x.b), fehler: '' }));
    if (!zeilen.length) return;
    const frei = zeilen.filter(z => !z.sperre);
    const anders = z => !z.sperre && (z.datum !== z.b.d || z.tfp !== !!z.b.tfp);
    let alleDatum = '', laeuft = false;
    const root = document.getElementById('sheetRoot');
    const zu = () => { if (laeuft) return; root.innerHTML = ''; document.body.style.overflow = ''; };
    document.body.style.overflow = 'hidden';
    function zeichnen() {
      const alt = root.querySelector('.sheet'), y = alt ? alt.scrollTop : 0;
      const m = zeilen.filter(anders).length, falsch = zeilen.some(z => anders(z) && z.datum !== z.b.d && !datumOk(z.datum));
      root.innerHTML = `<div class="sheet-bg" id="bhBg"><div class="sheet" role="dialog" aria-modal="true" aria-label="Datum oder TFP ändern">
        <div class="sheet-head"><div class="wrap"><div><span class="label">${zeilen.length} ${zeilen.length === 1 ? 'Behandlung' : 'Behandlungen'}</span><h2>Datum oder TFP ändern</h2></div><button class="btn ghost small" id="bhZu">Schließen</button></div></div>
        ${frei.length > 1 ? `<div class="wrap sec"><h3>Für alle gleich</h3><div class="row" style="margin-top:10px;align-items:flex-end">
          <div class="field"><label for="bhAd">Datum</label><input type="date" id="bhAd" max="${heute()}" value="${esc(alleDatum)}"></div><button class="btn ghost small" id="bhAdOk">Datum eintragen</button></div>
          <div class="chips"><button type="button" class="chip" data-bhat="1">Alle als TFP</button><button type="button" class="chip" data-bhat="0">Alle ohne TFP</button></div></div>` : ''}
        ${zeilen.map((z, i) => `<div class="wrap sec bh-zeile ${anders(z) ? 'neu' : ''}"><b>${esc(name(z.e))}</b> <span class="cmeta">${esc(z.b.a)}</span>
          ${z.sperre ? `<p class="cmeta" style="margin:6px 0 0">${esc(fmt(z.b.d))} · gesperrt. ${esc(z.sperre)}</p>` : `<div class="row" style="margin-top:8px;align-items:flex-end">
            <div class="field"><label for="bhD${i}">Datum</label><input type="date" id="bhD${i}" data-bhi="${i}" max="${heute()}" value="${esc(z.datum)}"></div>
            <button type="button" class="chip ${z.tfp ? 'on' : ''}" data-bht="${i}" aria-pressed="${z.tfp}">${z.tfp ? '✓ ' : ''}TFP (kostenlos gegen Fotos)</button></div>
            ${z.datum !== z.b.d ? (datumOk(z.datum) ? `<p class="bh-neu">bisher ${esc(fmt(z.b.d))} → neu ${esc(fmt(z.datum))}</p>` : '<p class="note">Bitte ein gültiges Datum bis heute eintragen.</p>') : ''}
            ${z.tfp !== !!z.b.tfp ? `<p class="bh-neu">${z.tfp ? 'neu: TFP, braucht keine Rechnung' : 'neu: kein TFP, braucht eine Rechnung'}</p>` : ''}`}
          ${z.fehler ? `<p class="note">${esc(z.fehler)}</p>` : ''}</div>`).join('')}
        <div class="wrap"><p class="cmeta" style="margin:14px 0">Die Kartei merkt sich im Bogen, was vorher dort stand. Unterschriebene Formulare bleiben, wie sie sind.</p></div>
        <div class="sheet-foot"><div class="wrap"><button class="btn ghost" id="bhAb">Abbrechen</button><button class="btn" id="bhSp" ${m && !falsch ? '' : 'disabled'}>${m ? `${m} ${m === 1 ? 'Änderung' : 'Änderungen'} speichern` : 'Noch nichts geändert'}</button></div></div></div></div>`;
      const $ = s => root.querySelector(s), $$ = s => root.querySelectorAll(s);
      $('.sheet').scrollTop = y;
      $('#bhZu').onclick = $('#bhAb').onclick = zu;
      if ($('#bhAd')) $('#bhAd').onchange = e => { alleDatum = e.target.value; };
      if ($('#bhAdOk')) $('#bhAdOk').onclick = () => { alleDatum = $('#bhAd').value; if (!datumOk(alleDatum)) { toast('Bitte ein gültiges Datum bis heute wählen.'); return; } frei.forEach(z => { z.datum = alleDatum; }); zeichnen(); };
      $$('[data-bhat]').forEach(b => b.onclick = () => { frei.forEach(z => { z.tfp = b.dataset.bhat === '1'; }); zeichnen(); });
      $$('[data-bhi]').forEach(i => i.onchange = () => { zeilen[+i.dataset.bhi].datum = i.value; zeichnen(); });
      $$('[data-bht]').forEach(b => b.onclick = () => { const z = zeilen[+b.dataset.bht]; z.tfp = !z.tfp; zeichnen(); });
      $('#bhSp').onclick = speichern;
    }
    async function speichern() {
      if (laeuft) return; laeuft = true;
      const knopf = root.querySelector('#bhSp'); knopf.disabled = true; knopf.textContent = 'Speichert …';
      root.querySelectorAll('input,[data-bht],[data-bhat],#bhAdOk').forEach(x => { x.disabled = true; });
      const los = zeilen.filter(anders); los.forEach(z => { z.fehler = ''; });
      const fertig = [];
      try {
        await FCC.behRechnungenFrisch();
        for (const kid of [...new Set(los.map(z => z.e.id))]) {
          const meine = los.filter(z => z.e.id === kid);
          try {
            const c = await Store.load(Store.list(true).find(x => x.id === kid));
            const ok = [];
            meine.forEach(z => {
              const b = (c.behandlungen || []).find(x => x.id === z.b.id);
              z.sperre = b ? FCC.behSperre(kid, { id: b.id, d: b.datum }) : '';
              if (z.sperre) return;
              if (!b || b.datum !== z.b.d || !!b.tfp !== !!z.b.tfp) { z.fehler = 'Wurde inzwischen woanders geändert. Bitte die Kartei aktualisieren und noch einmal versuchen.'; return; }
              const alt = { datum: b.datum, tfp: b.tfp };
              b.datum = z.datum; if (z.tfp) b.tfp = true; else delete b.tfp;
              FCC.behVermerk(b, alt); ok.push(z);
            });
            if (!ok.length) continue;
            [...new Set(ok.filter(z => z.datum !== z.b.d).map(z => z.b.a))].forEach(a => FCC.behNummern(c.behandlungen, a));
            await Store.save(c);
            fertig.push(...ok);
          } catch (e) { meine.forEach(z => { z.fehler = 'Nicht gespeichert: ' + (e.message || e); }); }
        }
      } catch (e) { laeuft = false; toast(e.message, true); zeichnen(); return; }
      laeuft = false;
      fertig.forEach(z => { st.wahl.delete(z.k); });
      if (fertig.length && FCC.akteNeuLesen) await FCC.akteNeuLesen(fertig.map(z => z.e.id));
      const offen = los.length - fertig.length;
      if (!offen) { zu(); toast(fertig.length === 1 ? 'Änderung gespeichert' : `${fertig.length} Änderungen gespeichert`); }
      else {
        fertig.forEach(z => { zeilen.splice(zeilen.indexOf(z), 1); const i = frei.indexOf(z); if (i >= 0) frei.splice(i, 1); });
        zeichnen(); toast(`${fertig.length} gespeichert, ${offen} nicht. Der Grund steht dabei.`, true);
      }
      render();
    }
    zeichnen();
  }

  const css = document.createElement('style');
  css.textContent = `
    #behView{grid-column:1/-1;min-width:0}
    main:not(.beh-mode) #behView{display:none}
    main.beh-mode .list-col, main.beh-mode .detail-col{display:none!important}
    .bh-tab .bh-x{width:44px}.bh-tab .bh-x label{display:flex;align-items:center;justify-content:center;min-width:44px;min-height:44px;cursor:pointer}
    .bh-tab input[type=checkbox]{width:20px;height:20px;accent-color:var(--rose)}
    .bh-tab td{padding-block:4px}.bh-tab tbody tr.on{background:var(--rose-soft)}
    .bh-link{border:0;background:none;padding:8px 0;min-height:44px;color:var(--rose-ink);text-align:left;text-decoration:underline;text-decoration-color:var(--line);text-underline-offset:3px}
    .bh-name{color:var(--ink);font-weight:500}.bh-klein{display:none;font-size:12.5px;color:var(--muted)}
    .pill.bh-tfp{color:var(--rose-ink);border-color:var(--rose);background:var(--rose-soft)}
    .bh-leiste{position:sticky;bottom:12px;margin-top:12px;background:var(--paper);border:1px solid var(--rose);border-radius:12px;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;box-shadow:0 8px 22px color-mix(in srgb,var(--rose) 18%,transparent)}
    .bh-zeile.neu{background:color-mix(in srgb,var(--rose-soft) 55%,transparent)}.bh-neu{margin:8px 0 0;font-size:14px;color:var(--rose-ink)}
    @media(max-width:820px){.bh-leiste{bottom:calc(84px + env(safe-area-inset-bottom,0px))}}
    @media(max-width:600px){#behView .bh-a,#behView .bh-r,#behView .bh-rz{display:none}#behView .bh-klein{display:block;margin:-6px 0 8px}#behView .bh-klein .pill{margin-left:6px}#behView .ktab td{white-space:normal;padding-inline:6px}#behView .ktab td.num{white-space:nowrap}#behView .bh-x{width:44px;padding-inline:0}
      .bh-leiste{padding:8px 10px;flex-wrap:nowrap}.bh-leiste .row{flex-wrap:nowrap;gap:6px}.bh-leiste .btn{padding-inline:10px;font-size:13px}}`;
  document.head.append(css);
})();
