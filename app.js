// Facecolorconcept Kundenkartei – Oberfläche
(function () {
  const C = window.FCC_CONFIG || {};
  let FCC_BOGEN_ZEILEN = null;

  // ---------- Behandlungsbögen ----------
  const EYE = {
    augentyp: { t: 'Augentyp', o: ['normal stehend', 'nach außen stehend', 'tief liegend', 'Schlupflid'], note: 'Tief liegend / Schlupflid: Padwahl und Auftragebreite der Lotion anpassen.' },
    wuchs: { t: 'Wuchsrichtung', o: ['nach unten', 'gerade', 'nach oben'] },
    form: { t: 'Wimpernform (Seitenansicht)', o: ['gerade', 'gerade bis sehr leichte Biegung', 'mit Biegung'] },
    staerke: { t: 'Wimpernstärke', o: ['sehr fein', 'fein', 'normal', 'sehr stark'], note: 'bestimmt die Einwirkzeit der Lotionen' },
    laenge: { t: 'Wimpernlänge', o: ['kurz', 'normal lang', 'sehr lang'], note: 'bestimmt die Pad-Größe' },
    zustand: { t: 'Zustand der Wimpern', o: ['gesund, kräftig', 'trocken / brüchig', 'lückenhaft', 'Verlängerung / Kleberreste'] }
  };
  const yes = d => d.faerben === 'ja';

  const FORMS = {
    'Lash Lift': {
      augen: true,
      sections: [
        { h: 'Behandlungsplan', items: [
          { k: 'padL', l: 'Pad-Größe L' }, { k: 'padR', l: 'Pad-Größe R' },
          { k: 'lotion1', l: 'Lotion 1 Einwirkzeit (min)', num: 1 }, { k: 'lotion2', l: 'Lotion 2 Einwirkzeit (min)', num: 1 },
          { k: 'faerben', l: 'Färben', chips: ['ja', 'nein'], single: true },
          { k: 'farbe', l: 'Farbe', show: yes }, { k: 'farbeZeit', l: 'Einwirkzeit Farbe (min)', num: 1, show: yes },
          { k: 'browLift', l: 'Brow Lift dazu', chips: ['ja', 'nein'], single: true }
        ] },
        { h: 'Ergebnis', result: true, items: [
          { k: 'biegung', l: 'Biegung', chips: ['zu schwach', 'genau richtig', 'zu stark'], solo: ['genau richtig'] },
          { k: 'zufrieden', l: 'Kundin zufrieden', chips: ['ja', 'teils', 'nein'], single: true }
        ] }
      ],
      checks: ['Kontraindikationen geprüft', 'Fragebogen unterschrieben', 'Kontaktlinsen raus', 'Wimpern gereinigt, fettfrei', 'Foto vorher', 'Foto nachher', 'Pflegehinweise erklärt', 'Folgetermin vereinbart'],
      summary: d => [['Pad L / R', `${d.padL || '–'} / ${d.padR || '–'}`], ['Lotion 1 / 2', `${d.lotion1 || '–'} / ${d.lotion2 || '–'} min`], ['Färben', yes(d) ? `${d.farbe || '–'} · ${d.farbeZeit || '–'} min` : 'nein'], ['Biegung', wert(d.biegung) || '–']]
    },
    'PMU': {
      sections: [
        { h: 'Behandlung', items: [
          { k: 'bereich', l: 'Bereich', chips: ['Augenbrauen', 'Lippen', 'Lidstrich oben', 'Lidstrich unten'] },
          { k: 'technik', l: 'Technik', chips: ['Powder Brows', 'Ombré Brows', 'Hairstroke maschinell', 'Lip Blush', 'Aquarell-Lippen', 'Lidstrich', 'Wimpernkranz'] },
          { k: 'termin', l: 'Termin', chips: ['Ersttermin', 'Nachbehandlung', 'Auffrischung', 'Korrektur'] },
          { k: 'haut', l: 'Hautbild', chips: ['normal', 'trocken', 'ölig', 'empfindlich', 'reif'] }
        ] },
        { h: 'Pigmente', items: [
          { k: 'pigment1', l: 'Pigment 1 (Hersteller, Farbe)' }, { k: 'charge1', l: 'Charge Pigment 1' },
          { k: 'pigment2', l: 'Pigment 2 (falls gemischt)' }, { k: 'charge2', l: 'Charge Pigment 2' },
          { k: 'mischung', l: 'Mischverhältnis' }, { k: 'haltbar', l: 'Haltbar bis', date: 1 }
        ] },
        { h: 'Gerät & Arbeitsweise', items: [
          { k: 'geraet', l: 'Gerät' }, { k: 'nadel', l: 'Nadel / Modul' },
          { k: 'stufe', l: 'Hub / Stufe / Geschwindigkeit' }, { k: 'durchgaenge', l: 'Durchgänge', num: 1 },
          { k: 'betaeubung', l: 'Betäubung', chips: ['keine', 'Creme vorher', 'Gel während'], solo: ['keine'] },
          { k: 'betaeubungMittel', l: 'Betäubungsmittel' }
        ] },
        { h: 'Ergebnis', result: true, items: [
          { k: 'reaktion', l: 'Hautreaktion', chips: ['keine', 'leichte Rötung', 'Schwellung', 'starkes Nachbluten'], solo: ['keine'] },
          { k: 'aufnahme', l: 'Pigmentaufnahme', chips: ['gleichmäßig', 'fleckig', 'schwach'] },
          { k: 'zufrieden', l: 'Kundin zufrieden', chips: ['ja', 'teils', 'nein'], single: true }
        ] },
        { h: 'Abgeheilt (nach etwa 4 Wochen)', result: true, hint: 'Erst bei der Nachbehandlung ausfüllen. Das frische Ergebnis täuscht, das abgeheilte zeigt, wie gut das Pigment hält.', items: [
          { k: 'abgeheilt', l: 'Pigment hält', chips: ['gut', 'teils', 'schwach'], single: true },
          { k: 'abgeheiltNotiz', l: 'Was fällt auf?' }
        ] }
      ],
      abgeheilt: true,
      checks: ['Kontraindikationen geprüft', 'Einwilligung unterschrieben', 'Vorzeichnung von Kundin freigegeben', 'Foto vorher', 'Foto nachher', 'Pflegehinweise mitgegeben', 'Nachbehandlung vereinbart'],
      summary: d => [['Technik', wert(d.technik) || '–'], ['Termin', wert(d.termin) || '–'], ['Pigment', [d.pigment1, d.pigment2].filter(Boolean).join(' + ') || '–'], ['Nadel', d.nadel || '–']]
    },
    'Brow Lift': {
      sections: [
        { h: 'Behandlungsplan', items: [
          { k: 'lotion1', l: 'Lotion 1 Einwirkzeit (min)', num: 1 }, { k: 'lotion2', l: 'Lotion 2 Einwirkzeit (min)', num: 1 },
          { k: 'faerben', l: 'Färben', chips: ['ja', 'nein'], single: true },
          { k: 'farbe', l: 'Farbe', show: yes }, { k: 'farbeZeit', l: 'Einwirkzeit Farbe (min)', num: 1, show: yes },
          { k: 'form', l: 'Formen', chips: ['Zupfen', 'Waxing', 'Faden', 'keins'], solo: ['keins'] }
        ] },
        { h: 'Ergebnis', result: true, items: [
          { k: 'ergebnis', l: 'Lifting', chips: ['zu schwach', 'genau richtig', 'zu stark'], solo: ['genau richtig'] },
          { k: 'zufrieden', l: 'Kundin zufrieden', chips: ['ja', 'teils', 'nein'], single: true }
        ] }
      ],
      checks: ['Kontraindikationen geprüft', 'Fragebogen unterschrieben', 'Foto vorher', 'Foto nachher', 'Pflegehinweise erklärt', 'Folgetermin vereinbart'],
      summary: d => [['Lotion 1 / 2', `${d.lotion1 || '–'} / ${d.lotion2 || '–'} min`], ['Färben', yes(d) ? `${d.farbe || '–'} · ${d.farbeZeit || '–'} min` : 'nein'], ['Lifting', wert(d.ergebnis) || '–']]
    },
    'Waxing': {
      sections: [
        { h: 'Behandlung', items: [
          { k: 'zonen', l: 'Zonen', chips: ['Augenbrauen', 'Oberlippe', 'Kinn', 'Gesicht', 'Achseln', 'Arme', 'Beine', 'Bikinizone'] },
          { k: 'wachs', l: 'Wachs / Zuckerpaste' }, { k: 'temperatur', l: 'Temperatur / Konsistenz' }
        ] },
        { h: 'Ergebnis', result: true, items: [
          { k: 'reaktion', l: 'Hautreaktion', chips: ['keine', 'leichte Rötung', 'Pickelchen', 'Hautabriss'], solo: ['keine'] },
          { k: 'zufrieden', l: 'Kundin zufrieden', chips: ['ja', 'teils', 'nein'], single: true }
        ] }
      ],
      checks: ['Kontraindikationen geprüft', 'Haut gereinigt', 'Pflegehinweise erklärt', 'Folgetermin vereinbart'],
      summary: d => [['Zonen', wert(d.zonen) || '–'], ['Wachs', d.wachs || '–'], ['Reaktion', wert(d.reaktion) || '–']]
    }
  };
  const ARTS = Object.keys(FORMS);
  const HERKUNFT = ['Instagram', 'Empfehlung', 'Google', 'Brauen-Reihe', 'Vorbeigekommen', 'Sonstiges'];
  // Behandlungsbogen als lesbare Zeilen [Bezeichnung, Wert], z. B. für die Datenauskunft
  const wert = v => Array.isArray(v) ? v.join(', ') : String(v == null ? '' : v);
  // Auswahlfelder: immer mehrere möglich. Ältere Bögen haben noch einen einzelnen Wert, der wird zur Liste.
  const liste = v => Array.isArray(v) ? v : (v ? [v] : []);
  const BETAEUBUNG_ALT = { beides: ['Creme vorher', 'Gel während'] };
  function alsListen(b, f) {
    if (b.augen) Object.keys(EYE).forEach(k => { const a = b.augen[k] || (b.augen[k] = {}); a.L = liste(a.L); a.R = liste(a.R); });
    if (b.daten) f.sections.forEach(s => s.items.forEach(it => {
      if (!it.chips || it.single) return;
      let a = liste(b.daten[it.k]);
      if (it.k === 'betaeubung') a = [...new Set(a.flatMap(x => BETAEUBUNG_ALT[x] || [x]))];
      b.daten[it.k] = a;
    }));
    return b;
  }
  // Antippen: an/aus. Eine Solo-Auswahl wie „keine“ nimmt die anderen heraus und umgekehrt.
  function umschalten(a, o, solo) {
    const i = a.indexOf(o);
    if (i >= 0) { a.splice(i, 1); return; }
    const s = solo || [];
    if (s.includes(o)) a.length = 0; else s.forEach(x => { const j = a.indexOf(x); if (j >= 0) a.splice(j, 1); });
    a.push(o);
  }
  FCC_BOGEN_ZEILEN = b => {
    const f = FORMS[b.art]; const out = [];
    if (b.augen) Object.entries(EYE).forEach(([k, s]) => { const a = b.augen[k] || {}; const l = wert(a.L), r = wert(a.R); if (l || r) out.push([s.t, `links: ${l || '–'} · rechts: ${r || '–'}`]); });
    if (f) f.sections.forEach(s => s.items.forEach(it => { const roh = (b.daten || {})[it.k]; const v = it.date && roh ? fmt(roh) : wert(roh); if (v) out.push([it.l, v]); }));
    else Object.entries(b.daten || {}).forEach(([k, v]) => { if (wert(v)) out.push([k, wert(v)]); });
    if (b.tfp) out.push(['Abrechnung', 'TFP, kostenlos gegen Fotos']);
    if ((b.verlauf || []).length && FCC.behVerlaufText) out.push(['Geändert', FCC.behVerlaufText(b).join('; ')]);
    if ((b.daten || {}).dauer) out.push(['Dauer', b.daten.dauer + ' Minuten']);
    if ((b.check || []).length) out.push(['Checkliste', b.check.join(', ')]);
    if (b.naechstes) out.push(['Nächstes Mal anders', b.naechstes]);
    if (b.notizen) out.push(['Notizen', b.notizen]);
    if ((b.fotos || []).length) out.push(['Fotos', `${b.fotos.length} Foto${b.fotos.length > 1 ? 's' : ''}`]);
    return out;
  };

  // ---------- Beispieldaten ----------
  window.FCC_DEMO = [
    { id: 'demo1', vorname: 'Laura', nachname: 'Beispiel', telefon: '0170 1234567', email: 'laura@beispiel.de', allergien: 'keine bekannt', blutverduenner: 'nein', fragebogen: '2026-09-14', notiz: '', dokumente: [],
      behandlungen: [
        { id: 'b2', art: 'Lash Lift', datum: '2026-10-09', nr: 2, fotos: [],
          augen: { augentyp: { L: 'Schlupflid', R: 'Schlupflid' }, wuchs: { L: 'nach unten', R: 'gerade' }, form: { L: 'gerade', R: 'gerade' }, staerke: { L: 'fein', R: 'fein' }, laenge: { L: 'normal lang', R: 'normal lang' }, zustand: { L: ['gesund, kräftig'], R: ['gesund, kräftig'] } },
          daten: { padL: 'S', padR: 'S', lotion1: '7', lotion2: '6', faerben: 'ja', farbe: 'Blauschwarz', farbeZeit: '8', browLift: 'nein', biegung: 'zu stark', zufrieden: 'teils' },
          check: FORMS['Lash Lift'].checks.slice(), naechstes: 'Pad eine Nummer größer (M) und Lotion 1 nur 6 min. Linkes Auge wächst nach unten.', notizen: 'Empfindlich am Unterlid.' },
        { id: 'b1', art: 'Lash Lift', datum: '2026-08-21', nr: 1, fotos: [],
          augen: { augentyp: { L: 'Schlupflid', R: 'Schlupflid' }, wuchs: { L: 'nach unten', R: 'gerade' }, form: { L: 'gerade', R: 'gerade' }, staerke: { L: 'fein', R: 'fein' }, laenge: { L: 'normal lang', R: 'normal lang' }, zustand: { L: ['gesund, kräftig'], R: ['gesund, kräftig'] } },
          daten: { padL: 'XS', padR: 'XS', lotion1: '8', lotion2: '7', faerben: 'nein', browLift: 'nein', biegung: 'zu schwach', zufrieden: 'teils' },
          check: [], naechstes: 'Pad zu klein, nächstes Mal S.', notizen: '' }
      ] },
    { id: 'demo2', vorname: 'Sandra', nachname: 'Muster', telefon: '0151 9876543', email: '', allergien: 'Nickel', blutverduenner: 'nein', fragebogen: '2026-10-02', notiz: '', dokumente: [],
      behandlungen: [
        { id: 'b3', art: 'PMU', datum: '2026-10-02', nr: 1, fotos: [],
          daten: { bereich: ['Augenbrauen'], technik: 'Powder Brows', termin: 'Ersttermin', haut: 'ölig', pigment1: 'Beispielpigment Mittelbraun', charge1: 'A1234', mischung: '', haltbar: '2027-08-31', geraet: 'Beispielgerät', nadel: '1RL 0,30', stufe: 'mittel', durchgaenge: '3', betaeubung: 'Creme vorher', reaktion: 'leichte Rötung', aufnahme: 'gleichmäßig', zufrieden: 'ja' },
          check: ['Kontraindikationen geprüft', 'Einwilligung unterschrieben', 'Vorzeichnung von Kundin freigegeben', 'Foto vorher', 'Foto nachher', 'Pflegehinweise mitgegeben'],
          naechstes: 'Bei der Nachbehandlung den Kopf der Braue weicher auslaufen lassen.', notizen: 'Ölige Haut, Pigment hält eventuell schlechter.' }
      ] },
    { id: 'demo3', vorname: 'Nina', nachname: 'Probe', telefon: '0162 5551234', email: 'nina@beispiel.de', allergien: '', blutverduenner: '', fragebogen: '', notiz: '', dokumente: [], behandlungen: [] }
  ];

  // ---------- Helfer ----------
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = d => d ? new Date(d + 'T12:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '–';
  const today = () => new Date().toISOString().slice(0, 10);
  const addDays = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const clone = o => JSON.parse(JSON.stringify(o));
  const byDate = list => [...list].sort((a, b) => b.datum.localeCompare(a.datum));
  const lastOfArt = (c, art) => byDate(c.behandlungen.filter(b => b.art === art))[0];
  // Links nur zu https-Adressen (z. B. Google Drive), nie javascript: oder andere Schemata
  const safeUrl = u => /^https:\/\//i.test(String(u || '')) ? String(u) : '';
  const waNumber = t => { let d = String(t || '').replace(/[^0-9+]/g, ''); if (d.startsWith('+')) return d.slice(1); if (d.startsWith('00')) return d.slice(2); if (d.startsWith('0')) return '49' + d.slice(1); return d; };

  function toast(m, long) {
    $('#toastRoot').innerHTML = ''; // immer nur eine Meldung, damit nichts verdeckt wird
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m;
    $('#toastRoot').append(t);
    setTimeout(() => t.remove(), long ? 5000 : 2600);
  }
  async function busy(btn, text, fn) {
    const old = btn ? btn.innerHTML : '';
    const icon = btn && btn.classList.contains('iconbtn');
    if (btn) { btn.disabled = true; if (icon) btn.classList.add('spin'); else btn.textContent = text; }
    try { return await fn(); }
    catch (e) { toast(e.message || String(e), true); throw e; }
    finally { if (btn) { btn.disabled = false; btn.classList.remove('spin'); btn.innerHTML = old; } }
  }

  // ---------- Zustand ----------
  let activeId = null;
  let active = null; // vollständige Akte der gewählten Kundin
  let loadingDetail = false;
  let listFilter = null; // { label, test(eintrag) } – gesetzt z. B. per Klick in der Übersicht
  let sortMode = 'name';
  let showArchiv = false; // Archiv-Ansicht der Kundenliste
  let ewOffen = null; // angetippte Einwilligung in der Akte (zeigt Herkunft und Widerruf)
  let schnellFilter = 'alle'; // Filter-Chips über der Kundenliste

  // ---------- Start ----------
  function setStatus() {
    const s = $('#status');
    if (Store.mode === 'demo') { s.textContent = 'Beispielmodus'; s.title = 'Nicht mit Google Drive verbunden, nichts wird gespeichert'; s.className = 'status warn'; }
    else { s.textContent = 'Drive'; s.title = 'Mit Google Drive verbunden'; s.className = 'status ok'; }
    $('#reloadBtn').hidden = Store.mode === 'demo';
    $('#logoutBtn').hidden = Store.mode === 'demo';
  }

  async function startApp() {
    await Store.start();
    // Material und Einstellungen aus „Administration“ im Hintergrund laden (Bogen, Übersicht)
    Promise.all([FCC.materialLaden ? FCC.materialLaden() : null, FCC.einstellungenLaden ? FCC.einstellungenLaden() : null, FCC.rechnungenLaden ? FCC.rechnungenLaden() : null, FCC.belegeLaden ? FCC.belegeLaden() : null])
      .then(() => { if (FCC.current && FCC.current() === 'uebersicht' && FCC.renderUebersicht) FCC.renderUebersicht(); }).catch(() => {});
    $('#login').hidden = true;
    $('#app').hidden = false;
    setStatus();
    if (window.FCC && FCC.ready) FCC.ready();
    if (Store.kontaktFehler) toast('Google Kontakte konnten nicht geladen werden. ' + Store.kontaktFehler, true);
    if (window.innerWidth > 820 && Store.list()[0]) {
      const first = [...Store.list()].sort((a, b) => a.nachname.localeCompare(b.nachname, 'de'))[0];
      await openCustomer(first.id);
    } else render();
  }

  async function boot() {
    if (Store.mode === 'demo') { await startApp(); return; }
    // Läuft die Anmeldung während der Arbeit ab, erscheint die Anmeldekarte über der Kartei; danach geht es an derselben Stelle weiter.
    Store.onNeedLogin = () => new Promise(res => showLogin(async () => { await Store.signIn(); res(); }));
    if (Store.hasToken()) {
      try { await startApp(); return; } catch (e) { toast(e.message, true); }
    }
    $('#app').hidden = true;
    showLogin(async () => { await Store.signIn(); await startApp(); });
  }

  function showLogin(action) {
    $('#login').hidden = false;
    $('#loginBtn').onclick = e => busy(e.currentTarget, 'Verbinde …', async () => { await action(); $('#login').hidden = true; }).catch(() => {});
  }

  $('#reloadBtn').onclick = e => busy(e.currentTarget, 'Lädt …', async () => { await Store.rebuildIndex(); if (FCC.aufgabenNeuLaden) FCC.aufgabenNeuLaden(); render(); toast(Store.kontaktFehler ? 'Akten aktualisiert. Google Kontakte konnten nicht geladen werden: ' + Store.kontaktFehler : 'Aktualisiert, auch die Google-Kontakte', !!Store.kontaktFehler); }).catch(() => {});
  $('#logoutBtn').onclick = () => { Store.signOut(); active = null; activeId = null; boot(); };

  // ---------- Liste ----------
  function renderList() {
    const qy = $('#search').value.toLowerCase().trim();
    const all = showArchiv ? Store.list(true).filter(e => e.archiv) : Store.list();
    const SF = { alle: () => true, offen: c => !c.nurKontakt && (c.b || []).length > 0 && !((c.ew || {}).daten === 1 && (c.ew || {}).beh === 1), web: c => (c.ew || {}).web === 1, mail: c => (c.ew || {}).mail === 1, news: c => (c.ew || {}).news === 1 };
    const sfTest = SF[schnellFilter] || SF.alle;
    renderSchnellFilter(all, SF);
    const list = all.filter(c => sfTest(c) && (!listFilter || listFilter.test(c)) && ((c.vorname || '') + ' ' + (c.nachname || '') + ' ' + (c.telefon || '') + ' ' + (c.instagram ? '@' + c.instagram : '')).toLowerCase().includes(qy))
      .sort((a, b) => {
        const l = x => (x.letzte && x.letzte.datum) || '', nn = (a.nachname || '').localeCompare(b.nachname || '', 'de');
        if (sortMode === 'zuletzt') return l(b).localeCompare(l(a)) || nn;
        if (sortMode === 'lange') return (l(a) || '9').localeCompare(l(b) || '9') || nn;
        if (sortMode === 'neu') return (b.erstellt || '').localeCompare(a.erstellt || '') || nn;
        if (sortMode === 'vorname') return (a.vorname || '').localeCompare(b.vorname || '', 'de') || nn;
        return nn;
      });
    renderFilterChip(list.length);
    // Massenaktion: die gerade gezeigte Liste als Aktion im Marketing anschreiben
    let ma = document.getElementById('listeAktion');
    if (!ma && FCC.aktionFuerListe) { ma = document.createElement('button'); ma.id = 'listeAktion'; ma.type = 'button'; ma.className = 'btn ghost small'; ma.style.alignSelf = 'flex-start'; $('#search').before(ma); }
    if (ma) {
      const sfName = { alle: '', offen: 'Einwilligung offen', web: 'Darf gepostet werden', mail: 'Mail-Erinnerung erlaubt', news: 'Angebote erlaubt' }[schnellFilter] || '';
      const label = [listFilter && listFilter.label, sfName, $('#search').value.trim() && 'Suche „' + $('#search').value.trim() + '“'].filter(Boolean).join(', ') || 'alle Kundinnen';
      ma.hidden = showArchiv || !list.length || !(listFilter || sfName || $('#search').value.trim());
      ma.textContent = `Aktion für diese ${list.length} ${list.length === 1 ? 'Kundin' : 'Kundinnen'} starten`;
      ma.onclick = () => FCC.aktionFuerListe(list.filter(x => !x.nurKontakt).map(x => x.id), label);
    }
    $('#count').textContent = showArchiv ? all.length + ' im Archiv' : all.length + (all.length === 1 ? ' Kundin' : ' Kundinnen');
    // Knopf zum Archiv unter der Liste
    let so = document.getElementById('listeSort');
    if (!so) {
      so = document.createElement('select'); so.id = 'listeSort'; so.className = 're-select'; so.setAttribute('aria-label', 'Sortieren'); so.style.alignSelf = 'flex-start';
      so.innerHTML = '<option value="name">Nach Nachname</option><option value="vorname">Nach Vorname</option><option value="zuletzt">Zuletzt behandelt zuerst</option><option value="lange">Am längsten nicht da</option><option value="neu">Neu angelegt zuerst</option>';
      $('#search').after(so); so.onchange = () => { sortMode = so.value; renderList(); };
    }
    so.value = sortMode; const sfe = document.getElementById('schnellFilter'); if (sfe && !sfe.hidden) sfe.append(so); else $('#search').after(so);
    let ab = document.getElementById('archivBtn');
    if (!ab) {
      ab = document.createElement('button'); ab.id = 'archivBtn'; ab.type = 'button'; ab.className = 'btn ghost small'; ab.style.alignSelf = 'flex-start';
      $('#clist').parentElement.after(ab);
      ab.onclick = () => { showArchiv = !showArchiv; listFilter = null; activeId = null; active = null; render(); };
    }
    const nArch = Store.list(true).filter(e => e.archiv).length;
    ab.hidden = !nArch && !showArchiv;
    ab.textContent = showArchiv ? '← Zurück zu den aktiven Kundinnen' : `Archiv anzeigen (${nArch})`;
    const tg = $('#listeToggle');
    tg.hidden = !activeId;
    tg.innerHTML = listeZu ? '»' : '‹ Liste einklappen';
    tg.title = listeZu ? 'Alle Kundinnen zeigen' : 'Liste einklappen, Akte breiter';
    tg.setAttribute('aria-label', tg.title);
    const kuerzel = c => ((c.vorname || '').charAt(0) + (c.nachname || '').charAt(0)).toUpperCase() || '?';
    $('#clist').innerHTML = list.length ? list.map(c => `<li><button data-id="${esc(c.id)}" class="${c.id === activeId ? 'active' : ''}" title="${esc(c.vorname)} ${esc(c.nachname)}">
      <span class="cini" aria-hidden="true">${esc(kuerzel(c))}</span><span class="cvn" aria-hidden="true">${esc(c.vorname)}</span>
      <span><span class="cname">${esc(c.nachname)}, ${esc(c.vorname)}</span><br><span class="cmeta">${c.letzte ? 'zuletzt ' + fmt(c.letzte.datum) : 'noch keine Behandlung'}</span></span>
      ${c.letzte ? `<span class="tag">${esc(c.letzte.art)}</span>` : (c.nurKontakt ? '<span class="tag">Kontakt</span>' : '')}</button></li>`).join('')
      : `<li class="empty">${all.length ? 'Keine Kundin gefunden.' : 'Noch keine Kundin angelegt.'}</li>`;
  }
  $('#clist').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) openCustomer(b.dataset.id); });
  // Notebook und iPad: Beim Öffnen einer Akte klappt die Liste zur schmalen Leiste ein, »« klappt sie wieder auf
  let listeZu = true;
  $('#listeToggle').onclick = () => { listeZu = !listeZu; render(); };
  $('#search').addEventListener('input', renderList);
  $('#newCustBtn').addEventListener('click', () => openCustomerSheet(null));

  async function openCustomer(id) {
    listeZu = true;
    if (activeId !== id) akteTab = 'heute';
    activeId = id; active = null; loadingDetail = true; render();
    try {
      const e = Store.list(true).find(x => x.id === id);
      const c = await Store.load(e);
      c.behandlungen = c.behandlungen || []; c.dokumente = c.dokumente || []; c.notizen = c.notizen || []; c.fotos = c.fotos || [];
      if (activeId === id) active = c;
    } catch (err) { toast(err.message, true); }
    loadingDetail = false; render();
  }

  // ---------- Akte ----------
  // Fünf Teile statt einer langen Seite. „Heute“ ist beim Öffnen immer vorn.
  const ATABS = [['heute', 'Heute'], ['verlauf', 'Verlauf'], ['fotos', 'Fotos'], ['ablage', 'Ablage'], ['extras', 'Extras']];
  let akteTab = 'heute';
  const akteZeigen = () => {
    $$('.akte-teil').forEach(t => { t.hidden = t.dataset.at !== akteTab; });
    $$('[data-atab]').forEach(b => b.setAttribute('aria-selected', b.dataset.atab === akteTab));
  };
  FCC.akteTab = t => { akteTab = t; akteZeigen(); };
  const AIC = (() => { const s = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`; return {
    tel: s('<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>'), wa: s('<path d="M4 20l1.3-4A8 8 0 1 1 8.500 18.800z"/><path d="M9 9.500c.5 3 2.500 5 5.500 5.500"/>'), mail: s('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>') }; })();
  // Auffällig ist jede Angabe außer „nein“ oder „keine …“
  const gesWarn = v => !!String(v || '').trim() && !/^(nein|kein|keine|keine bekannt|nicht bekannt|-|–)\.?$/i.test(String(v).trim());
  const ewKurz = c => { if (!FCC.einwilligungen) return ''; const e = FCC.einwilligungen(c), T = FCC.einwilligungTypen; return `${T.filter(x => e[x.k].v === true).length} von ${T.length} Einwilligungen erteilt`; };
  function lastTimeCard(c) {
    const b = byDate(c.behandlungen)[0];
    if (!b) return '';
    const f = FORMS[b.art];
    // Heute schon behandelt: Der Bogen von heute muss nicht groß dastehen
    if (b.datum === today()) return FCC.falt({ k: 'akte-heute', t: 'Bogen von heute', u: b.art, karte: 1 }, lastTimeInhalt(c, b, f));
    return lastTimeInhalt(c, b, f);
  }
  function lastTimeInhalt(c, b, f) {
    return `<div class="lasttime">
      <div class="row between"><span class="label">Beim letzten Mal · ${esc(b.art)} · ${fmt(b.datum)}${b.nr ? ' · Nr. ' + esc(b.nr) : ''}</span>
      <span class="row">${FCC.pflegeMail && !(FCC.danachFuer && FCC.danachFuer(c) === b.id && !b.pflegeMail && !(b.danach || {}).pflege) ? `<button class="btn ghost small" data-pflege="${esc(b.id)}" title="${b.pflegeMail ? 'Gesendet am ' + fmt(b.pflegeMail.slice(0, 10)) : 'Pflegehinweise per Mail an die Kundin'}">${b.pflegeMail ? '✓ Pflegehinweise' : 'Pflegehinweise senden'}</button>` : ''}<button class="btn ghost small" data-open="${esc(b.id)}">Bogen öffnen</button></span></div>
      ${b.naechstes ? `<div class="hint">„${esc(b.naechstes)}“</div>` : ''}
      <div class="kv">${f ? f.summary(b.daten || {}).map(([k, v]) => `<div><span class="label">${esc(k)}</span><b>${esc(v)}</b></div>`).join('') : ''}</div>
    </div>`;
  }

  // Alle Fotos der Kundin: aus den Behandlungsbögen und direkt in der Akte, neueste zuerst
  // Ausgeblendete Fotos fehlen in der Akte und in der Simulation, bleiben aber gespeichert (alle = true zeigt sie mit, z. B. für die Datenauskunft)
  function allPhotos(c, alle) {
    const list = (c.fotos || []).map(p => ({ ...p }));
    (c.behandlungen || []).forEach(b => (b.fotos || []).forEach(p => list.push({ ...p, datum: p.datum || b.datum, art: b.art })));
    return list.filter(p => alle || !p.ausgeblendet).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
  }
  // Wo liegt ein Foto? In der Akte (c.fotos) oder in einem Behandlungsbogen
  function fotoOrt(c, fileId) {
    const listen = [c.fotos || [], ...(c.behandlungen || []).map(b => b.fotos || [])];
    for (const l of listen) { const i = l.findIndex(p => p.fileId === fileId); if (i >= 0) return { l, i, p: l[i] }; }
    return null;
  }
  let zeigeAusgeblendet = false;

  function renderDetail() {
    const el = $('#detail');
    $('#main').classList.toggle('has-detail', !!activeId);
    $('#main').classList.toggle('liste-zu', !!activeId && listeZu);
    if (!activeId) { el.innerHTML = '<div class="panel empty">Wähle links eine Kundin aus oder lege eine neue an.</div>'; return; }
    if (loadingDetail || !active) { el.innerHTML = `<button class="back" id="backBtn">← Alle Kundinnen</button><div class="panel empty">${loadingDetail ? 'Akte wird geladen …' : 'Die Akte konnte nicht geladen werden.'}</div>`; $('#backBtn').onclick = back; return; }
    const c = active;
    c.notizen = c.notizen || []; c.fotos = c.fotos || [];
    const sorted = byDate(c.behandlungen);
    const fbOk = !!c.fragebogen;
    el.innerHTML = `
      <button class="back" id="backBtn">← Alle Kundinnen</button>
      <div class="panel card">
        <div class="row between top-align akte-kopf">
          <div><h1>${esc(c.vorname)} ${esc(c.nachname)}</h1></div>
          <div class="row"><button class="btn ghost small" id="editCust">Ändern</button></div>
        </div>
        ${c.archiviert ? `<div class="banner"><span><b>Archiviert seit ${fmt(c.archiviert)}.</b> Die Akte bleibt vollständig erhalten, erscheint aber nicht mehr in Übersicht, Liste und Tabelle.</span></div>` : ''}
        <div class="akte-kontakt">
          ${c.telefon ? `<a class="btn ghost small" href="tel:${esc(String(c.telefon).replace(/[^+\d]/g, ''))}">${AIC.tel}Anrufen</a><a class="btn ghost small" href="https://wa.me/${esc(waNumber(c.telefon))}" target="_blank" rel="noopener">${AIC.wa}WhatsApp</a>` : ''}
          ${c.email ? `<a class="btn ghost small" href="mailto:${encodeURIComponent(c.email).replace('%40', '@')}">${AIC.mail}Mail</a>` : ''}
          ${!c.telefon && !c.email ? '<span class="cmeta">Noch keine Telefonnummer und keine E-Mail.</span>' : ''}
        </div>
        <div class="akte-ges" aria-label="Gesundheit">
          <span class="pill ${gesWarn(c.allergien) ? 'warn' : ''}">Allergien: ${esc(c.allergien) || 'nicht eingetragen'}</span>
          <span class="pill ${gesWarn(c.blutverduenner) ? 'warn' : ''}">Blutverdünner: ${esc(c.blutverduenner) || 'nicht gefragt'}</span>
          <span class="pill ${fbOk ? 'ok' : 'warn'}">${fbOk ? 'Fragebogen ' + fmt(c.fragebogen) : 'Fragebogen fehlt'}</span>
        </div>
        ${c.notiz ? `<p class="cnote">${esc(c.notiz)}</p>` : ''}
        ${FCC.falt({ k: 'akte-daten', t: 'Kontaktdaten und Einwilligungen', u: ewKurz(c) }, `<div class="facts">
          <div><span class="label">Telefon</span><br>${esc(c.telefon) || '–'}</div>
          <div><span class="label">E-Mail</span><br>${esc(c.email) || '–'}</div>
          ${c.instagram ? `<div><span class="label">Instagram</span><br><a href="https://www.instagram.com/${encodeURIComponent(c.instagram)}/" target="_blank" rel="noopener noreferrer">@${esc(c.instagram)}</a></div>` : ''}
          ${c.geburtsdatum ? `<div><span class="label">Geburtsdatum</span><br>${fmt(c.geburtsdatum)}</div>` : ''}
          ${c.strasse || c.ort ? `<div><span class="label">Anschrift</span><br>${esc(c.strasse)}${c.strasse ? '<br>' : ''}${esc([c.plz, c.ort].filter(Boolean).join(' '))}</div>` : ''}
          ${(c.herkunft || []).length ? `<div><span class="label">Gefunden über</span><br>${esc(c.herkunft.join(', '))}</div>` : ''}
        </div>${einwilligungZeile(c)}`)}
      </div>
      <div class="akte-tabs" role="tablist" aria-label="Teile der Akte">${ATABS.map(([k, t]) => `<button type="button" role="tab" data-atab="${k}" aria-selected="${akteTab === k}">${t}${k === 'verlauf' && sorted.length ? ` <small>${sorted.length}</small>` : k === 'fotos' && allPhotos(c).length ? ` <small>${allPhotos(c).length}</small>` : ''}</button>`).join('')}</div>
      <div class="akte-teil" data-at="heute">
      <div id="danachSlot"></div>
      ${FCC.formCard ? '<div id="formSlot"></div>' : `<div class="panel card">
        <span class="label">Neue Behandlung</span>
        <div class="chips">${ARTS.map(a => `<button class="chip add" data-new="${esc(a)}">+ ${esc(a)}</button>`).join('')}</div>
      </div>`}
      ${lastTimeCard(c)}
      <div id="aufgSlot"></div>
      </div>
      <div class="akte-teil" data-at="fotos">
      <div class="panel card">
        <div class="row between"><h2>Vorher / Nachher</h2>
          <div class="row">${FCC.brauenSim ? '<button class="btn ghost small" id="simBtn">Brauen beraten</button>' : ''}${FCC.lippenSim ? '<button class="btn ghost small" id="simLipBtn">Lippen beraten</button>' : ''}<button class="btn small" data-cphoto="Vorher">+ Vorher-Foto</button><button class="btn small" data-cphoto="Nachher">+ Nachher-Foto</button></div></div>
        <input type="file" id="cPhotoInput" accept="image/*" multiple hidden>
        ${(zeigeAusgeblendet ? allPhotos(c, true) : allPhotos(c)).length ? `<div class="thumbs" style="margin-top:12px">${(zeigeAusgeblendet ? allPhotos(c, true) : allPhotos(c)).map(p => `<div style="display:flex;flex-direction:column;gap:4px;min-width:0${p.ausgeblendet ? ';opacity:.5' : ''}"><button type="button" class="thumb" data-fid="${esc(p.fileId)}" aria-label="Foto vergrößern, ausblenden oder löschen"><img alt="" data-src="${esc(p.fileId)}"></button><span class="cmeta">${esc(p.typ)}${p.bearbeitet ? ' bearbeitet' : ''} · ${fmt(p.datum)}${p.art ? ' · ' + esc(p.art) : ''}${p.ausgeblendet ? ' · ausgeblendet' : ''}</span></div>`).join('')}</div>`
          : '<p class="cmeta" style="margin-top:10px">Noch keine Fotos. Du kannst ein Foto machen oder aus deinen Bildern wählen.</p>'}
        ${allPhotos(c, true).some(p => p.ausgeblendet) ? `<button type="button" class="btn ghost small" id="ausgBtn" style="margin-top:10px">${zeigeAusgeblendet ? 'Ausgeblendete Fotos verstecken' : 'Ausgeblendete Fotos zeigen (' + allPhotos(c, true).filter(p => p.ausgeblendet).length + ')'}</button>` : ''}
        ${allPhotos(c, true).length ? '<p class="cmeta" style="margin:8px 0 0">Foto antippen zum Vergrößern, Ausblenden oder Löschen.</p>' : ''}
      </div>
      </div>
      <div class="akte-teil" data-at="verlauf">
      <div class="panel card">
        <div class="row between"><h2>Behandlungsverlauf</h2><span class="label">${sorted.length} ${sorted.length === 1 ? 'Eintrag' : 'Einträge'}</span></div>
        ${sorted.length ? `<ul class="timeline">${sorted.map(b => {
          const f = FORMS[b.art];
          const sum = f ? f.summary(b.daten || {}).map(([k, v]) => k + ': ' + v).join(' · ') : '';
          return `<li><span class="tdate">${fmt(b.datum)}</span>
            <button type="button" class="tmain zeile" data-open="${esc(b.id)}" title="Bogen öffnen"><b>${esc(b.art)}${b.nr ? ' · Nr. ' + esc(b.nr) : ''}</b>${b.tfp ? ' <span class="pill bh-tfp">TFP</span>' : ''}${(b.fotos || []).length ? ` <span class="cmeta">· ${b.fotos.length} Foto${b.fotos.length > 1 ? 's' : ''}</span>` : ''}<br><span class="cmeta">${esc(sum)}</span></button><span aria-hidden="true" class="cmeta">›</span></li>`;
        }).join('')}</ul>` : '<p class="empty">Noch keine Behandlung. Wähle oben die Behandlung aus.</p>'}
      </div>
      <div class="panel card">
        <div class="row between"><h2>Notizen</h2><span class="label">${c.notizen.length} ${c.notizen.length === 1 ? 'Notiz' : 'Notizen'}</span></div>
        <div class="field" style="margin-top:10px"><textarea id="noteText" rows="2" aria-label="Neue Notiz" placeholder="Neue Notiz, z. B. Termin verschoben"></textarea></div>
        <button class="btn small" id="noteBtn" style="margin-top:10px">Notiz speichern</button>
        ${c.notizen.length ? `<ul class="docs">${c.notizen.map((n, i) => `<li><span style="white-space:pre-wrap">${esc(n.text)}<br><span class="cmeta">${fmt(n.datum)}</span></span><button class="btn ghost small" style="white-space:nowrap;flex-shrink:0" data-delnote="${i}" aria-label="Notiz löschen">Löschen</button></li>`).join('')}</ul>` : ''}
      </div>
      </div>
      <div class="akte-teil" data-at="ablage">
      <div id="reSlot"></div>
      <div class="panel card">
          <div class="row between"><h2>Dokumente</h2><button class="btn small" id="docBtn">+ Dokument</button></div>
          <input type="file" id="docInput" accept="image/*,application/pdf,.pdf" multiple hidden>
          <div id="foListe"></div>
          <div id="dokListe"></div>
        </div>
      </div>
      <div class="akte-teil" data-at="extras">
      <div id="mkSlot"></div>
      <div id="browsSlot"></div>
      <div class="panel card"><h2>Google-Bewertung</h2><div class="chips">${[['gebeten', 'Darum gebeten'], ['erhalten', 'Erhalten']].map(([k, l]) => { const on = !!(c.bewertung || {})[k]; return `<button type="button" class="chip ${on ? 'on' : ''}" data-bew="${k}" aria-pressed="${on}" title="${on ? 'am ' + fmt(c.bewertung[k]) : ''}">${on ? '✓ ' : ''}${l}</button>`; }).join('')}</div></div>
      <div class="panel card"><h2>Akte verwalten</h2><div class="row" style="margin-top:12px;flex-wrap:wrap;gap:8px"><button class="btn ghost small" id="auskunftBtn" title="Alle gespeicherten Angaben zur Kundin als PDF, z. B. wenn sie nach DSGVO Auskunft verlangt">Datenauskunft (PDF)</button><button class="btn ghost small" id="archBtn">${c.archiviert ? 'Akte wiederherstellen' : 'Akte archivieren'}</button></div></div>
      </div>`;
    $('#backBtn').onclick = back;
    $$('[data-atab]').forEach(b => b.onclick = () => FCC.akteTab(b.dataset.atab));
    akteZeigen();
    if (FCC.aufgabenKarte) FCC.aufgabenKarte($('#aufgSlot'), { kunde: c });
    if (FCC.rechnungKarte) FCC.rechnungKarte(c, $('#reSlot'));
    if (FCC.danachKarte) FCC.danachKarte(c, $('#danachSlot'), { rerender: () => { if (active === c) render(); } });
    if (FCC.dokumentListe) FCC.dokumentListe(c, $('#dokListe'), { rerender: () => { if (active === c) render(); } });
    const browsU = { toast, busy, rerender: render };
    const browsStart = () => { FCC.browsCard(c, $('#browsSlot'), browsU); const n = $('#browsNew'); if (n) n.click(); };
    if (FCC.browsCard && (c.brows || []).length) FCC.browsCard(c, $('#browsSlot'), browsU);
    else if (FCC.browsCard && !FCC.marketingKarte) {
      $('#browsSlot').innerHTML = '<button class="btn ghost small" id="browsStart" style="align-self:flex-start">+ Brauen-Folge</button>';
      $('#browsStart').onclick = browsStart;
    }
    // Marketing in der Akte: Aktion für diese Kundin, Gutschein, Freundinnen-Karte, Brauen-Folge
    if (FCC.marketingKarte) FCC.marketingKarte(c, $('#mkSlot'), { brows: () => { if (FCC.browsCard) { if ((c.brows || []).length) { const n = $('#browsNew'); if (n) n.click(); $('#browsSlot').scrollIntoView({ behavior: 'smooth' }); } else browsStart(); } } });
    const formU = { toast, busy, rerender: render, neueBehandlung: art => openTreatmentSheet(c, art, null) };
    if (FCC.formCard) FCC.formCard(c, $('#formSlot'), formU);
    if (FCC.formListe) FCC.formListe(c, $('#foListe'), formU);
    $('#editCust').onclick = () => openCustomerSheet(c);
    einwilligungBinden(c);
    // Google-Bewertung: gebeten / erhalten, ein Tipp speichert sofort
    $$('[data-bew]').forEach(b => b.onclick = e => {
      const k = b.dataset.bew; const bw = c.bewertung = c.bewertung || {};
      if (bw[k]) delete bw[k]; else { bw[k] = today(); if (k === 'erhalten' && !bw.gebeten) bw.gebeten = today(); }
      busy(e.currentTarget, '…', async () => { await Store.save(c); render(); }).catch(() => {});
    });
    // Archivieren statt löschen: nichts wird entfernt, die Kundin wird nur ausgeblendet
    $('#archBtn').onclick = e => {
      const b = e.currentTarget;
      if (!c.archiviert && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Wirklich archivieren?'; return; }
      busy(b, 'Speichert …', async () => {
        const vorher = c.archiviert;
        c.archiviert = vorher ? '' : today();
        try { await Store.save(c); } catch (err) { c.archiviert = vorher; throw err; }
        if (c.archiviert && !showArchiv) { activeId = null; active = null; }
        render(); toast(c.archiviert ? 'Archiviert. Die Akte bleibt vollständig erhalten.' : 'Wiederhergestellt');
      }).catch(() => {});
    };
    $$('[data-new]').forEach(b => b.onclick = () => openTreatmentSheet(c, b.dataset.new, null));
    $$('[data-open]').forEach(b => b.onclick = () => { const t = c.behandlungen.find(x => x.id === b.dataset.open); if (t) openTreatmentSheet(c, t.art, t); });
    // Notizen
    $('#noteBtn').onclick = e => {
      const text = $('#noteText').value.trim();
      if (!text) { toast('Bitte zuerst etwas in das Notizfeld schreiben.'); return; }
      busy(e.currentTarget, 'Speichert …', async () => {
        c.notizen.unshift({ datum: today(), text });
        try { await Store.save(c); } catch (err) { c.notizen.shift(); throw err; }
        render(); toast('Notiz gespeichert');
      }).catch(() => {});
    };
    $$('[data-delnote]').forEach(b => b.onclick = () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Wirklich löschen?'; return; }
      busy(b, 'Löscht …', async () => { c.notizen.splice(Number(b.dataset.delnote), 1); await Store.save(c); render(); toast('Notiz gelöscht'); }).catch(() => {});
    });
    // Vorher-/Nachher-Fotos direkt in der Akte
    let cTyp = 'Vorher';
    $$('[data-cphoto]').forEach(b => b.onclick = () => { cTyp = b.dataset.cphoto; $('#cPhotoInput').click(); });
    // Brauen-Simulation am Vorher-Foto (simulation.js); das Ergebnis landet als Foto „Simulation“ in der Akte
    if ($('#simBtn')) $('#simBtn').onclick = () => FCC.brauenSim(c, allPhotos(c), () => { if (active === c) render(); });
    if ($('#simLipBtn')) $('#simLipBtn').onclick = () => FCC.lippenSim(c, allPhotos(c), () => { if (active === c) render(); });
    $('#cPhotoInput').onchange = async e => {
      const files = [...e.target.files]; e.target.value = '';
      if (!files.length) return;
      const typ = cTyp;
      toast(files.length === 1 ? 'Foto wird hochgeladen …' : files.length + ' Fotos werden hochgeladen …');
      let ok = 0;
      for (const file of files) {
        try {
          const n = allPhotos(c).filter(p => p.typ === typ && p.datum === today()).length + 1;
          const p = await Store.addPhoto(c, file, `${today()}_${typ}_${n}.jpg`);
          c.fotos.push({ ...p, typ, datum: today() });
          ok++;
        } catch (err) { toast(err.message, true); }
      }
      if (ok) { try { await Store.save(c); } catch (err) { toast(err.message, true); } render(); toast(ok === 1 ? 'Foto gespeichert' : ok + ' Fotos gespeichert'); }
    };
    $$('#detail img[data-src]').forEach(async img => {
      const p = allPhotos(c, true).find(x => x.fileId === img.dataset.src);
      try { img.src = await Store.photoUrl(p); } catch (err) { img.alt = 'Foto lädt nicht'; }
    });
    if ($('#ausgBtn')) $('#ausgBtn').onclick = () => { zeigeAusgeblendet = !zeigeAusgeblendet; render(); };
    // Foto groß ansehen, ausblenden (bleibt gespeichert) oder löschen (geht in den Drive-Papierkorb)
    $$('#detail .thumb').forEach(t => t.onclick = () => {
      const src = t.querySelector('img').src; if (!src) return;
      const ort = fotoOrt(c, t.dataset.fid);
      if (!ort) { showPhoto(src); return; }
      const aus = !!ort.p.ausgeblendet;
      showPhoto(src, [
        ...(ort.p.typ === 'Nachher' && FCC.retusche ? [{ txt: 'Bearbeiten', fn: async () => retusche(c, ort.p, src) }] : []),
        { txt: aus ? 'Wieder einblenden' : 'Ausblenden', fn: async () => {
          const alt = ort.p.ausgeblendet;
          if (aus) delete ort.p.ausgeblendet; else ort.p.ausgeblendet = today();
          try { await Store.save(c); } catch (err) { if (alt) ort.p.ausgeblendet = alt; else delete ort.p.ausgeblendet; throw err; }
          render(); toast(aus ? 'Foto wieder eingeblendet' : 'Foto ausgeblendet. Unten bei „Ausgeblendete Fotos zeigen“ holst du es zurück.');
        } },
        { txt: 'Löschen', gefahr: true, frage: 'Wirklich löschen?', fn: async () => {
          const [weg] = ort.l.splice(ort.i, 1);
          try { await Store.save(c); } catch (err) { ort.l.splice(ort.i, 0, weg); throw err; }
          try { await Store.trash(weg.fileId); } catch (err) {}
          render(); toast('Foto gelöscht. Es liegt noch 30 Tage im Papierkorb von Google Drive.');
        } }
      ]);
    });
    // DSGVO Art. 15: alle gespeicherten Angaben zur Kundin als lesbares PDF im Studio-Design
    $('#auskunftBtn').onclick = e => { if (FCC.auskunftPdf) FCC.auskunftPdf(c, e.currentTarget, allPhotos(c, true)); };
    $('#docBtn').onclick = () => $('#docInput').click();
    $('#docInput').onchange = e => {
      const l = [...e.target.files]; e.target.value = ''; if (l.length) FCC.dokumentNeu(l, c.id);
    };
    $$('[data-pflege]').forEach(b => b.onclick = () => { const t = c.behandlungen.find(x => x.id === b.dataset.pflege); if (t && FCC.pflegeMail) FCC.pflegeMail(c, t, () => { if (active === c) render(); }); });
  }
  function back() { activeId = null; active = null; render(); }

  // ---------- Einwilligungen in der Akte ----------
  function einwilligungZeile(c) {
    if (!FCC.einwilligungen) return '';
    const e = FCC.einwilligungen(c);
    const chip = x => { const v = e[x.k].v; const cls = v === true ? 'ok' : v === false ? 'nein' : 'offen';
      return `<button type="button" class="ew-chip ${cls} ${ewOffen === x.k ? 'on' : ''}" data-ew="${x.k}" aria-expanded="${ewOffen === x.k}" title="${esc(x.lang)}"><i aria-hidden="true">${v === true ? '✓' : v === false ? '✕' : '?'}</i>${esc(x.l)}</button>`; };
    let det = '';
    if (ewOffen && e[ewOffen]) {
      const x = FCC.einwilligungTypen.find(t => t.k === ewOffen), o = e[ewOffen];
      const txt = o.v === true ? `Erteilt: ${o.quelle}${o.datum ? ', ' + fmt(o.datum) : ''}.` : o.v === false ? (o.widerruf ? `${o.quelle}.` : `Abgelehnt: ${o.quelle}${o.datum ? ', ' + fmt(o.datum) : ''}.`) : 'Noch keine Angabe in einem unterschriebenen Formular.';
      const knopf = (ewOffen === 'web' || ewOffen === 'mail' || ewOffen === 'news') && o.v === true ? `<button type="button" class="btn ghost small" id="ewWider">Widerruf eintragen</button>`
        : (ewOffen === 'mail' || ewOffen === 'news') && o.v !== true ? `<button type="button" class="btn small" id="ewHolen">Einwilligung einholen</button>`
        : o.widerruf ? `<button type="button" class="btn ghost small" id="ewWiderWeg">Widerruf zurücknehmen</button>` : '';
      det = `<div class="banner ew-det"><span><b>${esc(x.lang)}</b><br>${esc(txt)}</span>${knopf}</div>`;
    }
    return `<div class="ew-zeile"><span class="label">Einwilligungen</span><div class="ew-chips">${FCC.einwilligungTypen.map(chip).join('')}</div>${det}</div>`;
  }
  function einwilligungBinden(c) {
    $$('[data-ew]').forEach(b => b.onclick = () => { ewOffen = ewOffen === b.dataset.ew ? null : b.dataset.ew; render(); });
    const wd = $('#ewWider');
    if (wd) wd.onclick = e => {
      const b = e.currentTarget;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Wirklich? Widerruf heute eintragen'; return; }
      busy(b, 'Speichert …', async () => { c.widerrufe = c.widerrufe || {}; c.widerrufe[ewOffen] = today(); await Store.save(c); render(); toast('Widerruf eingetragen. Ab heute gilt: nein.', true); }).catch(() => {});
    };
    const ww = $('#ewWiderWeg');
    if (ww) ww.onclick = e => busy(e.currentTarget, 'Speichert …', async () => { delete (c.widerrufe || {})[ewOffen]; await Store.save(c); render(); toast('Widerruf entfernt'); }).catch(() => {});
    const ho = $('#ewHolen');
    if (ho) ho.onclick = () => FCC.formStart && FCC.formStart(c, ewOffen === 'news' ? 'angebote' : 'service', { u: { rerender: render } });
  }

  // ---------- Kundin anlegen/ändern ----------
  function sheetShell(title, sub, body, saveLabel) {
    $('#sheetRoot').innerHTML = `<div class="sheet-bg" id="bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head"><div class="wrap"><div>${sub ? `<span class="label">${esc(sub)}</span>` : ''}<h2>${esc(title)}</h2></div><button class="btn ghost small" id="cx">Schließen</button></div></div>
      ${body}
      <div class="sheet-foot"><div class="wrap"><button class="btn ghost" id="cx2">Abbrechen</button><button class="btn" id="save">${esc(saveLabel)}</button></div></div>
    </div></div>`;
    const close = () => { $('#sheetRoot').innerHTML = ''; };
    $('#cx').onclick = close; $('#cx2').onclick = close;
    return close;
  }

  // Instagram-Name ohne @ und ohne Link speichern (aus „https://instagram.com/name“ oder „@name“ wird „name“)
  const igName = v => { const m = String(v || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#\s]/)[0]; return /^[A-Za-z0-9._]{1,30}$/.test(m) ? m : ''; };
  function openCustomerSheet(c, pre) {
    const d = c || { vorname: '', nachname: '', telefon: '', email: '', allergien: '', blutverduenner: '', fragebogen: '', notiz: '', ...(pre || {}) };
    ['geburtsdatum', 'strasse', 'plz', 'ort', 'instagram'].forEach(k => { if (d[k] == null) d[k] = ''; });
    const close = sheetShell(c ? 'Daten ändern' : 'Neue Kundin', '', `<form class="wrap sec" id="cf"><div class="grid2">
      <div class="field"><label for="f-vn">Vorname *</label><input id="f-vn" autocomplete="off" value="${esc(d.vorname)}"></div>
      <div class="field"><label for="f-nn">Nachname *</label><input id="f-nn" autocomplete="off" value="${esc(d.nachname)}"></div>
      <div class="field"><label for="f-tel">Telefon</label><input id="f-tel" type="tel" value="${esc(d.telefon)}"></div>
      <div class="field"><label for="f-mail">E-Mail</label><input id="f-mail" type="email" value="${esc(d.email)}"></div>
      </div>${FCC.falt({ k: 'kundin-' + (c ? 'alt' : 'neu'), t: 'Weitere Angaben', u: 'Anschrift, Geburtsdatum, Instagram, Notiz', auf: !!c }, `<div class="grid2 kurz">
      <div class="field full"><label for="f-ig">Instagram</label><input id="f-ig" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="@name" value="${esc(d.instagram)}"></div>
      <div class="field full"><label for="f-gd">Geburtsdatum</label><input id="f-gd" type="date" value="${esc(d.geburtsdatum)}"></div>
      <div class="field full"><label for="f-str">Straße und Hausnummer</label><input id="f-str" value="${esc(d.strasse)}"></div>
      <div class="field"><label for="f-plz">PLZ</label><input id="f-plz" inputmode="numeric" value="${esc(d.plz)}"></div>
      <div class="field"><label for="f-ort">Ort</label><input id="f-ort" value="${esc(d.ort)}"></div>
      <div class="field full"><span class="flabel">Wie hat sie dich gefunden?</span><div class="chips" id="f-hk">${HERKUNFT.map(h => `<button type="button" class="chip ${(d.herkunft || []).includes(h) ? 'on' : ''}" data-hk="${esc(h)}" aria-pressed="${(d.herkunft || []).includes(h)}">${esc(h)}</button>`).join('')}</div></div>
      <div class="field full"><label for="f-notiz">Notiz zur Kundin</label><textarea id="f-notiz" rows="2">${esc(d.notiz)}</textarea></div>
      <details class="field full folge"><summary>Gesundheitsangaben von Hand ändern</summary>
        <p class="cmeta" style="margin:6px 0 0">Diese Angaben übernimmt die Kartei aus den unterschriebenen Formularen. Hier brauchst du nur etwas zu ändern, wenn eine Kundin noch auf Papier unterschrieben hat.</p>
        <div class="grid2">
          <div class="field"><label for="f-all">Allergien</label><input id="f-all" value="${esc(d.allergien)}"></div>
          <div class="field"><label for="f-bv">Blutverdünner</label><select id="f-bv">${['', 'nein', 'ja'].map(v => `<option value="${v}" ${d.blutverduenner === v ? 'selected' : ''}>${v || 'nicht gefragt'}</option>`).join('')}</select></div>
          <div class="field"><label for="f-fb">Fragebogen unterschrieben am</label><input id="f-fb" type="date" value="${esc(d.fragebogen)}"></div>
        </div></details>
    </div>`)}</form>`, 'Speichern');
    $$('#f-hk .chip').forEach(b => b.onclick = () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    $('#f-vn').focus();
    $('#save').onclick = e => {
      const v = { vorname: $('#f-vn').value.trim(), nachname: $('#f-nn').value.trim(), telefon: $('#f-tel').value.trim(), email: $('#f-mail').value.trim(), allergien: $('#f-all').value.trim(), blutverduenner: $('#f-bv').value, fragebogen: $('#f-fb').value, notiz: $('#f-notiz').value.trim(),
        instagram: igName($('#f-ig').value), geburtsdatum: $('#f-gd').value, strasse: $('#f-str').value.trim(), plz: $('#f-plz').value.trim(), ort: $('#f-ort').value.trim(),
        herkunft: [...$$('#f-hk .chip.on')].map(b => b.dataset.hk) };
      if (!v.vorname || !v.nachname) { toast('Bitte Vor- und Nachname eintragen.'); return; }
      busy(e.currentTarget, 'Speichert …', async () => {
        let target = c;
        if (c) Object.assign(c, v);
        else target = { id: uid(), erstellt: today(), behandlungen: [], dokumente: [], ...v };
        await Store.save(target);
        close();
        if (!c) { activeId = target.id; active = target; }
        render(); toast(c ? 'Gespeichert' : 'Kundin angelegt und in Google Kontakte eingetragen');
      }).catch(() => {});
    };
  }

  // ---------- Behandlungsbogen ----------
  function emptyTreatment(c, art, tag) {
    const f = FORMS[art];
    const t = { id: uid(), art, datum: tag || today(), nr: c.behandlungen.filter(b => b.art === art).length + 1, daten: {}, check: [], fotos: [], naechstes: '', notizen: '' };
    if (f.augen) t.augen = Object.fromEntries(Object.entries(EYE).map(([k, s]) => [k, { L: [], R: [] }]));
    f.sections.forEach(s => s.items.forEach(it => { if (it.chips && !it.single) t.daten[it.k] = []; }));
    // Was die Kundin heute digital unterschrieben hat, ist in der Checkliste schon abgehakt
    if (FCC.formChecks) t.check = FCC.formChecks(c, art, t.datum).filter(x => f.checks.includes(x));
    // TFP-Vertrag für heute unterschrieben: TFP ist schon ausgewählt
    if ((FCC.tfpVertrag && FCC.tfpVertrag(c, art, t.datum)) || (FCC.tfpPapier && FCC.tfpPapier(c, t.datum))) t.tfp = true;
    return t;
  }

  function openTreatmentSheet(c, art, existing, vor) {
    const f = FORMS[art];
    if (!f) { toast('Diese Behandlungsart kennt die Kartei nicht. Der Eintrag bleibt in Drive erhalten.', true); return; }
    const isNew = !existing;
    const prev = isNew ? lastOfArt(c, art) : null;
    const d = existing ? clone(existing) : emptyTreatment(c, art, vor && vor.datum);
    if (!existing && vor && vor.tfp) d.tfp = true;
    d.fotos = d.fotos || []; d.daten = d.daten || {}; d.check = d.check || [];
    alsListen(d, f);
    let uploading = 0;
    const altNr = String(d.nr), alt = { datum: d.datum, tfp: !!d.tfp };
    const sperre = !isNew && FCC.behSperre ? FCC.behSperre(c.id, { id: d.id, d: alt.datum }) : '';

    const has = (val, o) => Array.isArray(val) ? val.includes(o) : val === o;

    function eyeTable(k, i) {
      const s = EYE[k];
      return `<div class="sec wrap"><h3><span class="n">${i + 1}</span>${esc(s.t)}</h3>
        <table class="lr"><thead><tr><th></th><th>L</th><th>R</th></tr></thead><tbody>${s.o.map(o => `<tr><td>${esc(o)}</td>${['L', 'R'].map(eye => {
          const on = has(d.augen[k][eye], o);
          const was = prev && prev.augen && prev.augen[k] && has(prev.augen[k][eye], o);
          return `<td class="c"><button type="button" class="dot ${on ? 'on' : ''} ${!on && was ? 'prev' : ''}" data-eye="${eye}" data-k="${k}" data-o="${esc(o)}" aria-pressed="${on}" aria-label="${esc(s.t)} ${eye === 'L' ? 'links' : 'rechts'}: ${esc(o)}">${eye}</button></td>`;
        }).join('')}</tr>`).join('')}</tbody></table>
        ${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}</div>`;
    }

    function item(it) {
      if (it.show && !it.show(d.daten)) return '';
      const val = d.daten[it.k];
      const pv = prev && prev.daten ? prev.daten[it.k] : undefined;
      if (it.chips) {
        return `<div class="field full"><span class="flabel">${esc(it.l)}</span><div class="chips">${it.chips.map(o => {
          const on = has(val, o); const was = pv != null && has(pv, o);
          return `<button type="button" class="chip ${on ? 'on' : ''} ${!on && was ? 'prev' : ''}" data-k="${it.k}" data-o="${esc(o)}" aria-pressed="${on}">${esc(o)}</button>`;
        }).join('')}</div></div>`;
      }
      const type = it.date ? 'date' : 'text';
      const ph = pv ? `zuletzt: ${pv}` : '';
      // Haltbarkeit überschritten: deutlich warnen
      const alt = it.k === 'haltbar' && val && val < d.datum ? `<div class="note">Achtung: Haltbarkeit am ${fmt(val)} abgelaufen.</div>` : '';
      return `${materialChips(it.k)}<div class="field"><label for="d-${it.k}">${esc(it.l)}</label><input id="d-${it.k}" data-dk="${it.k}" type="${type}" ${it.num ? 'inputmode="decimal"' : ''} placeholder="${esc(ph)}" value="${esc(val || '')}">${alt}</div>`;
    }

    function photos(typ) {
      const list = d.fotos.filter(p => p.typ === typ && !p.ausgeblendet);
      return `<div class="phbox"><div class="row between"><span class="label">${typ}</span><button type="button" class="btn ghost small" data-photo="${typ}">+ Foto</button></div>
        <div class="thumbs">${list.length ? list.map(p => `<button type="button" class="thumb" data-fid="${esc(p.fileId)}" aria-label="Foto ${typ} vergrößern"><img alt="" data-src="${esc(p.fileId)}"></button>`).join('') : '<span class="cmeta">noch kein Foto</span>'}</div></div>`;
    }

    // Material aus der Bibliothek (Administration → Material): ein Tipp füllt Pigment, Charge und Haltbarkeit bzw. Gerät oder Nadel
    function materialChips(k) {
      if (art !== 'PMU' || !FCC.material) return '';
      const M = FCC.material();
      const ber = liste(d.daten.bereich);
      const passt = p => !p.bereich || p.bereich === 'Alle' || !ber.length || ber.some(b => b.startsWith(p.bereich) || (p.bereich === 'Lidstrich' && /^Lidstrich/.test(b)));
      const ab = p => FCC.ablaufTag && FCC.ablaufTag(p.ablauf) && FCC.ablaufTag(p.ablauf) < d.datum;
      // Favoriten zuerst, abgelaufene ganz hinten
      const fav = l => [...l].filter(x => !x.aus).sort((a, b) => (ab(a) ? 1 : 0) - (ab(b) ? 1 : 0) || (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || String(a.name).localeCompare(String(b.name), 'de'));
      let l = [], typ = '';
      if (k === 'pigment1') { l = fav(M.pigmente).filter(passt); typ = 'pig'; }
      else if (k === 'geraet') { l = fav(M.geraete); typ = 'ger'; }
      else if (k === 'nadel') { l = fav(M.nadeln); typ = 'nad'; }
      else return '';
      if (!l.length) return k === 'pigment1' && !(M.pigmente || []).length ? '<p class="cmeta field full" style="margin:0">Tipp: Lege deine Pigmente unter Administration → Material an. Dann reicht hier ein Tipp.</p>' : '';
      return `<div class="field full"><span class="flabel">${typ === 'pig' ? 'Aus deinem Material (Pigment 1, dann Pigment 2)' : typ === 'ger' ? 'Gerät aus deinem Material' : 'Nadel oder Modul aus deinem Material'}</span><div class="chips">${l.map(x => {
        const txt = typ === 'pig' ? (FCC.pigmentText ? FCC.pigmentText(x) : x.name) + (x.charge ? ' · ' + x.charge : '') : x.name;
        return `<button type="button" class="chip add${ab(x) ? ' mat-alt' : ''}" data-mat="${typ}|${esc(x.id)}" title="${ab(x) ? 'abgelaufen' : ''}">${typ === 'pig' && /^#[0-9a-f]{6}$/i.test(x.farbe || '') ? `<span class="mat-farbe" style="background:${x.farbe}"></span>` : ''}${esc(txt)}${ab(x) ? ' · abgelaufen' : ''}</button>`;
      }).join('')}</div></div>`;
    }

    const startNr = f.augen ? Object.keys(EYE).length : 0;
    function body() {
      return `<div class="wrap sec">
          <div class="grid2 kurz">
            <div class="field"><label for="t-datum">Datum</label><input id="t-datum" type="date" max="${today()}" value="${esc(d.datum)}" ${sperre ? 'disabled' : ''}></div>
            <div class="field"><label for="t-nr">Behandlung Nr.</label><input id="t-nr" inputmode="numeric" value="${esc(d.nr)}"></div>
            <div class="field"><label for="d-dauer">Dauer in Minuten</label><input id="d-dauer" data-dk="dauer" inputmode="numeric" placeholder="${prev && prev.daten && prev.daten.dauer ? 'zuletzt: ' + esc(prev.daten.dauer) : 'z. B. 60'}" value="${esc(d.daten.dauer || '')}"></div>
            <div class="field"><label for="d-preis">${d.tfp ? 'Üblicher Preis in € (nur zur Info)' : 'Preis in €'}</label><input id="d-preis" data-dk="preis" inputmode="decimal" placeholder="${prev && prev.daten && prev.daten.preis ? 'zuletzt: ' + esc(prev.daten.preis) : 'z. B. 350'}" value="${esc(d.daten.preis || '')}"></div>
          </div>
          <div class="field" style="margin-top:12px"><span class="flabel">Abrechnung</span><div class="chips" style="margin-top:0">
            <button type="button" class="chip ${d.tfp ? '' : 'on'}" data-tfp="0" aria-pressed="${!d.tfp}" ${sperre ? 'disabled' : ''}>Kundin bezahlt</button><button type="button" class="chip ${d.tfp ? 'on' : ''}" data-tfp="1" aria-pressed="${!!d.tfp}" ${sperre ? 'disabled' : ''}>TFP (kostenlos gegen Fotos)</button></div></div>
          ${sperre ? `<p class="cmeta" style="margin:8px 0 0">Datum und Abrechnung sind gesperrt. ${esc(sperre)}</p>` : ''}
          ${(d.verlauf || []).length ? `<p class="cmeta" style="margin:8px 0 0">${FCC.behVerlaufText(d).map(esc).join('<br>')}</p>` : ''}
          ${d.tfp && FCC.tfpHinweis ? FCC.tfpHinweis(c, art, d.datum) : ''}
          ${FCC.formBanner ? FCC.formBanner(c, art) : ''}
          ${prev ? `<div class="banner"><span>Letzte ${esc(art)}-Behandlung am ${fmt(prev.datum)}.${prev.naechstes ? ' <b>Nächstes Mal anders:</b> ' + esc(prev.naechstes) : ''}</span><button type="button" class="btn small" id="takeOver">Werte übernehmen</button></div>
          <div class="legend"><span class="dot prev"></span> gestrichelt = so war es beim letzten Mal</div>` : ''}
        </div>
        ${f.augen ? Object.keys(EYE).map(eyeTable).join('') : ''}
        ${f.sections.map((s, i) => `<div class="sec wrap"><h3><span class="n">${startNr + i + 1}</span>${esc(s.h)}</h3>${s.hint ? `<p class="cmeta" style="margin:6px 0 0">${esc(s.hint)}</p>` : ''}<div class="grid2">${s.items.map(item).join('')}</div></div>`).join('')}
        <div class="sec wrap"><h3><span class="n">${startNr + f.sections.length + 1}</span>Checkliste</h3>
          <div class="chips">${f.checks.map(x => `<button type="button" class="chip ${d.check.includes(x) ? 'on' : ''}" data-check="${esc(x)}" aria-pressed="${d.check.includes(x)}">${d.check.includes(x) ? '✓ ' : ''}${esc(x)}</button>`).join('')}</div>
        </div>
        <div class="sec wrap"><h3><span class="n">${startNr + f.sections.length + 2}</span>Fotos</h3>
          <input type="file" id="photoInput" accept="image/*" multiple hidden>
          <div class="grid2">${photos('Vorher')}${photos('Nachher')}${f.abgeheilt ? photos('Abgeheilt') : ''}</div>
          ${uploading ? `<p class="cmeta">${uploading === 1 ? '1 Foto wird' : uploading + ' Fotos werden'} hochgeladen …</p>` : ''}
        </div>
        <div class="sec wrap"><h3><span class="n">${startNr + f.sections.length + 3}</span>Notizen</h3>
          <div class="field" style="margin-top:10px"><label for="t-next">Nächstes Mal anders</label><textarea id="t-next" rows="2">${esc(d.naechstes)}</textarea></div>
          <div class="field" style="margin-top:10px"><label for="t-notes">Notizen</label><textarea id="t-notes" rows="2">${esc(d.notizen)}</textarea></div>
        </div>`;
    }

    function readInputs() {
      const g = id => document.getElementById(id);
      if (g('t-datum')) d.datum = g('t-datum').value || d.datum;
      if (g('t-nr')) d.nr = g('t-nr').value;
      $$('[data-dk]').forEach(i => { d.daten[i.dataset.dk] = i.value; });
      if (g('t-next')) d.naechstes = g('t-next').value;
      if (g('t-notes')) d.notizen = g('t-notes').value;
    }

    let close;
    function draw() {
      const sheet = $('.sheet'); const y = sheet ? sheet.scrollTop : 0;
      close = sheetShell(art, `${c.vorname} ${c.nachname}`, body(), 'Bogen speichern');
      $('.sheet').scrollTop = y;
      bind();
    }
    function redraw(fn) { readInputs(); fn(); draw(); }

    function bind() {
      $$('[data-tfp]').forEach(b => b.onclick = () => redraw(() => { if (b.dataset.tfp === '1') d.tfp = true; else delete d.tfp; }));
      // Anderes Datum: Häkchen aus Formularen und der Hinweis zum TFP-Vertrag richten sich nach dem neuen Tag
      $('#t-datum').onchange = () => { const vorher = d.datum; redraw(() => { if (isNew && FCC.formChecks && vorher !== d.datum) { const a = FCC.formChecks(c, art, vorher), n = FCC.formChecks(c, art, d.datum).filter(x => f.checks.includes(x)); d.check = [...new Set([...d.check.filter(x => !a.includes(x)), ...n])]; } }); };
      $$('.dot[data-eye]').forEach(b => b.onclick = () => redraw(() => {
        const { k, eye, o } = b.dataset;
        umschalten(d.augen[k][eye], o);
      }));
      $$('.chip[data-k]').forEach(b => b.onclick = () => redraw(() => {
        const { k, o } = b.dataset;
        const it = f.sections.flatMap(s => s.items).find(x => x.k === k);
        if (it.single) d.daten[k] = d.daten[k] === o ? '' : o;
        else umschalten(d.daten[k] = liste(d.daten[k]), o, it.solo);
      }));
      $$('.chip[data-check]').forEach(b => b.onclick = () => redraw(() => { const x = b.dataset.check; const i = d.check.indexOf(x); i >= 0 ? d.check.splice(i, 1) : d.check.push(x); }));
      $$('.chip[data-mat]').forEach(b => b.onclick = () => redraw(() => {
        const [typ, id] = b.dataset.mat.split('|'); const M = FCC.material();
        if (typ === 'pig') {
          const p = M.pigmente.find(x => x.id === id); if (!p) return;
          const txt = FCC.pigmentText(p);
          const slot = !d.daten.pigment1 || d.daten.pigment1 === txt ? 1 : 2;
          d.daten['pigment' + slot] = txt; d.daten['charge' + slot] = p.charge || '';
          const t = FCC.ablaufTag(p.ablauf);
          if (t && (!d.daten.haltbar || t < d.daten.haltbar || slot === 1)) d.daten.haltbar = t;
          if (t && t < d.datum) toast('Achtung: Dieses Pigment ist laut Bibliothek abgelaufen.', true);
          else toast('Pigment ' + slot + ' eingetragen');
        } else if (typ === 'ger') { const g = M.geraete.find(x => x.id === id); if (g) { d.daten.geraet = g.name + (g.typ ? ' (' + g.typ + ')' : ''); if (g.einstellung || g.hub) d.daten.stufe = [g.hub ? 'Hub ' + g.hub : '', g.einstellung].filter(Boolean).join(' · '); } }
        else if (typ === 'nad') { const n = M.nadeln.find(x => x.id === id); if (n) d.daten.nadel = n.name; }
      }));
      if (FCC.formBind) FCC.formBind($('.sheet'), c, art, () => { if (!$('.sheet')) return; redraw(() => FCC.formChecks(c, art, d.datum).forEach(x => { if (f.checks.includes(x) && !d.check.includes(x)) d.check.push(x); })); }, { rerender: render });
      const tk = $('#takeOver');
      if (tk) tk.onclick = () => redraw(() => {
        if (prev.augen) d.augen = clone(prev.augen);
        const resetKeys = f.sections.filter(s => s.result).flatMap(s => s.items.map(i => i.k));
        d.daten = clone(prev.daten || {});
        alsListen(d, f);
        resetKeys.forEach(k => { d.daten[k] = Array.isArray(d.daten[k]) ? [] : ''; });
        d.daten.dauer = '';
        toast('Werte vom ' + fmt(prev.datum) + ' übernommen. Bitte anpassen.');
      });
      // Fotos
      let photoTyp = 'Vorher';
      $$('[data-photo]').forEach(b => b.onclick = () => { photoTyp = b.dataset.photo; $('#photoInput').click(); });
      $('#photoInput').onchange = async e => {
        const files = [...e.target.files]; e.target.value = '';
        if (!files.length) return;
        const typ = photoTyp;
        readInputs(); uploading += files.length; draw();
        let ok = 0;
        for (const file of files) {
          try {
            const n = d.fotos.filter(p => p.typ === typ).length + 1;
            const p = await Store.addPhoto(c, file, `${d.datum}_${art.replace(/\s/g, '-')}_${typ}_${n}.jpg`);
            d.fotos.push({ ...p, typ });
            ok++;
          } catch (err) { toast(err.message, true); }
          uploading--;
          if ($('.sheet')) { readInputs(); draw(); }
        }
        if (ok) toast(ok === 1 ? 'Foto gespeichert' : ok + ' Fotos gespeichert');
      };
      $$('img[data-src]').forEach(async img => {
        const p = d.fotos.find(x => x.fileId === img.dataset.src);
        try { img.src = await Store.photoUrl(p); } catch (e) { img.alt = 'Foto lädt nicht'; }
      });
      $$('.thumb').forEach(t => t.onclick = () => {
        const src = t.querySelector('img').src; if (!src) return;
        const p = d.fotos.find(x => x.fileId === t.dataset.fid);
        if (!p || p.typ !== 'Nachher' || !FCC.retusche) { showPhoto(src); return; }
        showPhoto(src, [{ txt: 'Bearbeiten', fn: async () => retusche(c, p, src, neu => {
          const i = d.fotos.indexOf(p); d.fotos.splice(i >= 0 ? i + 1 : d.fotos.length, 0, neu);
          if ($('.sheet')) { readInputs(); draw(); }
        }) }]);
      });

      $('#save').onclick = e => {
        if (uploading) { toast('Bitte warten, bis das Foto hochgeladen ist.'); return; }
        readInputs();
        const datumNeu = d.datum !== alt.datum, tfpNeu = !!d.tfp !== alt.tfp;
        if ((isNew || datumNeu) && FCC.behDatumOk && !FCC.behDatumOk(d.datum)) { toast('Bitte ein gültiges Datum bis heute eintragen.', true); return; }
        busy(e.currentTarget, 'Speichert …', async () => {
          if (!isNew && (datumNeu || tfpNeu) && FCC.behSperre) {
            await FCC.behRechnungenFrisch();
            const s = FCC.behSperre(c.id, { id: d.id, d: alt.datum }); if (s) throw new Error('Nicht gespeichert. ' + s);
          }
          const i = c.behandlungen.findIndex(b => b.id === d.id);
          const before = clone(c);
          const sp = clone(d); // erst die Kopie ändern, damit ein zweiter Versuch nach einem Fehler sauber bleibt
          if (!isNew && FCC.behVermerk) FCC.behVermerk(sp, alt);
          if (i >= 0) c.behandlungen[i] = sp; else c.behandlungen.push(sp);
          if ((isNew || datumNeu) && String(d.nr) === altNr && FCC.behNummern) FCC.behNummern(c.behandlungen, art);
          if ((d.check.includes('Fragebogen unterschrieben') || d.check.includes('Einwilligung unterschrieben')) && !c.fragebogen) c.fragebogen = d.datum;
          try { await Store.save(c); }
          catch (err) { Object.assign(c, before); throw err; }
          if (isNew) akteTab = 'heute';
          close(); render(); toast('Bogen gespeichert');
        }).catch(() => {});
      };
    }
    draw();
  }

  // Nachher-Foto retuschieren (retusche.js). Das Original bleibt, das Ergebnis kommt direkt dahinter in dieselbe Liste
  // (Akte oder Behandlungsbogen). ziel: eigene Ablage, z. B. im offenen Bogen, der erst mit „Bogen speichern“ gesichert wird.
  function retusche(c, foto, src, ziel) {
    FCC.retusche({ src, titel: 'Nachher bearbeiten', meldung: ziel ? 'Bearbeitetes Foto ist im Bogen. Tipp unten auf „Bogen speichern“.' : '', speichern: async file => {
      const n = allPhotos(c, true).filter(p => p.bearbeitet && p.datum === today()).length + 1;
      const p = await Store.addPhoto(c, file, `${today()}_Nachher-bearbeitet_${n}.jpg`);
      const neu = { ...p, typ: 'Nachher', datum: today(), bearbeitet: foto.fileId };
      if (ziel) { ziel(neu); return; }
      const ort = fotoOrt(c, foto.fileId), liste = ort ? ort.l : (c.fotos = c.fotos || []);
      liste.splice(ort ? ort.i + 1 : liste.length, 0, neu);
      try { await Store.save(c); }
      catch (err) { liste.splice(liste.indexOf(neu), 1); try { await Store.trash(p.fileId); } catch (e) {} throw err; }
      if (active === c) render();
    } });
  }

  // Foto groß zeigen und zoomen (zwei Finger, Doppeltipp, Mausrad oder + / −). aktionen = [{ txt, fn, gefahr, frage }]: Knöpfe unter dem Foto
  function showPhoto(src, aktionen) {
    const o = document.createElement('div');
    o.className = 'lightbox';
    o.innerHTML = `<div class="lb-buehne"><img alt="Foto" src="${esc(src)}" draggable="false"></div>
      <div class="row" style="flex-wrap:wrap;justify-content:center;gap:10px">
        <button type="button" class="btn small ghost lb-hell lb-zoom" data-z="-1" aria-label="Verkleinern">−</button><button type="button" class="btn small ghost lb-hell lb-zoom" data-z="1" aria-label="Vergrößern">+</button>
        ${(aktionen || []).map((a, i) => `<button type="button" class="btn small ${a.gefahr ? 'lb-gefahr' : 'ghost lb-hell'}" data-a="${i}">${esc(a.txt)}</button>`).join('')}<button type="button" class="btn small" data-zu>Schließen</button></div>`;
    const zu = () => { o.remove(); document.removeEventListener('keydown', taste); };
    const taste = e => { if (e.key === '+') zoom(1.4); if (e.key === '-') zoom(1 / 1.4); };
    o.onclick = e => { if (e.target === o || e.target.closest('[data-zu]')) zu(); };
    o.querySelectorAll('[data-a]').forEach(b => b.onclick = ev => {
      ev.stopPropagation();
      const a = aktionen[Number(b.dataset.a)];
      if (a.frage && b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = a.frage; return; }
      busy(b, 'Speichert …', async () => { await a.fn(); zu(); }).catch(() => {});
    });
    document.body.append(o);
    document.addEventListener('keydown', taste);

    // Zoom und Verschieben: s = Vergrößerung, x/y = Verschiebung in Bildschirmpunkten
    const buehne = o.querySelector('.lb-buehne'), img = buehne.querySelector('img');
    let s = 1, x = 0, y = 0;
    const basis = () => { const r = img.getBoundingClientRect(); return { l: r.left - x, t: r.top - y, w: r.width / s, h: r.height / s }; };
    function setzen() {
      const b = buehne.getBoundingClientRect(), r = basis();
      if (s <= 1) { s = 1; x = 0; y = 0; }
      else { // nicht aus dem Bild heraus schieben
        const minX = Math.min(0, b.right - (r.l + r.w * s)), maxX = Math.max(0, b.left - r.l);
        const minY = Math.min(0, b.bottom - (r.t + r.h * s)), maxY = Math.max(0, b.top - r.t);
        x = Math.min(maxX, Math.max(minX, x)); y = Math.min(maxY, Math.max(minY, y));
      }
      img.style.transform = `translate(${x}px,${y}px) scale(${s})`;
      buehne.classList.toggle('gross', s > 1);
    }
    function zoom(f, px, py) {
      const r = basis(), b = buehne.getBoundingClientRect();
      if (px == null) { px = b.left + b.width / 2; py = b.top + b.height / 2; }
      const neu = Math.min(6, Math.max(1, s * f));
      // Punkt unter Finger oder Maus bleibt an seiner Stelle
      const ix = (px - r.l - x) / s, iy = (py - r.t - y) / s;
      x = px - r.l - ix * neu; y = py - r.t - iy * neu; s = neu;
      setzen();
    }
    o.querySelectorAll('[data-z]').forEach(b => b.onclick = ev => { ev.stopPropagation(); zoom(b.dataset.z === '1' ? 1.5 : 1 / 1.5); });
    buehne.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY); }, { passive: false });
    const finger = new Map();
    let start = null, letzterTipp = 0;
    buehne.addEventListener('pointerdown', e => {
      buehne.setPointerCapture(e.pointerId);
      finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (finger.size === 1) {
        const jetzt = Date.now();
        if (jetzt - letzterTipp < 300) { if (s > 1) { s = 1; setzen(); } else zoom(2.5, e.clientX, e.clientY); letzterTipp = 0; return; }
        letzterTipp = jetzt;
      }
      const p = [...finger.values()];
      start = { s, x, y, p: p.map(q => ({ ...q })), abstand: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 };
    });
    buehne.addEventListener('pointermove', e => {
      if (!finger.has(e.pointerId) || !start) return;
      finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const p = [...finger.values()];
      if (p.length > 1 && start.abstand) {
        const mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
        const f = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / start.abstand;
        s = start.s; x = start.x; y = start.y;
        zoom(f, mx, my);
      } else if (s > 1 && start.p.length === 1) {
        x = start.x + (p[0].x - start.p[0].x); y = start.y + (p[0].y - start.p[0].y); setzen();
      }
    });
    const los = e => { finger.delete(e.pointerId); const p = [...finger.values()]; start = p.length ? { s, x, y, p: p.map(q => ({ ...q })), abstand: 0 } : null; };
    buehne.addEventListener('pointerup', los); buehne.addEventListener('pointercancel', los);
    buehne.addEventListener('gesturestart', e => e.preventDefault()); // Safari: Seite nicht mitzoomen
  }

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const lb = $('.lightbox'); if (lb) { const z = lb.querySelector('[data-zu]'); if (z) z.click(); else lb.remove(); return; }
    if ($('#sheetRoot').innerHTML) $('#sheetRoot').innerHTML = '';
  });

  function render() { renderList(); renderDetail(); }

  // Modul „Kundenkartei“ anmelden. Andere Bereiche (z. B. die Übersicht) können darüber Kundinnen öffnen.
  window.FCC = window.FCC || {};
  // Von außen geöffnet (Suche, Kalender, Übersicht): immer beim Reiter „Heute“ beginnen
  FCC.openCustomer = id => { akteTab = 'heute'; FCC.show('kartei'); return openCustomer(id); };
  // Nach Änderungen in der Liste „Behandlungen“: die offene Akte neu lesen, sonst würde sie beim nächsten Speichern den alten Stand zurückschreiben
  FCC.akteNeuLesen = async ids => { if (activeId && ids.includes(activeId)) await openCustomer(activeId); };
  // Offene Akte nach einer Massenänderung neu lesen, ohne die Ansicht zu wechseln
  FCC.akteAuffrischen = async ids => { if (!activeId || !ids.includes(activeId)) return; const e = Store.list(true).find(x => x.id === activeId); if (!e || (e.archiv && !showArchiv)) { activeId = null; active = null; } render(); if (activeId) await openCustomer(activeId); };
  FCC.showPhoto = showPhoto;
  FCC.HERKUNFT = HERKUNFT;
  // Bogen für einen früheren Tag öffnen, z. B. nach dem Ablegen eines Papiervertrags
  FCC.bogenNachtragen = (cid, art, vor) => { if (active && active.id === cid) openTreatmentSheet(active, art, null, vor); };
  FCC.akteOffen = () => activeId;
  FCC.bogenZeilen = FCC_BOGEN_ZEILEN;
  FCC.toast = toast;
  FCC.newCustomer = pre => { FCC.show('kartei'); openCustomerSheet(null, pre && typeof pre === 'object' && !pre.target ? pre : null); };
  // Liste mit Filter öffnen, z. B. FCC.openList('Jetzt dran', e => …, 'zuletzt')
  FCC.openList = (label, test, sort) => {
    listFilter = test ? { label, test } : null; sortMode = sort || 'name';
    activeId = null; active = null; $('#search').value = '';
    FCC.show('kartei'); render();
  };

  // Chips über der Liste: Alle · Einwilligung offen · Darf gepostet werden · Mail-Erinnerung erlaubt
  function renderSchnellFilter(all, SF) {
    let el = document.getElementById('schnellFilter');
    if (!el) { el = document.createElement('div'); el.id = 'schnellFilter'; el.className = 'chips sf-chips'; $('#search').after(el); }
    const L = [['alle', 'Alle Kundinnen'], ['offen', 'Einwilligung offen'], ['web', 'Darf gepostet werden'], ['mail', 'Mail-Erinnerung erlaubt'], ['news', 'Angebote erlaubt']];
    el.hidden = showArchiv;
    el.innerHTML = `<select class="re-select" aria-label="Filter">${L.map(([k, l]) => `<option value="${k}" ${schnellFilter === k ? 'selected' : ''}>${esc(l)}${k === 'alle' ? '' : ' (' + all.filter(SF[k]).length + ')'}</option>`).join('')}</select>`;
    el.querySelector('select').onchange = e => { schnellFilter = e.target.value; renderList(); };
  }

  function renderFilterChip(n) {
    let el = document.getElementById('filterChip');
    if (!el) { el = document.createElement('div'); el.id = 'filterChip'; $('#search').before(el); }
    el.hidden = !listFilter;
    if (!listFilter) return;
    el.innerHTML = `<div class="banner" style="margin-top:0"><span><b>${esc(listFilter.label)}</b> · ${n} ${n === 1 ? 'Kundin' : 'Kundinnen'}</span><button class="btn ghost small" id="clearFilter">Filter aufheben</button></div>`;
    $('#clearFilter').onclick = () => { listFilter = null; sortMode = 'name'; renderList(); };
  }
  if (FCC.register) FCC.register({ id: 'kartei', titel: 'Kundenkartei', kurz: 'Kartei', el: 'main', order: 2, render: () => render(),
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17c.8-2 2-3 3.5-3s2.7 1 3.5 3M14.5 9.5h4M14.5 13h4"/></svg>' });

  // Hinweis „Zum Home-Bildschirm“ auf dem iPhone, solange die Kartei im Safari-Tab läuft
  (function installHint() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;
    let dismissed = false;
    try { dismissed = localStorage.getItem('fcc_hint_off') === '1'; } catch (e) {}
    if (!ios || standalone || dismissed) return;
    const h = $('#installHint');
    h.hidden = false;
    $('#hintClose').onclick = () => { h.hidden = true; try { localStorage.setItem('fcc_hint_off', '1'); } catch (e) {} };
  })();

  boot().catch(e => toast(e.message || String(e), true));
})();
