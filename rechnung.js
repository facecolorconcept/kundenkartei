// Modul „Rechnungen“: Rechnung schreiben, abschließen, als PDF ablegen, per Mail senden, als bezahlt abhaken.
// Ersetzt das Schreiben von Rechnungen in Lexware. Kleinunternehmerin nach § 19 UStG: keine Umsatzsteuer.
//
// Regeln, damit die Rechnungen sauber bleiben:
// - Ein Entwurf ist frei änderbar. Beim Abschließen bekommt die Rechnung ihre fortlaufende Nummer,
//   die Angaben werden eingefroren (Prüfsumme SHA-256) und das PDF landet in Drive unter „Rechnungen/<Jahr>“.
// - Eine abgeschlossene Rechnung lässt sich nie mehr ändern oder löschen. Fehler korrigiert eine Stornorechnung
//   (gleicher Betrag mit Minus), danach eine neue Rechnung.
// - Zahlungen (Karte über SumUp, bar, Überweisung) werden nur vermerkt, mit Datum. Das PDF bleibt, wie es war.
//   Bar heißt nur: Die Rechnung ist bar bezahlt. Die Kartei ist keine Kasse und zählt kein Wechselgeld (seit 03.12.2026, Katis Wunsch).
// - Testmodus (Administration): Rechnungen landen in einer eigenen Datei rechnungen-test.json, bekommen TEST-Nummern,
//   ein Wasserzeichen auf dem PDF, zählen nirgends mit und lassen sich jederzeit komplett löschen.
// Daten: Drive-Ordner „Administration“, Datei rechnungen.json (Liste, Einstellungen, eingelesene SumUp-Zahlungen).
(function () {
  'use strict';
  const FCC = window.FCC = window.FCC || {};
  const C = window.FCC_CONFIG || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const heute = () => iso(new Date());
  const jetzt = () => { const d = new Date(); return `${iso(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const plusTage = (d, n) => { const x = new Date(String(d).slice(0, 10) + 'T12:00'); x.setDate(x.getDate() + n); return iso(x); };
  const fmt = d => d ? String(d).slice(0, 10).split('-').reverse().join('.') : '–';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const toast = (m, l) => FCC.toast && FCC.toast(m, l);
  const zahl = v => { if (typeof v === 'number') return isFinite(v) ? v : null; let s = String(v == null ? '' : v).replace(/[^\d,.-]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; };
  const rund = n => Math.round((n || 0) * 100) / 100;
  const eur = n => (n || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const eurKurz = n => (n || 0).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';
  const kname = e => `${e.vorname || ''} ${e.nachname || ''}`.trim() || '(ohne Namen)';
  const dateiname = s => String(s || '').replace(/[^\wäöüÄÖÜß-]+/g, '-').replace(/^-|-$/g, '');
  const DATEI = 'rechnungen.json', DATEI_TEST = 'rechnungen-test.json';
  const demo = () => window.Store && Store.mode === 'demo';

  // Preisliste wie auf facecolorconcept.de (reguläre Preise ab 1.12.2026). Änderbar unter Einstellungen.
  const PREISE = [
    ['PMU', 'Beratung mit Vorzeichnung', 30], ['PMU', 'Powder Brows', 320], ['PMU', 'Aquarell Lips', 340], ['PMU', 'Nachbehandlung', 60],
    ['PMU', 'Auffrischung', 190], ['PMU', 'Korrektur alter Pigmentierung', 370],
    ['Brauen & Wimpern', 'Hybrid Brows', 55], ['Brauen & Wimpern', 'Brow Lift', 65], ['Brauen & Wimpern', 'Brow Lift + Hybrid Brows', 75],
    ['Brauen & Wimpern', 'Lash Lift', 65], ['Brauen & Wimpern', 'Lash Lift mit Färben', 75], ['Brauen & Wimpern', 'Fresh Look', 119], ['Brauen & Wimpern', 'Luxury Beauty', 149],
    ['Waxing', 'Waxing Oberlippe', 15], ['Waxing', 'Waxing Kinn', 15], ['Waxing', 'Waxing Wangen', 15], ['Waxing', 'Waxing Gesicht, einzelne Zone', 15],
    ['Waxing', 'Waxing Achseln', 20], ['Waxing', 'Waxing Bikinizone', 30], ['Waxing', 'Waxing Arme komplett', 45], ['Waxing', 'Waxing Beine bis Knie', 40], ['Waxing', 'Waxing Beine komplett', 65]
  ].map(([g, name, preis], i) => ({ id: 'l' + (i + 1), g, name, preis }));
  const GRUPPEN = ['PMU', 'Brauen & Wimpern', 'Waxing', 'Sonstiges'];
  const ZAHLARTEN = ['Karte (SumUp)', 'Bar', 'Überweisung'];
  const ZA_FRAGE = { 'Karte (SumUp)': 'Ja, mit Karte (SumUp)', 'Bar': 'Ja, bar erhalten', 'Überweisung': 'Ja, schon überwiesen' };
  const perArt = a => a === 'Bar' ? 'bar' : 'per ' + a;
  const EINST = { praefix: 'RE-', ziel: 0, steuernr: '', inhaber: C.INHABERIN_NAME || 'Katharina Perschka', iban: '', bic: '', bank: '', leistungen: PREISE, seit: '' };

  // ---------- Daten ----------
  // ECHT = echte Rechnungen, TESTD = Testrechnungen, D = was gerade bearbeitet wird (im Testmodus TESTD)
  let D = null, ECHT = null, TESTD = null;
  const testAn = () => !!(ECHT && ECHT.einst.testmodus);
  const datei = () => testAn() ? DATEI_TEST : DATEI;
  const normal = o => {
    o = o && typeof o === 'object' ? o : {};
    o.einst = Object.assign(JSON.parse(JSON.stringify(EINST)), o.einst || {});
    // Früherer Standard waren 14 Tage; seit 28.11.2026 sind Rechnungen sofort fällig (Katis Wunsch)
    if (o.einst.zielV !== 2) { o.einst.ziel = 0; o.einst.zielV = 2; }
    o.liste = Array.isArray(o.liste) ? o.liste : [];
    o.sumup = o.sumup && typeof o.sumup === 'object' ? o.sumup : {};
    return o;
  };
  // Testdaten nutzen Einstellungen und Preisliste der echten Rechnungen
  const testNormal = o => { o = normal(o); o.einst = ECHT.einst; return o; };
  // Läuft schon ein Laden, warten alle auf dasselbe Ergebnis (sonst sieht z. B. die Treuekarte eine halbe Liste)
  let laeuft = null;
  FCC.rechnungenLaden = neu => {
    if (laeuft) return laeuft;
    if (D && !neu) return Promise.resolve(D);
    laeuft = laden().finally(() => { laeuft = null; });
    return laeuft;
  };
  async function laden() {
    try { ECHT = normal(Store.adminLesen ? await Store.adminLesen(DATEI, null) : null); }
    catch (e) { if (!ECHT) ECHT = normal(null); if (!D) D = ECHT; throw e; }
    D = ECHT;
    if (demo() && !ECHT.liste.length && !ECHT.einst.steuernr) await demoFuellen();
    if (testAn()) { TESTD = testNormal(await Store.adminLesen(DATEI_TEST, null)); D = TESTD; } else TESTD = null;
    return D;
  }
  // Für andere Module (Marketing, Übersicht): immer nur die echten Rechnungen
  FCC.rechnungen = () => (ECHT ? ECHT.liste : []);
  // Für den Jahresabschluss (belege.js): nur Nummer, Tag, Betrag und Zahlart. Bewusst ohne Namen und ohne Akte.
  // Es zählt nur, wann Geld fließt (§ 11 EStG). Storniert nach Bezahlung:
  //  geld.zurueck = Datum → Einnahme bleibt am Zahltag, Minus am Tag der Rückzahlung
  //  geld.zurueck = ''    → kein Geld zurück, es gehört zu einer anderen Rechnung: diese hier zählt gar nicht
  //  ohne geld (Stornos vor dem 27.12.2026) → wie früher Minus am Stornotag
  const rueckTag = r => r.storniert.geld ? r.storniert.geld.zurueck : r.storniert.datum;
  const einnahmen = liste => liste.filter(r => r.nr && r.typ !== 'storno' && r.bezahlt && r.summe && !(r.storniert && !rueckTag(r))).flatMap(r => [
    { nr: r.nr, datum: r.bezahlt.datum, betrag: r.summe, art: r.bezahlt.art },
    ...(r.storniert ? [{ nr: r.storniert.nr, datum: rueckTag(r), betrag: -r.summe, art: 'Storno zu ' + r.nr }] : [])]);
  FCC.steuernummer = () => (ECHT && ECHT.einst.steuernr) || ''; // für die ELSTER-Seite in belege.js
  FCC.einnahmen = () => einnahmen(ECHT ? ECHT.liste : []);
  // Nachweis zur Rechnungsnummer: das abgelegte PDF aus Drive, sonst neu erzeugt aus den eingefrorenen Angaben
  FCC.einnahmeBeleg = async nr => {
    const r = ECHT && ECHT.liste.find(x => x.nr === nr); if (!r) return null;
    if (r.pdf && r.pdf.fileId && Store.belegDatei && !demo()) { try { return await Store.belegDatei(r.pdf.fileId); } catch (e) { console.warn(e); } }
    return pdfBauen(r);
  };
  FCC.rechnungOeffnen = nr => { const r = D && D.liste.find(x => x.nr === nr); if (r) ansehen(r.id); };
  // Für die Datenauskunft: nur Rechnungen, die genau zu dieser Akte gehören
  FCC.rechnungenVon = kid => (ECHT && kid ? ECHT.liste : []).filter(r => r.nr && r.kid === kid).sort((a, b) => a.datum < b.datum ? -1 : 1)
    .map(r => ({ nr: r.nr, datum: r.datum, text: (r.pos || []).map(p => p.text).join(', '), betrag: eur(r.summe), status: STATUS[status(r)][0] + (r.bezahlt ? `${r.storniert ? ', bezahlt' : ''} am ${fmt(r.bezahlt.datum)} ${perArt(r.bezahlt.art)}` : '') }));
  // Für die Treuekarte (marketing.js): bezahlte, echte Besuche einer Kundin. Nur Datum und Rechnungsnummer,
  // keine Behandlungen. Storno, Test und Gutscheinkauf zählen nicht.
  FCC.treueBesuche = kid => (ECHT && kid ? ECHT.liste : []).filter(r => r.nr && r.kid === kid && r.typ !== 'storno' && !r.storniert && !r.test && r.bezahlt && !r.gutscheinVerkauf)
    .map(r => ({ nr: r.nr, datum: String(r.leistungsdatum || r.datum).slice(0, 10), gs: r.gutschein ? r.gutschein.nr : '' }));
  const treueMelden = async kid => { if (!kid || !FCC.treueNachRechnung) return; try { const g = await FCC.treueNachRechnung(kid); if (g) toast(`Treuekarte voll: ${g.leistung} geschenkt, Gutschein ${g.nr} liegt im Marketing.`); } catch (e) { console.warn(e); } };
  // Jede Änderung: zuerst den aktuellen Stand aus Drive holen (falls am iPad oder Notebook inzwischen etwas dazukam),
  // dann ändern und speichern. So geht nichts verloren und keine Nummer wird doppelt vergeben.
  async function aendern(fn) {
    const test = testAn(), name = datei();
    try { const f = await Store.adminLesen(name, null); if (f || test) { D = test ? testNormal(f) : normal(f); if (test) TESTD = D; else ECHT = D; } }
    catch (e) { throw new Error('Rechnungen konnten nicht geladen werden: ' + e.message); }
    const erg = await fn(D);
    await Store.adminSchreiben(name, test ? Object.assign({}, D, { einst: undefined }) : D);
    return erg;
  }
  // Einstellungen gehören immer zu den echten Rechnungen, auch im Testmodus
  async function aendernEcht(fn) {
    try { const f = await Store.adminLesen(DATEI, null); if (f) ECHT = normal(f); } catch (e) { throw new Error('Rechnungen konnten nicht geladen werden: ' + e.message); }
    const erg = await fn(ECHT);
    await Store.adminSchreiben(DATEI, ECHT);
    if (TESTD) TESTD.einst = ECHT.einst; else D = ECHT;
    return erg;
  }

  // ---------- Testmodus (wird in der Administration ein- und ausgeschaltet) ----------
  FCC.rechnungTest = {
    an: testAn,
    anzahl: () => (TESTD ? TESTD.liste.length : 0),
    async schalten(an) {
      await FCC.rechnungenLaden();
      await aendernEcht(E => { E.einst.testmodus = !!an; });
      await FCC.rechnungenLaden(true);
      nachAenderung();
    },
    // Alle Testrechnungen löschen, auch die Test-PDFs in Drive (Papierkorb)
    async leeren() {
      await FCC.rechnungenLaden();
      let f = null; try { f = await Store.adminLesen(DATEI_TEST, null); } catch (e) {}
      const liste = (f && Array.isArray(f.liste)) ? f.liste : [];
      for (const r of liste) { if (r.pdf && r.pdf.fileId && Store.trash) { try { await Store.trash(r.pdf.fileId); } catch (e) { console.warn(e); } } }
      await Store.adminSchreiben(DATEI_TEST, { liste: [], sumup: {} });
      if (TESTD) { TESTD.liste = []; TESTD.sumup = {}; }
      nachAenderung();
      return liste.length;
    }
  };
  const finde = id => D.liste.find(r => r.id === id);

  // ---------- Rechnen und Status ----------
  const summe = pos => rund((pos || []).reduce((a, p) => a + (zahl(p.menge) || 0) * (zahl(p.preis) || 0), 0));
  const zielTage = r => zahl(r.ziel) != null ? zahl(r.ziel) : 0;
  const faellig = r => plusTage(r.datum || heute(), zielTage(r));
  // „überfällig“ zeigt die Kartei bei sofort fälligen Rechnungen erst nach 14 Tagen an (Zeit für Überweisungen)
  const mahnAb = r => zielTage(r) > 0 ? faellig(r) : plusTage(r.datum || heute(), 14);
  function status(r) {
    if (r.typ === 'storno') return 'storno';
    if (!r.nr) return 'entwurf';
    if (r.storniert) return 'storniert';
    if (r.bezahlt) return 'bezahlt';
    return mahnAb(r) < heute() ? 'ueberfaellig' : 'offen';
  }
  const STATUS = { entwurf: ['Entwurf', ''], offen: ['offen', 'warn'], ueberfaellig: ['überfällig', 'bad'], bezahlt: ['bezahlt', 'ok'], storniert: ['storniert', ''], storno: ['Storno', ''] };
  const pill = r => { const [l, k] = STATUS[status(r)]; return `${r.test ? '<span class="pill re-tp">Test</span> ' : ''}<span class="pill ${k}">${esc(l)}</span>`; };
  const istOffen = r => ['offen', 'ueberfaellig'].includes(status(r));

  async function pruefsumme(r) {
    const k = { nr: r.nr, typ: r.typ, datum: r.datum, leistungsdatum: r.leistungsdatum, kunde: r.kunde, pos: r.pos, summe: r.summe, zahlung: r.pdfZahlung || '', stornoVon: r.stornoVon || '', studio: r.studio, ...(r.hv ? { grund: r.grund || '', stornoVonNr: r.stornoVonNr || '' } : {}) };
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(k)));
    return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
  }
  async function unveraendert(r) { return !r.hash || (await pruefsumme(r)) === r.hash; }

  // Fortlaufende Nummer je Jahr, z. B. RE-2026-001
  function naechsteNr(jahr) {
    const pre = (testAn() ? 'TEST-' : (D.einst.praefix || '')) + jahr + '-';
    const max = D.liste.filter(r => r.nr && r.nr.startsWith(pre)).reduce((m, r) => Math.max(m, parseInt(r.nr.slice(pre.length), 10) || 0), 0);
    return pre + String(max + 1).padStart(3, '0');
  }

  // Was fehlt noch, bevor die Rechnung abgeschlossen werden darf? (Pflichtangaben nach § 14 UStG, bis 250 € reicht weniger)
  function fehlt(r) {
    const f = [];
    const k = r.kunde || {};
    if (!k.name) f.push('Name der Kundin');
    if (!(r.pos || []).length || r.pos.some(p => !String(p.text || '').trim())) f.push('Leistung');
    if ((r.pos || []).some(p => zahl(p.preis) == null || zahl(p.menge) == null)) f.push('Preis und Menge');
    if (!r.leistungsdatum) f.push('Datum der Behandlung');
    if (summe(r.pos) > 250) {
      if (!k.strasse || !k.plz || !k.ort) f.push('Anschrift der Kundin (Pflicht ab 250 €)');
      if (!D.einst.steuernr) f.push('deine Steuernummer (Pflicht ab 250 €, unter Einstellungen)');
    }
    if (summe(r.pos) < 0 || (summe(r.pos) === 0 && !r.gutschein)) f.push('Betrag über 0 €');
    return f;
  }

  const studioJetzt = () => {
    const K = FCC.pdfKit && FCC.pdfKit.S || {};
    return { name: K.name || C.STUDIO || 'Facecolorconcept', inh: K.inh || C.INHABERIN_NAME || 'Katharina Perschka', adr: K.adr || C.ADRESSE || '',
      tel: K.tel || '', mail: K.mail || 'info@facecolorconcept.de', web: K.web || 'facecolorconcept.de', steuernr: D.einst.steuernr || '',
      konto: { inhaber: D.einst.inhaber || '', iban: D.einst.iban || '', bic: D.einst.bic || '', bank: D.einst.bank || '' } };
  };
  const zahlungsText = r => r.typ === 'storno' ? 'Der Betrag wird verrechnet oder zurückgezahlt.'
    : r.bezahlt ? `Betrag am ${fmt(r.bezahlt.datum)} ${perArt(r.bezahlt.art)} erhalten. Vielen Dank!`
    : zielTage(r) > 0 ? `Bitte überweise den Betrag bis ${fmt(faellig(r))} mit der Rechnungsnummer ${r.nr} als Verwendungszweck.`
    : `Der Betrag ist sofort fällig. Bitte überweise ihn mit der Rechnungsnummer ${r.nr} als Verwendungszweck. Geht innerhalb von 30 Tagen nach Zugang dieser Rechnung keine Zahlung ein, kommst du ohne weitere Mahnung in Zahlungsverzug.`;

  // ---------- PDF im Design von Facecolorconcept ----------
  async function pdfBauen(r) {
    const K = FCC.pdfKit; if (!K) throw new Error('PDF-Baukasten fehlt (formulare.js).');
    const { breite, hex } = K; const F = K.farben; const S = r.studio || studioJetzt();
    const kopf = await K.briefkopf();
    const PW = 595.28, PH = 841.89, L = 56, R = PW - 56, UNTEN = 92;
    const seiten = []; let s = null, y = 0;
    const neueSeite = () => { s = []; seiten.push(s); y = PH - 132; };
    const t = (x, yy, text, size, f, farbe, rechts) => { text = String(text == null ? '' : text); const xx = rechts ? x - breite(text, size, f) : x; s.push(`BT /F${f || 0} ${size} Tf ${farbe || F.INK} rg ${xx.toFixed(2)} ${yy.toFixed(2)} Td ${hex(text)} Tj ET`); };
    const linie = (x1, y1, x2, y2, farbe, lw) => s.push(`${farbe || F.LINIE} RG ${lw || 0.6} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
    const flaeche = (x, yy, ww, hh, farbe) => s.push(`${farbe} rg ${x.toFixed(2)} ${yy.toFixed(2)} ${ww.toFixed(2)} ${hh.toFixed(2)} re f`);
    const kurz = (str, max, size, f) => { str = String(str); if (breite(str, size, f) <= max) return str; while (str.length > 1 && breite(str + '…', size, f) > max) str = str.slice(0, -1); return str + '…'; };
    const umbrechen = (text, size, f, max) => { const out = []; String(text).split('\n').forEach(abs => { let z = ''; abs.split(' ').forEach(w => { const n = z ? z + ' ' + w : w; if (breite(n, size, f) > max && z) { out.push(z); z = w; } else z = n; }); out.push(z); }); return out; };
    const k = r.kunde || {}; const storno = r.typ === 'storno'; const test = !!r.test;

    neueSeite();
    // Absenderzeile und Anschrift
    const abs = `${S.inh} · ${S.adr.replace(', ', ' · ')}`; t(L, y, kurz(abs, 280, 7), 7, 0, F.GRAU); linie(L, y - 3, L + Math.min(280, breite(abs, 7)), y - 3, F.LINIE, 0.4);
    let ya = y - 20;
    [k.name, k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).forEach((z, i) => { t(L, ya, kurz(z, 250, 10.5, i ? 0 : 1), 10.5, i ? 0 : 1); ya -= 14; });
    // Rechnungsangaben rechts
    const info = [[storno ? 'Storno-Nr.' : 'Rechnungsnummer', r.nr], [storno ? 'Datum' : 'Rechnungsdatum', fmt(r.datum)], ['Leistungsdatum', fmt(r.leistungsdatum)]];
    if (storno) info.push(['zur Rechnung', r.stornoVonNr || '']);
    else if (!r.bezahlt) info.push(zielTage(r) > 0 ? ['Zahlbar bis', fmt(faellig(r))] : ['Fällig', 'sofort']);
    let yi = y;
    info.forEach(([a, b]) => { t(R - 190, yi, a, 8.5, 0, F.GRAU); t(R, yi, b, 9.5, 1, F.INK, true); yi -= 15; });
    y = Math.min(ya, yi) - 34;
    // Titel und Einleitung
    t(L, y, (test ? 'Test-' : '') + (storno ? 'Stornorechnung' : 'Rechnung'), 20, 1, F.INK); y -= 10; linie(L, y, L + 40, y, F.GOLD, 1.3); y -= 22;
    const vor = String(k.name || '').split(' ')[0];
    const intro = storno ? `Hiermit storniere ich die Rechnung ${r.stornoVonNr} vom ${fmt(r.stornoVonDatum)} vollständig.${r.hv && r.grund ? ' Grund: ' + r.grund : ''}`
      : `${vor ? 'Hallo ' + vor + ', v' : 'V'}ielen Dank für deinen Besuch. Für meine Leistung berechne ich dir:`;
    umbrechen(intro, 10, 0, R - L).forEach(z => { t(L, y, z, 10); y -= 14; }); y -= 10;
    // Tabelle
    const sp = { pos: L + 6, txt: L + 34, menge: R - 175, ep: R - 90, ges: R - 6 };
    flaeche(L, y - 7, R - L, 21, F.ZART);
    t(sp.pos, y, 'Pos.', 8, 1, F.GRAU); t(sp.txt, y, 'Leistung', 8, 1, F.GRAU); t(sp.menge, y, 'Menge', 8, 1, F.GRAU, true); t(sp.ep, y, 'Einzelpreis', 8, 1, F.GRAU, true); t(sp.ges, y, 'Betrag', 8, 1, F.GRAU, true);
    y -= 24;
    (r.pos || []).forEach((p, i) => {
      const z = umbrechen(p.text, 10, 0, sp.menge - sp.txt - 40);
      if (y - z.length * 13 < UNTEN + 120) { neueSeite(); }
      const m = zahl(p.menge) || 0, e = zahl(p.preis) || 0;
      t(sp.pos, y, String(i + 1), 10, 0, F.GRAU);
      z.forEach((zz, j) => t(sp.txt, y - j * 13, zz, 10));
      t(sp.menge, y, m.toLocaleString('de-DE'), 10, 0, F.INK, true); t(sp.ep, y, eur(e), 10, 0, F.INK, true); t(sp.ges, y, eur(rund(m * e)), 10, 0, F.INK, true);
      y -= z.length * 13 + 6; linie(L, y + 2, R, y + 2, F.LINIE, 0.4); y -= 10;
    });
    // Summe
    y -= 4; flaeche(R - 230, y - 9, 230, 26, F.ZART); linie(R - 230, y + 17, R, y + 17, F.GOLD, 1);
    t(R - 220, y, 'Gesamtbetrag', 11, 1, F.INK); t(sp.ges, y, eur(r.summe), 12.5, 1, F.BRONZE, true); y -= 36;
    // Pflichthinweis Kleinunternehmerin und Zahlung
    t(L, y, r.hv ? 'Steuerfrei nach § 19 UStG (Kleinunternehmerregelung).' : 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.', 9.5, 1, F.INK); y -= 18;
    umbrechen(r.pdfZahlung || zahlungsText(r), 9.5, 0, R - L).forEach(z => { t(L, y, z, 9.5); y -= 13; });
    if (!storno && !r.bezahlt && S.konto && S.konto.iban) {
      y -= 6; flaeche(L, y - 44, 260, 54, F.ZART);
      [['Kontoinhaberin', S.konto.inhaber], ['IBAN', S.konto.iban], ['BIC', S.konto.bic], ['Bank', S.konto.bank]].filter(x => x[1]).forEach(([a, b], i) => { t(L + 10, y - 2 - i * 12, a, 8, 0, F.GRAU); t(L + 85, y - 2 - i * 12, b, 9, 1, F.INK); });
      y -= 58;
    }
    y -= 14; t(L, y, 'Liebe Grüße', 10); y -= 14; t(L, y, S.inh, 10, 1); y -= 14;
    // Kopf, Fuß und Prüfsumme auf jeder Seite
    const kh = (R - L) * kopf.h / kopf.w;
    seiten.forEach((p, i) => {
      s = p;
      // Testrechnung: großes Wasserzeichen schräg über die Seite (zuerst gezeichnet, liegt also unter dem Text)
      if (test) { const wz = 'TEST · KEINE GÜLTIGE RECHNUNG', gr = 34, c = Math.cos(Math.PI / 5), si = Math.sin(Math.PI / 5), wb = breite(wz, gr, 1); p.unshift(`BT /F1 ${gr} Tf 0.94 0.84 0.82 rg ${c.toFixed(4)} ${si.toFixed(4)} ${(-si).toFixed(4)} ${c.toFixed(4)} ${(PW / 2 - c * wb / 2).toFixed(2)} ${(PH / 2 - si * wb / 2).toFixed(2)} Tm ${hex(wz)} Tj ET`); }
      s.push(`q ${(R - L).toFixed(2)} 0 0 ${kh.toFixed(2)} ${L} ${(PH - 30 - kh).toFixed(2)} cm /Im0 Do Q`);
      linie(L, PH - 40 - kh, R, PH - 40 - kh, F.GOLD, 0.9);
      linie(L, 66, R, 66, F.GOLD, 0.6);
      t(L, 54, `${S.name} ${S.inh} · ${S.adr}`, 7.4, 0, F.GRAU);
      t(L, 43, [S.tel, S.mail, S.web].filter(Boolean).join(' · '), 7.4, 0, F.GRAU);
      t(L, 32, S.steuernr ? 'Steuernummer ' + S.steuernr : 'Kleinunternehmerin nach § 19 UStG', 7.4, 0, F.GRAU);
      t(R, 54, `${storno ? 'Storno' : 'Rechnung'} ${r.nr}`, 7.4, 0, F.GRAU, true);
      t(R, 43, `Seite ${i + 1} von ${seiten.length}`, 7.4, 0, F.GRAU, true);
      if (r.hash) t(R, 32, 'Prüfsumme ' + r.hash.slice(0, 16), 6.4, 0, F.GRAU, true);
    });
    // Datei zusammensetzen
    const enc = new TextEncoder(); const teile = []; const offs = []; let len = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; teile.push(b); len += b.length; };
    const obj = (id, f) => { offs[id] = len; push(id + ' 0 obj\n'); f(); push('\nendobj\n'); };
    push('%PDF-1.4\n');
    const n = seiten.length, S0 = 7;
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => push(`<< /Type /Pages /Count ${n} /Kids [${seiten.map((_, i) => (S0 + i * 2) + ' 0 R').join(' ')}] >>`));
    ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique'].forEach((f, i) => obj(3 + i, () => push(`<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)));
    obj(6, () => { push(`<< /Type /XObject /Subtype /Image /Width ${kopf.w} /Height ${kopf.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${kopf.data.length} >>\nstream\n`); push(kopf.data); push('\nendstream'); });
    seiten.forEach((p, i) => {
      const id = S0 + i * 2; const inhalt = p.join('\n');
      obj(id, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F0 3 0 R /F1 4 0 R /F2 5 0 R >> /XObject << /Im0 6 0 R >> >> /Contents ${id + 1} 0 R >>`));
      obj(id + 1, () => push(`<< /Length ${enc.encode(inhalt).length} >>\nstream\n${inhalt}\nendstream`));
    });
    const infoId = S0 + n * 2;
    obj(infoId, () => push(`<< /Title ${hex((test ? 'Test-' : '') + (storno ? 'Stornorechnung ' : 'Rechnung ') + r.nr)} /Author ${hex(S.name + ' ' + S.inh)} /Producer (Facecolorconcept Kartei) >>`));
    const xref = len;
    let xr = `xref\n0 ${infoId + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= infoId; i++) xr += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    push(xr + `trailer\n<< /Size ${infoId + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(teile, { type: 'application/pdf' });
  }
  const pdfName = r => `${r.nr}_${dateiname((r.kunde || {}).name)}.pdf`;
  FCC.rechnungPdf = pdfBauen; // für Tests
  // Für andere Module (Marketing): Rechnung mit Vorlage öffnen, Preisliste lesen
  FCC.rechnungNeu = v => bearbeiten(v);
  FCC.rechnungAusBehandlung = (kid, bid) => ausBehandlung(kid, bid);
  // Braucht diese Behandlung noch eine Rechnung? (Karte „Nach der Behandlung“)
  FCC.rechnungOffen = (kid, b) => !b.tfp && !!D && !hatRechnung(kid, b.id) && (D.einst.seit ? b.d >= D.einst.seit : b.d >= plusTage(heute(), -3));
  FCC.rechnungLeistungen = () => (D ? D.einst.leistungen : PREISE);

  async function pdfAblegen(r) {
    if (demo() || !Store.folder || !Store.upload) return;
    const ord = await Store.folder('Rechnungen', Store.rootId);
    const jahr = await Store.folder(r.test ? 'Test' : String(r.datum).slice(0, 4), ord);
    const f = await Store.upload({ name: pdfName(r), parent: jahr, mime: 'application/pdf', data: await pdfBauen(r) });
    return { fileId: f.id, link: f.webViewLink || '' };
  }
  async function pdfZeigen(r, btn) {
    try {
      if (btn) { btn.disabled = true; btn.textContent = 'PDF …'; }
      if (!(await unveraendert(r))) toast('Achtung: Die gespeicherten Angaben passen nicht mehr zur Prüfsumme.', true);
      const file = new File([await pdfBauen(r)], pdfName(r), { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPad|iPhone|Macintosh/.test(navigator.userAgent) && 'ontouchend' in document) { try { await navigator.share({ files: [file], title: pdfName(r) }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      toast('PDF heruntergeladen');
    } catch (e) { toast('PDF konnte nicht erstellt werden: ' + (e.message || e), true); }
    finally { if (btn) { btn.disabled = false; btn.textContent = 'PDF'; } }
  }

  // ---------- Abschließen, bezahlt, Storno ----------
  async function abschliessen(entwurf) {
    const f = fehlt(entwurf); if (f.length) throw new Error('Es fehlt noch: ' + f.join(', ') + '.');
    const r = await aendern(async () => {
      let x = finde(entwurf.id);
      if (!x) { x = entwurf; D.liste.push(x); } else Object.assign(x, entwurf);
      if (x.nr) throw new Error('Diese Rechnung ist schon abgeschlossen.');
      if (testAn()) x.test = true; else delete x.test;
      x.datum = heute(); x.nr = naechsteNr(x.datum.slice(0, 4)); x.ziel = zahl(D.einst.ziel) != null ? zahl(D.einst.ziel) : 0;
      x.pos = x.pos.map(p => ({ text: String(p.text).trim(), menge: zahl(p.menge), preis: rund(zahl(p.preis)) }));
      x.summe = summe(x.pos); x.studio = studioJetzt(); x.pdfZahlung = zahlungsText(x);
      x.hv = 2; x.hash = await pruefsumme(x);
      x.log = (x.log || []).concat({ zeit: jetzt(), was: 'abgeschlossen' + (x.bezahlt ? ', bezahlt ' + x.bezahlt.art : '') });
      if (!D.einst.seit && !x.test) D.einst.seit = x.leistungsdatum;
      return x;
    });
    try { const ab = await pdfAblegen(r); if (ab) await aendern(() => { const x = finde(r.id); if (x) x.pdf = ab; }); }
    catch (e) { toast('Rechnung ist gespeichert, das PDF liegt aber noch nicht in Drive: ' + e.message, true); }
    return finde(r.id) || r;
  }
  async function alsBezahlt(id, art, datum, code) {
    return aendern(() => {
      const x = finde(id); if (!x || !x.nr || x.storniert || x.typ === 'storno') throw new Error('Diese Rechnung kann nicht als bezahlt markiert werden.');
      x.bezahlt = { art, datum: datum || heute(), ...(code ? { sumup: code } : {}) };
      x.log = (x.log || []).concat({ zeit: jetzt(), was: `bezahlt am ${fmt(x.bezahlt.datum)} (${art})` });
      if (code) D.sumup[code] = Object.assign(D.sumup[code] || {}, { rid: id });
      return x;
    }).then(async x => { if (x && !x.test) await treueMelden(x.kid); return x; });
  }
  async function bezahltZurueck(id) {
    return aendern(() => { const x = finde(id); if (!x || !x.bezahlt) return x; const alt = x.bezahlt; if (alt.sumup && D.sumup[alt.sumup]) delete D.sumup[alt.sumup].rid; delete x.bezahlt; x.log = (x.log || []).concat({ zeit: jetzt(), was: 'Zahlung zurückgenommen (war ' + alt.art + ')' }); return x; });
  }
  // Storno statt Löschen: Das Original bleibt unverändert, dazu kommt eine Gegenrechnung mit eigener Nummer.
  // neu: braucht die Behandlung danach eine neue Rechnung? false = nicht mehr unter „Noch keine Rechnung“
  async function stornieren(id, grund, neu, geld) {
    grund = String(grund || '').trim(); if (!grund) throw new Error('Bitte gib einen Grund an. Er gehört zum Nachweis.');
    const st = await aendern(async () => {
      const x = finde(id); if (!x || !x.nr || x.storniert || x.typ === 'storno') throw new Error('Diese Rechnung kann nicht storniert werden.');
      const s = { id: uid(), typ: 'storno', kid: x.kid, kunde: x.kunde, leistungsdatum: x.leistungsdatum, datum: heute(), stornoVon: x.id, stornoVonNr: x.nr, stornoVonDatum: x.datum,
        pos: x.pos.map(p => ({ ...p, preis: -p.preis })), grund, hv: 2, ...(x.test ? { test: true } : {}) };
      s.nr = naechsteNr(s.datum.slice(0, 4)); s.summe = summe(s.pos); s.studio = studioJetzt(); s.pdfZahlung = zahlungsText(s);
      s.hash = await pruefsumme(s); s.log = [{ zeit: jetzt(), was: 'Storno zu ' + x.nr + (grund ? ': ' + grund : '') }];
      x.storniert = { datum: s.datum, durch: s.id, nr: s.nr, neu: neu !== false, ...(x.bezahlt && geld ? { geld } : {}) }; x.log = (x.log || []).concat({ zeit: jetzt(), was: 'storniert durch ' + s.nr + (grund ? ': ' + grund : '') });
      if (x.storniert.geld) x.log.push({ zeit: jetzt(), was: geldText(x) });
      D.liste.push(s); return s;
    });
    try { const ab = await pdfAblegen(st); if (ab) await aendern(() => { const x = finde(st.id); if (x) x.pdf = ab; }); } catch (e) { toast('Storno gespeichert, PDF fehlt noch in Drive: ' + e.message, true); }
    return st;
  }
  const geldText = x => x.storniert.geld.zurueck ? `${eur(x.summe)} zurückgezahlt am ${fmt(x.storniert.geld.zurueck)}` : 'kein Geld zurückgezahlt, zählt hier nicht als Einnahme';
  async function stornoGeld(id, zurueck) {
    return aendern(() => { const x = finde(id); if (!x || !x.storniert || !x.bezahlt) return; x.storniert.geld = { zurueck: zurueck || '' }; x.log = (x.log || []).concat({ zeit: jetzt(), was: geldText(x) }); });
  }
  async function stornoNeu(id, neu) {
    return aendern(() => { const x = finde(id); if (!x || !x.storniert) return; x.storniert.neu = neu; x.log = (x.log || []).concat({ zeit: jetzt(), was: neu ? 'neue Rechnung nötig' : 'keine neue Rechnung nötig' }); });
  }
  async function entwurfSpeichern(r) {
    return aendern(() => { const x = finde(r.id); if (x && x.nr) throw new Error('Die Rechnung ist schon abgeschlossen.'); if (x) Object.assign(x, r); else D.liste.push(r); return r; });
  }
  async function entwurfLoeschen(id) {
    return aendern(() => { const i = D.liste.findIndex(r => r.id === id && !r.nr); if (i >= 0) D.liste.splice(i, 1); });
  }

  // ---------- Vorschläge aus Behandlungen ----------
  // Behandlung aus dem Bogen → passende Leistung aus der Preisliste
  function leistungZu(b) {
    const L = D.einst.leistungen; const t = String(b.t || ''); const a = b.a || '';
    let n = null;
    if (a === 'PMU') n = /Nachbehandlung/.test(t) ? 'Nachbehandlung' : /Auffrischung/.test(t) ? 'Auffrischung' : /Korrektur/.test(t) ? 'Korrektur alter Pigmentierung' : 'Powder Brows';
    else n = a;
    const l = L.find(x => x.name === n) || L.find(x => x.name.startsWith(a));
    const pr = zahl((b.r || {}).pr);
    return { text: l ? l.name : a, menge: 1, preis: pr != null ? pr : (l ? l.preis : '') };
  }
  // Kurz am 27.12.2026 online: Behandlungen, die als anderswo abgerechnet markiert wurden. Wird nur noch gelesen und in der Akte zurückgenommen.
  // Liegt bei den echten Rechnungen als extern["Akte|Behandlung"] = { nr, am }. Zählt nicht als Einnahme.
  const externZu = (kid, bid) => (ECHT && ECHT.extern && ECHT.extern[kid + '|' + bid]) || null;
  const hatRechnung = (kid, bid, Q) => !!externZu(kid, bid) || (Q || D).liste.some(r => r.kid === kid && r.bid === bid && r.typ !== 'storno' && (!r.storniert || r.storniert.neu === false));
  // Gehört zu dieser Behandlung eine echte Rechnung? Sperrt Datum und TFP in Bogen und Liste (behandlungen.js).
  // Rechnungen ohne Verknüpfung zählen, wenn Kundin und Datum gleich sind. Testrechnungen zählen nie.
  FCC.rechnungZu = (kid, b) => {
    if (!ECHT || !kid || !b) return null;
    const r = ECHT.liste.find(r => r.kid === kid && r.typ !== 'storno' && (!r.storniert || r.storniert.neu === false) && (r.bid ? r.bid === b.id : !r.gutscheinVerkauf && !!r.leistungsdatum && r.leistungsdatum === b.d));
    if (r) return { nr: r.nr || '', entwurf: !r.nr, storniert: !!r.storniert };
    const x = externZu(kid, b.id);
    return x ? { nr: x.nr || '', extern: true } : null;
  };
  // Behandlungen seit Start des Moduls ohne Rechnung (alte Lexware-Zeit bleibt außen vor)
  function ohneRechnung(e, Q) {
    Q = Q || D;
    if (!Q || !Q.einst.seit) return [];
    return (e.b || []).filter(b => !b.tfp && b.d >= Q.einst.seit && b.d <= heute() && !hatRechnung(e.id, b.id, Q));
  }

  // ---------- Bausteine der Oberfläche ----------
  const st = { filter: 'alle', zr: 'jahr', such: '', sort: 'nr', dir: -1, gruppe: 'PMU', wahl: new Set() };
  const ZR = [['monat', 'Dieser Monat'], ['vormonat', 'Letzter Monat'], ['jahr', 'Dieses Jahr'], ['alles', 'Alles']];
  function zeitraum(k) {
    const h = new Date(), y = h.getFullYear(), m = h.getMonth();
    if (k === 'monat') return [iso(new Date(y, m, 1)), iso(new Date(y, m + 1, 0))];
    if (k === 'vormonat') return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))];
    if (k === 'jahr') return [`${y}-01-01`, `${y}-12-31`];
    if (/^\d{4}$/.test(k)) return [`${k}-01-01`, `${k}-12-31`];
    if (/^\d{4}-\d{2}$/.test(k)) { const [a, b] = k.split('-').map(Number); return [`${k}-01`, iso(new Date(a, b, 0))]; }
    return ['0000-01-01', '9999-12-31'];
  }
  const rDatum = r => r.datum || r.leistungsdatum || '';
  const sheetRoot = () => document.getElementById('sheetRoot');
  function sheet(titel, unter, inhalt, fuss) {
    const rt = sheetRoot();
    rt.innerHTML = `<div class="sheet-bg" id="reBg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(titel)}">
      <div class="sheet-head"><div class="wrap"><div><span class="label">${esc(unter)}</span><h2>${esc(titel)}</h2></div><button class="btn ghost small" id="reZu">Schließen</button></div></div>
      ${inhalt}
      ${fuss ? `<div class="sheet-foot"><div class="wrap">${fuss}</div></div>` : ''}</div></div>`;
    const zu = () => { rt.innerHTML = ''; document.body.style.overflow = ''; };
    rt.querySelector('#reZu').onclick = zu;
    rt.querySelector('#reBg').onclick = e => { if (e.target.id === 'reBg') zu(); };
    document.body.style.overflow = 'hidden';
    return { rt, zu, $: q => rt.querySelector(q), $$: q => rt.querySelectorAll(q) };
  }
  // Zweimal tippen statt Dialogfenster: erst fragt der Knopf nach, dann führt er aus
  function zweiTipps(btn, frage, fn) {
    let scharf = false; const alt = btn.textContent;
    btn.onclick = async () => {
      if (!scharf) { scharf = true; btn.textContent = frage; btn.classList.add('re-scharf'); setTimeout(() => { if (scharf) { scharf = false; btn.textContent = alt; btn.classList.remove('re-scharf'); } }, 8000); return; }
      scharf = false; btn.disabled = true; btn.textContent = 'Moment …';
      try { await fn(); } catch (e) { toast(e.message || String(e), true); btn.disabled = false; btn.textContent = alt; btn.classList.remove('re-scharf'); }
    };
  }
  const nachAenderung = () => { if (FCC.current && FCC.current() === 'rechnungen') render(); else if (FCC.current && FCC.current() === 'uebersicht' && FCC.renderUebersicht) FCC.renderUebersicht(); if (FCC._reAkte) FCC._reAkte(); };

  // ---------- Neue Rechnung / Entwurf bearbeiten ----------
  async function bearbeiten(vorlage) {
    await FCC.rechnungenLaden();
    const r = JSON.parse(JSON.stringify(vorlage || {}));
    r.id = r.id || uid(); r.typ = 'rechnung'; r.pos = r.pos || []; r.kunde = r.kunde || {}; r.leistungsdatum = r.leistungsdatum || heute();
    if (r.zahlart === undefined) r.zahlart = r.bezahlt ? r.bezahlt.art : 'Karte (SumUp)';
    let ANZ = {}; try { ANZ = (FCC.anzahlungenLaden && await FCC.anzahlungenLaden()) || {}; } catch (e) {}
    const ortsTag = s => { const d = new Date(s); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    let akte = null; // volle Akte, falls die Anschrift dort nachgetragen werden soll
    const s = sheet(r.nr ? r.nr : (testAn() ? 'Neue Testrechnung' : 'Neue Rechnung'), testAn() ? 'Testmodus' : 'Rechnung', '<div id="reInhalt"></div>',
      `<button class="btn ghost" id="reEntwurf">Als Entwurf speichern</button><button class="btn" id="reFertig">Abschließen</button>`);
    if (r.kid && !r.kunde.name) await kundinWaehlen(r.kid);
    else if (r.kid) { try { const e = Store.list(true).find(x => x.id === r.kid); if (e) akte = await Store.load(e); } catch (e) {} }

    async function kundinWaehlen(kid) {
      const e = Store.list(true).find(x => x.id === kid); if (!e) return;
      try { akte = await Store.load(e); } catch (x) { akte = null; }
      const c = akte || e;
      r.kid = kid; r.kunde = { name: kname(c), strasse: c.strasse || '', plz: c.plz || '', ort: c.ort || '', email: c.email || '' };
    }
    function zeichnen() {
      const k = r.kunde; const L = D.einst.leistungen.filter(l => (l.g || 'Sonstiges') === st.gruppe);
      const q = (s.$('#reKs') || {}).value || '';
      const treffer = q.trim().length ? Store.list(true).filter(e => !e.nurKontakt && kname(e).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];
      const sum = summe(r.pos);
      const fe = fehlt(r);
      // Anzahlung aus dem Kalender: nur zeigen, wenn Kundin und Tag genau passen
      const anzahl = r.kid && !r.gutscheinVerkauf ? Object.values(ANZ).find(a => a && a.kunde === r.kid && a.erhalten && a.betrag > 0 && ortsTag(a.start) === r.leistungsdatum) : null;
      // Vorschläge aus den Bögen der gewählten Kundin
      const e = r.kid && Store.list(true).find(x => x.id === r.kid);
      const vorschl = e ? (e.b || []).filter(b => !b.tfp && !hatRechnung(e.id, b.id) && !r.pos.length && b.d >= (D.einst.seit || plusTage(heute(), -60))).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 3) : [];
      if (sum > 250 && k.name && !(k.strasse && k.plz && k.ort) && !r._auf) { r._auf = 1; FCC.faltAuf('re-anschrift'); }
      s.$('#reInhalt').innerHTML = `${testAn() ? '<div class="wrap"><div class="banner re-test" style="margin-top:12px"><span><b>Testmodus:</b> Diese Rechnung bekommt eine TEST-Nummer, zählt nirgends und lässt sich später löschen.</span></div></div>' : ''}
        <div class="wrap sec"><h3><span class="n">1</span>Kundin</h3>
          ${k.name ? `<div class="re-kunde"><div><b>${esc(k.name)}</b><span class="cmeta">${esc([k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', ') || 'Anschrift fehlt noch')}</span></div><button class="btn ghost small" id="reKw">Andere Kundin</button></div>
            ${FCC.falt({ k: 're-anschrift', t: k.strasse ? 'Anschrift und E-Mail' : 'Anschrift ergänzen', u: sum > 250 ? 'Pflicht ab 250 €' : 'freiwillig bis 250 €', auf: false }, `<div class="grid2 kurz">
              <div class="field full"><label for="reStr">Straße und Hausnummer${sum > 250 ? ' (Pflicht ab 250 €)' : ''}</label><input id="reStr" data-k="strasse" value="${esc(k.strasse)}" autocomplete="off"></div>
              <div class="field"><label for="rePlz">PLZ</label><input id="rePlz" data-k="plz" inputmode="numeric" value="${esc(k.plz)}"></div>
              <div class="field"><label for="reOrt">Ort</label><input id="reOrt" data-k="ort" value="${esc(k.ort)}"></div>
              <div class="field full"><label for="reMail">E-Mail (für den Versand)</label><input id="reMail" data-k="email" type="email" value="${esc(k.email)}"></div>
            </div>`)}`
          : `<input class="search" id="reKs" type="search" placeholder="Name der Kundin" value="${esc(q)}" style="margin-top:10px" autocomplete="off">
            <div class="chips">${treffer.map(e => `<button type="button" class="chip add" data-kid="${esc(e.id)}">${esc(kname(e))}</button>`).join('')}${q.trim() && !treffer.length ? `<button type="button" class="chip" id="reOhne">„${esc(q.trim())}“ ohne Akte nehmen</button>` : ''}</div>
            ${!q.trim() ? '<p class="cmeta" style="margin:8px 0 0">Tipp: Aus der Akte heraus geht es schneller, dann ist die Kundin schon eingetragen.</p>' : ''}`}
        </div>
        <div class="wrap sec"><h3><span class="n">2</span>Leistung</h3>
          ${vorschl.length ? `<div class="banner" style="margin-top:10px"><span>Aus dem Behandlungsbogen:</span><span class="chips" style="margin:0">${vorschl.map(b => `<button type="button" class="chip on" data-vb="${esc(b.id)}">${esc(b.a)} · ${fmt(b.d)}${zahl((b.r || {}).pr) != null ? ' · ' + esc(eurKurz(zahl(b.r.pr))) : ''}</button>`).join('')}</span></div>` : ''}
          <div class="seg" role="group" aria-label="Preisliste" style="margin-top:12px">${GRUPPEN.filter(g => g !== 'Sonstiges' || D.einst.leistungen.some(l => l.g === 'Sonstiges')).map(g => `<button type="button" data-gr="${esc(g)}" aria-pressed="${st.gruppe === g}">${esc(g)}</button>`).join('')}</div>
          <div class="re-kacheln">${L.map(l => `<button type="button" class="re-kachel" data-l="${esc(l.id)}"><b>${esc(l.name)}</b><span>${l.preis != null && l.preis !== '' ? esc(eurKurz(l.preis)) : 'Preis eintragen'}</span></button>`).join('')}</div>
          ${r.pos.length ? `<div class="re-pos">${r.pos.map((p, i) => `<div class="re-zeile">
              <input data-p="${i}" data-f="text" value="${esc(p.text)}" aria-label="Leistung ${i + 1}" placeholder="Leistung">
              <input data-p="${i}" data-f="menge" value="${esc(String(p.menge).replace('.', ','))}" inputmode="decimal" aria-label="Menge" class="re-m">
              <input data-p="${i}" data-f="preis" value="${esc(p.preis === '' ? '' : String(p.preis).replace('.', ','))}" inputmode="decimal" aria-label="Preis in Euro" class="re-p" placeholder="€">
              <button type="button" class="re-x" data-weg="${i}" aria-label="Zeile entfernen">×</button></div>`).join('')}</div>` : '<p class="cmeta" style="margin:10px 0 0">Tippe oben auf eine Leistung. Preis und Menge kannst du danach ändern.</p>'}
          <button type="button" class="btn ghost small" id="reFrei" style="margin-top:10px">+ Eigene Zeile</button>
        </div>
        <div class="wrap sec"><h3><span class="n">3</span>Datum und Bezahlung</h3>
          <div class="grid2"><div class="field"><label for="reLd">Datum der Behandlung</label><input id="reLd" type="date" value="${esc(r.leistungsdatum)}"></div></div>
          <span class="flabel" style="margin-top:12px">Schon bezahlt?</span>
          <div class="chips">${ZAHLARTEN.map(z => `<button type="button" class="chip ${r.zahlart === z ? 'on' : ''}" data-za="${esc(z)}" aria-pressed="${r.zahlart === z}">${r.zahlart === z ? '✓ ' : ''}${esc(ZA_FRAGE[z] || z)}</button>`).join('')}<button type="button" class="chip ${!r.zahlart ? 'on' : ''}" data-za="" aria-pressed="${!r.zahlart}">${!r.zahlart ? '✓ ' : ''}Nein, noch offen</button></div>
          ${FCC.gutscheinPruefen && !testAn() ? (r.gutschein ? `<div class="banner"><span>Gutschein <b>${esc(r.gutschein.nr)}</b> eingelöst: ${esc(eur(r.gutschein.betrag))}</span><button type="button" class="btn ghost small" id="reGsWeg">Entfernen</button></div>`
            : r.gutscheinVerkauf ? '' : `<div class="row" style="margin-top:12px"><div class="field" style="flex:0 1 200px"><label for="reGs">Gutschein einlösen</label><input id="reGs" placeholder="z. B. G-2026-001" autocomplete="off"></div><button type="button" class="btn ghost small" id="reGsOk" style="align-self:flex-end">Einlösen</button></div>`) : ''}
        </div>
        ${anzahl ? `<div class="wrap"><div class="banner"><span><b>${esc(eur(anzahl.betrag))} Anzahlung</b> hast du am ${fmt(anzahl.erhalten)} schon bekommen (steht im Kalender).${sum > anzahl.betrag ? ` Heute kassierst du noch ${esc(eur(sum - anzahl.betrag))}.` : ''} Die Rechnung lautet auf den vollen Betrag.</span></div></div>` : ''}
        <div class="wrap sec re-summe"><span>Gesamtbetrag</span><b>${esc(eur(sum))}</b></div>
        <div class="wrap"><p class="cmeta" style="margin:12px 0 0">${fe.length ? 'Zum Abschließen fehlt noch: ' + esc(fe.join(', ')) + '.' : 'Alles da. Beim Abschließen bekommt die Rechnung ihre Nummer und lässt sich danach nicht mehr ändern, nur stornieren.'}</p></div>`;
      binden();
    }
    function binden() {
      const ks = s.$('#reKs');
      if (ks) { ks.oninput = () => { const p = ks.selectionStart; zeichnen(); const n = s.$('#reKs'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }; }
      s.$$('[data-kid]').forEach(b => b.onclick = async () => { b.disabled = true; await kundinWaehlen(b.dataset.kid); zeichnen(); });
      const oh = s.$('#reOhne'); if (oh) oh.onclick = () => { r.kid = ''; r.kunde = { name: s.$('#reKs').value.trim(), strasse: '', plz: '', ort: '', email: '' }; zeichnen(); };
      const kw = s.$('#reKw'); if (kw) kw.onclick = () => { r.kid = ''; r.kunde = {}; akte = null; zeichnen(); const n = s.$('#reKs'); if (n) n.focus(); };
      s.$$('[data-k]').forEach(i => i.oninput = () => { r.kunde[i.dataset.k] = i.value.trim(); });
      s.$$('[data-k]').forEach(i => i.onchange = () => zeichnen());
      s.$$('[data-gr]').forEach(b => b.onclick = () => { st.gruppe = b.dataset.gr; zeichnen(); });
      s.$$('[data-l]').forEach(b => b.onclick = () => { const l = D.einst.leistungen.find(x => x.id === b.dataset.l); if (!l) return; const da = r.pos.find(p => p.text === l.name && zahl(p.preis) === zahl(l.preis)); if (da) da.menge = (zahl(da.menge) || 0) + 1; else r.pos.push({ text: l.name, menge: 1, preis: l.preis }); zeichnen(); });
      s.$$('[data-vb]').forEach(b => b.onclick = () => { const e = Store.list(true).find(x => x.id === r.kid); const bb = e && (e.b || []).find(x => x.id === b.dataset.vb); if (!bb) return; r.bid = bb.id; r.leistungsdatum = bb.d; r.pos.push(leistungZu(bb)); zeichnen(); });
      s.$$('[data-p]').forEach(i => { i.oninput = () => { const p = r.pos[+i.dataset.p]; p[i.dataset.f] = i.dataset.f === 'text' ? i.value : i.value; const sb = s.$('.re-summe b'); if (sb) sb.textContent = eur(summe(r.pos)); }; i.onchange = () => zeichnen(); });
      s.$$('[data-weg]').forEach(b => b.onclick = () => { r.pos.splice(+b.dataset.weg, 1); zeichnen(); });
      s.$('#reFrei').onclick = () => { r.pos.push({ text: '', menge: 1, preis: '' }); zeichnen(); const l = s.$$('[data-f="text"]'); if (l.length) l[l.length - 1].focus(); };
      s.$('#reLd').onchange = e => { r.leistungsdatum = e.target.value; zeichnen(); };
      s.$$('[data-za]').forEach(b => b.onclick = () => { r.zahlart = b.dataset.za; zeichnen(); });
      const gw = s.$('#reGsWeg'); if (gw) gw.onclick = () => { r.pos = r.pos.filter(p => !p.gs); delete r.gutschein; zeichnen(); };
      const gk = s.$('#reGsOk'); if (gk) gk.onclick = async () => {
        const nr = s.$('#reGs').value.trim(); if (!nr) { toast('Bitte die Gutschein-Nummer eintragen.'); return; }
        gk.disabled = true;
        try {
          const g = await FCC.gutscheinPruefen(nr); if (!g.ok) throw new Error(g.grund);
          const offen = summe(r.pos.filter(p => !p.gs)); if (offen <= 0) throw new Error('Trag zuerst die Leistung ein.');
          const betrag = rund(Math.min(g.rest, offen));
          r.gutschein = { nr: g.nr, betrag }; r.pos.push({ text: `Gutschein ${g.nr} eingelöst`, menge: 1, preis: -betrag, gs: 1 });
          if (betrag >= offen) r.zahlart = '';
          toast(`${eur(betrag)} vom Gutschein abgezogen${g.rest > betrag ? ', Rest auf dem Gutschein: ' + eur(g.rest - betrag) : ''}`, true); zeichnen();
        } catch (e) { toast(e.message, true); gk.disabled = false; }
      };
    }
    // Anschrift und E-Mail in die Akte übernehmen, wenn sie dort noch fehlten
    async function akteErgaenzen() {
      if (!akte) return;
      let neu = false;
      ['strasse', 'plz', 'ort', 'email'].forEach(k => { if (!akte[k] && r.kunde[k]) { akte[k] = r.kunde[k]; neu = true; } });
      if (neu) { try { await Store.save(akte); } catch (e) { console.warn(e); } }
    }
    const vorbereiten = () => { r.pos = r.pos.filter(p => String(p.text || '').trim() || zahl(p.preis)); const tag = r.leistungsdatum > heute() ? heute() : r.leistungsdatum; r.bezahlt = r.zahlart ? { art: r.zahlart, datum: r.zahlTag || tag, ...(r.sumup ? { sumup: r.sumup } : {}) } : (r.gutschein && summe(r.pos) === 0 ? { art: 'Gutschein', datum: tag } : null); if (!r.bezahlt) delete r.bezahlt; };
    s.$('#reEntwurf').onclick = async e => {
      const b = e.currentTarget; b.disabled = true;
      try { vorbereiten(); if (!r.kunde.name && !r.pos.length) throw new Error('Leerer Entwurf, nichts zu speichern.'); r.log = (r.log || []).concat({ zeit: jetzt(), was: 'Entwurf gespeichert' }); await entwurfSpeichern(r); await akteErgaenzen(); s.zu(); toast('Entwurf gespeichert'); nachAenderung(); }
      catch (x) { toast(x.message, true); b.disabled = false; }
    };
    zweiTipps(s.$('#reFertig'), 'Wirklich abschließen?', async () => {
      vorbereiten();
      const f = fehlt(r); if (f.length) { zeichnen(); throw new Error('Es fehlt noch: ' + f.join(', ') + '.'); }
      if (r.gutschein) { const g = await FCC.gutscheinPruefen(r.gutschein.nr); if (!g.ok || g.rest + 0.001 < r.gutschein.betrag) throw new Error('Gutschein ' + r.gutschein.nr + ': ' + (g.ok ? 'nur noch ' + eur(g.rest) + ' übrig.' : g.grund)); }
      const fertig = await abschliessen(r);
      if (fertig.gutschein && FCC.gutscheinEinloesen) { try { await FCC.gutscheinEinloesen(fertig.gutschein.nr, fertig.gutschein.betrag, fertig.nr); } catch (e) { toast('Rechnung fertig, aber der Gutschein wurde nicht abgebucht: ' + e.message + ' Bitte im Marketing von Hand einlösen.', true); } }
      if (fertig.gutscheinVerkauf && FCC.gutscheinVerkauft && !fertig.test) { try { await FCC.gutscheinVerkauft(fertig.gutscheinVerkauf, fertig.nr, fertig.bezahlt); } catch (e) { console.warn(e); } }
      if (fertig.bezahlt && fertig.bezahlt.sumup) await aendern(() => { D.sumup[fertig.bezahlt.sumup] = Object.assign(D.sumup[fertig.bezahlt.sumup] || {}, { rid: fertig.id }); });
      await akteErgaenzen();
      if (fertig.bezahlt && !fertig.test && fertig.typ !== 'storno') await treueMelden(fertig.kid);
      nachAenderung();
      ansehen(fertig.id, { neu: true });
    });
    zeichnen();
  }

  // ---------- Rechnung ansehen ----------
  async function ansehen(id, o) {
    o = o || {};
    const r = finde(id); if (!r) { toast('Rechnung nicht gefunden.', true); return; }
    if (!r.nr) return bearbeiten(r);
    const ok = await unveraendert(r);
    const k = r.kunde || {};
    const s = sheet(r.nr, r.typ === 'storno' ? 'Stornorechnung' : 'Rechnung', `
      <div class="wrap sec">
        ${o.neu ? `<div class="banner" style="margin-top:0"><span><b>Fertig.</b> Die Rechnung hat die Nummer ${esc(r.nr)}${demo() ? '' : ' und liegt als PDF in Drive'}.${k.email ? ' Jetzt per Mail an ' + esc(k.email) + ' senden?' : ''}</span>${k.email ? '<button class="btn small" data-mail="1">Per Mail senden</button>' : ''}</div>` : ''}
        ${o.storno ? `<div class="banner" style="margin-top:0;margin-bottom:12px"><span><b>Storniert.</b> Die alte Rechnung bleibt gespeichert, diese Stornorechnung hebt sie auf.</span>${o.storno === 'neu' ? '<button class="btn small" id="reNochmal">Neue Rechnung schreiben</button>' : ''}</div>` : ''}
        ${o.neu && r.kid && !r.test && FCC.treueZeile ? FCC.treueZeile(r.kid) : ''}
        ${r.test ? '<div class="banner re-test" style="margin-top:0;margin-bottom:12px"><span><b>Testrechnung.</b> Zählt nirgends mit. Löschen geht in der Administration unter Testmodus.</span></div>' : ''}
        ${!ok ? '<div class="banner" style="background:#f6dcd7"><span><b>Achtung:</b> Die gespeicherten Angaben passen nicht zur Prüfsumme. Die Datei wurde außerhalb der Kartei verändert.</span></div>' : ''}
        <div class="row between" style="margin-top:${o.neu ? '14px' : '0'}"><div><span class="label">Kundin</span><br><b>${esc(k.name)}</b>${r.kid ? ` <button class="re-link" data-akte="${esc(r.kid)}">Akte öffnen</button>` : ''}<br><span class="cmeta">${esc([k.strasse, [k.plz, k.ort].filter(Boolean).join(' ')].filter(Boolean).join(', '))}</span></div>${pill(r)}</div>
        <div class="facts"><div><span class="label">Rechnungsdatum</span><br>${fmt(r.datum)}</div><div><span class="label">Behandlung</span><br>${fmt(r.leistungsdatum)}</div>
          <div><span class="label">${r.bezahlt ? 'Bezahlt' : r.typ === 'storno' ? 'Storno zu' : 'Fällig'}</span><br>${r.bezahlt ? fmt(r.bezahlt.datum) + ' · ' + esc(r.bezahlt.art) : r.typ === 'storno' ? esc(r.stornoVonNr) : zielTage(r) > 0 ? fmt(faellig(r)) : 'sofort fällig'}</div></div>
        <table class="ktab re-tab"><thead><tr><th>Leistung</th><th>Menge</th><th>Preis</th><th>Betrag</th></tr></thead><tbody>
          ${r.pos.map(p => `<tr><td>${esc(p.text)}</td><td>${esc(String(p.menge).replace('.', ','))}</td><td>${esc(eur(p.preis))}</td><td>${esc(eur(rund(p.menge * p.preis)))}</td></tr>`).join('')}
        </tbody><tfoot><tr><td colspan="3"><b>Gesamtbetrag</b></td><td><b>${esc(eur(r.summe))}</b></td></tr></tfoot></table>
        ${r.storniert ? `<div class="banner"><span>Storniert am ${fmt(r.storniert.datum)} durch ${esc(r.storniert.nr)}.</span><button class="btn ghost small" data-zeige="${esc(r.storniert.durch)}">Storno ansehen</button></div>
          ${r.bezahlt && r.summe ? (r.storniert.geld ? `<p class="cmeta" style="margin:8px 0 0">${esc(geldText(r)).replace(/^kein/, 'Kein')}.</p>` : `<p class="cmeta" style="margin:12px 0 6px">Hast du ${esc(eur(r.summe))} am ${fmt(r.storniert.datum)} zurückgezahlt?</p><div class="chips"><button type="button" class="chip" data-geld="1">Ja</button><button type="button" class="chip" data-geld="0">Nein, gehört zu einer anderen Rechnung</button></div>`) : ''}
          ${r.bid ? `<p class="cmeta" style="margin:8px 0 0">${r.storniert.neu === false ? 'Für diese Behandlung ist keine neue Rechnung nötig.' : 'Die Behandlung steht unter „Noch keine Rechnung“, bis du eine neue schreibst.'} <button class="re-link" id="reStNeu">${r.storniert.neu === false ? 'Doch eine neue schreiben' : 'Keine neue Rechnung nötig'}</button></p>` : ''}` : ''}
        ${r.typ === 'storno' ? `<div class="banner"><span>Storniert die Rechnung ${esc(r.stornoVonNr)}${r.grund ? ': ' + esc(r.grund) : ''}.</span><button class="btn ghost small" data-zeige="${esc(r.stornoVon)}">Rechnung ansehen</button></div>` : ''}
      </div>
      ${istOffen(r) ? `<div class="wrap sec"><h3>Zahlung eingegangen?</h3>
        <div class="grid2"><div class="field"><label for="reBd">Am</label><input id="reBd" type="date" value="${heute()}"></div></div>
        <div class="chips">${ZAHLARTEN.map(z => `<button type="button" class="chip add" data-bez="${esc(z)}">✓ ${esc(z)}</button>`).join('')}</div></div>` : ''}
      <div class="wrap sec"><h3>Verlauf</h3><ul class="docs">${(r.log || []).slice().reverse().map(l => `<li><span>${esc(l.was)}</span><span class="cmeta">${fmt(l.zeit)}, ${esc(String(l.zeit).slice(11, 16))}</span></li>`).join('')}
        ${(r.mails || []).map(m => `<li><span>per Mail an ${esc(m.an)}</span><span class="cmeta">${fmt(m.zeit)}</span></li>`).join('')}</ul>
        <p class="cmeta" style="margin:10px 0 0;overflow-wrap:anywhere">Prüfsumme ${esc(r.hash || '–')} · ${ok ? 'Inhalt unverändert' : 'Inhalt verändert'}</p>
        ${r.bezahlt && !r.storniert ? '<button class="re-link" id="reBz" style="margin-top:8px">Zahlung versehentlich eingetragen? Zurücknehmen</button>' : ''}
      </div>`,
      `${stornierbar(r) ? '<button class="btn ghost" id="reSt">Stornierung</button>' : ''}${r.pdf && /^https:\/\/[a-z]+\.google\.com\//.test(r.pdf.link || "") ? `<a class="btn ghost" href="${esc(r.pdf.link)}" target="_blank" rel="noopener">In Drive</a>` : ''}<button class="btn ghost" id="rePdf">PDF</button><button class="btn" data-mail="1">Per Mail</button>`);
    s.$('#rePdf').onclick = e => pdfZeigen(r, e.currentTarget);
    s.$$('[data-mail]').forEach(b => b.onclick = () => mailen(r));
    s.$$('[data-zeige]').forEach(b => b.onclick = () => ansehen(b.dataset.zeige));
    s.$$('[data-akte]').forEach(b => b.onclick = () => { s.zu(); FCC.openCustomer && FCC.openCustomer(b.dataset.akte); });
    s.$$('[data-bez]').forEach(b => b.onclick = async () => { b.disabled = true; try { await alsBezahlt(r.id, b.dataset.bez, s.$('#reBd').value || heute()); toast('Als bezahlt vermerkt'); nachAenderung(); ansehen(r.id); } catch (e) { toast(e.message, true); b.disabled = false; } });
    const bz = s.$('#reBz'); if (bz) zweiTipps(bz, 'Wirklich zurücknehmen?', async () => { await bezahltZurueck(r.id); nachAenderung(); ansehen(r.id); });
    const sb = s.$('#reSt'); if (sb) sb.onclick = () => stornoBlatt(r.id);
    const sn = s.$('#reStNeu'); if (sn) sn.onclick = async () => { sn.disabled = true; try { await stornoNeu(r.id, r.storniert.neu === false); nachAenderung(); ansehen(r.id); } catch (e) { toast(e.message, true); sn.disabled = false; } };
    s.$$('[data-geld]').forEach(b => b.onclick = async () => { b.disabled = true; try { await stornoGeld(r.id, b.dataset.geld === '1' ? r.storniert.datum : ''); nachAenderung(); ansehen(r.id); } catch (e) { toast(e.message, true); b.disabled = false; } });
    const sw = s.$('#reNochmal'); if (sw) sw.onclick = () => { const x = finde(r.stornoVon); if (x) bearbeiten({ kid: x.kid, bid: x.bid, leistungsdatum: x.leistungsdatum, kunde: { ...x.kunde }, pos: x.pos.filter(p => !p.gs).map(p => ({ ...p })), zahlart: x.bezahlt && !(x.storniert.geld && x.storniert.geld.zurueck) ? x.bezahlt.art : '', ...(x.bezahlt && x.storniert.geld && !x.storniert.geld.zurueck ? { zahlTag: x.bezahlt.datum } : {}) }); };
  }

  // ---------- Stornierung ----------
  const stornierbar = r => !!(r && r.nr && !r.storniert && r.typ !== 'storno');
  const GRUENDE = ['Falscher Preis', 'Falsche Leistung', 'Falsche Angaben zur Kundin', 'Doppelt geschrieben', 'Behandlung fand nicht statt'];
  // Kachel „Stornierung“: Rechnung aussuchen, darunter alle bisherigen Stornos
  async function stornoListe() {
    await FCC.rechnungenLaden();
    const s = sheet('Stornierung', testAn() ? 'Testmodus' : 'Rechnungen', `<div class="wrap sec"><h3>Welche Rechnung?</h3>
      <input class="search" id="soSuch" type="search" placeholder="Nummer, Name oder Betrag" aria-label="Rechnung suchen" style="margin-top:10px"><div id="soListe"></div></div>
      <div class="wrap sec"><h3>Bisherige Stornierungen</h3><div id="soAlt"></div></div>`, '');
    const neueste = (a, b) => String(b.nr).localeCompare(String(a.nr), 'de', { numeric: true });
    const zeile = (r, zusatz) => `<li><button class="who" data-so="${esc(r.id)}"><b>${esc(r.nr)} · ${esc((r.kunde || {}).name || '')}</b><span class="cmeta">${fmt(r.datum)} · ${esc(eur(r.summe))}${zusatz ? ' · ' + esc(zusatz) : ''}</span></button></li>`;
    const alt = D.liste.filter(r => r.typ === 'storno').sort(neueste);
    s.$('#soAlt').innerHTML = alt.length ? `<ul class="todo">${alt.map(r => zeile(r, `zu ${r.stornoVonNr}${r.grund ? ': ' + r.grund : ''}`)).join('')}</ul>` : '<p class="cmeta" style="margin:10px 0 0">Noch keine.</p>';
    s.$('#soAlt').querySelectorAll('[data-so]').forEach(b => b.onclick = () => ansehen(b.dataset.so));
    const malen = () => {
      const q = s.$('#soSuch').value.toLowerCase().trim();
      const l = D.liste.filter(r => stornierbar(r) && (!q || [r.nr, (r.kunde || {}).name, eur(r.summe)].join(' ').toLowerCase().includes(q))).sort(neueste);
      s.$('#soListe').innerHTML = l.length ? `<ul class="todo">${l.slice(0, 20).map(r => zeile(r, STATUS[status(r)][0])).join('')}</ul>${l.length > 20 ? `<p class="cmeta" style="margin:8px 0 0">${l.length - 20} weitere. Such nach Nummer oder Name.</p>` : ''}`
        : `<p class="cmeta" style="margin:10px 0 0">${q ? 'Nichts gefunden.' : 'Es gibt keine Rechnung, die du stornieren kannst.'}</p>`;
      s.$('#soListe').querySelectorAll('[data-so]').forEach(b => b.onclick = () => stornoBlatt(b.dataset.so));
    };
    s.$('#soSuch').oninput = malen; malen();
  }
  function stornoBlatt(id) {
    const r = finde(id); if (!stornierbar(r)) { toast('Diese Rechnung kann nicht storniert werden.', true); return; }
    let neu = null, geld = null; const mitGeld = !!(r.bezahlt && r.summe);
    const s = sheet('Stornierung', r.nr, `<div class="wrap sec">
        <p style="margin:0"><b>${esc((r.kunde || {}).name || '')}</b> · ${esc(eur(r.summe))}<br><span class="cmeta">${esc(r.pos.map(p => p.text).join(', '))} am ${fmt(r.leistungsdatum)}</span></p></div>
      <div class="wrap sec"><h3><span class="n">1</span>Warum?</h3>
        <div class="chips">${GRUENDE.map(g => `<button type="button" class="chip" data-gr="${esc(g)}">${esc(g)}</button>`).join('')}</div>
        <div class="field full" style="margin-top:12px"><label for="soGrund">Grund (steht auf der Stornorechnung)</label><input id="soGrund" maxlength="160" autocomplete="off" placeholder="Antippen oder selbst schreiben"></div></div>
      <div class="wrap sec"><h3><span class="n">2</span>Schreibst du danach eine neue Rechnung?</h3>
        <div class="chips"><button type="button" class="chip" data-neu="1" aria-pressed="false">Ja</button><button type="button" class="chip" data-neu="0" aria-pressed="false">Nein, nicht nötig</button></div></div>
      ${mitGeld ? `<div class="wrap sec"><h3><span class="n">3</span>Was ist mit den ${esc(eur(r.summe))}?</h3>
        <div class="chips"><button type="button" class="chip" data-gz="1" aria-pressed="false">Zurückgezahlt</button><button type="button" class="chip" data-gz="0" aria-pressed="false">Nicht zurückgezahlt</button></div>
        <div class="field" id="soTagF" style="margin-top:12px;max-width:220px" hidden><label for="soTag">Zurückgezahlt am</label><input id="soTag" type="date" value="${heute()}" min="${esc(r.bezahlt.datum)}" max="${heute()}"></div>
        <p class="cmeta" id="soGeldT" style="margin:10px 0 0" hidden>Das Geld gehört dann zu einer anderen Rechnung, diese hier zählt nicht mehr als Einnahme. Steht die andere nicht in der Kartei, trag die Einnahme unter Belege nach.</p></div>` : ''}
      <div class="wrap sec"><p class="cmeta" style="margin:0">${esc(r.nr)} bleibt gespeichert und wird nicht verändert. Dazu kommt eine Stornorechnung mit eigener Nummer über ${esc(eur(-r.summe))}.${r.gutschein ? ` Der Gutschein ${esc(r.gutschein.nr)} gilt danach wieder.` : ''}${r.gutscheinVerkauf ? ' Der verkaufte Gutschein bleibt gültig. Storniere ihn im Marketing, wenn er nicht mehr gelten soll.' : ''}</p></div>`,
      '<button class="btn" id="soOk">Jetzt stornieren</button>');
    const g = s.$('#soGrund'), ok = s.$('#soOk');
    const pruefen = () => { ok.disabled = !g.value.trim() || neu === null || (mitGeld && (geld === null || (geld && !s.$('#soTag').value))); s.$$('[data-gr]').forEach(b => b.classList.toggle('on', b.dataset.gr === g.value)); };
    s.$$('[data-gr]').forEach(b => b.onclick = () => { g.value = b.dataset.gr; pruefen(); });
    s.$$('[data-neu]').forEach(b => b.onclick = () => { neu = b.dataset.neu === '1'; s.$$('[data-neu]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); pruefen(); });
    s.$$('[data-gz]').forEach(b => b.onclick = () => { geld = b.dataset.gz === '1'; s.$$('[data-gz]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); s.$('#soTagF').hidden = !geld; s.$('#soGeldT').hidden = geld; pruefen(); });
    if (mitGeld) s.$('#soTag').oninput = pruefen;
    g.oninput = pruefen; pruefen();
    zweiTipps(ok, 'Wirklich stornieren?', async () => { const tag = geld ? s.$('#soTag').value : '';
      if (geld && (tag > heute() || tag < r.bezahlt.datum)) throw new Error('Der Tag der Rückzahlung passt nicht.');
      const x = await stornieren(r.id, g.value, neu, mitGeld ? { zurueck: tag } : null);
      if (r.gutschein && !r.test && FCC.gutscheinZurueck) { try { await FCC.gutscheinZurueck(r.gutschein.nr, r.gutschein.betrag, x.nr); } catch (e) { toast('Storniert, aber der Gutschein wurde nicht wieder freigegeben: ' + e.message, true); } }
      toast('Storniert mit ' + x.nr); nachAenderung(); ansehen(x.id, { storno: neu ? 'neu' : 'fertig' }); });
  }

  // ---------- Per Mail ----------
  function mailen(r) {
    const k = r.kunde || {}; const vor = String(k.name || '').split(' ')[0];
    const S = r.studio || studioJetzt();
    const text = r.typ === 'storno'
      ? `Hallo ${vor},\n\nanbei die Stornorechnung ${r.nr} zu meiner Rechnung ${r.stornoVonNr}.\n\nLiebe Grüße\n${C.INHABERIN || 'Kati'}\n\n${S.name} ${S.inh}\n${S.adr}\n${[S.tel, S.web].filter(Boolean).join(' · ')}`
      : `Hallo ${vor},\n\nvielen Dank für deinen Besuch. Im Anhang findest du deine Rechnung ${r.nr} über ${eur(r.summe)}.${r.bezahlt ? ' Der Betrag ist schon bezahlt, du musst nichts mehr tun.' : (zielTage(r) > 0 ? ' Bitte überweise den Betrag bis ' + fmt(faellig(r)) + '.' : ' Der Betrag ist sofort fällig, die Bankverbindung steht auf der Rechnung.')}\n\nLiebe Grüße\n${C.INHABERIN || 'Kati'}\n\n${S.name} ${S.inh}\n${S.adr}\n${[S.tel, S.web].filter(Boolean).join(' · ')}`;
    const s = sheet('Per Mail senden', r.nr, `<div class="wrap sec">
      <div class="field"><label for="reMa">An</label><input id="reMa" type="email" value="${esc(k.email || '')}"></div>
      <div class="field" style="margin-top:10px"><label for="reMb">Betreff</label><input id="reMb" value="${esc((r.test ? 'TEST: ' : '') + (r.typ === 'storno' ? 'Stornorechnung ' : 'Deine Rechnung ') + r.nr)}"></div>
      <div class="field" style="margin-top:10px"><label for="reMt">Text</label><textarea id="reMt" rows="11">${esc(text)}</textarea></div>
      <p class="cmeta" style="margin:10px 0 0">Anhang: <b>${esc(pdfName(r))}</b> · Absender: info@facecolorconcept.de</p></div>`,
      `<button class="btn ghost" id="reMz">Zurück</button><button class="btn" id="reMs">Senden</button>`);
    s.$('#reMz').onclick = () => ansehen(r.id);
    s.$('#reMs').onclick = async e => {
      const an = s.$('#reMa').value.trim();
      if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(an)) { toast('Bitte eine gültige E-Mail-Adresse eintragen.'); return; }
      if (!Store.mailSenden) { toast('Mail-Versand ist hier nicht verfügbar.', true); return; }
      // Erlaubnis noch im Tipp holen, sonst blockt Safari das Google-Fenster
      const erlaubnis = Store.mailToken ? Store.mailToken() : Promise.resolve();
      const b = e.currentTarget; b.disabled = true; b.textContent = 'Sendet …';
      try {
        await erlaubnis;
        await Store.mailSenden({ an, betreff: s.$('#reMb').value.trim() || 'Rechnung ' + r.nr, text: s.$('#reMt').value, anhang: { name: pdfName(r), blob: await pdfBauen(r) } });
        await aendern(() => { const x = finde(r.id); if (x) x.mails = (x.mails || []).concat({ an, zeit: jetzt() }); });
        toast('Rechnung gesendet an ' + an); nachAenderung(); ansehen(r.id);
      } catch (x) { toast(x.message || String(x), true); b.disabled = false; b.textContent = 'Senden'; }
    };
  }

  // ---------- SumUp abgleichen ----------
  // Liest die Transaktionsliste aus SumUp (CSV-Export) und ordnet Kartenzahlungen offenen Rechnungen zu (gleicher Betrag, bis 3 Tage Abstand).
  function csvLesen(text) {
    text = text.replace(/^﻿/, '');
    const kopf = text.split(/\r?\n/)[0] || '';
    const tr = (kopf.match(/;/g) || []).length >= (kopf.match(/,/g) || []).length ? ';' : (kopf.match(/\t/g) || []).length > (kopf.match(/,/g) || []).length ? '\t' : ',';
    const zeilen = []; let z = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === tr) { z.push(f); f = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; z.push(f); zeilen.push(z); z = []; f = ''; }
      else f += ch;
    }
    if (f || z.length) { z.push(f); zeilen.push(z); }
    return zeilen.filter(r => r.some(x => String(x).trim()));
  }
  function datumLesen(s) {
    s = String(s || '').trim();
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{2,4})/); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${p2(m[2])}-${p2(m[1])}`; }
    return '';
  }
  function sumupLesen(text) {
    const z = csvLesen(text); if (z.length < 2) throw new Error('Die Datei enthält keine Zahlungen.');
    const h = z[0].map(x => String(x).trim().toLowerCase());
    const spalte = (re, nicht) => h.findIndex(x => re.test(x) && !(nicht && nicht.test(x)));
    const iCode = spalte(/transaktions.?(id|code|nr)|transaction.?(id|code)|^id$|^code$|belegnummer|referenz/);
    const iDat = spalte(/datum|date|zeit|time/, /auszahl|payout/);
    const iBet = spalte(/betrag|amount|summe|total|brutto|gesamt/, /geb[uü]hr|fee|netto|auszahl|payout|trinkgeld|tip/);
    const iSt = spalte(/status/);
    const iArt = spalte(/zahlungsart|zahlungsmethode|payment.?(type|method)|kartentyp|card.?type/);
    const iBes = spalte(/beschreibung|description|artikel|produkt|item/);
    if (iDat < 0 || iBet < 0) throw new Error('In der Datei fehlen die Spalten für Datum und Betrag. Bitte schick mir einen Screenshot vom SumUp-Export, dann passe ich das an.');
    const out = [];
    z.slice(1).forEach((r, n) => {
      const betrag = zahl(r[iBet]); const datum = datumLesen(r[iDat]);
      if (betrag == null || !datum || betrag <= 0) return;
      const stt = iSt >= 0 ? String(r[iSt] || '') : '';
      if (stt && /fehl|failed|abgelehnt|declined|storn|cancel|erstatt|refund|r[uü]ckbuch|chargeback/i.test(stt)) return;
      const art = iArt >= 0 ? String(r[iArt] || '') : '';
      if (art && /bar|cash/i.test(art)) return;
      const code = (iCode >= 0 && String(r[iCode] || '').trim()) || `${datum}_${betrag}_${n}`;
      out.push({ code, datum, betrag: rund(betrag), text: iBes >= 0 ? String(r[iBes] || '').trim() : '' });
    });
    return out;
  }
  function zuordnen(tx) {
    const offen = D.liste.filter(r => istOffen(r));
    const benutzt = new Set();
    return tx.map(t => {
      if (D.sumup[t.code] && D.sumup[t.code].rid) return { ...t, fertig: finde(D.sumup[t.code].rid) };
      const tage = r => Math.abs((new Date(r.leistungsdatum + 'T12:00') - new Date(t.datum + 'T12:00')) / 864e5);
      const k = offen.filter(r => !benutzt.has(r.id) && Math.abs(r.summe - t.betrag) < 0.005 && tage(r) <= 3).sort((a, b) => tage(a) - tage(b))[0];
      if (k) benutzt.add(k.id);
      return { ...t, vorschlag: k || null };
    });
  }
  async function sumupAbgleich() {
    await FCC.rechnungenLaden();
    let liste = null;
    const s = sheet('SumUp abgleichen', 'Kartenzahlungen', '<div id="suInhalt"></div>', '');
    function zeichnen() {
      const m = liste ? zuordnen(liste) : [];
      const vor = m.filter(x => x.vorschlag), ohne = m.filter(x => !x.vorschlag && !x.fertig), fertig = m.filter(x => x.fertig);
      s.$('#suInhalt').innerHTML = !liste ? `<div class="wrap sec">
          <p style="margin:0">So hakst du alle Kartenzahlungen auf einmal ab:</p>
          <ol class="re-schritte"><li>Am Rechner bei <b>SumUp</b> anmelden und die <b>Transaktionen</b> öffnen.</li><li>Zeitraum wählen (zum Beispiel letzter Monat) und als <b>CSV</b> herunterladen.</li><li>Hier die Datei auswählen. Die Kartei sucht zu jeder Zahlung die offene Rechnung mit gleichem Betrag.</li></ol>
          <input type="file" id="suDatei" accept=".csv,text/csv,text/plain" hidden>
          <button class="btn" id="suWahl" style="margin-top:12px">SumUp-Datei auswählen</button>
          <p class="cmeta" style="margin:12px 0 0">Die Datei bleibt auf deinem Gerät. Gespeichert werden nur Datum, Betrag und Code der zugeordneten Zahlungen.</p></div>`
        : `<div class="wrap sec">
          <div class="kpis"><div class="panel kpi"><b>${vor.length}</b><span>passen zu einer Rechnung</span></div><div class="panel kpi"><b>${ohne.length}</b><span>ohne passende Rechnung</span></div><div class="panel kpi"><b>${fertig.length}</b><span>schon abgehakt</span></div></div>
          ${vor.length ? `<div class="row between" style="margin-top:16px"><h3>Passt zusammen</h3><button class="btn small" id="suAlle">${vor.length === 1 ? 'Abhaken' : 'Alle ' + vor.length + ' abhaken'}</button></div>
            <ul class="docs">${vor.map(x => `<li><span><b>${esc(eur(x.betrag))}</b> am ${fmt(x.datum)}<br><span class="cmeta">→ ${esc(x.vorschlag.nr)} · ${esc(x.vorschlag.kunde.name)}</span></span><button class="btn ghost small" data-su="${esc(x.code)}">Abhaken</button></li>`).join('')}</ul>` : ''}
          ${ohne.length ? `<h3 style="margin-top:16px">Noch keine Rechnung dazu</h3><p class="cmeta" style="margin:4px 0 0">Zum Beispiel weil die Rechnung noch in Lexware geschrieben wurde. Mit einem Tipp schreibst du sie hier.</p>
            <ul class="docs">${ohne.map(x => `<li><span><b>${esc(eur(x.betrag))}</b> am ${fmt(x.datum)}${x.text ? `<br><span class="cmeta">${esc(x.text)}</span>` : ''}</span><button class="btn ghost small" data-neu="${esc(x.code)}">Rechnung schreiben</button></li>`).join('')}</ul>` : ''}
          ${fertig.length ? `<details style="margin-top:16px"><summary class="cmeta">${fertig.length} schon abgehakt</summary><ul class="docs">${fertig.map(x => `<li><span>${esc(eur(x.betrag))} am ${fmt(x.datum)}</span><span class="cmeta">${esc(x.fertig.nr)}</span></li>`).join('')}</ul></details>` : ''}
          <button class="btn ghost small" id="suNochmal" style="margin-top:16px">Andere Datei</button></div>`;
      const wahl = s.$('#suWahl'), datei = s.$('#suDatei');
      if (wahl) wahl.onclick = () => datei.click();
      if (datei) datei.onchange = async () => { const f = datei.files[0]; if (!f) return; try { liste = sumupLesen(await f.text()); if (!liste.length) toast('Keine erfolgreichen Kartenzahlungen in der Datei gefunden.', true); zeichnen(); } catch (e) { toast(e.message, true); } };
      const nm = s.$('#suNochmal'); if (nm) nm.onclick = () => { liste = null; zeichnen(); };
      const abhaken = async x => { await alsBezahlt(x.vorschlag.id, 'Karte (SumUp)', x.datum, x.code); await aendern(() => { D.sumup[x.code] = { datum: x.datum, betrag: x.betrag, rid: x.vorschlag.id }; }); };
      s.$$('[data-su]').forEach(b => b.onclick = async () => { b.disabled = true; const x = vor.find(v => v.code === b.dataset.su); try { await abhaken(x); zeichnen(); nachAenderung(); } catch (e) { toast(e.message, true); b.disabled = false; } });
      const al = s.$('#suAlle'); if (al) al.onclick = async () => { al.disabled = true; al.textContent = 'Hake ab …'; try { for (const x of vor) await abhaken(x); toast(vor.length === 1 ? '1 Rechnung als bezahlt vermerkt' : vor.length + ' Rechnungen als bezahlt vermerkt'); zeichnen(); nachAenderung(); } catch (e) { toast(e.message, true); zeichnen(); } };
      s.$$('[data-neu]').forEach(b => b.onclick = () => { const x = ohne.find(v => v.code === b.dataset.neu); bearbeiten({ leistungsdatum: x.datum, zahlart: 'Karte (SumUp)', sumup: x.code, pos: [{ text: x.text || '', menge: 1, preis: x.betrag }] }); });
    }
    zeichnen();
  }

  // ---------- Für die Steuer ----------
  // Einnahmen zählen am Tag, an dem das Geld kam (Einnahmen-Überschuss-Rechnung). Die Liste geht als Tabelle an Steuerberatung oder ELSTER-Hilfe.
  function steuer() {
    let zr = 'jahr';
    const s = sheet('Für die Steuer', 'Einnahmen', '<div id="stInhalt"></div>', '<button class="btn" id="stCsv">Liste herunterladen (Tabelle)</button>');
    const jahre = [...new Set(D.liste.filter(r => r.nr).map(r => r.datum.slice(0, 4)))].sort().reverse();
    function daten() {
      const [von, bis] = zeitraum(zr);
      const fertig = D.liste.filter(r => r.nr);
      const ein = einnahmen(D.liste).filter(e => e.datum >= von && e.datum <= bis);
      const geschrieben = fertig.filter(r => r.datum >= von && r.datum <= bis);
      return { von, bis, ein, geschrieben };
    }
    function zeichnen() {
      const { ein, geschrieben } = daten();
      const jeArt = {}; ein.forEach(r => { const a = /^Storno/.test(r.art) ? 'Storno' : r.art; jeArt[a] = rund((jeArt[a] || 0) + r.betrag); });
      const offen = D.liste.filter(istOffen);
      s.$('#stInhalt').innerHTML = `<div class="wrap sec">
        <div class="chips">${ZR.filter(z => z[0] !== 'alles').map(([k, l]) => `<button type="button" class="chip ${zr === k ? 'on' : ''}" data-zr="${k}">${esc(l)}</button>`).join('')}${jahre.filter(j => j !== String(new Date().getFullYear())).map(j => `<button type="button" class="chip ${zr === j ? 'on' : ''}" data-zr="${j}">${j}</button>`).join('')}</div>
        <div class="kpis" style="margin-top:14px"><div class="panel kpi"><b>${esc(eurKurz(ein.reduce((a, r) => a + r.betrag, 0)))}</b><span>eingenommen (${ein.length} ${ein.length === 1 ? 'Zahlung' : 'Zahlungen'})</span></div>
          ${Object.entries(jeArt).slice(0, 4).map(([a, v]) => `<div class="panel kpi"><b>${esc(eurKurz(v))}</b><span>davon ${esc(a)}</span></div>`).join('')}</div>
        ${FCC.jahresabschluss ? '<div class="banner"><span>Einnahmen und Ausgaben zusammen:</span><button class="btn small" id="stJa">Jahresabschluss</button></div>' : ''}
        ${offen.length ? `<div class="banner"><span><b>${offen.length} noch offen</b> über ${esc(eur(offen.reduce((a, r) => a + r.summe, 0)))}. Die zählen erst, wenn das Geld da ist.</span></div>` : ''}
        <p class="cmeta" style="margin:14px 0 0">Die Tabelle enthält alle ${geschrieben.length} Rechnungen und Stornos aus dem Zeitraum mit Nummer, Datum, Kundin, Betrag, Bezahlt am, Zahlart und SumUp-Code. Sie öffnet sich in Excel, Numbers oder Google Tabellen. ${demo() ? '' : 'Die PDFs liegen in Drive im Ordner „Rechnungen“.'}</p>
        <p class="cmeta" style="margin:8px 0 0">Bar bezahlte Rechnungen sind dabei (Zahlart „Bar“). Bargeld ohne Rechnung kennt die Kartei nicht.</p>${testAn() ? '<p class="cmeta" style="margin:8px 0 0"><b>Testmodus:</b> Du siehst hier nur Testrechnungen.</p>' : ''}</div>`;
      s.$$('[data-zr]').forEach(b => b.onclick = () => { zr = b.dataset.zr; zeichnen(); });
      const ja = s.$('#stJa'); if (ja) ja.onclick = () => { s.zu(); FCC.show('belege'); FCC.jahresabschluss(); };
    }
    s.$('#stCsv').onclick = () => {
      const { von, bis, geschrieben } = daten();
      const z = v => { let x = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(x) && !/^-?\d+(,\d+)?$/.test(x)) x = "'" + x; return /[;"\n]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
      const zahlDe = n => (n || 0).toFixed(2).replace('.', ',');
      const kopf = ['Nummer', 'Art', 'Rechnungsdatum', 'Leistungsdatum', 'Kundin', 'Leistung', 'Betrag in Euro', 'Status', 'Bezahlt am', 'Zahlart', 'SumUp-Code', 'Storno zu', 'Storniert durch', 'Stornogrund', 'Prüfsumme'];
      const zeilen = geschrieben.sort((a, b) => a.nr.localeCompare(b.nr, 'de', { numeric: true })).map(r => [r.nr, r.typ === 'storno' ? 'Storno' : 'Rechnung', fmt(r.datum), fmt(r.leistungsdatum), r.kunde.name, r.pos.map(p => (p.menge !== 1 ? p.menge + ' x ' : '') + p.text).join(', '), zahlDe(r.summe), STATUS[status(r)][0], r.bezahlt ? fmt(r.bezahlt.datum) : '', r.bezahlt ? r.bezahlt.art : '', r.bezahlt && r.bezahlt.sumup || '', r.stornoVonNr || '', r.storniert ? r.storniert.nr : '', r.grund || '', r.hash || '']);
      const csv = '﻿' + [kopf].concat(zeilen).map(x => x.map(z).join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = `Rechnungen_${von}_bis_${bis}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      toast('Liste heruntergeladen');
    };
    zeichnen();
  }

  // ---------- Einstellungen ----------
  const ibanOk = v => { const s = String(v || '').replace(/\s/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false; const r = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55); let m = 0; for (const ch of r) m = (m * 10 + +ch) % 97; return m === 1; };
  const ibanSchoen = v => String(v || '').replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();
  function einstellungen() {
    const E = JSON.parse(JSON.stringify(D.einst)); let gr = 'PMU';
    const s = sheet('Einstellungen', 'Rechnungen', '<div id="eiInhalt"></div>', '<button class="btn" id="eiSpeichern">Speichern</button>');
    function zeichnen() {
      const L = E.leistungen.filter(l => (l.g || 'Sonstiges') === gr);
      s.$('#eiInhalt').innerHTML = `<div class="wrap sec"><h3>Deine Angaben auf der Rechnung</h3>
          <div class="grid2">
            <div class="field full"><label for="eiSt">Steuernummer (steht auf dem Brief vom Finanzamt)</label><input id="eiSt" data-e="steuernr" value="${esc(E.steuernr)}" placeholder="z. B. 32/123/45678"></div>
            <div class="field full"><label for="eiIn">Kontoinhaberin</label><input id="eiIn" data-e="inhaber" value="${esc(E.inhaber)}"></div>
            <div class="field full"><label for="eiIb">IBAN</label><input id="eiIb" data-e="iban" value="${esc(E.iban)}" autocomplete="off" spellcheck="false"></div>
            <div class="field"><label for="eiBi">BIC</label><input id="eiBi" data-e="bic" value="${esc(E.bic)}"></div>
            <div class="field"><label for="eiBa">Bank</label><input id="eiBa" data-e="bank" value="${esc(E.bank)}"></div>
            <div class="field"><label for="eiZi">Zahlungsziel in Tagen (0 = sofort fällig)</label><input id="eiZi" data-e="ziel" inputmode="numeric" value="${esc(E.ziel)}"></div>
            <div class="field"><label for="eiPr">Kürzel vor der Nummer</label><input id="eiPr" data-e="praefix" value="${esc(E.praefix)}" maxlength="8"></div>
          </div>
          <p class="cmeta" style="margin:10px 0 0">Nummern laufen je Jahr: ${esc((E.praefix || '') + new Date().getFullYear())}-001, -002 … Wechselst du von Lexware, nimm ein anderes Kürzel als dort, damit keine Nummer doppelt vorkommt.</p></div>
        <div class="wrap sec"><h3>Preisliste</h3><p class="cmeta" style="margin:4px 0 0">Übernommen von facecolorconcept.de (reguläre Preise). Ändern wirkt nur auf neue Rechnungen.</p>
          <div class="seg" role="group" aria-label="Gruppe" style="margin-top:10px">${GRUPPEN.map(g => `<button type="button" data-gr="${esc(g)}" aria-pressed="${gr === g}">${esc(g)}</button>`).join('')}</div>
          <div class="re-pos">${L.map(l => `<div class="re-zeile"><input data-li="${esc(l.id)}" data-f="name" value="${esc(l.name)}" aria-label="Leistung"><input data-li="${esc(l.id)}" data-f="preis" class="re-p" inputmode="decimal" value="${esc(String(l.preis == null ? '' : l.preis).replace('.', ','))}" aria-label="Preis"><button type="button" class="re-x" data-lweg="${esc(l.id)}" aria-label="Leistung entfernen">×</button></div>`).join('')}</div>
          <button type="button" class="btn ghost small" id="eiNeu" style="margin-top:10px">+ Leistung in ${esc(gr)}</button></div>`;
      s.$$('[data-e]').forEach(i => i.oninput = () => { E[i.dataset.e] = i.value; });
      s.$$('[data-gr]').forEach(b => b.onclick = () => { gr = b.dataset.gr; zeichnen(); });
      s.$$('[data-li]').forEach(i => i.oninput = () => { const l = E.leistungen.find(x => x.id === i.dataset.li); if (l) l[i.dataset.f] = i.dataset.f === 'preis' ? zahl(i.value) : i.value; });
      s.$$('[data-lweg]').forEach(b => b.onclick = () => { E.leistungen = E.leistungen.filter(x => x.id !== b.dataset.lweg); zeichnen(); });
      s.$('#eiNeu').onclick = () => { E.leistungen.push({ id: uid(), g: gr, name: '', preis: null }); zeichnen(); const l = s.$$('[data-f="name"]'); if (l.length) l[l.length - 1].focus(); };
    }
    s.$('#eiSpeichern').onclick = async e => {
      if (E.iban && !ibanOk(E.iban)) { toast('Die IBAN stimmt nicht. Bitte noch einmal prüfen.', true); return; }
      E.iban = E.iban ? ibanSchoen(E.iban) : ''; E.bic = String(E.bic || '').replace(/\s/g, '').toUpperCase();
      E.ziel = zahl(E.ziel) != null ? Math.max(0, Math.round(zahl(E.ziel))) : 0; E.praefix = String(E.praefix || '').trim();
      E.leistungen = E.leistungen.filter(l => String(l.name || '').trim());
      const b = e.currentTarget; b.disabled = true;
      try { await aendernEcht(Q => { const seit = Q.einst.seit, tm = Q.einst.testmodus; Q.einst = Object.assign(Q.einst, E, { seit: seit || E.seit || '', testmodus: tm }); }); toast('Gespeichert'); s.zu(); nachAenderung(); }
      catch (x) { toast(x.message, true); b.disabled = false; }
    };
    zeichnen();
  }

  // Mehrere offene Rechnungen auf einmal als bezahlt abhaken. Inhalt und Nummer der Rechnungen bleiben unverändert.
  function mehrereBezahlt() {
    const l = [...st.wahl].map(finde).filter(Boolean);
    FCC.listen.fenster({ titel: 'Als bezahlt abhaken', zeilen: l.map(r => ({ id: r.id, name: `${r.nr} · ${eur(r.summe)}`, zusatz: (r.kunde || {}).name || '' })),
      aktionen: ZAHLARTEN.map(z => ({ id: z, l: ZA_FRAGE[z] || z, art: 'datum', vor: heute(), max: heute(), hinweis: 'Trag den Tag ein, an dem das Geld bei dir war. Er zählt für die Steuer. War es bei jeder Rechnung ein anderer Tag, hak sie einzeln ab.',
        passt: x => { const r = finde(x.id); return !r || !istOffen(r) ? 'Nicht mehr offen' : ''; } })),
      async tun(art, tag, z) { const r = finde(z.id); if (!r || !istOffen(r)) throw new Error('Nicht mehr offen.'); await alsBezahlt(z.id, art, tag); },
      fertig(ok) { ok.forEach(id => st.wahl.delete(id)); nachAenderung(); } });
  }

  // ---------- Hauptansicht ----------
  async function render() {
    const el = document.getElementById('mod-rechnungen'); if (!el) return;
    if (!D) { el.innerHTML = '<div class="panel empty">Rechnungen werden geladen …</div>'; try { await FCC.rechnungenLaden(); } catch (e) { el.innerHTML = `<div class="panel empty">Rechnungen konnten nicht geladen werden: ${esc(e.message)}</div>`; return; } }
    const [von, bis] = zeitraum(st.zr);
    const alle = D.liste;
    const offen = alle.filter(istOffen), ueber = offen.filter(r => status(r) === 'ueberfaellig');
    const [mv, mb] = zeitraum('monat');
    const bezM = einnahmen(alle).filter(e => e.datum >= mv && e.datum <= mb);
    const entw = alle.filter(r => !r.nr);
    const F = { alle: () => true, offen: istOffen, bezahlt: r => status(r) === 'bezahlt', entwurf: r => !r.nr, storniert: r => ['storniert', 'storno'].includes(status(r)) };
    const q = st.such.toLowerCase().trim();
    let l = alle.filter(r => (st.filter === 'entwurf' || st.filter === 'offen' || (rDatum(r) >= von && rDatum(r) <= bis)) && F[st.filter](r) && (!q || [r.nr, r.kunde && r.kunde.name, (r.pos || []).map(p => p.text).join(' '), eur(r.summe)].join(' ').toLowerCase().includes(q)));
    const key = { nr: r => r.nr ? r.nr : '~' + rDatum(r), d: rDatum, n: r => String((r.kunde || {}).name || '').toLowerCase(), b: r => summe(r.pos), s: r => status(r) };
    l.sort((a, b) => { const x = key[st.sort](a), y = key[st.sort](b); return (x < y ? -1 : x > y ? 1 : 0) * st.dir; });
    const pfeil = k => st.sort === k ? (st.dir > 0 ? ' ↑' : ' ↓') : '';
    [...st.wahl].forEach(id => { const r = finde(id); if (!r || !istOffen(r)) st.wahl.delete(id); });
    const wIds = l.filter(istOffen).map(r => r.id);
    const einrichten = !D.einst.steuernr || !D.einst.iban;
    // Behandlungen ohne Rechnung (seit Start des Moduls)
    const ohne = D.einst.seit ? Store.list(false).flatMap(e => ohneRechnung(e).map(b => ({ e, b }))) : [];
    el.innerHTML = `
      <div class="hello"><div class="row" style="gap:8px"><h1>Rechnungen</h1><button class="qhelp" data-hilfe="rechnungen" aria-label="Hilfe zu Rechnungen" title="Hilfe">?</button></div>
        </div>
      <div class="re-aktionen re-zwei">
        <button class="re-gross" id="reNeu"><span>+</span><b>Neue Rechnung</b></button>
        <button class="re-gross ghost" id="reSu"><span>${ICON.karte}</span><b>SumUp abgleichen</b></button>
      </div>
      ${FCC.falt({ k: 're-mehr', t: 'Steuer, Stornierung, Einstellungen' }, `<div class="re-neben">
        <button class="re-gross ghost" id="reSteuer"><span>${ICON.ordner}</span><b>Für die Steuer</b></button>
        <button class="re-gross ghost" id="reStorno"><span>${ICON.storno}</span><b>Stornierung</b></button>
        <button class="re-gross ghost" id="reEin"><span>${ICON.zahnrad}</span><b>Einstellungen</b></button>
      </div>`)}
      ${testAn() ? `<div class="banner re-test" style="margin-top:0"><span><b>Testmodus an.</b> Hier stehen nur Testrechnungen (${D.liste.length}). Sie zählen nirgends mit.</span><span class="row" style="gap:8px">${D.liste.length ? '<button class="btn ghost small" id="reTestLeer">Alle löschen</button>' : ''}<button class="btn small" id="reTestAus">Testmodus beenden</button></span></div>` : ''}
      ${einrichten ? `<div class="banner" style="margin-top:0"><span><b>Einmal einrichten:</b> ${[!D.einst.steuernr && 'Steuernummer', !D.einst.iban && 'Bankverbindung'].filter(Boolean).join(' und ')} fehlen noch. Ab 250 € ist die Steuernummer Pflicht.</span><button class="btn small" id="reEin2">Jetzt eintragen</button></div>` : ''}
      <div class="kpis">
        <button type="button" class="panel kpi tap" data-rf="offen"><b>${esc(eurKurz(offen.reduce((a, r) => a + r.summe, 0)))}</b><span>offen · ${offen.length} ${offen.length === 1 ? 'Rechnung' : 'Rechnungen'}${ueber.length ? ', ' + ueber.length + ' überfällig' : ''}</span></button>
        <button type="button" class="panel kpi tap" data-rf="bezahlt" data-zr="monat"><b>${esc(eurKurz(bezM.reduce((a, r) => a + r.betrag, 0)))}</b><span>eingenommen im ${esc(new Date().toLocaleDateString('de-DE', { month: 'long' }))}</span></button>
        <button type="button" class="panel kpi tap" data-rf="entwurf"><b>${entw.length + ohne.length}</b><span>${entw.length} ${entw.length === 1 ? 'Entwurf' : 'Entwürfe'}${ohne.length ? ', ' + ohne.length + ' Behandlung' + (ohne.length === 1 ? '' : 'en') + ' ohne Rechnung' : ''}</span></button>
      </div>
      ${ohne.length ? `<div class="panel card" id="reOhne"><div class="row between"><h2>Noch keine Rechnung</h2><span class="label">${ohne.length}</span></div>
        <ul class="todo">${ohne.slice(0, 6).map(x => `<li><span class="sev due" aria-hidden="true"></span><button class="who" data-akte="${esc(x.e.id)}"><b>${esc(kname(x.e))}</b><span class="cmeta">${esc(x.b.a)} am ${fmt(x.b.d)}${zahl((x.b.r || {}).pr) != null ? ' · ' + esc(eurKurz(zahl(x.b.r.pr))) : ''}</span></button><button class="btn small" data-aus="${esc(x.e.id)}|${esc(x.b.id)}">Rechnung schreiben</button></li>`).join('')}</ul></div>` : ''}
      <div class="panel card" id="reTab">
        <div class="row between"><div class="chips" style="margin:0">${[['alle', 'Alle'], ['offen', 'Offen'], ['bezahlt', 'Bezahlt'], ['entwurf', 'Entwürfe'], ['storniert', 'Storniert']].map(([k, t]) => `<button type="button" class="chip ${st.filter === k ? 'on' : ''}" data-filter="${k}" aria-pressed="${st.filter === k}">${esc(t)}</button>`).join('')}</div>
          <select id="reZr" aria-label="Zeitraum" class="re-select">${ZR.map(([k, t]) => `<option value="${k}" ${st.zr === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
        <input class="search" id="reSuch" type="search" placeholder="Nummer, Name, Leistung oder Betrag" value="${esc(st.such)}" style="margin-top:12px">
        ${l.length ? `<div style="overflow-x:auto"><table class="ktab re-liste ${wIds.length ? 'mit-x' : ''}"><thead><tr>
            ${wIds.length ? FCC.listen.kopf(wIds, st.wahl) : ''}<th><button type="button" data-sort="nr">Nr.${pfeil('nr')}</button></th><th><button type="button" data-sort="d">Datum${pfeil('d')}</button></th><th><button type="button" data-sort="n">Kundin${pfeil('n')}</button></th><th class="re-r"><button type="button" data-sort="b">Betrag${pfeil('b')}</button></th><th><button type="button" data-sort="s">Status${pfeil('s')}</button></th></tr></thead>
          <tbody>${l.map(r => `<tr data-r="${esc(r.id)}" tabindex="0">${wIds.length ? FCC.listen.zelle(istOffen(r) ? r.id : '', st.wahl, r.nr || '') : ''}<td>${esc(r.nr || 'Entwurf')}</td><td>${fmt(rDatum(r))}</td><td>${esc((r.kunde || {}).name || '–')}<span class="re-nrm">${esc(r.nr || 'Entwurf')} · ${fmt(rDatum(r))}</span></td><td class="re-r">${esc(eur(r.nr ? r.summe : summe(r.pos)))}</td><td>${pill(r)}</td></tr>`).join('')}</tbody>
          <tfoot><tr>${wIds.length ? '<td class="bh-x"></td>' : ''}<td colspan="3"><b>Summe</b></td><td class="re-r"><b>${esc(eur(l.filter(r => r.nr).reduce((a, r) => a + r.summe, 0)))}</b></td><td></td></tr></tfoot></table></div>`
          : `<p class="empty">${alle.length ? 'Keine Rechnungen für diese Auswahl.' : 'Noch keine Rechnung. Tippe auf „Neue Rechnung“ oder schreib sie direkt aus der Akte.'}</p>`}
        ${FCC.listen.leiste(st.wahl, wIds, st.wahl.size ? eur([...st.wahl].reduce((a, id) => a + (finde(id) || { summe: 0 }).summe, 0)) : '')}
      </div>`;
    FCC.listen.binden(el.querySelector('#reTab'), st.wahl, wIds, render, mehrereBezahlt);
    const $$ = s => el.querySelectorAll(s);
    el.querySelector('#reNeu').onclick = () => bearbeiten();
    el.querySelector('#reSu').onclick = () => sumupAbgleich();
    el.querySelector('#reStorno').onclick = () => stornoListe();
    el.querySelector('#reSteuer').onclick = () => steuer();
    el.querySelector('#reEin').onclick = () => einstellungen();
    const e2 = el.querySelector('#reEin2'); if (e2) e2.onclick = () => einstellungen();
    const ta = el.querySelector('#reTestAus'); if (ta) ta.onclick = async () => { ta.disabled = true; try { await FCC.rechnungTest.schalten(false); toast('Testmodus beendet. Neue Rechnungen sind wieder echt.'); } catch (e) { toast(e.message, true); ta.disabled = false; } };
    const tl = el.querySelector('#reTestLeer'); if (tl) zweiTipps(tl, 'Wirklich alle löschen?', async () => { const n = await FCC.rechnungTest.leeren(); toast(n === 1 ? '1 Testrechnung gelöscht' : n + ' Testrechnungen gelöscht'); });
    $$('[data-hilfe]').forEach(b => b.onclick = () => FCC.hilfe && FCC.hilfe(b.dataset.hilfe));
    $$('[data-rf]').forEach(b => b.onclick = () => { if (b.dataset.rf === 'entwurf' && !entw.length && ohne.length) { el.querySelector('#reOhne').scrollIntoView({ behavior: 'smooth' }); return; } st.filter = b.dataset.rf; if (b.dataset.zr) st.zr = b.dataset.zr; render().then(() => el.querySelector('#reTab').scrollIntoView({ behavior: 'smooth', block: 'start' })); });
    $$('[data-filter]').forEach(b => b.onclick = () => { st.filter = b.dataset.filter; render(); });
    el.querySelector('#reZr').onchange = e => { st.zr = e.target.value; render(); };
    $$('[data-sort]').forEach(b => b.onclick = () => { const k = b.dataset.sort; if (st.sort === k) st.dir *= -1; else { st.sort = k; st.dir = ['n', 's'].includes(k) ? 1 : -1; } render(); });
    $$('[data-r]').forEach(tr => { const go = () => ansehen(tr.dataset.r); tr.onclick = go; tr.onkeydown = ev => { if (ev.key === 'Enter') go(); }; });
    $$('[data-akte]').forEach(b => b.onclick = () => FCC.openCustomer && FCC.openCustomer(b.dataset.akte));
    $$('[data-aus]').forEach(b => b.onclick = () => { const [kid, bid] = b.dataset.aus.split('|'); ausBehandlung(kid, bid); });
    const su = el.querySelector('#reSuch');
    su.oninput = () => { st.such = su.value; const p = su.selectionStart; render().then(() => { const n = el.querySelector('#reSuch'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }); };
  }
  async function externZurueck(kid, bid) { await aendernEcht(Q => { if (Q.extern) delete Q.extern[kid + '|' + bid]; }); toast('Die Behandlung steht wieder unter „Noch keine Rechnung“.'); nachAenderung(); }
  function ausBehandlung(kid, bid) {
    const e = Store.list(true).find(x => x.id === kid); const b = e && (e.b || []).find(x => x.id === bid);
    if (!b) return bearbeiten({ kid });
    bearbeiten({ kid, bid, leistungsdatum: b.d, pos: [leistungZu(b)] });
  }

  // ---------- In der Akte ----------
  const alleRe = {};
  FCC.rechnungKarte = async (c, el) => {
    if (!el) return;
    try { await FCC.rechnungenLaden(); } catch (e) { el.innerHTML = ''; return; }
    const meine = D.liste.filter(r => r.kid === c.id).sort((a, b) => String(rDatum(b)).localeCompare(rDatum(a)));
    const e = Store.list(true).find(x => x.id === c.id);
    const ohne = e ? (D.einst.seit ? ohneRechnung(e) : (e.b || []).filter(b => !b.tfp && b.d >= plusTage(heute(), -3) && !hatRechnung(e.id, b.id))) : [];
    const extern = e ? (e.b || []).map(b => ({ ...b, x: externZu(e.id, b.id) })).filter(b => b.x) : [];
    el.innerHTML = `<div class="panel card">
      <div class="row between"><h2>Rechnungen</h2><button class="btn small" id="akReNeu">+ Rechnung</button></div>
      ${ohne.filter(b => !(FCC.danachFuer && FCC.danachFuer(c) === b.id)).slice(0, 3).map(b => `<div class="banner"><span>${esc(b.a)} am ${fmt(b.d)} hat noch keine Rechnung.</span><button class="btn small" data-akb="${esc(b.id)}">Rechnung schreiben</button></div>`).join('')}
      ${meine.length ? `<ul class="docs">${meine.map((r, i) => `<li class="eng" ${i > 2 && !alleRe[c.id] ? 'hidden' : ''}><button type="button" class="zeile" data-akr="${esc(r.id)}" title="${r.nr ? 'Ansehen' : 'Weiter schreiben'}"><b>${esc(r.nr || 'Entwurf')}</b> · ${esc(eur(r.nr ? r.summe : summe(r.pos)))}<br><span class="cmeta">${fmt(rDatum(r))} · ${esc((r.pos || []).map(p => p.text).join(', '))}</span></button>${pill(r)}</li>`).join('')}</ul>${meine.length > 3 && !alleRe[c.id] ? `<button type="button" class="btn ghost small" id="akReAlle">Alle ${meine.length} zeigen</button>` : ''}`
        : (ohne.length ? '' : '<p class="cmeta" style="margin:10px 0 0">Noch keine Rechnung in der Kartei.</p>')}
      ${(e ? e.b || [] : []).filter(b => b.tfp).map(b => `<p class="cmeta" style="margin:10px 0 0">${esc(b.a)} am ${fmt(b.d)}: TFP, keine Rechnung nötig.</p>`).join('')}
      ${extern.map(b => `<p class="cmeta" style="margin:10px 0 0">${esc(b.a)} am ${fmt(b.d)}: keine Rechnung nötig${b.x.nr ? ' (' + esc(b.x.nr) + ')' : ''}. <button class="re-link" data-akz="${esc(b.id)}">Rückgängig</button></p>`).join('')}
    </div>`;
    const am = el.querySelector('#akReAlle'); if (am) am.onclick = () => { alleRe[c.id] = 1; el.querySelectorAll('li[hidden]').forEach(x => { x.hidden = false; }); am.remove(); };
    el.querySelector('#akReNeu').onclick = () => bearbeiten({ kid: c.id });
    el.querySelectorAll('[data-akb]').forEach(b => b.onclick = () => ausBehandlung(c.id, b.dataset.akb));
    el.querySelectorAll('[data-akz]').forEach(b => b.onclick = async () => { b.disabled = true; try { await externZurueck(c.id, b.dataset.akz); } catch (err) { toast(err.message, true); b.disabled = false; } });
    el.querySelectorAll('[data-akr]').forEach(b => b.onclick = () => ansehen(b.dataset.akr));
    FCC._reAkte = () => { if (document.body.contains(el)) { FCC.rechnungKarte(c, el); if (FCC.danachNeu) FCC.danachNeu(); } else FCC._reAkte = null; };
  };

  // ---------- Übersicht „Jetzt dran“ ----------
  FCC.rechnungTodos = e => {
    if (!ECHT) return [];
    const out = [];
    ECHT.liste.filter(r => r.kid === e.id && status(r) === 'ueberfaellig').forEach(r => out.push({ e, sev: 'warn', prio: 0.5, txt: `Rechnung ${r.nr} über ${eur(r.summe)} seit ${fmt(r.datum)} offen` }));
    const o = ohneRechnung(e, ECHT).filter(b => b.d >= plusTage(heute(), -30));
    if (o.length) out.push({ e, sev: 'due', prio: 1.5, txt: `${o[0].a} am ${fmt(o[0].d)}: noch keine Rechnung` });
    return out;
  };

  // ---------- Globale Suche ----------
  FCC.searchProviders = FCC.searchProviders || [];
  FCC.searchProviders.push(q => {
    if (!D) return [];
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    return D.liste.filter(r => { const h = [r.nr, (r.kunde || {}).name, (r.pos || []).map(p => p.text).join(' '), eur(r.summe), String(r.summe).replace('.', ',')].join(' ').toLowerCase(); return w.every(x => h.includes(x)); })
      .slice(0, 4).map(r => ({ titel: (r.nr || 'Entwurf') + ' · ' + ((r.kunde || {}).name || ''), text: `Rechnung · ${eur(r.nr ? r.summe : summe(r.pos))} · ${STATUS[status(r)][0]}`, words: w, open: () => { FCC.show('rechnungen'); ansehen(r.id); } }));
  });

  // ---------- Beispielmodus: ein paar Rechnungen zum Ausprobieren ----------
  async function demoFuellen() {
    const t = n => plusTage(heute(), -n);
    D.einst.steuernr = '32/123/45678'; D.einst.iban = 'DE89 3704 0044 0532 0130 00'; D.einst.bic = 'COBADEFFXXX'; D.einst.bank = 'Beispielbank';
    const studio = studioJetzt(); const y = new Date().getFullYear();
    const mk = async (o) => { const r = Object.assign({ id: uid(), typ: 'rechnung', ziel: 0, studio, log: [] }, o); r.summe = summe(r.pos); r.pdfZahlung = zahlungsText(r); if (r.nr) r.hash = await pruefsumme(r); r.log = [{ zeit: (r.datum || heute()) + 'T11:00', was: r.nr ? 'abgeschlossen' : 'Entwurf gespeichert' }]; if (r.bezahlt) r.log.push({ zeit: r.bezahlt.datum + 'T11:00', was: 'bezahlt (' + r.bezahlt.art + ')' }); return r; };
    D = ECHT;
    D.liste = [
      await mk({ nr: `RE-${y}-001`, kid: 'demo1', bid: 'b2', kunde: { name: 'Laura Beispiel', strasse: '', plz: '', ort: '', email: 'laura@beispiel.de' }, datum: t(30), leistungsdatum: t(30), pos: [{ text: 'Lash Lift mit Färben', menge: 1, preis: 75 }], bezahlt: { art: 'Karte (SumUp)', datum: t(30) } }),
      await mk({ nr: `RE-${y}-002`, kid: 'demo2', kunde: { name: 'Sandra Muster', strasse: 'Hauptstraße 12', plz: '74931', ort: 'Lobbach', email: '' }, datum: t(20), leistungsdatum: t(20), pos: [{ text: 'Powder Brows', menge: 1, preis: 320 }] }),
      await mk({ nr: `RE-${y}-003`, kid: 'demo3', kunde: { name: 'Nina Probe', strasse: '', plz: '', ort: '', email: 'nina@beispiel.de' }, datum: t(2), leistungsdatum: t(2), pos: [{ text: 'Waxing Oberlippe', menge: 1, preis: 15 }, { text: 'Waxing Kinn', menge: 1, preis: 15 }] }),
      // Für die Treuekarte: Laura war schon öfter da (zusammen mit RE-001 fünf Stempel)
      ...await Promise.all([300, 240, 180, 110].map((n, i) => mk({ nr: `RE-${y - 1}-${String(40 + i).padStart(3, '0')}`, kid: 'demo1', kunde: { name: 'Laura Beispiel', strasse: '', plz: '', ort: '', email: 'laura@beispiel.de' }, datum: t(n), leistungsdatum: t(n), pos: [{ text: i % 2 ? 'Lash Lift mit Färben' : 'Brow Lift', menge: 1, preis: i % 2 ? 75 : 65 }], bezahlt: { art: 'Karte (SumUp)', datum: t(n) } }))),
      await mk({ kid: 'demo1', kunde: { name: 'Laura Beispiel', strasse: '', plz: '', ort: '', email: 'laura@beispiel.de' }, leistungsdatum: heute(), pos: [{ text: 'Brow Lift', menge: 1, preis: 65 }] })
    ];
    D.einst.seit = t(30);
    await Store.adminSchreiben(DATEI, D);
  }

  // ---------- Gestaltung ----------
  const ICON = {
    storno: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10h11a5 5 0 0 1 0 10h-3"/><path d="M8 6l-4 4 4 4"/></svg>',
    karte: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/></svg>',
    ordner: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 11v5M9.5 13.5 12 16l2.5-2.5"/></svg>',
    zahnrad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
  };
  const css = document.createElement('style');
  css.textContent = `
    .re-aktionen{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
    .re-fuenf{grid-template-columns:repeat(5,minmax(0,1fr))}
    @media(max-width:700px){.re-aktionen{grid-template-columns:1fr 1fr}.re-fuenf .re-gross:first-child{grid-column:1/-1}}
    .re-gross{display:flex;flex-direction:column;align-items:flex-start;gap:8px;border:1px solid var(--rose);background:var(--rose);color:#fff;border-radius:var(--r);padding:16px;min-height:96px;font:inherit;text-align:left;cursor:pointer;transition:transform .15s}
    .re-gross:hover{transform:translateY(-2px)}
    .re-gross span{font-size:26px;line-height:1;display:flex}.re-gross svg{width:26px;height:26px}.re-gross b{font-weight:500;font-size:15.5px;line-height:1.25}
    .re-gross.ghost{background:var(--paper);color:var(--rose-ink);border-color:var(--line)}
    .re-kunde{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;background:var(--rose-soft);border-radius:12px;padding:12px 14px;flex-wrap:wrap}
    .re-kunde b{display:block;font-weight:500}
    .re-kacheln{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:12px}
    .re-kachel{border:1px solid var(--line);background:var(--bg);border-radius:12px;padding:10px 12px;text-align:left;display:flex;flex-direction:column;gap:2px;min-height:62px;font:inherit;color:var(--ink);cursor:pointer}
    .re-kachel:hover{border-color:var(--rose)}.re-kachel b{font-weight:500;font-size:14.5px;line-height:1.25}.re-kachel span{font-size:13px;color:var(--rose-ink)}
    .re-pos{display:flex;flex-direction:column;gap:8px;margin-top:14px}
    .re-zeile{display:grid;grid-template-columns:minmax(0,1fr) 62px 96px 40px;gap:6px;align-items:center}
    .re-zeile input{width:100%;padding:10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);min-height:44px}
    .re-zeile .re-m,.re-zeile .re-p{text-align:right;font-variant-numeric:tabular-nums}
    .re-x{width:40px;height:40px;border-radius:50%;border:1px solid var(--line);background:transparent;color:var(--muted);font-size:20px;line-height:1;padding:0}
    @media(max-width:430px){.re-zeile{grid-template-columns:minmax(0,1fr) 48px 78px 36px}.re-x{width:36px;height:36px}}
    .re-summe{display:flex;justify-content:space-between;align-items:baseline;border-bottom:0}
    .re-summe span{font-size:15px;color:var(--muted)}.re-summe b{font-family:var(--display);font-size:34px;font-weight:600;font-variant-numeric:lining-nums tabular-nums}
    .re-liste{width:100%;margin-top:10px}.re-liste tbody tr{cursor:pointer}.re-liste tbody tr:hover{background:var(--rose-soft)}.re-r{text-align:right;white-space:nowrap}
    .re-liste td{font-variant-numeric:tabular-nums}
    .re-nrm{display:none}@media(max-width:600px){.re-liste th:nth-child(-n+2),.re-liste tbody td:nth-child(-n+2){display:none}.re-nrm{display:block;font-size:12px;color:var(--muted)}.re-liste tfoot td:first-child{display:none}.re-liste tfoot td:nth-child(2){text-align:left}.re-liste tfoot td:nth-child(2)::before{content:"Summe  ";font-weight:600}.re-liste{font-size:13.5px}.re-liste th button{padding:10px 4px}.re-liste td{padding:10px 4px}}
    .re-tab{width:100%;margin-top:16px}.re-tab td:nth-child(n+2),.re-tab th:nth-child(n+2){text-align:right;white-space:nowrap}
    .re-select{border:1px solid var(--line);border-radius:99px;background:var(--paper);padding:8px 12px;min-height:40px}
    .re-link{border:0;background:none;color:var(--rose-ink);text-decoration:underline;font:inherit;font-size:14px;cursor:pointer;padding:0}
    .re-scharf{background:var(--bad)!important;border-color:var(--bad)!important;color:#fff!important}
    .re-schritte{margin:12px 0 0;padding-left:22px;line-height:1.6}.re-schritte li{margin-bottom:6px}
    .pill.bad{color:var(--bad);border-color:currentColor}
    .kpi.tap{cursor:pointer;font:inherit;color:inherit;text-align:left;width:100%}
    .re-test{border:1.5px dashed var(--rose)}.pill.re-tp{color:var(--rose-ink);border-style:dashed}`;
  document.head.append(css);

  FCC.register && FCC.register({
    id: 'rechnungen', titel: 'Rechnungen', el: 'mod-rechnungen', order: 7, render,
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>'
  });
})();
