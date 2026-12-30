// Modul „Belege“: alles, was das Studio bezahlt. Beleg fotografieren oder hochladen, Angaben werden erkannt, kurz prüfen, fertig.
// Dazu die Einnahmenüberschussrechnung: ein Knopf erstellt PDF, Tabellen und alle Nachweise für das Jahr.
//
// Strikt getrennt von der Kundenkartei:
// - eigene Datei belege.json, eigener Drive-Ordner „Belege/<Jahr>“. Kein Beleg kennt eine Kundin oder eine Akte.
// - aus den Rechnungen kommen nur Nummer, Zahltag, Betrag und Zahlart (FCC.einnahmen), nie Namen.
// - die Datenauskunft einer Kundin (formulare.js) liest dieses Modul nicht.
// Regeln für die Steuer:
// - Ein neuer Beleg wartet unter „Bitte prüfen“ und lässt sich löschen. Mit „Passt“ bekommt er seine Nummer (B-2026-001).
// - Danach wird nichts mehr gelöscht, nur „aussortiert“. Jede Änderung steht mit altem und neuem Wert im Verlauf.
// - Die Originaldatei bleibt, wie sie war. Nur Fotos werden vor dem Hochladen verkleinert.
(function () {
  'use strict';
  const FCC = window.FCC = window.FCC || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const heute = () => iso(new Date());
  const jetzt = () => { const d = new Date(); return `${iso(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const fmt = d => d ? String(d).slice(0, 10).split('-').reverse().join('.') : '–';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const toast = (m, l) => FCC.toast && FCC.toast(m, l);
  const zahl = v => { if (typeof v === 'number') return isFinite(v) ? v : null; let s = String(v == null ? '' : v).replace(/[^\d,.-]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; };
  const rund = n => Math.round((n || 0) * 100) / 100;
  const eur = n => (n || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const eurKurz = n => Math.round(n || 0).toLocaleString('de-DE') + ' €';
  const komma = n => n == null ? '' : n.toFixed(2).replace('.', ',');
  const dateiname = s => String(s || '').replace(/[^\wäöüÄÖÜß,-]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const DATEI = 'belege.json', KM = 0.3, GRENZE = 25000;
  const demo = () => window.Store && Store.mode === 'demo';
  const kat = id => FCC.belegKat(id);
  const istEin = b => b.typ === 'ein';
  const linkOk = l => /^https:\/\/[a-z]+\.google\.com\//.test(l || '');

  // ---------- Daten ----------
  let D = null;
  const normal = o => { o = o && typeof o === 'object' ? o : {}; o.liste = Array.isArray(o.liste) ? o.liste : []; ['haendler', 'abschluss', 'ok', 'elster'].forEach(k => { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; }); return o; };
  FCC.belegeLaden = async neu => { if (D && !neu) return D; D = normal(Store.adminLesen ? await Store.adminLesen(DATEI, null) : null); if (demo() && !D.liste.length && !D.demo) await demoFuellen(); return D; };
  // Vor jeder Änderung den aktuellen Stand holen (iPhone und Notebook gleichzeitig), nacheinander speichern
  let kette = Promise.resolve();
  const aendern = fn => { const lauf = kette.then(async () => { const f = await Store.adminLesen(DATEI, null); if (f) D = normal(f); else if (!D) D = normal(null); const r = await fn(D); await Store.adminSchreiben(DATEI, D); return r; }); kette = lauf.catch(() => {}); return lauf; };
  const finde = id => D.liste.find(b => b.id === id);
  const offenPruefen = () => D.liste.filter(b => !b.nr && !b.weg);
  const fertige = () => D.liste.filter(b => b.nr && !b.weg);
  const nochZuZahlen = () => fertige().filter(b => !istEin(b) && !b.bezahlt && b.kat !== 'privat');
  const hash = async u => [...new Uint8Array(await crypto.subtle.digest('SHA-256', u))].map(b => b.toString(16).padStart(2, '0')).join('');
  const jahrVon = b => (b.bezahlt || b.datum || '').slice(0, 4);
  const einnahmen = () => (FCC.einnahmen ? FCC.einnahmen() : []);
  const rechnen = jahr => FCC.euerRechnen(D.liste, einnahmen(), jahr);

  // ---------- Hochladen und erkennen ----------
  const lauf = { n: 0, von: 0, aktiv: false };
  const TYP = f => { const n = (f.name || '').toLowerCase(); if (/pdf/.test(f.type) || n.endsWith('.pdf')) return 'pdf'; if (/xml/.test(f.type) || n.endsWith('.xml')) return 'xml'; if (/^image\//.test(f.type) || /\.(jpe?g|png|heic|heif|webp)$/.test(n)) return 'bild'; return ''; };
  async function erkennen(blob, art, bytes) {
    const gelernt = D.haendler; let e = null;
    try { const xml = art === 'xml' ? new TextDecoder().decode(bytes) : art === 'pdf' ? await FCC.zugferdXml(bytes) : ''; if (xml) e = FCC.eRechnungLesen(xml); } catch (x) { console.warn(x); }
    if (e) {
      const h = FCC.belegLesen([e.haendler, 'Rechnungsdatum ' + fmt(e.datum), 'Gesamtbetrag ' + komma(e.betrag)].join('\n'), { heute: heute(), gelernt });
      return Object.assign(h, { haendler: h.gelernt ? h.haendler : e.haendler || h.haendler, datum: e.datum || h.datum, betrag: rund(e.betrag), nr: e.nr || '', steuer: isFinite(e.steuer) ? e.steuer : null, faellig: e.faellig, fremd: !!e.waehrung && e.waehrung !== 'EUR', gelesen: { betrag: 'E-Rechnung', datum: 'E-Rechnung' }, sicher: { haendler: !!e.haendler, datum: !!e.datum, betrag: !e.waehrung || e.waehrung === 'EUR', kat: h.gelernt } });
    }
    if (art === 'xml') return { leer: true, sicher: {} };
    return FCC.belegLesen(await Store.texterkennung(blob), { heute: heute(), gelernt });
  }
  async function aufnehmen(dateien) {
    const gut = [...dateien].filter(TYP); const raus = dateien.length - gut.length;
    if (raus) toast(raus === 1 ? 'Eine Datei passt nicht. Es gehen Fotos, PDF und E-Rechnungen (XML).' : raus + ' Dateien passen nicht. Es gehen Fotos, PDF und E-Rechnungen (XML).', true);
    if (!gut.length) return;
    if (lauf.aktiv) { toast('Ich lese noch die letzten Belege. Gleich geht es weiter.'); return; }
    await FCC.belegeLaden();
    Object.assign(lauf, { n: 0, von: gut.length, aktiv: true }); render();
    const neu = []; let doppelt = 0; const fehler = [];
    for (const f of gut) {
      lauf.n++; fortschritt();
      try {
        if (f.size > 20 * 1024 * 1024) throw new Error('größer als 20 MB');
        const art = TYP(f); let bytes = new Uint8Array(await f.arrayBuffer()); const h = await hash(bytes);
        if (D.liste.some(b => !b.weg && b.datei && b.datei.hash === h)) { doppelt++; continue; }
        let blob = new Blob([bytes], { type: art === 'pdf' ? 'application/pdf' : art === 'xml' ? 'application/xml' : f.type || 'image/jpeg' });
        if (art === 'bild') { blob = await Store.bildKlein(f, 2400, 0.85); if (blob.size > 1.9e6) blob = await Store.bildKlein(f, 1900, 0.75); }
        const end = art === 'pdf' ? '.pdf' : art === 'xml' ? '.xml' : blob.type === 'image/jpeg' ? '.jpg' : (f.name.match(/\.\w+$/) || ['.jpg'])[0];
        // Erst sicher ablegen, dann lesen: Auch wenn die Erkennung scheitert, ist der Beleg nicht weg
        const ab = await Store.belegAblegen(`${heute()}_Eingang_${uid()}${end}`, blob, 'Eingang');
        let e = null, grund = ''; try { e = await erkennen(blob, art, bytes); } catch (x) { grund = x.message; console.warn(x); }
        e = e || { leer: true, sicher: {} };
        const b = { id: uid(), typ: e.eigene ? 'ein' : 'aus', haendler: e.haendler || '', roh: e.haendler || '', datum: e.datum || '', betrag: e.betrag == null || e.fremd ? null : e.betrag, rnr: e.nr || '', kat: e.kat || '', anteil: e.anteil || 100,
          satz: e.satz || null, steuer: e.steuer || null, rc: !!e.rc, ausland: !!e.ausland, fremd: !!e.fremd, faellig: e.faellig || '', bezahlt: e.datum || '', nd: e.computer ? 1 : null, sicher: e.sicher || {}, gelesen: e.gelesen || {}, leer: !!e.leer, grund: String(grund).slice(0, 160),
          datei: { fileId: ab.fileId, link: ab.link, mime: blob.type, hash: h, end }, log: [{ zeit: jetzt(), was: 'hochgeladen: ' + String(f.name || 'Foto').slice(0, 80) }] };
        await aendern(() => { D.liste.push(b); }); neu.push(b.id);
      } catch (x) { fehler.push((f.name || 'Foto') + ': ' + (x.message || x)); }
    }
    lauf.aktiv = false; render();
    if (doppelt) toast(doppelt === 1 ? 'Ein Beleg war schon da und wurde nicht doppelt angelegt.' : doppelt + ' Belege waren schon da und wurden nicht doppelt angelegt.', true);
    if (fehler.length) toast('Nicht geklappt: ' + fehler.slice(0, 3).join(' · '), true);
    if (neu.length === 1) pruefen(neu[0]); else if (neu.length) toast(neu.length + ' Belege gelesen. Jetzt kurz prüfen.');
  }
  function fortschritt() { const t = document.getElementById('beLauf'); if (t) t.textContent = `Beleg ${lauf.n} von ${lauf.von} wird gelesen …`; const i = document.getElementById('beBalken'); if (i) i.style.width = Math.round((lauf.n - 0.5) / lauf.von * 100) + '%'; }
  const einTippOk = b => { const s = b.sicher || {}; return !!(s.haendler && s.datum && s.betrag && s.kat && b.haendler && b.datum && b.betrag > 0 && b.kat) && !zwilling(b) && !FCC.istAnlage(b) && !b.fremd && !(b.ausland && !b.rc && !b.steuer); };
  // Gleicher Betrag, gleicher Tag, gleicher Händler: vermutlich derselbe Beleg (z. B. einmal Foto, einmal PDF)
  const zwilling = b => D.liste.find(x => x.id !== b.id && !x.weg && x.typ === b.typ && x.betrag === b.betrag && x.datum === b.datum && b.betrag && FCC.belegNorm(x.haendler) === FCC.belegNorm(b.haendler));
  const schonRechnung = b => istEin(b) && b.rnr && einnahmen().some(e => e.nr === b.rnr);

  function fehlt(b) {
    const f = [];
    if (!String(b.haendler || '').trim()) f.push(istEin(b) ? 'Bezeichnung' : 'Händler');
    if (!(b.betrag > 0)) f.push('Betrag');
    if (!b.datum) f.push('Datum');
    if (!b.kat) f.push('Wofür');
    if (b.kat === 'ger' && FCC.istAnlage(b) && !b.nd) f.push('wie viele Jahre du es nutzt');
    if (b.kat === 'bewirt' && !String(b.notiz || '').trim()) f.push('mit wem und warum (Notiz)');
    return f;
  }
  const FELD = { haendler: 'Händler', betrag: 'Betrag', datum: 'Datum', kat: 'Wofür', anteil: 'Anteil', bezahlt: 'Bezahlt am', typ: 'Art', nd: 'Nutzungsdauer', rnr: 'Rechnungsnummer', notiz: 'Notiz', rc: 'Ohne deutsche Umsatzsteuer', km: 'Kilometer' };
  const wert = (k, v) => v == null || v === '' ? 'leer' : k === 'betrag' ? eur(v) : k === 'datum' || k === 'bezahlt' ? fmt(v) : k === 'kat' ? (kat(v) || {}).l : k === 'typ' ? (v === 'ein' ? 'Einnahme' : 'Ausgabe') : typeof v === 'boolean' ? (v ? 'ja' : 'nein') : String(v);
  async function speichern(b) {
    const f = fehlt(b); if (f.length) throw new Error('Es fehlt noch: ' + f.join(', ') + '.');
    const r = await aendern(() => {
      let x = finde(b.id); const neu = !x; if (neu) { x = { id: b.id, log: [] }; D.liste.push(x); }
      const war = x.nr ? Object.keys(FELD).filter(k => (x[k] == null ? '' : x[k]) !== (b[k] == null ? '' : b[k])).map(k => `${FELD[k]}: ${wert(k, x[k])} → ${wert(k, b[k])}`) : [];
      const log = x.log || []; const { log: _, ...rest } = b; Object.assign(x, rest, { log, haendler: String(b.haendler).trim(), betrag: rund(b.betrag) });
      ['sicher', 'gelesen', 'leer', 'grund', 'fremd'].forEach(k => delete x[k]);
      if (!x.nr) {
        const pre = `B-${x.datum.slice(0, 4)}-`; const max = D.liste.reduce((m, y) => y.nr && y.nr.startsWith(pre) ? Math.max(m, parseInt(y.nr.slice(pre.length), 10) || 0) : m, 0);
        x.nr = pre + String(max + 1).padStart(3, '0'); log.push({ zeit: jetzt(), was: 'geprüft und gebucht' });
      } else if (war.length) log.push({ zeit: jetzt(), was: war.join(' · ') });
      // Merken, wohin dieser Händler gehört: Der nächste Beleg ist dann schon ausgefüllt
      if (!istEin(x) && x.kat !== 'fahrt' && x.datei) { const m = { name: x.haendler, kat: x.kat, anteil: x.anteil, ausland: !!x.ausland }; [x.haendler, x.roh].forEach(n => { const k = FCC.belegNorm(n); if (k.length > 1) D.haendler[k] = m; });
        // Wartende Belege vom selben Händler gleich mit einordnen
        const n = FCC.belegNorm(x.roh || x.haendler); D.liste.filter(y => !y.nr && !y.weg && !istEin(y) && n && FCC.belegNorm(y.roh) === n).forEach(y => { Object.assign(y, { haendler: x.haendler, kat: x.kat, anteil: x.anteil }); y.sicher = Object.assign(y.sicher || {}, { haendler: true, kat: true }); }); }
      return x;
    });
    if (r.datei && r.datei.fileId) { const n = `${r.nr}_${r.datum}_${dateiname(r.haendler)}_${komma(r.betrag)}${r.datei.end || ''}`; if (r.datei.name !== n) { try { await Store.belegUmbenennen(r.datei.fileId, n, r.nr.slice(2, 6)); await aendern(() => { const x = finde(r.id); if (x && x.datei) x.datei.name = n; }); } catch (e) { toast('Gespeichert, aber die Datei in Drive heißt noch wie vorher: ' + e.message, true); } } }
    return r;
  }
  async function entfernen(b, grund) {
    if (!b.nr) { if (b.datei && b.datei.fileId && Store.trash) { try { await Store.trash(b.datei.fileId); } catch (e) { console.warn(e); } } return aendern(() => { D.liste = D.liste.filter(x => x.id !== b.id); }); }
    return aendern(() => { const x = finde(b.id); x.weg = { datum: heute(), grund: grund || '' }; x.log = (x.log || []).concat({ zeit: jetzt(), was: 'aussortiert' + (grund ? ': ' + grund : '') }); });
  }

  // ---------- Bausteine ----------
  function sheet(titel, unter, inhalt, fuss) {
    const rt = document.getElementById('sheetRoot');
    rt.innerHTML = `<div class="sheet-bg" id="beBg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(titel)}"><div class="sheet-head"><div class="wrap"><div><span class="label">${esc(unter)}</span><h2>${esc(titel)}</h2></div><button class="btn ghost small" id="beZu">Schließen</button></div></div>${inhalt}${fuss ? `<div class="sheet-foot"><div class="wrap">${fuss}</div></div>` : ''}</div></div>`;
    const zu = () => { rt.innerHTML = ''; document.body.style.overflow = ''; if (FCC.current && FCC.current() === 'belege') render(); };
    rt.querySelector('#beZu').onclick = zu; document.body.style.overflow = 'hidden';
    return { rt, zu, $: q => rt.querySelector(q), $$: q => rt.querySelectorAll(q) };
  }
  function zweiTipps(btn, frage, fn) {
    let scharf = false; const alt = btn.textContent;
    btn.onclick = async () => { if (!scharf) { scharf = true; btn.textContent = frage; btn.classList.add('re-scharf'); setTimeout(() => { if (scharf) { scharf = false; btn.textContent = alt; btn.classList.remove('re-scharf'); } }, 4000); return; }
      scharf = false; btn.disabled = true; try { await fn(); } catch (e) { toast(e.message || String(e), true); btn.disabled = false; btn.textContent = alt; btn.classList.remove('re-scharf'); } };
  }
  async function speichernAls(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && 'ontouchend' in document) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  async function dateiZeigen(b) {
    if (linkOk(b.datei.link)) { window.open(b.datei.link, '_blank', 'noopener'); return; }
    try { const u = URL.createObjectURL(await Store.belegDatei(b.datei.fileId)); const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } catch (e) { toast(e.message, true); }
  }

  // ---------- Beleg prüfen oder ändern ----------
  function pruefen(id, vorlage, reihe) {
    const alt = id ? finde(id) : null; if (id && !alt) return;
    const b = JSON.parse(JSON.stringify(alt || vorlage)); const neu = !b.nr; b.sicher = b.sicher || {}; let mehr = false, detail = !!b.notiz || b.kat === 'bewirt' || (b.anteil != null && b.anteil !== 100);
    const rest = offenPruefen().filter(x => x.id !== b.id).length;
    const s = sheet(neu ? (b.datei ? 'Stimmt das so?' : 'Ohne Beleg eintragen') : b.haendler, neu ? (b.datei ? 'Neuer Beleg' + (rest ? ` · danach noch ${rest}` : '') : 'Belege') : b.nr, '<div id="beInhalt"></div>',
      b.weg ? '' : `<button class="btn ghost" id="beWeg">${neu ? (alt ? 'Löschen' : 'Abbrechen') : 'Aussortieren'}</button><button class="btn" id="beOk">${neu ? 'Passt' : 'Speichern'}</button>`);
    const unsicher = k => neu && b.datei && !b.sicher[k];
    const fl = k => unsicher(k) ? ' be-pruef' : '';
    const hinweis = k => unsicher(k) ? `<span class="be-hin">${b[k] ? 'Bitte prüfen' : k === 'betrag' && b.fremd ? 'Bitte eintragen' : 'Nicht erkannt'}${b.gelesen && b.gelesen[k] ? ' · gelesen: ' + esc(b.gelesen[k]) : ''}</span>` : '';
    function zeichnen() {
      const ein = istEin(b), fahrt = b.kat === 'fahrt'; const K = ein ? FCC.BELEG_EIN : FCC.BELEG_KAT.filter(k => !k.versteckt);
      const sicht = ein || mehr ? K : K.filter((k, i) => i < 8 || k.id === b.kat); const z = zwilling(b);
      const bild = b.datei && /^image\//.test(b.datei.mime || '');
      s.$('#beInhalt').innerHTML = `
        ${b.datei ? `<div class="wrap sec be-beleg">${bild ? '<button type="button" class="be-bild" id="beBild" aria-label="Beleg groß öffnen"><span class="cmeta">Foto wird geladen …</span></button>' : `<button type="button" class="btn ghost" id="beBild">${b.datei.mime === 'application/pdf' ? 'PDF öffnen' : 'Datei öffnen'}</button>`}</div>` : ''}
        ${b.weg ? `<div class="wrap sec"><div class="banner" style="margin-top:0"><span>Aussortiert am ${fmt(b.weg.datum)}${b.weg.grund ? ': ' + esc(b.weg.grund) : ''}. Zählt nicht mit.</span><button class="btn small" id="beHolen">Zurückholen</button></div></div>` : ''}
        ${b.leer && neu ? `<div class="wrap sec"><div class="banner" style="margin-top:0"><span><b>Ich konnte den Text nicht lesen.</b> ${demo() ? 'Im Beispielmodus gibt es keine Texterkennung.' : 'Der Beleg ist gespeichert. Trag die vier Angaben bitte selbst ein.'}</span></div></div>` : ''}
        ${z ? `<div class="wrap sec"><div class="banner" style="margin-top:0"><span><b>Vielleicht doppelt?</b> Gleicher Händler, Tag und Betrag wie ${esc(z.nr || 'ein anderer neuer Beleg')}.</span></div></div>` : ''}
        ${schonRechnung(b) ? `<div class="wrap sec"><div class="banner" style="margin-top:0"><span><b>${esc(b.rnr)} steht schon unter Rechnungen.</b> Bitte hier löschen, sonst zählt sie doppelt.</span></div></div>` : ''}
        <div class="wrap sec">
          ${fahrt ? '' : `<div class="seg" role="group" aria-label="Ausgabe oder Einnahme"><button type="button" data-typ="aus" aria-pressed="${!ein}" class="${ein ? '' : 'on'}">Ausgabe</button><button type="button" data-typ="ein" aria-pressed="${ein}" class="${ein ? 'on' : ''}">Einnahme</button></div>`}
          <div class="grid2">
            <div class="field${fl('haendler')}"><label for="beH">${fahrt ? 'Wohin und warum?' : ein ? 'Was war das? (ohne Kundennamen)' : 'Händler'}</label><input id="beH" data-k="haendler" value="${esc(b.haendler)}" placeholder="${fahrt ? 'z. B. PMU-Kurs Mannheim' : ein ? 'z. B. Lexware Oktober' : 'z. B. dm'}" autocomplete="off">${hinweis('haendler')}</div>
            ${fahrt ? `<div class="field"><label for="beKm">Kilometer (hin und zurück)</label><input id="beKm" inputmode="numeric" value="${esc(b.km || '')}"><span class="be-hin ok" id="beKmE">${b.km ? esc(eur(b.km * KM)) : '0,30 € je Kilometer'}</span></div>`
              : `<div class="field${fl('betrag')}"><label for="beB">Betrag in Euro (Endsumme)</label><input id="beB" inputmode="decimal" value="${esc(komma(b.betrag))}" placeholder="0,00">${hinweis('betrag')}${b.fremd ? '<span class="be-hin">Fremde Währung: Trag den Euro-Betrag vom Konto ein.</span>' : ''}</div>`}
            <div class="field${fl('datum')}"><label for="beD">${fahrt || ein ? 'Datum' : 'Datum auf dem Beleg'}</label><input id="beD" type="date" max="${heute()}" value="${esc(b.datum)}">${hinweis('datum')}</div>
          </div></div>
        ${fahrt ? '' : `<div class="wrap sec"><h3>${ein ? 'Welche Einnahme?' : 'Wofür war das?'}</h3>${neu && b.kat && !b.sicher.kat && b.datei ? '<span class="be-hin">Mein Vorschlag. Beim nächsten Mal merke ich es mir.</span>' : ''}
          <div class="re-kacheln">${sicht.map(k => `<button type="button" class="re-kachel ${b.kat === k.id ? 'be-an' : ''}" data-kat="${k.id}" aria-pressed="${b.kat === k.id}"><b>${esc(k.l)}</b><small>${esc(k.b)}</small></button>`).join('')}${!ein && !mehr ? '<button type="button" class="re-kachel be-mehr" id="beMehr"><b>Mehr …</b><small>Beiträge, Strom, Bahn, Privat</small></button>' : ''}</div>
          ${b.kat === 'ger' && FCC.istAnlage(b) ? `<div class="banner be-nd"><span><b>Über 800 € ohne Umsatzsteuer:</b> Das Finanzamt verteilt den Preis auf die Jahre der Nutzung.</span><div class="chips">${[[1, 'Computer, iPad: 1 Jahr'], [5, '5 Jahre'], [7, '7 Jahre'], [10, '10 Jahre'], [13, 'Büromöbel: 13 Jahre']].map(([n, l]) => `<button type="button" class="chip ${b.nd === n ? 'on' : ''}" data-nd="${n}">${l}</button>`).join('')}</div></div>` : ''}
          ${b.kat === 'umbau' ? '<div class="banner"><span>Umbau am eigenen Haus ist ein Sonderfall. Der Beleg ist sicher abgelegt, zählt aber erst mit, wenn du ihn nach der Klärung umstellst.</span></div>' : ''}
          ${b.kat === 'e_nicht' ? '<div class="banner"><span>Der Gründungszuschuss ist steuerfrei und gehört nicht in diese Rechnung.</span></div>' : ''}</div>`}
        ${fahrt || ein ? '' : `<div class="wrap sec"><h3>Schon bezahlt?</h3><div class="chips"><button type="button" class="chip ${b.bezahlt ? 'on' : ''}" data-bz="1">Ja</button><button type="button" class="chip ${b.bezahlt ? '' : 'on'}" data-bz="0">Nein, noch offen</button></div>
          <div class="grid2">${b.bezahlt ? `<div class="field"><label for="beBz">Bezahlt am</label><input id="beBz" type="date" value="${esc(b.bezahlt)}"></div>` : `<div class="field"><label for="beF">Zahlen bis</label><input id="beF" type="date" value="${esc(b.faellig)}"></div>`}</div></div>`}
        ${ein || fahrt ? '' : `<details class="wrap sec" id="beDet" ${detail ? 'open' : ''}><summary>Mehr Angaben</summary>
          <p class="flabel" style="margin-top:12px">Wie viel davon ist fürs Studio?</p><div class="chips" style="margin-top:0">${[100, 75, 50, 25].map(n => `<button type="button" class="chip ${b.anteil === n ? 'on' : ''}" data-an="${n}">${n === 100 ? 'Alles' : n + ' %'}</button>`).join('')}<input id="beAn" class="be-an-feld" inputmode="numeric" aria-label="Anteil in Prozent" placeholder="%" value="${[100, 75, 50, 25].includes(b.anteil) ? '' : esc(b.anteil)}"></div>
          <div class="grid2"><div class="field"><label for="beR">Rechnungsnummer</label><input id="beR" data-k="rnr" value="${esc(b.rnr)}"></div><div class="field"><label for="beN">${b.kat === 'bewirt' ? 'Mit wem und warum? (Pflicht)' : 'Notiz'}</label><input id="beN" data-k="notiz" value="${esc(b.notiz)}"></div></div>
          <label class="be-haken"><input type="checkbox" id="beRc" ${b.rc ? 'checked' : ''}><span>Anbieter im Ausland, keine Umsatzsteuer auf der Rechnung (Reverse Charge)</span></label></details>`}
        ${b.ausland && !b.rc && !b.steuer && neu ? `<div class="wrap sec"><div class="banner" style="margin-top:0"><span><b>${esc(b.haendler)} sitzt oft im Ausland.</b> Steht auf der Rechnung keine Umsatzsteuer?</span><button type="button" class="btn small" id="beRcJa">Keine drauf</button></div></div>` : ''}
        ${!neu ? `<div class="wrap sec"><h3>Verlauf</h3><ul class="docs">${(b.log || []).slice().reverse().map(l => `<li><span>${esc(l.was)}</span><span class="cmeta">${fmt(l.zeit)}, ${esc(String(l.zeit).slice(11, 16))}</span></li>`).join('')}</ul></div>` : ''}`;
      const $ = s.$, $$ = s.$$; const weg = e => { const f = e.closest('.field'); if (f) { f.classList.remove('be-pruef'); const h = f.querySelector('.be-hin'); if (h && !h.classList.contains('ok')) h.remove(); } };
      $$('[data-k]').forEach(i => i.oninput = () => { b[i.dataset.k] = i.value; b.sicher[i.dataset.k] = true; weg(i); });
      const B = $('#beB'); if (B) { B.oninput = () => { b.betrag = zahl(B.value); b.sicher.betrag = true; b.steuer = null; weg(B); }; B.onchange = () => { if (b.kat === 'ger') zeichnen(); }; }
      const Dt = $('#beD'); Dt.onchange = () => { const gleich = !b.bezahlt || b.bezahlt === b.datum; const offen = !b.bezahlt && !fahrt && !ein && b.datum; b.datum = Dt.value; if (gleich && !offen) b.bezahlt = Dt.value; b.sicher.datum = true; weg(Dt); const bz = $('#beBz'); if (bz) bz.value = b.bezahlt; };
      const Km = $('#beKm'); if (Km) Km.oninput = () => { b.km = Math.max(0, zahl(Km.value) || 0); b.betrag = rund(b.km * KM); $('#beKmE').textContent = b.km ? eur(b.betrag) : '0,30 € je Kilometer'; };
      $$('[data-typ]').forEach(x => x.onclick = () => { if (b.typ === x.dataset.typ) return; b.typ = x.dataset.typ; b.kat = istEin(b) ? 'e_kunde' : ''; if (istEin(b)) { b.bezahlt = b.datum; b.anteil = 100; b.rc = false; } zeichnen(); });
      $$('[data-kat]').forEach(x => x.onclick = () => { b.kat = x.dataset.kat; b.sicher.kat = true; if (b.kat === 'bewirt') detail = true; zeichnen(); });
      const M = $('#beMehr'); if (M) M.onclick = () => { mehr = true; zeichnen(); };
      $$('[data-nd]').forEach(x => x.onclick = () => { b.nd = +x.dataset.nd; zeichnen(); });
      $$('[data-bz]').forEach(x => x.onclick = () => { b.bezahlt = x.dataset.bz === '1' ? (b.bezahlt || b.datum || heute()) : ''; zeichnen(); });
      const bz = $('#beBz'); if (bz) bz.onchange = () => { b.bezahlt = bz.value || b.datum; }; const fa = $('#beF'); if (fa) fa.onchange = () => { b.faellig = fa.value; };
      const det = $('#beDet'); if (det) det.ontoggle = () => { detail = det.open; };
      $$('[data-an]').forEach(x => x.onclick = () => { b.anteil = +x.dataset.an; zeichnen(); }); const an = $('#beAn'); if (an) an.onchange = () => { const n = zahl(an.value); if (n != null) b.anteil = Math.min(100, Math.max(1, Math.round(n))); zeichnen(); };
      const rc = $('#beRc'); if (rc) rc.onchange = () => { b.rc = rc.checked; }; const rj = $('#beRcJa'); if (rj) rj.onclick = () => { b.rc = true; zeichnen(); };
      const bi = $('#beBild'); if (bi) { bi.onclick = () => dateiZeigen(b); if (bild) Store.photoUrl && bildLaden(bi, b); }
      const ho = $('#beHolen'); if (ho) ho.onclick = async () => { await aendern(() => { const x = finde(b.id); delete x.weg; x.log.push({ zeit: jetzt(), was: 'zurückgeholt' }); }); pruefen(b.id); };
    }
    zeichnen();
    const ok = s.$('#beOk'); if (ok) ok.onclick = async () => {
      if (istEin(b) || b.kat === 'fahrt') b.bezahlt = b.datum;
      const f = fehlt(b); if (f.length) { toast('Es fehlt noch: ' + f.join(', ') + '.', true); return; }
      ok.disabled = true; ok.textContent = 'Speichert …';
      try { const r = await speichern(b); toast(`${r.nr} gespeichert`); const n = neu && b.datei && offenPruefen()[0]; if (n && reihe !== false) pruefen(n.id); else s.zu(); }
      catch (e) { toast(e.message || String(e), true); ok.disabled = false; ok.textContent = neu ? 'Passt' : 'Speichern'; }
    };
    const w = s.$('#beWeg'); if (w) { if (!alt) w.onclick = s.zu; else zweiTipps(w, neu ? 'Wirklich löschen?' : 'Wirklich aussortieren?', async () => { await entfernen(b); toast(neu ? 'Gelöscht' : `${b.nr} zählt nicht mehr mit`); const n = neu && offenPruefen()[0]; if (n) pruefen(n.id); else s.zu(); }); }
  }
  const bilder = {};
  async function bildLaden(el, b) {
    try { const u = bilder[b.datei.fileId] || (bilder[b.datei.fileId] = URL.createObjectURL(await Store.belegDatei(b.datei.fileId))); const i = new Image(); i.alt = 'Foto vom Beleg'; i.src = u; await i.decode(); el.replaceChildren(i); }
    catch (e) { el.innerHTML = '<span class="cmeta">Foto öffnen</span>'; }
  }

  // ---------- Ohne Beleg ----------
  function ohneBeleg() {
    const s = sheet('Ohne Beleg eintragen', 'Belege', `<div class="wrap sec"><div class="re-kacheln be-gross">
      <button type="button" class="re-kachel" data-o="fahrt"><b>Autofahrt</b><small>Zum Kurs, zum Einkaufen. 0,30 € je Kilometer.</small></button>
      <button type="button" class="re-kachel" data-o="ein"><b>Einnahme nachtragen</b><small>Zum Beispiel alles, was du noch in Lexware geschrieben hast.</small></button>
      <button type="button" class="re-kachel" data-o="aus"><b>Ausgabe ohne Beleg</b><small>Beleg verloren? Nur im Notfall, Grund in die Notiz.</small></button></div></div>`);
    s.$$('[data-o]').forEach(x => x.onclick = () => { const o = x.dataset.o; pruefen(null, { id: uid(), typ: o === 'ein' ? 'ein' : 'aus', haendler: '', datum: heute(), bezahlt: heute(), betrag: null, kat: o === 'fahrt' ? 'fahrt' : o === 'ein' ? 'e_kunde' : '', anteil: 100, rnr: '', notiz: '', faellig: '', sicher: {}, log: [] }); });
  }

  // ---------- Fehlt noch etwas? ----------
  // Die Kartei denkt mit: jede Zeile lässt sich antippen, „Passt so“ blendet sie aus.
  function hinweise(jahr) {
    const out = [], h = heute(); jahr = String(jahr); const add = (k, titel, txt, knopf, open, sev, ohneWeg) => { if (!D.ok[k]) out.push({ k, titel, txt, knopf, open, sev: sev || 'warn', ohneWeg }); };
    const nz = nochZuZahlen(); if (nz.length) { const ue = nz.filter(b => b.faellig && b.faellig < h); add('zahlen', nz.length === 1 ? '1 Rechnung noch zu zahlen' : nz.length + ' Rechnungen noch zu zahlen', `${eur(nz.reduce((a, b) => a + b.betrag, 0))}${ue.length ? ', davon ' + ue.length + ' überfällig' : ''}`, 'Ansehen', () => { st.filter = 'offen'; st.jahr = 'alle'; zeigen('#beTab'); }, ue.length ? 'due' : 'warn', true); }
    const bis = jahr < h.slice(0, 4) ? 12 : jahr === h.slice(0, 4) ? +h.slice(5, 7) - 1 : 0; const F = fertige().filter(b => !istEin(b));
    // SumUp zahlt den Betrag nach Abzug der Gebühr aus. Eingenommen ist der volle Betrag, die Gebühr ist eine Ausgabe.
    const karten = new Set(einnahmen().filter(e => e.art === 'Karte (SumUp)' && e.betrag > 0 && e.datum.slice(0, 4) === jahr).map(e => +e.datum.slice(5, 7)));
    const mon = new Set(F.filter(b => /sumup/i.test(b.haendler) && b.kat === 'geb').flatMap(b => { const y = +b.datum.slice(0, 4), m = +b.datum.slice(5, 7); return [`${y}-${m}`, m === 1 ? `${y - 1}-12` : `${y}-${m - 1}`]; }));
    const ohne = [...karten].filter(m => m <= bis && !mon.has(`${jahr}-${m}`)).sort((a, b) => a - b);
    if (ohne.length) add(`sumup-${jahr}-${ohne.join('.')}`, 'SumUp-Gebühren fehlen', `${ohne.map(m => MONATE[m - 1]).join(', ')}: Lade die Gebührenabrechnung aus SumUp hoch.`, 'Hochladen', waehlen);
    // Abos: kam in den zwei Monaten davor, im letzten vollen Monat aber nicht
    if (bis > 2) { const G = {}; F.filter(b => ['edv', 'tel', 'geb', 'raum', 'beitrag'].includes(b.kat) && !/sumup/i.test(b.haendler)).forEach(b => { (G[b.haendler] = G[b.haendler] || new Set()).add(b.datum.slice(0, 7)); });
      Object.entries(G).forEach(([n, s]) => { const k = m => `${jahr}-${p2(m)}`; if (s.has(k(bis - 1)) && s.has(k(bis - 2)) && !s.has(k(bis)) && !s.has(k(bis + 1))) add(`abo-${n}-${k(bis)}`, `${n}: ${MONATE[bis - 1]} fehlt`, 'Kommt sonst jeden Monat.', 'Hochladen', waehlen); }); }
    const gs = FCC.gutscheineOhneRechnung ? FCC.gutscheineOhneRechnung() : []; if (gs.length) add('gs-' + gs.join('.'), gs.length === 1 ? 'Gutschein ohne Rechnung' : gs.length + ' Gutscheine ohne Rechnung', gs.slice(0, 3).join(', ') + ': bezahlt, aber die Einnahme fehlt noch.', 'Marketing', () => FCC.show('brows'));
    const um = F.filter(b => b.kat === 'umbau' && jahrVon(b) === jahr); if (um.length) add(`umbau-${jahr}-${um.length}`, 'Umbau noch klären', `${eur(um.reduce((a, b) => a + b.betrag, 0))} zählen noch nicht mit. Das lohnt eine Stunde Steuerberatung.`, 'Ansehen', () => { st.filter = 'umbau'; zeigen('#beTab'); });
    const R = rechnen(jahr); if (R.rc.netto) add(`rc-${jahr}-${R.rc.posten.length}`, 'Umsatzsteuer für Anbieter im Ausland', `Für ${eur(R.rc.netto)} schuldest du selbst ca. ${eur(R.rc.steuer)}, auch als Kleinunternehmerin.`, 'Was tun?', () => FCC.hilfe('belege'), 'warn');
    if (R.ein > GRENZE * 0.8) add(`grenze-${jahr}-${R.ein > GRENZE}`, R.ein > GRENZE ? 'Über 25.000 € Einnahmen' : 'Du näherst dich 25.000 €', R.ein > GRENZE ? 'Im Jahr der Gründung endet die Kleinunternehmerregelung sofort, sonst ab dem nächsten Jahr. Hol dir jetzt Steuerberatung, bevor du weitere Rechnungen schreibst.' : `${eur(R.ein)} von 25.000 €. Darüber endet die Kleinunternehmerregelung: im Jahr der Gründung sofort, sonst im nächsten Jahr.`, 'Ansehen', () => abschluss(jahr), R.ein > GRENZE ? 'due' : 'info');
    return out;
  }
  // Frist: 31. Juli des Folgejahres, am Wochenende der Montag danach
  const frist = jahr => { const d = new Date(+jahr + 1, 6, 31, 12); while ([0, 6].includes(d.getDay())) d.setDate(d.getDate() + 1); return iso(d); };
  FCC.belegTodos = () => {
    if (!D) return []; const out = []; const auf = fn => () => { FCC.show('belege'); setTimeout(fn, 60); };
    const p = offenPruefen(); if (p.length) out.push({ modul: 1, sev: 'due', prio: 0.2, titel: 'Belege', txt: p.length === 1 ? '1 Beleg wartet auf dein Okay' : p.length + ' Belege warten auf dein Okay', knopf: 'Prüfen', open: auf(() => pruefen(p[0].id)) });
    const u = nochZuZahlen().filter(b => b.faellig && b.faellig <= heute()); if (u.length) out.push({ modul: 1, sev: 'bad', prio: 0.1, titel: 'Zu zahlen', txt: u.slice(0, 2).map(b => `${b.haendler} ${eur(b.betrag)}, fällig ${fmt(b.faellig)}`).join(' · '), knopf: 'Ansehen', open: auf(() => { st.filter = 'offen'; st.jahr = 'alle'; zeigen('#beTab'); }) });
    const vj = String(+heute().slice(0, 4) - 1); if (!D.abschluss[vj] && heute() <= frist(vj) && (rechnen(vj).ein || rechnen(vj).aus)) out.push({ modul: 1, sev: 'warn', prio: 0.8, titel: 'Jahresabschluss ' + vj, txt: 'Abgabe bis ' + fmt(frist(vj)), knopf: 'Öffnen', open: auf(() => abschluss(vj)) });
    return out;
  };

  // ---------- Jahresabschluss ----------
  const csv = (kopf, zeilen) => { const z = v => { let x = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(x) && !/^-?\d+(,\d+)?$/.test(x)) x = "'" + x; return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; }; return '\ufeff' + [kopf].concat(zeilen).map(r => r.map(z).join(';')).join('\r\n'); };
  const listeAus = jahr => fertige().filter(b => !istEin(b) && (jahrVon(b) === jahr || b.datum.slice(0, 4) === jahr)).sort((a, b) => a.nr.localeCompare(b.nr, 'de', { numeric: true }));
  const listeEin = jahr => einnahmen().filter(e => e.datum.slice(0, 4) === jahr).map(e => ({ nr: e.nr, datum: e.datum, betrag: e.betrag, art: e.art, text: 'Rechnung', re: 1 })).concat(fertige().filter(b => istEin(b) && b.kat !== 'e_nicht' && jahrVon(b) === jahr).map(b => ({ nr: b.nr, datum: b.bezahlt, betrag: b.betrag, art: '', text: b.haendler, b }))).sort((a, b) => a.datum < b.datum ? -1 : 1);
  async function euerPdf(jahr) {
    const R = rechnen(jahr), d = await FCC.pdfKit.dokument('Einnahmenüberschussrechnung ' + jahr, `Gewinnermittlung nach § 4 Abs. 3 EStG · 01.01. bis 31.12.${jahr} · Stand ${fmt(heute())}`, 'Einnahmenüberschussrechnung ' + jahr);
    const zl = l => l.map(z => ['Zeile ' + z.z, z.el, eur(z.betrag)]);
    d.ueberschrift('Betriebseinnahmen', true); d.betraege(zl(R.zeilen.filter(z => z.ein)).concat([['', 'Summe der Einnahmen', eur(R.ein), 1]]));
    d.ueberschrift('Betriebsausgaben'); d.betraege(zl(R.zeilen.filter(z => !z.ein)).concat([['', 'Summe der Ausgaben', eur(R.aus), 1]]));
    d.abstand(6); d.betraege([['', R.gewinn < 0 ? 'Verlust ' + jahr : 'Gewinn ' + jahr, eur(R.gewinn), 1]], { size: 12 });
    d.absatz(`Kleinunternehmerin nach § 19 UStG: Alle Beträge sind Bruttobeträge. Die Zeilennummern gehören zum Vordruck „Anlage EÜR“ ${+jahr < 2026 ? '2025' : '2026'}${+jahr > 2026 ? '. Für ' + jahr + ' in ELSTER bitte nach der Bezeichnung gehen, die Nummern können sich ändern' : ''}. Diese Aufstellung ist die Grundlage für ELSTER, sie ersetzt keine Steuerberatung.`, { f: 2, size: 8.6 });
    if (R.anlagen.length) { d.ueberschrift('Anlageverzeichnis'); d.zeilen(R.anlagen.map(({ b, afa }) => [`${b.nr} · ${b.haendler}`, `gekauft ${fmt(b.datum)} für ${eur(b.betrag)}${b.anteil !== 100 ? ' (' + b.anteil + ' % betrieblich)' : ''}, Nutzung ${b.nd} ${b.nd === 1 ? 'Jahr' : 'Jahre'}, Abschreibung ${jahr}: ${eur(afa)}, Restwert am Jahresende: ${eur(FCC.anlageWerte(b, jahr).ende)}`.replace(/ €/g, '\u00a0€')])); }
    if (R.rc.netto) { d.ueberschrift('Umsatzsteuer nach § 13b UStG'); d.absatz(`Leistungen von Anbietern im Ausland ohne deutsche Umsatzsteuer: ${eur(R.rc.netto)}. Daraus selbst anzumelden (19 %): ca. ${eur(R.rc.steuer)}. Gezahlte Umsatzsteuer ist im Jahr der Zahlung eine Betriebsausgabe.`); }
    const ein = listeEin(jahr), aus = listeAus(jahr), um = aus.filter(b => b.kat === 'umbau');
    if (um.length) { d.ueberschrift('Noch nicht eingerechnet'); d.zeilen(um.map(b => [`${b.nr} · ${fmt(b.datum)}`, `${b.haendler}, ${eur(b.betrag)} (Umbau, zu klären)`])); }
    d.ueberschrift(`Liste der Einnahmen (${ein.length})`); if (ein.length) d.betraege(ein.map(e => [fmt(e.datum), `${e.nr} · ${e.text}${e.art ? ' · ' + e.art : ''}`, eur(e.betrag)]), { size: 8.8 }); else d.absatz('Keine.');
    const al = aus.filter(b => !['umbau', 'privat'].includes(b.kat) && b.bezahlt); d.ueberschrift(`Liste der Ausgaben (${al.length})`); if (al.length) d.betraege(al.map(b => [fmt(b.bezahlt), `${b.nr} · ${b.haendler} · ${kat(b.kat).l}${b.anteil !== 100 && b.kat !== 'fahrt' ? ' · ' + b.anteil + ' %' : ''}${b.km ? ' · ' + b.km + ' km' : ''}${FCC.istAnlage(b) ? ' · wird abgeschrieben' : ''}`, eur(b.betrag)]), { size: 8.8 }); else d.absatz('Keine.');
    return d.fertig();
  }
  FCC.euerPdf = euerPdf; // für Tests
  async function paket(jahr, melde) {
    const enc = new TextEncoder(), out = [], fehlt = []; const u8 = async b => new Uint8Array(await b.arrayBuffer()); const R = rechnen(jahr);
    melde('Ich rechne …', 5); const pdf = await euerPdf(jahr); const name = `Einnahmenueberschussrechnung-${jahr}`;
    const ein = listeEin(jahr), aus = listeAus(jahr); const O = `Jahresabschluss-${jahr}/`;
    const cE = csv(['Nummer', 'Bezahlt am', 'Betrag in Euro', 'Zahlart', 'Was'], ein.map(e => [e.nr, fmt(e.datum), komma(e.betrag), e.art, e.text]));
    const cA = csv(['Nummer', 'Belegdatum', 'Bezahlt am', 'Händler', 'Rechnungsnummer', 'Wofür', 'Zeile Anlage EÜR', 'Betrag in Euro', 'Anteil Studio in %', 'Notiz', 'Datei'], aus.map(b => { const k = kat(b.kat), an = FCC.istAnlage(b); return [b.nr, fmt(b.datum), b.bezahlt ? fmt(b.bezahlt) : 'offen', b.haendler, b.rnr, k.l, k.z ? FCC.eurZeile(an ? 34 : k.z, jahr) : 'zählt nicht', komma(b.betrag), b.anteil, b.notiz, b.datei ? b.datei.name || '' : 'ohne Beleg']; }));
    out.push({ pfad: O + name + '.pdf', daten: await u8(pdf) }, { pfad: O + `Einnahmen-${jahr}.csv`, daten: enc.encode(cE) }, { pfad: O + `Ausgaben-${jahr}.csv`, daten: enc.encode(cA) });
    const dat = aus.filter(b => b.datei).map(b => ({ b, o: 'Nachweise-Ausgaben/' })).concat(ein.filter(e => e.b && e.b.datei).map(e => ({ b: e.b, o: 'Nachweise-Einnahmen/' }))); const re = [...new Set(ein.filter(e => e.re).map(e => e.nr))]; const ges = dat.length + re.length || 1; let n = 0;
    // Geräte aus früheren Jahren, die noch abgeschrieben werden, gehören als Nachweis dazu
    R.anlagen.filter(a => a.afa && a.b.datum.slice(0, 4) < jahr && a.b.datei && !dat.some(x => x.b.id === a.b.id)).forEach(a => dat.push({ b: a.b, o: 'Nachweise-Ausgaben/' }));
    for (const { b, o } of dat) { melde(`Nachweis ${++n} von ${ges} …`, 10 + n / ges * 80); try { out.push({ pfad: O + o + (b.datei.name || b.nr + (b.datei.end || '')), daten: await u8(await Store.belegDatei(b.datei.fileId)) }); } catch (e) { fehlt.push(b.nr); } }
    for (const nr of re) { melde(`Nachweis ${++n} von ${ges} …`, 10 + n / ges * 80); try { const p = await FCC.einnahmeBeleg(nr); if (!p) throw 0; out.push({ pfad: O + 'Nachweise-Einnahmen/' + nr + '.pdf', daten: await u8(p) }); } catch (e) { fehlt.push(nr); } }
    melde('Ich packe alles zusammen …', 95); const zip = FCC.zip(out);
    if (!demo()) { try { await Store.belegAblegen(`${name}_Stand-${heute()}.pdf`, pdf, 'Jahresabschluss ' + jahr); await Store.belegAblegen(`Einnahmen-${jahr}_Stand-${heute()}.csv`, new Blob([cE], { type: 'text/csv' }), 'Jahresabschluss ' + jahr); await Store.belegAblegen(`Ausgaben-${jahr}_Stand-${heute()}.csv`, new Blob([cA], { type: 'text/csv' }), 'Jahresabschluss ' + jahr); } catch (e) { toast('Das Paket ist fertig, liegt aber noch nicht in Drive: ' + e.message, true); } }
    await aendern(() => { D.abschluss[jahr] = { datum: heute(), ein: R.ein, aus: R.aus, gewinn: R.gewinn }; });
    return { pdf, zip, name, zipName: `Jahresabschluss-${jahr}.zip`, fehlt, anzahl: out.length - 3 };
  }
  const jahre = () => [...new Set([heute().slice(0, 4)].concat(einnahmen().map(e => e.datum.slice(0, 4)), D.liste.map(jahrVon)).filter(j => /^\d{4}$/.test(j)))].sort().reverse();
  function abschluss(jahr) {
    jahr = String(jahr || st.jahr); if (!/^\d{4}$/.test(jahr)) jahr = heute().slice(0, 4); let fertig = null;
    const s = sheet('Jahresabschluss', 'Einnahmen minus Ausgaben', '<div id="jaInhalt"></div>', '<button class="btn" id="jaLos">Jahresabschluss erstellen</button>');
    function zeichnen() {
      const R = rechnen(jahr), A = D.abschluss[jahr], pr = offenPruefen().length, hin = hinweise(jahr); const laeuft = jahr === heute().slice(0, 4);
      const block = (t, l) => l.length ? `<h3 style="margin-top:18px">${t}</h3>${l.map(z => `<details class="ja-z"><summary><span>${esc(z.el)}<small>Zeile ${z.z}</small></span><b>${esc(eur(z.betrag))}</b></summary><ul class="docs">${z.posten.map(p => `<li><button type="button" class="re-link" ${p.re ? `data-re="${esc(p.re)}"` : `data-be="${esc(p.id)}"`}>${esc(p.titel)}</button><span class="cmeta">${fmt(p.datum)} · ${esc(eur(p.betrag))}</span></li>`).join('')}</ul></details>`).join('')}` : '';
      s.$('#jaInhalt').innerHTML = `<div class="wrap sec"><div class="chips" style="margin-top:0">${jahre().map(j => `<button type="button" class="chip ${j === jahr ? 'on' : ''}" data-j="${j}">${j}</button>`).join('')}</div>
          <div class="ja-summe"><span>${R.gewinn < 0 ? 'Verlust' : 'Gewinn'} ${jahr}${laeuft ? ' bis heute' : ''}</span><b class="${R.gewinn < 0 ? 'minus' : ''}">${esc(eur(R.gewinn))}</b><em>${esc(eur(R.ein))} eingenommen · ${esc(eur(R.aus))} ausgegeben</em></div>
          ${fertig ? `<div class="banner ja-fertig"><span><b>Fertig.</b> ${fertig.anzahl} Nachweise, die Einnahmenüberschussrechnung als PDF und zwei Tabellen.${fertig.fehlt.length ? ` Ohne Datei: ${esc(fertig.fehlt.slice(0, 5).join(', '))}${fertig.fehlt.length > 5 ? ' …' : ''}` : ''}</span><span class="row" style="gap:8px"><button class="btn small" id="jaZip">Alles speichern</button><button class="btn ghost small" id="jaPdf">Nur PDF</button></span></div>`
            : A ? `<p class="cmeta" style="margin:12px 0 0">${Math.abs(A.gewinn - R.gewinn) < 0.005 ? `Zuletzt erstellt am ${fmt(A.datum)}. Seitdem unverändert.` : `<b>Seit dem ${fmt(A.datum)} hat sich etwas geändert</b> (damals ${esc(eur(A.gewinn))}). Bitte neu erstellen.`}</p>` : ''}</div>
        ${pr || hin.length ? `<div class="wrap sec"><h3>Vorher noch</h3><ul class="todo">${pr ? `<li><span class="sev due" aria-hidden="true"></span><button class="who" data-pr="1"><b>${pr} ${pr === 1 ? 'Beleg' : 'Belege'} prüfen</b><span class="cmeta">Zählen erst nach deinem Okay.</span></button><button class="btn small" data-pr="1">Prüfen</button></li>` : ''}${hinweisZeilen(hin)}</ul></div>` : `<div class="wrap sec"><p class="ja-gut">Alles vollständig, soweit ich es sehen kann.</p></div>`}
        <div class="wrap sec">${block('Einnahmen', R.zeilen.filter(z => z.ein)) || '<p class="cmeta">Noch keine Einnahmen.</p>'}${block('Ausgaben', R.zeilen.filter(z => !z.ein)) || '<p class="cmeta">Noch keine Ausgaben.</p>'}
          <div class="banner"><span><b>Bereit für ELSTER?</b> Jeder Betrag zum Kopieren, in der Reihenfolge vom Formular. Abgabe bis ${fmt(frist(jahr))}.</span><button type="button" class="btn small" id="jaElster">In ELSTER übertragen</button></div></div>`;
      s.$$('[data-j]').forEach(b => b.onclick = () => { jahr = b.dataset.j; fertig = null; los.textContent = 'Jahresabschluss erstellen'; zeichnen(); });
      s.$$('[data-be]').forEach(b => b.onclick = () => pruefen(b.dataset.be)); s.$$('[data-re]').forEach(b => b.onclick = () => FCC.rechnungOeffnen && FCC.rechnungOeffnen(b.dataset.re));
      s.$$('[data-pr]').forEach(b => b.onclick = () => pruefen(offenPruefen()[0].id)); hinweisBinden(s.rt, hin, zeichnen, s.zu);
      s.$('#jaElster').onclick = () => elster(jahr);
      const z = s.$('#jaZip'); if (z) { z.onclick = () => speichernAls(fertig.zip, fertig.zipName); s.$('#jaPdf').onclick = () => speichernAls(fertig.pdf, fertig.name + '.pdf'); }
    }
    const los = s.$('#jaLos'); los.onclick = async () => {
      los.disabled = true; try { fertig = await paket(jahr, t => { los.textContent = t; }); zeichnen(); s.$('.sheet').scrollTo({ top: 0, behavior: 'smooth' }); los.textContent = 'Neu erstellen'; } catch (e) { toast('Das hat nicht geklappt: ' + (e.message || e), true); los.textContent = 'Jahresabschluss erstellen'; } los.disabled = false; };
    zeichnen();
  }
  // ---------- In ELSTER übertragen ----------
  // Mein ELSTER hat für die Anlage EÜR keinen Datei-Import. Deshalb: jeder Wert einzeln zum Kopieren, mit Häkchen.
  // Gemerkt wird der kopierte Wert. Ändert sich der Betrag später, ist das Häkchen wieder weg.
  const kopieren = async t => { try { await navigator.clipboard.writeText(t); } catch (e) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); if (!ok) throw new Error('Kopieren geht hier nicht. Bitte abtippen.'); } };
  function elsterSchritte(jahr) {
    const R = rechnen(jahr), G = []; const w = (k, z, l, v, o) => Object.assign({ k, z: z ? 'Zeile ' + z : '', l, v: typeof v === 'number' ? komma(v) : v, zahl: typeof v === 'number' }, o);
    const stnr = FCC.steuernummer ? FCC.steuernummer() : '';
    G.push({ t: 'Oben im Formular', l: [stnr ? w('stnr', '', 'Steuernummer', stnr, { h: 'Nimm die vom Betrieb.' }) : null, w('art', '', 'Art des Betriebs', 'Kosmetikstudio'), w('recht', '', 'Rechtsform', 'Einzelunternehmen', { wahl: 1 }), w('eink', 8, 'Einkunftsart', 'Gewerbebetrieb', { wahl: 1 }), w('inh', 9, 'Betriebsinhaber', 'Du selbst', { wahl: 1, h: 'Gebt ihr die Steuer gemeinsam ab, wähl die Person, als die du dort eingetragen bist.' }), w('grund', 11, 'Grundstücke entnommen oder verkauft?', 'Nein', { wahl: 1, h: 'Nur wenn das stimmt. Gemeint sind Gebäude und Grundstücke.' })].filter(Boolean) });
    const zeile = z => { if (z.z === FCC.eurZeile(64, jahr)) { const voll = rund(z.posten.reduce((a, p) => a + (finde(p.id) ? finde(p.id).betrag * (finde(p.id).anteil || 100) / 100 : 0), 0)); return [w('z64n', z.z, 'Bewirtung, Feld „nicht abziehbar“', rund(voll - z.betrag)), w('z64', z.z, 'Bewirtung, Feld „abziehbar“', z.betrag)]; } return [w('z' + z.z + z.el.slice(0, 6), z.z, z.el, z.betrag, z.z === FCC.eurZeile(34, jahr) ? { h: 'Steht nach dem Ausfüllen der Anlage AVEÜR oft schon da.' } : z.z === FCC.eurZeile(63, jahr) ? { h: 'In das Feld „abziehbar“.' } : {})]; };
    const geraete = R.anlagen.map(a => ({ b: a.b, w: FCC.anlageWerte(a.b, jahr) })).filter(x => x.w.anfang || x.w.zugang);
    if (geraete.length) { [...new Set(geraete.map(x => x.w.gruppe))].forEach(g => { const l = geraete.filter(x => x.w.gruppe === g), su = k => rund(l.reduce((a, x) => a + x.w[k], 0)); G.push({ t: 'Anlage AVEÜR: ' + g, u: l.map(x => x.b.haendler).join(', '), l: [w('av1' + g, '', 'Anschaffungskosten', su('ak')), su('anfang') ? w('av2' + g, '', 'Buchwert zu Beginn', su('anfang')) : null, su('zugang') ? w('av3' + g, '', 'Zugänge', su('zugang')) : null, w('av4' + g, '', 'AfA (Abschreibung)', su('afa')), w('av5' + g, '', 'Buchwert am Ende', su('ende'))].filter(Boolean) }); }); }
    G.push({ t: 'Einnahmen', l: R.zeilen.filter(z => z.ein).flatMap(zeile) }, { t: 'Ausgaben', l: R.zeilen.filter(z => !z.ein).flatMap(zeile) });
    return { R, G: G.filter(g => g.l.length) };
  }
  FCC.elsterSchritte = elsterSchritte; // für Tests
  function elster(jahr) {
    const s = sheet('In ELSTER übertragen', 'Anlage EÜR ' + jahr, '<div id="elInhalt"></div>', '<button class="btn ghost" id="elZurueck">Zurück</button><a class="btn" id="elAuf" href="https://www.elster.de" target="_blank" rel="noopener noreferrer">ELSTER öffnen</a>');
    s.$('#elZurueck').onclick = () => abschluss(jahr);
    function zeichnen() {
      const { R, G } = elsterSchritte(jahr), M = D.elster[jahr] || {}; const alle = G.flatMap(g => g.l), da = x => M[x.k] === x.v, n = alle.filter(da).length; const pr = offenPruefen().length;
      const fertig = n === alle.length;
      s.$('#elInhalt').innerHTML = `<div class="wrap sec"><div class="row between"><b>${n} von ${alle.length} erledigt</b>${n ? '<button type="button" class="re-link" id="elNeu">Von vorn</button>' : ''}</div><div class="be-spur"><i style="width:${Math.round(n / alle.length * 100)}%"></i></div>
          <p class="cmeta" style="margin:10px 0 0">In ELSTER: Formulare, Einkommensteuer, <b>Einnahmenüberschussrechnung (Anlage EÜR) ${jahr}</b>. Dann hier kopieren, dort einfügen.</p>
          ${jahr >= heute().slice(0, 4) ? `<div class="banner"><span><b>${jahr} läuft noch.</b> Zum Üben gut, abgeben erst nach dem 31. Dezember.</span></div>` : ''}${pr ? `<div class="banner"><span><b>${pr} ${pr === 1 ? 'Beleg ist' : 'Belege sind'} noch nicht geprüft</b> und ${pr === 1 ? 'fehlt' : 'fehlen'} hier.</span></div>` : ''}${+jahr > 2026 ? '<div class="banner"><span>Die Zeilennummern stammen aus dem Vordruck 2026. Geh im Zweifel nach der Bezeichnung.</span></div>' : ''}</div>
        ${G.map(g => `<div class="wrap sec"><h3>${esc(g.t)}</h3>${g.u ? `<p class="cmeta" style="margin:0">${esc(g.u)}</p>` : ''}<ul class="el-liste">${g.l.map(x => `<li class="${da(x) ? 'el-da' : ''}"><button type="button" class="el-hak" data-hak="${esc(x.k)}" aria-pressed="${da(x)}" aria-label="${esc(x.l)} erledigt">${da(x) ? '✓' : ''}</button><span class="el-t"><small>${esc(x.z)}</small>${esc(x.l)}${x.h ? `<small>${esc(x.h)}</small>` : ''}</span><b>${esc(x.v)}</b>${x.wahl ? '<span class="el-wahl">auswählen</span>' : `<button type="button" class="btn ghost small" data-kop="${esc(x.k)}">Kopieren</button>`}</li>`).join('')}</ul></div>`).join('')}
        <div class="wrap sec"><h3>Zum Schluss vergleichen</h3><p style="margin:0 0 6px">ELSTER rechnet selbst zusammen. Dort muss dasselbe stehen:</p><ul class="el-liste"><li><span class="el-t">Summe der Einnahmen</span><b>${esc(eur(R.ein))}</b></li><li><span class="el-t">Summe der Ausgaben</span><b>${esc(eur(R.aus))}</b></li><li><span class="el-t"><b>${R.gewinn < 0 ? 'Verlust' : 'Gewinn'}</b></span><b>${esc(eur(R.gewinn))}</b></li></ul>
          <p class="cmeta" style="margin:10px 0 0">Weicht es ab, fehlt eine Zeile oder ein Komma sitzt falsch. Dann noch nicht absenden.</p></div>
        <div class="wrap sec"><h3>Danach noch</h3><ul class="el-liste"><li><span class="el-t">Entnahmen und Einlagen<small>Am Ende des Formulars. Geld, das du privat vom Geschäftskonto genommen oder eingezahlt hast. Das steht auf deinen Kontoauszügen, die Kartei kennt es nicht.</small></span></li><li><span class="el-t">Anlage G der Einkommensteuer<small>Dort trägst du den ${R.gewinn < 0 ? 'Verlust' : 'Gewinn'} noch einmal ein, als Einzelunternehmerin.</small></span><b>${esc(komma(R.gewinn))}</b><button type="button" class="btn ghost small" data-roh="${esc(komma(R.gewinn))}">Kopieren</button></li></ul>${fertig ? '<p class="ja-gut" style="margin-top:12px">Alles übertragen. Vergleichen, prüfen, absenden.</p>' : ''}</div>`;
      const merken = (k, v) => aendern(() => { const m = D.elster[jahr] = D.elster[jahr] || {}; if (v == null) delete m[k]; else m[k] = v; }); const such = k => alle.find(x => x.k === k);
      const neu = () => { const b = s.$('.sheet'), y = b ? b.scrollTop : 0; zeichnen(); if (b) b.scrollTop = y; };
      s.$$('[data-kop]').forEach(b => b.onclick = async () => { const x = such(b.dataset.kop); try { await kopieren(x.v); toast(x.v + ' kopiert'); await merken(x.k, x.v); neu(); } catch (e) { toast(e.message, true); } });
      s.$$('[data-roh]').forEach(b => b.onclick = async () => { try { await kopieren(b.dataset.roh); toast(b.dataset.roh + ' kopiert'); } catch (e) { toast(e.message, true); } });
      s.$$('[data-hak]').forEach(b => b.onclick = async () => { const x = such(b.dataset.hak); try { await merken(x.k, da(x) ? null : x.v); neu(); } catch (e) { toast(e.message, true); } });
      const nn = s.$('#elNeu'); if (nn) zweiTipps(nn, 'Alle Häkchen weg?', async () => { await aendern(() => { delete D.elster[jahr]; }); neu(); });
    }
    zeichnen();
  }
  FCC.jahresabschluss = async j => { await FCC.belegeLaden(); abschluss(j); };
  const hinweisZeilen = hin => hin.map((x, i) => `<li><span class="sev ${x.sev}" aria-hidden="true"></span><button class="who" data-hin="${i}"><b>${esc(x.titel)}</b><span class="cmeta">${esc(x.txt)}</span></button><button class="btn ghost small" data-hin="${i}">${esc(x.knopf)}</button>${x.ohneWeg ? '' : `<button class="re-link" data-hok="${i}">Passt so</button>`}</li>`).join('');
  function hinweisBinden(el, hin, neu, zu) {
    el.querySelectorAll('[data-hin]').forEach(b => b.onclick = () => { if (zu) zu(); hin[+b.dataset.hin].open(); });
    el.querySelectorAll('[data-hok]').forEach(b => b.onclick = async () => { try { await aendern(() => { D.ok[hin[+b.dataset.hok].k] = heute(); }); neu(); } catch (e) { toast(e.message, true); } });
  }

  // ---------- Hauptansicht ----------
  const st = { jahr: heute().slice(0, 4), filter: 'aus', such: '', sort: 'd', dir: -1, wahl: new Set() };
  // Aus der Akte oder Übersicht: Datei ist ein Beleg fürs Studio
  FCC.belegAufnehmen = dateien => { FCC.show('belege'); return aufnehmen(dateien); };
  // Mehrere Belege auf einmal: „Wofür“ oder Zahltag. Jede Änderung steht danach im Verlauf des Belegs.
  const massenGrund = b => !b ? 'Nicht mehr da' : istEin(b) ? 'Ist eine Einnahme, bitte einzeln ändern' : b.weg ? 'Ist aussortiert' : D.abschluss[jahrVon(b) || b.datum.slice(0, 4)] ? 'Das Jahr ist schon abgeschlossen, bitte einzeln ändern' : '';
  function mehrere() {
    const l = [...st.wahl].map(finde).filter(Boolean); const einzeln = ['ger', 'bewirt', 'fahrt'];
    FCC.listen.fenster({ titel: 'Belege ändern', zeilen: l.map(b => ({ id: b.id, name: `${b.haendler} · ${eur(b.betrag)}`, zusatz: `${fmt(b.datum)} · ${(kat(b.kat) || {}).l || ''}` })),
      aktionen: [{ id: 'kat', l: 'Wofür', art: 'wahl', opt: FCC.BELEG_KAT.filter(k => !einzeln.includes(k.id)).map(k => [k.id, k.l]), hinweis: 'Geräte, Bewirtung und Fahrten brauchen eigene Angaben. Die änderst du einzeln.', passt: z => { const b = finde(z.id); return massenGrund(b) || (einzeln.includes(b.kat) ? 'Bitte einzeln ändern' : ''); } },
        { id: 'bezahlt', l: 'Bezahlt am', art: 'datum', vor: heute(), max: heute(), hinweis: 'Gilt nur für Belege, die noch zu zahlen sind.', passt: z => { const b = finde(z.id); return massenGrund(b) || (b.bezahlt ? 'Schon bezahlt am ' + fmt(b.bezahlt) : ''); } }],
      async tun(was, w, z) { await FCC.belegeLaden(true); const b = finde(z.id); const g = massenGrund(b); if (g) throw new Error(g); if (was === 'bezahlt' && b.bezahlt) throw new Error('Schon bezahlt.'); await speichern({ ...JSON.parse(JSON.stringify(b)), [was]: w }); },
      fertig(ok) { ok.forEach(id => st.wahl.delete(id)); render(); } });
  }
  const waehlen = () => { const i = document.getElementById('beDatei'); if (i) i.click(); else { FCC.show('belege'); setTimeout(() => { const j = document.getElementById('beDatei'); if (j) j.scrollIntoView({ block: 'center' }); }, 60); } };
  const zeigen = q => { render().then(() => { const x = document.querySelector('#mod-belege ' + q); if (x) x.scrollIntoView({ behavior: 'smooth', block: 'start' }); }); };
  const IC = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  async function render() {
    const el = document.getElementById('mod-belege'); if (!el) return;
    if (!D) { el.innerHTML = '<div class="panel empty">Belege werden geladen …</div>'; try { await Promise.all([FCC.belegeLaden(), FCC.rechnungenLaden ? FCC.rechnungenLaden() : null]); } catch (e) { el.innerHTML = `<div class="panel empty">Belege konnten nicht geladen werden: ${esc(e.message)}</div>`; return; } }
    const j = st.jahr, J = j === 'alle' ? heute().slice(0, 4) : j, R = rechnen(J), pr = offenPruefen(), sich = pr.filter(einTippOk), hin = hinweise(J); const q = FCC.belegNorm(st.such);
    let l = D.liste.filter(b => b.nr && (st.filter === 'weg' ? b.weg : !b.weg) && (j === 'alle' || jahrVon(b) === j || (!b.bezahlt && b.datum.slice(0, 4) === j)));
    l = l.filter(b => st.filter === 'aus' ? !istEin(b) : st.filter === 'ein' ? istEin(b) : st.filter === 'offen' ? !istEin(b) && !b.bezahlt : st.filter === 'weg' ? true : b.kat === st.filter);
    if (q) l = l.filter(b => q.split(' ').every(w => FCC.belegNorm([b.nr, b.haendler, b.rnr, b.notiz, (kat(b.kat) || {}).l, komma(b.betrag), fmt(b.datum)].join(' ')).includes(w)));
    const key = { nr: b => b.nr, d: b => b.datum + b.nr, h: b => b.haendler.toLowerCase(), k: b => (kat(b.kat) || {}).l || '', b: b => b.betrag }; l.sort((a, b) => { const x = key[st.sort](a), y = key[st.sort](b); return (x < y ? -1 : x > y ? 1 : 0) * st.dir; });
    [...st.wahl].forEach(id => { if (!finde(id)) st.wahl.delete(id); }); const wIds = l.filter(b => !istEin(b) && !b.weg).map(b => b.id);
    const th = (k, t, c) => `<th class="${c || ''}"><button type="button" data-sort="${k}">${t}${st.sort === k ? (st.dir > 0 ? ' ↑' : ' ↓') : ''}</button></th>`; const benutzt = [...new Set(fertige().filter(b => !istEin(b)).map(b => b.kat))].map(kat).filter(Boolean).sort((a, b) => a.l.localeCompare(b.l, 'de'));
    const FI = [['aus', 'Alle Ausgaben'], ['offen', 'Noch zu zahlen'], ['ein', 'Nachgetragene Einnahmen']].concat(benutzt.map(k => [k.id, k.l]), D.liste.some(b => b.weg) ? [['weg', 'Aussortiert']] : []); if (!FI.some(f => f[0] === st.filter)) FI.push([st.filter, (kat(st.filter) || { l: st.filter }).l]);
    el.innerHTML = `
      <div class="hello"><div class="row" style="gap:8px"><h1>Belege</h1><button class="qhelp" data-hilfe="belege" aria-label="Hilfe zu Belegen" title="Hilfe">?</button></div></div>
      <input type="file" id="beFoto" accept="image/*" capture="environment" hidden><input type="file" id="beDatei" accept="image/*,application/pdf,.pdf,.xml,text/xml,application/xml" multiple hidden>
      <div class="re-aktionen re-zwei" id="beAkt">
        <button class="re-gross" id="beF1"><span>${IC('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>')}</span><b>Beleg fotografieren</b></button>
        <button class="re-gross ghost" id="beF2"><span>${IC('<path d="M12 16V5M7.5 9 12 4.5 16.5 9"/><path d="M4 15v4h16v-4"/>')}</span><b>Dateien hochladen</b></button>
      </div>${FCC.falt({ k: 'be-mehr', t: 'Fahrt, ohne Beleg, Jahresabschluss' }, `<div class="re-neben">
        <button class="re-gross ghost" id="beF3"><span>${IC('<path d="M4 16v-3l2-5h12l2 5v3zM4 13h16"/><circle cx="7.5" cy="16.5" r="1.8"/><circle cx="16.5" cy="16.5" r="1.8"/>')}</span><b>Fahrt oder ohne Beleg</b></button>
        <button class="re-gross ghost" id="beF4"><span>${IC('<path d="M5 20V10M12 20V4M19 20v-7"/><path d="M3 20h18"/>')}</span><b>Jahresabschluss</b></button></div>`)}
      ${lauf.aktiv ? `<div class="panel card be-lauf" role="status"><b id="beLauf">Beleg ${lauf.n} von ${lauf.von} wird gelesen …</b><div class="be-spur"><i id="beBalken"></i></div><span class="cmeta">Bitte die Kartei offen lassen.</span></div>` : ''}
      ${pr.length ? `<div class="panel card be-neu"><div class="row between"><h2>Bitte prüfen</h2><span class="row" style="gap:8px">${sich.length > 1 ? `<button class="btn ghost small" id="beAlle">${sich.length} sichere übernehmen</button>` : ''}<button class="btn small" id="beReihe">${pr.length === 1 ? 'Prüfen' : 'Alle ' + pr.length + ' prüfen'}</button></span></div>
        <ul class="todo">${pr.slice(0, 8).map(b => `<li><span class="sev ${einTippOk(b) ? 'info' : 'warn'}" aria-hidden="true"></span><button class="who" data-be="${esc(b.id)}"><b>${esc(b.haendler || 'Nicht erkannt')}</b><span class="cmeta">${fmt(b.datum)} · ${esc((kat(b.kat) || { l: 'Wofür?' }).l)}${einTippOk(b) ? '' : ' · bitte ansehen'}</span></button><b class="be-betrag">${b.betrag ? esc(eur(b.betrag)) : '?'}</b></li>`).join('')}</ul>${pr.length > 8 ? `<p class="cmeta">und ${pr.length - 8} weitere</p>` : ''}</div>` : ''}
      <div class="kpis"><button type="button" class="panel kpi tap" data-ja="1"><b>${esc(eurKurz(R.ein))}</b><span>eingenommen ${J}</span></button><button type="button" class="panel kpi tap" data-kf="aus"><b>${esc(eurKurz(R.aus))}</b><span>ausgegeben ${J}</span></button><button type="button" class="panel kpi tap" data-ja="1"><b>${esc(eurKurz(R.gewinn))}</b><span>${R.gewinn < 0 ? 'Verlust' : 'Gewinn'} ${J}</span></button></div>
      ${hin.length ? FCC.falt({ k: 'be-fehlt', t: 'Fehlt noch etwas?', u: `${hin.length} ${hin.length === 1 ? 'Hinweis' : 'Hinweise'}`, karte: 1, auf: hin.some(x => x.sev === 'bad') }, `<ul class="todo">${hinweisZeilen(hin)}</ul>`) : ''}
      <div class="panel card" id="beTab"><div class="row between"><select id="beFi" class="re-select" aria-label="Anzeigen">${FI.map(([k, t]) => `<option value="${esc(k)}" ${st.filter === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select id="beJa" class="re-select" aria-label="Jahr">${jahre().concat('alle').map(x => `<option value="${x}" ${j === x ? 'selected' : ''}>${x === 'alle' ? 'Alle Jahre' : x}</option>`).join('')}</select></div>
        <input class="search" id="beSuch" type="search" placeholder="Händler, Betrag, Nummer oder Notiz" aria-label="Belege durchsuchen" value="${esc(st.such)}" style="margin-top:12px">
        ${l.length ? `<table class="ktab be-liste mit-x"><thead><tr>${FCC.listen.kopf(wIds, st.wahl)}${th('nr', 'Nr.')}${th('d', 'Datum')}${th('h', 'Händler')}${th('k', 'Wofür')}${th('b', 'Betrag', 're-r')}</tr></thead><tbody>${l.map(b => `<tr data-be="${esc(b.id)}" tabindex="0">${FCC.listen.zelle(wIds.includes(b.id) ? b.id : '', st.wahl, b.haendler)}<td>${esc(b.nr)}</td><td>${fmt(b.datum)}</td><td><b>${esc(b.haendler)}</b><span class="be-klein">${fmt(b.datum)} · ${esc((kat(b.kat) || {}).l)}</span></td><td>${esc((kat(b.kat) || {}).l)}${b.anteil && b.anteil !== 100 ? ' · ' + b.anteil + ' %' : ''}</td><td class="re-r">${esc(eur(b.betrag))}${b.bezahlt || b.kat === 'privat' ? '' : `<br><button type="button" class="pill warn be-zahl" data-zahl="${esc(b.id)}">bezahlt?</button>`}</td></tr>`).join('')}</tbody></table><p class="be-sum"><span>${l.length} ${l.length === 1 ? 'Beleg' : 'Belege'}</span><b>${esc(eur(l.reduce((a, b) => a + b.betrag, 0)))}</b></p>`
          : `<p class="empty">${st.such ? 'Nichts gefunden.' : st.filter === 'aus' ? 'Noch keine Ausgaben. Fang mit einem Foto an.' : 'Hier ist nichts.'}</p>`}${FCC.listen.leiste(st.wahl, wIds, st.wahl.size ? eur([...st.wahl].reduce((a, id) => a + ((finde(id) || {}).betrag || 0), 0)) : '')}</div>`;
    FCC.listen.binden(el.querySelector('#beTab'), st.wahl, wIds, render, mehrere);
    if (lauf.aktiv) fortschritt();
    const $ = x => el.querySelector(x), $$ = x => el.querySelectorAll(x); const fo = $('#beFoto'), da = $('#beDatei');
    $('#beF1').onclick = () => fo.click(); $('#beF2').onclick = () => da.click(); $('#beF3').onclick = ohneBeleg; $('#beF4').onclick = () => abschluss(J);
    [fo, da].forEach(i => i.onchange = () => { const f = [...i.files]; i.value = ''; aufnehmen(f); });
    const re = $('#beReihe'); if (re) re.onclick = () => pruefen(pr[0].id);
    const al = $('#beAlle'); if (al) al.onclick = async () => { al.disabled = true; let n = 0; try { for (const b of sich) { al.textContent = `${++n} von ${sich.length} …`; await speichern(JSON.parse(JSON.stringify(b))); } toast(n + ' Belege übernommen'); } catch (e) { toast(e.message, true); } render(); };
    $$('[data-be]').forEach(b => { b.onclick = () => pruefen(b.dataset.be); b.onkeydown = e => { if (e.key === 'Enter' && e.target === b) pruefen(b.dataset.be); }; });
    $$('[data-zahl]').forEach(b => b.onclick = async e => { e.stopPropagation(); b.disabled = true; try { await aendern(() => { const x = finde(b.dataset.zahl); x.bezahlt = heute(); x.log.push({ zeit: jetzt(), was: 'bezahlt am ' + fmt(heute()) }); }); toast('Heute bezahlt. Anderer Tag? Beleg antippen.'); render(); } catch (x) { toast(x.message, true); b.disabled = false; } });
    $$('[data-ja]').forEach(b => b.onclick = () => abschluss(J)); $$('[data-kf]').forEach(b => b.onclick = () => { st.filter = 'aus'; zeigen('#beTab'); });
    $$('[data-sort]').forEach(b => b.onclick = () => { const k = b.dataset.sort; if (st.sort === k) st.dir *= -1; else { st.sort = k; st.dir = k === 'h' || k === 'k' ? 1 : -1; } render(); });
    $('#beFi').onchange = e => { st.filter = e.target.value; render(); }; $('#beJa').onchange = e => { st.jahr = e.target.value; render(); }; hinweisBinden(el, hin, render);
    const su = $('#beSuch'); su.oninput = () => { st.such = su.value; const p = su.selectionStart; render().then(() => { const n = document.getElementById('beSuch'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }); };
    el.ondragover = e => { e.preventDefault(); el.classList.add('be-zieh'); }; el.ondragleave = e => { if (!el.contains(e.relatedTarget)) el.classList.remove('be-zieh'); }; el.ondrop = e => { e.preventDefault(); el.classList.remove('be-zieh'); if (e.dataTransfer.files.length) aufnehmen([...e.dataTransfer.files]); };
  }

  // ---------- Globale Suche ----------
  FCC.searchProviders = FCC.searchProviders || [];
  FCC.searchProviders.push(q => { if (!D) return []; const w = FCC.belegNorm(q).split(' ').filter(Boolean); if (!w.length) return []; return D.liste.filter(b => { const h = FCC.belegNorm([b.nr, b.haendler, b.rnr, b.notiz, komma(b.betrag)].join(' ')); return w.every(x => h.includes(x)); }).slice(0, 3).map(b => ({ titel: `${b.haendler || 'Beleg'} · ${eur(b.betrag)}`, text: `${istEin(b) ? 'Einnahme' : 'Beleg'} ${b.nr || 'ungeprüft'} · ${fmt(b.datum)}`, words: w, open: () => { FCC.show('belege'); pruefen(b.id); } })); });

  // ---------- Beispielmodus ----------
  async function demoFuellen() {
    const y = heute().slice(0, 4), m = n => { const d = new Date(); d.setDate(15); d.setMonth(d.getMonth() - n); return iso(d); }; let i = 0; const mk = (haendler, datum, betrag, k, o) => Object.assign({ id: uid() + i++, nr: `B-${datum.slice(0, 4)}-${String(++mk.n[datum.slice(0, 4)] || (mk.n[datum.slice(0, 4)] = 1)).padStart(3, '0')}`, typ: 'aus', haendler, datum, bezahlt: datum, betrag, kat: k, anteil: 100, rnr: '', notiz: '', faellig: '', log: [{ zeit: datum + 'T10:00', was: 'geprüft und gebucht' }] }, o); mk.n = {};
    D.liste = [mk('Beispiel PMU-Gerät GmbH', m(4), 1428, 'ger', { satz: 19, steuer: 228, nd: 7 }), mk('Google Workspace', m(3), 16.1, 'edv', { rc: true, ausland: true }), mk('Google Workspace', m(2), 16.1, 'edv', { rc: true, ausland: true }), mk('Beispiel Pigmente', m(2), 189.9, 'ware'), mk('Telekom', m(1), 39.95, 'tel', { anteil: 50 }), mk('Beispiel Druckerei', m(1), 84, 'werb', { bezahlt: '', faellig: m(0) }), mk('Kurs Powder Brows Mannheim', m(1), 12.6, 'fahrt', { km: 42 })];
    D.demo = 1; await Store.adminSchreiben(DATEI, D);
  }

  // ---------- Gestaltung ----------
  const css = document.createElement('style');
  css.textContent = `
    .re-kachel small{font-size:12.5px;color:var(--muted);line-height:1.3}.re-kachel.be-an{background:var(--rose-soft);border-color:var(--rose);box-shadow:inset 0 0 0 1px var(--rose)}.re-kachel.be-an b{color:var(--rose-ink)}.be-mehr{border-style:dashed}
    @media(max-width:430px){.re-kacheln{grid-template-columns:1fr 1fr}}.be-gross{grid-template-columns:1fr!important}.be-gross .re-kachel{padding:16px}.be-gross .re-kachel b{font-size:17px}
    .be-beleg{text-align:center}.be-bild{border:1px solid var(--line);background:var(--bg);border-radius:12px;padding:0;overflow:hidden;width:100%;min-height:90px;max-height:300px;display:flex;align-items:flex-start;justify-content:center;cursor:zoom-in}.be-bild img{width:100%;max-width:420px;height:auto;display:block}.be-bild .cmeta{margin:auto}
    .be-pruef input{border-color:var(--warn);box-shadow:0 0 0 1px var(--warn)}.be-hin{display:block;font-size:12.5px;color:var(--warn);margin-top:4px;overflow-wrap:anywhere}.be-hin.ok{color:var(--muted)}
    .be-nd{flex-direction:column;align-items:flex-start}.be-an-feld{width:72px;padding:8px 10px;border:1px solid var(--line);border-radius:99px;background:var(--bg);text-align:center}.be-haken{display:flex;gap:10px;align-items:flex-start;margin-top:14px;font-size:14.5px}.be-haken input{width:22px;height:22px;min-height:0;flex-shrink:0;accent-color:var(--rose)}
    #beDet summary{cursor:pointer;color:var(--rose-ink);font-weight:500;min-height:32px}
    #mod-belege .seg,.sheet .seg{display:inline-flex}.be-neu{border-color:var(--rose)}.be-betrag{font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}
    .be-lauf .be-spur{height:8px;border-radius:9px;background:var(--rose-soft);overflow:hidden;margin:10px 0 6px}.be-spur i{display:block;height:100%;width:4%;background:var(--rose);border-radius:9px;transition:width .4s}.be-zieh{outline:2px dashed var(--rose);outline-offset:-6px;border-radius:var(--r)}
    .be-liste{margin-top:10px}.be-liste tbody tr{cursor:pointer}.be-liste tbody tr:hover,.be-liste tbody tr:focus-visible{background:var(--rose-soft)}.be-liste td{font-variant-numeric:tabular-nums;white-space:normal}.be-liste td:nth-child(2),.be-liste td:nth-child(3){white-space:nowrap}.be-klein{display:none;font-size:12.5px;color:var(--muted)}.be-zahl{background:none;cursor:pointer;min-height:30px;margin-top:4px}.be-liste th.re-r button{text-align:right}
    .be-sum{display:flex;justify-content:space-between;margin:12px 10px 0}.be-sum b{font-weight:600;font-variant-numeric:tabular-nums}
    @media(max-width:600px){.be-liste th:nth-child(2),.be-liste td:nth-child(2),.be-liste th:nth-child(3),.be-liste td:nth-child(3),.be-liste th:nth-child(5),.be-liste td:nth-child(5){display:none}.be-klein{display:block}.be-liste td{padding:11px 4px}.be-liste td.re-r{white-space:nowrap}.be-liste th button{padding:10px 4px}.be-sum{margin-inline:4px}}
    .ja-summe{margin-top:16px;background:var(--rose-soft);border-radius:var(--r);padding:18px;text-align:center}.ja-summe span,.ja-summe em{display:block;font-style:normal;color:var(--muted);font-size:14px}.ja-summe b{display:block;font-family:var(--display);font-size:44px;line-height:1.15;font-weight:600;font-variant-numeric:lining-nums tabular-nums}.ja-summe b.minus{color:var(--bad)}
    .sheet .be-spur{height:8px;border-radius:9px;background:var(--rose-soft);overflow:hidden;margin:10px 0 0}.el-liste{list-style:none;margin:8px 0 0;padding:0}.el-liste li{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line);flex-wrap:wrap}.el-t{flex:1 1 130px;min-width:0}.el-t small{display:block;color:var(--muted);font-size:12.5px;line-height:1.35}.el-liste li>b{font-weight:600;font-variant-numeric:tabular-nums}.el-hak{width:30px;height:30px;flex-shrink:0;border:1.5px solid var(--line);border-radius:50%;background:var(--bg);color:#fff;cursor:pointer;padding:0;font-size:16px}.el-da .el-hak{background:var(--ok);border-color:var(--ok)}.el-da .el-t{color:var(--muted)}.el-wahl{font-size:13px;color:var(--muted);margin-left:auto}.el-liste li>.btn{margin-left:auto}.sheet-foot a.btn{text-decoration:none}
    .ja-z{border-top:1px solid var(--line)}.ja-z summary{display:flex;justify-content:space-between;gap:12px;padding:12px 0;cursor:pointer;list-style:none}.ja-z summary::-webkit-details-marker{display:none}.ja-z summary small{display:block;color:var(--muted);font-size:12.5px}.ja-z summary b{font-weight:500;white-space:nowrap;font-variant-numeric:tabular-nums}.ja-z .docs{margin:0 0 10px;padding-left:12px;border-left:2px solid var(--rose-soft)}.ja-gut{margin:0;color:var(--ok);font-weight:500}.ja-fertig{border:1px solid var(--ok)}`;
  document.head.append(css);

  FCC.register && FCC.register({ id: 'belege', titel: 'Belege', el: 'mod-belege', order: 7.5, render, icon: IC('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 9h8M8 12h8M8 15h5"/>') });
})();
