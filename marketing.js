// Modul „Marketing“: Wochenrunde, Aktionen planen (auch als Massenaktion für viele Kundinnen), Gutscheine,
// Übersicht „Was bringt was“, Bewertungen, Wiederkommen, Freundinnen-Karten, Partnerinnen, Brauen-Reihe und Teleprompter.
// Daten: Drive-Ordner „Administration“, Datei marketing.json. Kundinnen-Daten bleiben in ihren Akten.
// Rechtliche Leitplanken (siehe Hilfe): Angebote per Mail oder WhatsApp nur mit Einwilligung „Angebote“,
// keine Belohnung für Bewertungen, Fotos nur mit Einwilligung „Veröffentlichung“.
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
  const tageBis = d => Math.round((new Date(String(d).slice(0, 10) + 'T12:00') - new Date(heute() + 'T12:00')) / 864e5);
  const fmt = d => d ? String(d).slice(0, 10).split('-').reverse().join('.') : '–';
  const fmtKurz = d => d ? new Date(String(d).slice(0, 10) + 'T12:00').toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) : '';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const toast = (m, l) => FCC.toast && FCC.toast(m, l);
  const zahl = v => { if (typeof v === 'number') return isFinite(v) ? v : null; let s = String(v == null ? '' : v).replace(/[^\d,.-]/g, ''); if (!s) return null; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isFinite(n) ? n : null; };
  const rund = n => Math.round((n || 0) * 100) / 100;
  const eur = n => (n || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const eurKurz = n => (n || 0).toLocaleString('de-DE', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';
  const kname = e => `${e.vorname || ''} ${e.nachname || ''}`.trim() || '(ohne Namen)';
  const demo = () => window.Store && Store.mode === 'demo';
  const DATEI = 'marketing.json';
  const S = () => (FCC.pdfKit && FCC.pdfKit.S) || { name: 'Facecolorconcept', inh: 'Katharina Perschka', kurz: 'Kati', adr: C.ADRESSE || '', tel: '0174 8522700', mail: 'info@facecolorconcept.de', web: 'facecolorconcept.de' };
  const INH = C.INHABERIN || 'Kati';
  const kunden = (mitArchiv) => (window.Store && Store.list ? Store.list(!!mitArchiv) : []).filter(e => !e.nurKontakt);
  const finde = id => kunden(true).find(e => e.id === id);
  const waNr = t => { let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '49' + d.slice(1); return d; };
  // Einwilligungen aus dem Verzeichnis (1 = ja, 0 = nein, fehlt = keine Angabe)
  const darfAngebote = e => (e.ew || {}).news === 1;

  // ---------- Daten ----------
  const LEER = { aktionen: [], gutscheine: [], empfehlungen: [], partner: [], einst: {}, treue: { karten: {} } };
  const EINST = { empfVorteil: '10 % auf die erste Behandlung', empfDank: 'ein kleines Dankeschön bei deinem nächsten Termin', bewertung: 'facecolorconcept.de/bewertung', gPraefix: 'G-' };
  let D = null;
  const normal = o => { o = Object.assign(JSON.parse(JSON.stringify(LEER)), o && typeof o === 'object' ? o : {}); ['aktionen', 'gutscheine', 'empfehlungen', 'partner'].forEach(k => { if (!Array.isArray(o[k])) o[k] = []; }); o.einst = Object.assign({}, EINST, o.einst || {}); if (!o.treue || typeof o.treue !== 'object') o.treue = { karten: {} }; if (!o.treue.karten || typeof o.treue.karten !== 'object') o.treue.karten = {}; return o; };
  FCC.marketingLaden = async neu => {
    if (D && !neu) return D;
    try { D = normal(Store.adminLesen ? await Store.adminLesen(DATEI, null) : null); } catch (e) { if (!D) D = normal(null); throw e; }
    if (demo() && !D.aktionen.length && !D.gutscheine.length && !D.einst.demo) await demoFuellen();
    return D;
  };
  async function aendern(fn) {
    try { const f = await Store.adminLesen(DATEI, null); if (f) D = normal(f); else if (!D) D = normal(null); } catch (e) { throw new Error('Marketing-Daten konnten nicht geladen werden: ' + e.message); }
    const erg = await fn(D);
    await Store.adminSchreiben(DATEI, D);
    return erg;
  }

  // ---------- Anlässe im Jahr (Vorlagen für Aktionen) ----------
  const ANLAESSE = [
    { id: 'valentin', m: 2, von: '02-01', bis: '02-14', titel: 'Valentinstag', typ: 'Gutscheine', text: 'Verschenk Zeit für dich und deine Liebste: Gutscheine für Brow Lift, Lash Lift oder Powder Brows gibt es im Studio und per Mail.' },
    { id: 'fruehjahr', m: 3, von: '03-01', bis: '03-31', titel: 'Frühjahrs-Brauen-Check', typ: 'Angebot', text: 'Frühling ist Brauenzeit. Ich schaue mir deine Brauen an und sage dir, ob Lifting, Färben oder Powder Brows zu dir passt.' },
    { id: 'hochzeit', m: 4, von: '04-01', bis: '05-31', titel: 'Brautbrauen und Hochzeitswimpern', typ: 'Angebot', text: 'Du heiratest dieses Jahr? Plane Brow Lift und Lash Lift zwei bis drei Wochen vor dem großen Tag, dann sitzt alles perfekt.' },
    { id: 'muttertag', m: 5, von: '04-20', bis: '05-10', titel: 'Muttertag', typ: 'Gutscheine', text: 'Für die beste Mama: ein Gutschein für entspannte Zeit im Studio. Als PDF zum Ausdrucken oder per Mail.' },
    { id: 'sommer', m: 6, von: '06-01', bis: '07-15', titel: 'Sommer ohne Rasierer', typ: 'Angebot', text: 'Waxing hält deutlich länger als Rasieren. Bein, Achsel oder Bikinizone: jetzt Termin für den Sommer sichern.' },
    { id: 'urlaub', m: 7, von: '07-01', bis: '08-15', titel: 'Wimpern für den Urlaub', typ: 'Angebot', text: 'Mit Lash Lift brauchst du im Urlaub keine Wimperntusche. Schwimmen, Sonne, Sport: Die Wimpern bleiben in Form.' },
    { id: 'geburtstag', m: 10, von: '10-01', bis: '10-14', titel: 'Studio-Geburtstag', typ: 'Event', text: 'Facecolorconcept hat Geburtstag. Danke an alle, die schon bei mir waren!' },
    { id: 'pmuherbst', m: 10, von: '10-01', bis: '11-15', titel: 'PMU-Saison im Herbst', typ: 'Angebot', text: 'Herbst ist die beste Zeit für Powder Brows: weniger Sonne, kein Baden, perfekte Heilung. Beratung mit Vorzeichnung jetzt buchen.' },
    { id: 'weihnachten', m: 11, von: '11-20', bis: '12-24', titel: 'Weihnachtsgutscheine', typ: 'Gutscheine', text: 'Das schönste Geschenk ist Zeit für sich. Gutscheine für alle Behandlungen, als PDF zum Ausdrucken oder per Mail.' },
    { id: 'silvester', m: 12, von: '12-10', bis: '12-31', titel: 'Silvester-Wimpern', typ: 'Angebot', text: 'Ins neue Jahr mit geschwungenen Wimpern: Lash Lift mit Färben hält bis Februar.' }
  ];
  const TYPEN = ['Angebot', 'Gutscheine', 'Beitrag', 'Event'];
  const STATUS = [['idee', 'Idee'], ['geplant', 'Geplant'], ['laeuft', 'Läuft'], ['fertig', 'Fertig']];
  const KANAELE = ['Instagram', 'Google-Beitrag', 'WhatsApp-Status', 'Facebook', 'Website', 'Flyer', 'Kundinnen direkt'];
  const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

  // ---------- Texte je Kanal ----------
  const kuerzen = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); if (t.length <= n) return t; const s = t.slice(0, n); const p = Math.max(s.lastIndexOf('. '), s.lastIndexOf('! '), s.lastIndexOf('? ')); return p > 40 ? s.slice(0, p + 1) : s.replace(/\s+\S*$/, '') + ' …'; };
  function zeitraumText(a) {
    if (!a.von) return '';
    if (a.bis && a.bis !== a.von) return `vom ${fmtKurz(a.von)} bis ${fmtKurz(a.bis)}`;
    return `am ${fmtKurz(a.von)}`;
  }
  function vorschlag(a, k) {
    const s = S(); const g = (a.text || a.titel || '').trim(); const zr = zeitraumText(a); const t = a.titel || '';
    if (k === 'Instagram') return `${t}\n\n${g}${zr ? `\n\nGilt ${zr}.` : ''}\n\nTermin über den Link in meiner Bio oder per WhatsApp.\n\n#facecolorconcept #lobbach #heidelberg #rheinneckar #browlift #lashlift #powderbrows`;
    if (k === 'Google-Beitrag') return `${t}: ${kuerzen(g, 600)}${zr ? ` Gilt ${zr}.` : ''} Termin online buchen auf ${s.web}.`;
    if (k === 'WhatsApp-Status') return `${t}: ${kuerzen(g, 110)} Schreib mir einfach.`;
    if (k === 'Facebook') return `${t}\n\n${g}${zr ? `\nGilt ${zr}.` : ''}\n\nTermine auf ${s.web} oder per WhatsApp ${s.tel}.\n${s.name}, Lobbach-Lobenfeld`;
    if (k === 'Website') return `${t}: ${kuerzen(g, 90)}`;
    if (k === 'Flyer') return `${t}\n\n${g}${zr ? `\n\nGilt ${zr}.` : ''}\n\n${s.web} · ${s.tel}`;
    if (k === 'Kundinnen direkt') return `Hallo {vorname},\n\n${g}${zr ? `\n\nDas gilt ${zr}.` : ''}\n\nMagst du einen Termin? Antworte einfach auf diese Nachricht.\n\nLiebe Grüße\n${INH}`;
    return g;
  }
  const ABMELDEN = '\n\nDu möchtest keine Angebote mehr bekommen? Antworte kurz mit „Abmelden“, dann trage ich dich aus.';
  const fuellen = (t, e) => String(t || '').replace(/\{vorname\}/g, e.vorname || '');

  // ---------- Zielgruppe (Massenaktion) ----------
  const ARTEN = ['PMU', 'Lash Lift', 'Brow Lift', 'Waxing'];
  const letzteBeh = e => (e.b || []).map(b => b.d).sort().pop() || '';
  function zielgruppe(z) {
    z = z || {};
    if (Array.isArray(z.ids) && z.ids.length && z.modus !== 'filter') return z.ids.map(finde).filter(Boolean);
    return kunden(false).filter(e => {
      if (z.art && z.art.length && !(e.b || []).some(b => z.art.includes(b.a))) return false;
      if (z.hk && z.hk.length && !(e.hk || []).some(h => z.hk.includes(h))) return false;
      if (z.seit) { const l = letzteBeh(e); if (!l || tageBis(l) > -z.seit) return false; }
      if (z.nurNeu && (e.b || []).length > 1) return false;
      return true;
    });
  }
  const kanalFuer = e => darfAngebote(e) ? (e.email ? 'mail' : e.telefon ? 'wa' : 'pers') : 'pers';

  // ---------- Gutscheine ----------
  const gRest = g => rund((zahl(g.wert) || 0) - (g.einl || []).reduce((a, x) => a + (zahl(x.betrag) || 0), 0));
  const gGueltig = d => `${new Date(d + 'T12:00').getFullYear() + 3}-12-31`; // gesetzliche Verjährung: drei Jahre zum Jahresende
  function gStatus(g) {
    if (g.storniert) return ['storniert', ''];
    const r = gRest(g);
    if (r <= 0) return ['eingelöst', 'ok'];
    if (g.gueltig && g.gueltig < heute()) return ['abgelaufen', ''];
    if (!g.bezahlt) return ['nicht bezahlt', 'warn'];
    if ((g.einl || []).length) return ['teilweise', 'warn'];
    return ['offen', 'warn'];
  }
  function gNr(jahr) {
    const pre = (D.einst.gPraefix || 'G-') + jahr + '-';
    const max = D.gutscheine.filter(g => String(g.nr).startsWith(pre)).reduce((m, g) => Math.max(m, parseInt(String(g.nr).slice(pre.length), 10) || 0), 0);
    return pre + p2(max + 1).padStart(3, '0');
  }
  const gFinde = nr => D && D.gutscheine.find(g => String(g.nr).toUpperCase() === String(nr || '').trim().toUpperCase());
  // Für belege.js: bezahlte Gutscheine, zu denen noch keine Rechnung geschrieben ist (sonst fehlt die Einnahme)
  FCC.gutscheineOhneRechnung = () => (D && D.gutscheine ? D.gutscheine.filter(g => g.bezahlt && !g.rnr && !g.storniert && !g.treue).map(g => g.nr) : []);
  // Für rechnung.js: Gutschein prüfen, einlösen, Verkauf vermerken
  FCC.gutscheinPruefen = async nr => {
    await FCC.marketingLaden(true);
    const g = gFinde(nr);
    if (!g) return { ok: false, grund: 'Gutschein ' + nr + ' gibt es nicht.' };
    if (g.storniert) return { ok: false, grund: 'Der Gutschein ist storniert.' };
    if (!g.bezahlt) return { ok: false, grund: 'Der Gutschein ist noch nicht bezahlt.' };
    if (g.gueltig && g.gueltig < heute()) return { ok: false, grund: 'Der Gutschein ist am ' + fmt(g.gueltig) + ' abgelaufen.' };
    const rest = gRest(g);
    if (rest <= 0) return { ok: false, grund: 'Der Gutschein ist schon ganz eingelöst.' };
    return { ok: true, nr: g.nr, rest, fuer: g.fuer || '' };
  };
  FCC.gutscheinEinloesen = (nr, betrag, rnr) => aendern(() => {
    const g = gFinde(nr); if (!g) throw new Error('Gutschein ' + nr + ' nicht gefunden.');
    if (betrag > gRest(g) + 0.001) throw new Error('Auf dem Gutschein sind nur noch ' + eur(gRest(g)) + '.');
    g.einl = (g.einl || []).concat({ datum: heute(), betrag: rund(betrag), rnr: rnr || '' });
    g.log = (g.log || []).concat({ zeit: jetzt(), was: `${eur(betrag)} eingelöst${rnr ? ' mit Rechnung ' + rnr : ''}` });
  });
  // Rechnung mit eingelöstem Gutschein storniert: Betrag wieder freigeben (als Gegeneintrag, nichts wird gelöscht)
  FCC.gutscheinZurueck = (nr, betrag, rnr) => aendern(() => {
    const g = gFinde(nr); if (!g) throw new Error('Gutschein ' + nr + ' nicht gefunden.');
    g.einl = (g.einl || []).concat({ datum: heute(), betrag: -rund(betrag), rnr: rnr || '' });
    g.log = (g.log || []).concat({ zeit: jetzt(), was: `${eur(betrag)} wieder frei (Storno ${rnr})` });
    return g;
  });
  FCC.gutscheinVerkauft = (nr, rnr, bezahlt) => aendern(() => {
    const g = gFinde(nr); if (!g) return;
    g.rnr = rnr; if (bezahlt && !g.bezahlt) g.bezahlt = bezahlt;
    g.log = (g.log || []).concat({ zeit: jetzt(), was: 'Rechnung ' + rnr + ' geschrieben' });
  });

  // ---------- Karten als PDF (Gutschein, Freundinnen-Karte, Bewertungskarte) ----------
  // DIN A5 quer: zwei passen auf ein A4-Blatt
  async function karte(o) {
    const K = FCC.pdfKit; if (!K) throw new Error('PDF-Baukasten fehlt.');
    const { breite, hex } = K; const F = K.farben; const s = K.S;
    const kopf = await K.briefkopf();
    const PW = 595.28, PH = 419.53, L = 40, R = PW - 40;
    const z = [];
    const t = (x, y, text, size, f, farbe, mitte, rechts) => { text = String(text == null ? '' : text); const w = breite(text, size, f); const xx = mitte ? x - w / 2 : rechts ? x - w : x; z.push(`BT /F${f || 0} ${size} Tf ${farbe || F.INK} rg ${xx.toFixed(2)} ${y.toFixed(2)} Td ${hex(text)} Tj ET`); };
    const umbr = (text, size, f, max) => { const out = []; let zl = ''; String(text || '').split(/\s+/).forEach(w => { const n = zl ? zl + ' ' + w : w; if (breite(n, size, f) > max && zl) { out.push(zl); zl = w; } else zl = n; }); if (zl) out.push(zl); return out; };
    z.push(`${F.ZART} rg 0 0 ${PW} ${PH} re f`);
    z.push(`${F.GOLD} RG 1.2 w 18 18 ${(PW - 36).toFixed(2)} ${(PH - 36).toFixed(2)} re S`);
    z.push(`1 1 1 rg 26 26 ${(PW - 52).toFixed(2)} ${(PH - 52).toFixed(2)} re f`);
    const kh = (R - L) * kopf.h / kopf.w;
    z.push(`q ${(R - L).toFixed(2)} 0 0 ${kh.toFixed(2)} ${L} ${(PH - 36 - kh).toFixed(2)} cm /Im0 Do Q`);
    let y = PH - 56 - kh;
    const M = PW / 2;
    t(M, y - 26, o.titel, 30, 1, F.BRONZE, true); y -= 46;
    z.push(`${F.GOLD} RG 1.2 w ${(M - 24).toFixed(2)} ${y.toFixed(2)} m ${(M + 24).toFixed(2)} ${y.toFixed(2)} l S`); y -= 30;
    if (o.gross) { t(M, y, o.gross, 24, 1, F.INK, true); y -= 30; }
    (o.zeilen || []).forEach(zl => { umbr(zl, 11, 0, R - L - 40).forEach(x => { t(M, y, x, 11, 0, F.INK, true); y -= 15; }); });
    if (o.gruss) { y -= 4; umbr('„' + o.gruss + '“', 10.5, 2, R - L - 60).slice(0, 3).forEach(x => { t(M, y, x, 10.5, 2, F.BRONZE, true); y -= 14; }); }
    // Fuß
    z.push(`${F.LINIE} RG 0.6 w ${L} 64 m ${R} 64 l S`);
    (o.fuss || []).forEach((zl, i) => t(L, 50 - i * 11, zl, 7.6, 0, F.GRAU));
    if (o.rechts) o.rechts.forEach((zl, i) => t(R, 50 - i * 11, zl, i === 0 ? 9 : 7.6, i === 0 ? 1 : 0, i === 0 ? F.INK : F.GRAU, false, true));
    const inhalt = z.join('\n');
    const enc = new TextEncoder(); const teile = []; const offs = []; let len = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; teile.push(b); len += b.length; };
    const obj = (id, f) => { offs[id] = len; push(id + ' 0 obj\n'); f(); push('\nendobj\n'); };
    push('%PDF-1.4\n');
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => push('<< /Type /Pages /Count 1 /Kids [7 0 R] >>'));
    ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique'].forEach((f, i) => obj(3 + i, () => push(`<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`)));
    obj(6, () => { push(`<< /Type /XObject /Subtype /Image /Width ${kopf.w} /Height ${kopf.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${kopf.data.length} >>\nstream\n`); push(kopf.data); push('\nendstream'); });
    obj(7, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F0 3 0 R /F1 4 0 R /F2 5 0 R >> /XObject << /Im0 6 0 R >> >> /Contents 8 0 R >>`));
    obj(8, () => push(`<< /Length ${enc.encode(inhalt).length} >>\nstream\n${inhalt}\nendstream`));
    obj(9, () => push(`<< /Title ${hex(o.dokTitel || o.titel)} /Author ${hex(s.name + ' ' + s.inh)} /Producer (Facecolorconcept Kartei) >>`));
    const xref = len;
    let xr = 'xref\n0 10\n0000000000 65535 f \n';
    for (let i = 1; i <= 9; i++) xr += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    push(xr + `trailer\n<< /Size 10 /Root 1 0 R /Info 9 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(teile, { type: 'application/pdf' });
  }
  const studioFuss = () => { const s = S(); return [`${s.name} ${s.inh} · ${s.adr}`, `${s.tel} · ${s.mail} · ${s.web}`]; };
  const gutscheinPdf = g => karte({
    titel: 'Gutschein', dokTitel: 'Gutschein ' + g.nr,
    gross: g.art === 'leistung' ? g.leistung : eurKurz(zahl(g.wert)),
    zeilen: [g.fuer ? 'für ' + g.fuer : '', g.von ? 'von ' + g.von : ''].filter(Boolean),
    gruss: g.gruss,
    fuss: studioFuss().concat(['Einlösbar für alle Behandlungen. Termin über die Website oder per WhatsApp. Keine Barauszahlung.']),
    rechts: ['Nr. ' + g.nr, 'gültig bis ' + fmt(g.gueltig)]
  });
  const empfPdf = x => karte({
    titel: 'Für deine Freundin', dokTitel: 'Freundinnen-Karte ' + x.code,
    gross: D.einst.empfVorteil,
    zeilen: [`Empfohlen von ${String(x.name || '').split(' ')[0]}.`, 'Zeig die Karte einfach bei deinem ersten Termin.'],
    fuss: studioFuss().concat([`Gilt für neue Kundinnen, einmal pro Person, bis ${fmt(x.gueltig)}.`]),
    rechts: ['Code ' + x.code, 'Termin: ' + S().web]
  });
  const bewertungPdf = () => karte({
    titel: 'Hat es dir gefallen?', dokTitel: 'Bewertungskarte',
    gross: D.einst.bewertung,
    zeilen: ['Ich freue mich riesig über deine Bewertung bei Google.', 'Einfach die Adresse oben eintippen oder den Google-Code scannen.'],
    gruss: `Danke! ${INH}`,
    fuss: studioFuss()
  });
  async function pdfZeigen(blob, name) {
    const file = new File([blob], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && 'ontouchend' in document) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    toast('PDF heruntergeladen');
  }

  // ---------- Bausteine der Oberfläche ----------
  function sheet(titel, unter, inhalt, fuss) {
    const rt = document.getElementById('sheetRoot');
    rt.innerHTML = `<div class="sheet-bg" id="mkBg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(titel)}">
      <div class="sheet-head"><div class="wrap"><div><span class="label">${esc(unter)}</span><h2>${esc(titel)}</h2></div><button class="btn ghost small" id="mkZu">Schließen</button></div></div>
      <div id="mkIn">${inhalt}</div>
      ${fuss ? `<div class="sheet-foot"><div class="wrap">${fuss}</div></div>` : ''}</div></div>`;
    const zu = () => { rt.innerHTML = ''; document.body.style.overflow = ''; };
    rt.querySelector('#mkZu').onclick = zu;
    rt.querySelector('#mkBg').onclick = e => { if (e.target.id === 'mkBg') zu(); };
    document.body.style.overflow = 'hidden';
    return { rt, zu, $: q => rt.querySelector(q), $$: q => rt.querySelectorAll(q), inhalt: h => { rt.querySelector('#mkIn').innerHTML = h; } };
  }
  function zweiTipps(btn, frage, fn) {
    let scharf = false; const alt = btn.textContent;
    btn.onclick = async () => {
      if (!scharf) { scharf = true; btn.textContent = frage; btn.classList.add('re-scharf'); setTimeout(() => { if (scharf) { scharf = false; btn.textContent = alt; btn.classList.remove('re-scharf'); } }, 4000); return; }
      scharf = false; btn.disabled = true;
      try { await fn(); } catch (e) { toast(e.message || String(e), true); btn.disabled = false; btn.textContent = alt; btn.classList.remove('re-scharf'); }
    };
  }
  const kopieren = async (txt, b) => { try { await navigator.clipboard.writeText(txt); if (b) { const a = b.textContent; b.textContent = 'Kopiert ✓'; setTimeout(() => { b.textContent = a; }, 1500); } } catch (e) { toast('Kopieren ging nicht. Text bitte markieren und kopieren.'); } };
  // Kundin auswählen (Suche, ein Tipp)
  function kundinWaehlen(titel, fn) {
    const s = sheet(titel, 'Kundin wählen', `<div class="wrap sec"><input class="search" id="mkKs" type="search" placeholder="Name eintippen" autocomplete="off"><ul class="clist" id="mkKl" style="margin-top:8px"></ul></div>`);
    const zeigen = () => {
      const q = s.$('#mkKs').value.toLowerCase().trim();
      const l = kunden(false).filter(e => !q || kname(e).toLowerCase().includes(q)).sort((a, b) => kname(a).localeCompare(kname(b), 'de')).slice(0, 30);
      s.$('#mkKl').innerHTML = l.map(e => `<li><button data-kw="${esc(e.id)}"><span class="cname">${esc(kname(e))}</span><span class="cmeta">${e.letzte ? 'zuletzt ' + fmt(e.letzte.datum) : ''}</span></button></li>`).join('') || '<li class="cmeta" style="padding:10px">Keine Kundin gefunden.</li>';
      s.$$('[data-kw]').forEach(b => b.onclick = () => { s.zu(); fn(finde(b.dataset.kw)); });
    };
    s.$('#mkKs').oninput = zeigen; zeigen(); setTimeout(() => { const i = s.$('#mkKs'); if (i) i.focus(); }, 50);
  }

  // ---------- Aktion bearbeiten ----------
  function aktionNeu(v) {
    const a = Object.assign({ id: uid(), titel: '', typ: 'Angebot', status: 'geplant', von: heute(), bis: plusTage(heute(), 14), kanaele: ['Instagram', 'Google-Beitrag'], text: '', texte: {}, aufgaben: [], ziel: {}, versand: {}, notiz: '' }, v || {});
    return aktionBearbeiten(a, true);
  }
  FCC.aktionNeu = aktionNeu;
  FCC.aktionFuerListe = (ids, label) => aktionNeu({ titel: label ? 'Aktion: ' + label : '', kanaele: ['Kundinnen direkt'], ziel: { ids: ids.slice(), modus: 'liste', label: label || '' } });
  function aufgabenVorschlag(a) {
    const v = a.von || heute(); const out = [];
    const add = (t, d) => out.push({ id: uid(), t, d, ok: false });
    if (a.typ === 'Gutscheine') add('Gutscheine vorbereiten: Werte und Leistungen festlegen', plusTage(v, -5));
    if (a.kanaele.includes('Flyer')) add('Flyer gestalten und drucken', plusTage(v, -10));
    if (a.kanaele.includes('Website')) add('Hinweis auf der Website einbauen lassen', plusTage(v, -2));
    if (a.kanaele.includes('Instagram')) { add('Instagram-Beitrag posten', v); add('Instagram-Story als Erinnerung', plusTage(a.bis || v, -3)); }
    if (a.kanaele.includes('Google-Beitrag')) add('Google-Beitrag veröffentlichen', v);
    if (a.kanaele.includes('WhatsApp-Status')) add('WhatsApp-Status posten', v);
    if (a.kanaele.includes('Facebook')) add('In Facebook-Gruppe der Gemeinde posten', plusTage(v, 1));
    if (a.kanaele.includes('Kundinnen direkt')) add('Kundinnen direkt anschreiben (Versand)', v);
    if (a.bis) add('Ergebnis anschauen und notieren', plusTage(a.bis, 1));
    return out;
  }
  function aktionErgebnis(a) {
    const von = a.von || '0000', bis = a.bis ? plusTage(a.bis, 14) : '9999';
    const neu = kunden(true).filter(e => (e.erstellt || ((e.b || []).map(b => b.d).sort()[0]) || '') >= von && (e.erstellt || ((e.b || []).map(b => b.d).sort()[0]) || '') <= bis).length;
    const re = (FCC.rechnungen ? FCC.rechnungen() : []).filter(r => r.nr && r.typ !== 'storno' && !r.storniert && r.datum >= von && r.datum <= bis);
    const ziel = Object.keys(a.versand || {});
    const kamen = ziel.filter(id => { const e = finde(id); const v = (a.versand || {})[id]; return e && (e.b || []).some(b => b.d >= String(v.z || von).slice(0, 10)); }).length;
    const gs = D.gutscheine.filter(g => g.datum >= von && g.datum <= bis && !g.storniert && !g.treue);
    return { neu, umsatz: re.reduce((s, r) => s + (r.summe || 0), 0), rechnungen: re.length, kamen, angeschrieben: ziel.length, gutscheine: gs.length, gWert: gs.reduce((s, g) => s + (zahl(g.wert) || 0), 0) };
  }
  async function aktionBearbeiten(vorlage, neu) {
    await FCC.marketingLaden();
    const a = JSON.parse(JSON.stringify(vorlage));
    a.texte = a.texte || {}; a.aufgaben = a.aufgaben || []; a.ziel = a.ziel || {}; a.versand = a.versand || {};
    const s = sheet(a.titel || 'Neue Aktion', 'Aktion planen', '', `${!neu ? '<button class="btn ghost" id="akWeg">Löschen</button>' : ''}<button class="btn ghost" id="akVs" ${a.kanaele.includes('Kundinnen direkt') ? '' : 'hidden'}>Versand</button><button class="btn" id="akSp">Speichern</button>`);
    function lesen() {
      s.$$('[data-af]').forEach(i => { a[i.dataset.af] = i.value; });
      s.$$('[data-tx]').forEach(i => { a.texte[i.dataset.tx] = i.value; });
      s.$$('[data-au]').forEach(i => { const x = a.aufgaben.find(y => y.id === i.dataset.au); if (x) x[i.dataset.f] = i.value; });
    }
    function zeichnen() {
      const zg = a.kanaele.includes('Kundinnen direkt') ? zielgruppe(a.ziel) : [];
      const n = { mail: 0, wa: 0, pers: 0 }; zg.forEach(e => n[kanalFuer(e)]++);
      const z = a.ziel; const liste = Array.isArray(z.ids) && z.ids.length && z.modus !== 'filter';
      const erg = !neu && a.von && a.von <= heute() ? aktionErgebnis(a) : null;
      s.inhalt(`
        <div class="wrap sec"><h3><span class="n">1</span>Worum geht es?</h3>
          <div class="grid2"><div class="field full"><label for="akT">Name der Aktion</label><input id="akT" data-af="titel" value="${esc(a.titel)}" placeholder="z. B. Weihnachtsgutscheine"></div>
            <div class="field"><label for="akV">Von</label><input id="akV" type="date" data-af="von" value="${esc(a.von)}"></div>
            <div class="field"><label for="akB">Bis</label><input id="akB" type="date" data-af="bis" value="${esc(a.bis)}"></div></div>
          <span class="flabel" style="margin-top:12px">Art</span><div class="chips">${TYPEN.map(t => `<button type="button" class="chip ${a.typ === t ? 'on' : ''}" data-typ="${esc(t)}">${esc(t)}</button>`).join('')}</div>
          <span class="flabel" style="margin-top:12px">Stand</span><div class="chips">${STATUS.map(([k, l]) => `<button type="button" class="chip ${a.status === k ? 'on' : ''}" data-st="${k}">${esc(l)}</button>`).join('')}</div>
          <div class="field full" style="margin-top:12px"><label for="akX">Was willst du sagen? (ein bis drei Sätze)</label><textarea id="akX" data-af="text" rows="3" placeholder="z. B. Das schönste Geschenk ist Zeit für sich …">${esc(a.text)}</textarea></div>
        </div>
        <div class="wrap sec"><h3><span class="n">2</span>Wo?</h3>
          <div class="chips">${KANAELE.map(k => `<button type="button" class="chip ${a.kanaele.includes(k) ? 'on' : ''}" data-ka="${esc(k)}">${a.kanaele.includes(k) ? '✓ ' : ''}${esc(k)}</button>`).join('')}</div>
          <p class="cmeta" style="margin:8px 0 0">„Kundinnen direkt“ heißt: Du schreibst ausgewählte Kundinnen per Mail oder WhatsApp an. Das geht nur bei Kundinnen mit Einwilligung „Angebote“.</p>
        </div>
        ${a.kanaele.includes('Kundinnen direkt') ? `<div class="wrap sec"><h3><span class="n">3</span>Welche Kundinnen?</h3>
          ${liste ? `<div class="banner" style="margin-top:10px"><span><b>${zg.length} ausgewählt</b>${z.label ? ' aus „' + esc(z.label) + '“' : ''}</span><button class="btn ghost small" id="akZf">Lieber filtern</button></div>` : `
          <span class="flabel" style="margin-top:10px">Behandlung</span><div class="chips">${ARTEN.map(x => `<button type="button" class="chip ${(z.art || []).includes(x) ? 'on' : ''}" data-zart="${esc(x)}">${esc(x)}</button>`).join('')}</div>
          <span class="flabel" style="margin-top:10px">Zuletzt da</span><div class="chips">${[[0, 'egal'], [60, 'vor mehr als 2 Monaten'], [120, 'vor mehr als 4 Monaten'], [240, 'vor mehr als 8 Monaten']].map(([k, l]) => `<button type="button" class="chip ${(z.seit || 0) === k ? 'on' : ''}" data-zseit="${k}">${esc(l)}</button>`).join('')}</div>
          <span class="flabel" style="margin-top:10px">Gefunden über</span><div class="chips">${['Instagram', 'Empfehlung', 'Google', 'Brauen-Reihe', 'Vorbeigekommen', 'Sonstiges'].map(x => `<button type="button" class="chip ${(z.hk || []).includes(x) ? 'on' : ''}" data-zhk="${esc(x)}">${esc(x)}</button>`).join('')}</div>`}
          <div class="mk-ziel"><button type="button" class="panel kpi tap" data-zl="mail"><b>${n.mail}</b><span>per Mail (Einwilligung da)</span></button><button type="button" class="panel kpi tap" data-zl="wa"><b>${n.wa}</b><span>per WhatsApp (Einwilligung da)</span></button><button type="button" class="panel kpi tap" data-zl="pers"><b>${n.pers}</b><span>ohne Einwilligung: persönlich beim nächsten Termin</span></button></div>
          ${n.pers ? '<p class="cmeta" style="margin:8px 0 0">Die Einwilligung „Angebote“ holst du in der Akte bei den Einwilligungen ein (Kundin unterschreibt am iPad).</p>' : ''}
        </div>` : ''}
        <div class="wrap sec"><h3><span class="n">${a.kanaele.includes('Kundinnen direkt') ? 4 : 3}</span>Texte</h3>
          <button type="button" class="btn ghost small" id="akVor" style="margin-top:8px">Texte aus deinem Satz vorschlagen</button>
          ${a.kanaele.map(k => `<div class="field full" style="margin-top:12px"><div class="row between"><label for="akTx-${esc(k)}">${esc(k)}${k === 'Kundinnen direkt' ? ' ({vorname} wird ersetzt)' : ''}</label><button type="button" class="re-link" data-kop="${esc(k)}">Kopieren</button></div>
            <textarea id="akTx-${esc(k)}" data-tx="${esc(k)}" rows="${k === 'Website' || k === 'WhatsApp-Status' ? 2 : 5}">${esc(a.texte[k] || '')}</textarea></div>`).join('')}
          <p class="cmeta" style="margin:8px 0 0">Fotos von Kundinnen nur, wenn in der Akte „Veröffentlichung“ grün ist.</p>
        </div>
        <div class="wrap sec"><h3><span class="n">${a.kanaele.includes('Kundinnen direkt') ? 5 : 4}</span>Aufgaben</h3>
          <div class="mk-aufg">${a.aufgaben.map(x => `<div class="mk-azl"><button type="button" class="mk-tick ${x.ok ? 'on' : ''}" data-aok="${esc(x.id)}" aria-label="erledigt"></button><input data-au="${esc(x.id)}" data-f="t" value="${esc(x.t)}" aria-label="Aufgabe"><input type="date" data-au="${esc(x.id)}" data-f="d" value="${esc(x.d || '')}" aria-label="Datum"><button type="button" class="re-x" data-aweg="${esc(x.id)}" aria-label="Aufgabe entfernen">×</button></div>`).join('')}</div>
          <div class="row" style="margin-top:10px"><button type="button" class="btn ghost small" id="akAn">+ Aufgabe</button><button type="button" class="btn ghost small" id="akAv">${a.aufgaben.length ? 'Fehlende Aufgaben ergänzen' : 'Aufgaben vorschlagen'}</button>${!demo() && Store.aufgabeNeu ? '<button type="button" class="btn ghost small" id="akGa">In Google Aufgaben übernehmen</button>' : ''}</div>
        </div>
        <div class="wrap sec"><h3>Ergebnis</h3>
          ${erg ? `<div class="kpis" style="margin-top:10px"><div class="panel kpi"><b>${erg.neu}</b><span>neue Kundinnen im Zeitraum</span></div><div class="panel kpi"><b>${esc(eurKurz(erg.umsatz))}</b><span>Umsatz (${erg.rechnungen} Rechnungen)</span></div>${erg.angeschrieben ? `<div class="panel kpi"><b>${erg.kamen} von ${erg.angeschrieben}</b><span>Angeschriebene kamen danach</span></div>` : `<div class="panel kpi"><b>${erg.gutscheine}</b><span>Gutscheine (${esc(eurKurz(erg.gWert))})</span></div>`}</div>
          <p class="cmeta" style="margin:8px 0 0">Zeitraum der Aktion plus zwei Wochen.</p>` : '<p class="cmeta" style="margin:8px 0 0">Die Zahlen erscheinen, sobald die Aktion begonnen hat.</p>'}
          <div class="field full" style="margin-top:12px"><label for="akN">Was hat funktioniert, was nicht?</label><textarea id="akN" data-af="notiz" rows="2">${esc(a.notiz)}</textarea></div>
        </div>`);
      binden();
      s.$('#akVs').hidden = !a.kanaele.includes('Kundinnen direkt');
    }
    function binden() {
      s.$$('[data-af],[data-tx],[data-au]').forEach(i => { i.oninput = lesen; });
      s.$('#akT').oninput = () => { lesen(); const h = s.rt.querySelector('.sheet-head h2'); if (h) h.textContent = a.titel || 'Neue Aktion'; };
      s.$$('[data-typ]').forEach(b => b.onclick = () => { lesen(); a.typ = b.dataset.typ; zeichnen(); });
      s.$$('[data-st]').forEach(b => b.onclick = () => { lesen(); a.status = b.dataset.st; zeichnen(); });
      s.$$('[data-ka]').forEach(b => b.onclick = () => { lesen(); const k = b.dataset.ka; const i = a.kanaele.indexOf(k); if (i >= 0) a.kanaele.splice(i, 1); else { a.kanaele.push(k); if (!a.texte[k]) a.texte[k] = vorschlag(a, k); } zeichnen(); });
      const zf = s.$('#akZf'); if (zf) zf.onclick = () => { lesen(); a.ziel = { modus: 'filter' }; zeichnen(); };
      const tog = (feld, w) => { lesen(); a.ziel.modus = 'filter'; const l = a.ziel[feld] = a.ziel[feld] || []; const i = l.indexOf(w); if (i >= 0) l.splice(i, 1); else l.push(w); zeichnen(); };
      s.$$('[data-zart]').forEach(b => b.onclick = () => tog('art', b.dataset.zart));
      s.$$('[data-zhk]').forEach(b => b.onclick = () => tog('hk', b.dataset.zhk));
      s.$$('[data-zseit]').forEach(b => b.onclick = () => { lesen(); a.ziel.modus = 'filter'; a.ziel.seit = +b.dataset.zseit; zeichnen(); });
      s.$$('[data-zl]').forEach(b => b.onclick = () => { const zg = zielgruppe(a.ziel).filter(e => kanalFuer(e) === b.dataset.zl); const ids = new Set(zg.map(e => e.id)); s.zu(); FCC.openList && FCC.openList('Aktion „' + (a.titel || 'ohne Namen') + '“: ' + b.querySelector('span').textContent, e => ids.has(e.id), 'name'); });
      s.$('#akVor').onclick = () => { lesen(); if (!a.text && !a.titel) { toast('Schreib zuerst einen Namen oder einen Satz.'); return; } const leer = a.kanaele.every(k => !a.texte[k]); a.kanaele.forEach(k => { a.texte[k] = vorschlag(a, k); }); zeichnen(); toast(leer ? 'Texte vorgeschlagen' : 'Texte neu vorgeschlagen'); };
      s.$$('[data-kop]').forEach(b => b.onclick = () => { lesen(); kopieren(a.texte[b.dataset.kop] || '', b); });
      s.$$('[data-aok]').forEach(b => b.onclick = () => { lesen(); const x = a.aufgaben.find(y => y.id === b.dataset.aok); if (x) x.ok = !x.ok; zeichnen(); });
      s.$$('[data-aweg]').forEach(b => b.onclick = () => { lesen(); a.aufgaben = a.aufgaben.filter(y => y.id !== b.dataset.aweg); zeichnen(); });
      s.$('#akAn').onclick = () => { lesen(); a.aufgaben.push({ id: uid(), t: '', d: a.von || heute(), ok: false }); zeichnen(); const l = s.$$('[data-f="t"]'); if (l.length) l[l.length - 1].focus(); };
      s.$('#akAv').onclick = () => { lesen(); const da = new Set(a.aufgaben.map(x => x.t)); aufgabenVorschlag(a).forEach(x => { if (!da.has(x.t)) a.aufgaben.push(x); }); a.aufgaben.sort((x, y) => String(x.d).localeCompare(String(y.d))); zeichnen(); };
      const ga = s.$('#akGa'); if (ga) ga.onclick = async () => {
        lesen(); const offen = a.aufgaben.filter(x => !x.ok && x.t && !x.g); if (!offen.length) { toast('Keine neuen offenen Aufgaben.'); return; }
        ga.disabled = true; ga.textContent = 'Überträgt …';
        try { for (const x of offen) { await Store.aufgabeNeu({ title: x.t + ' (' + (a.titel || 'Aktion') + ')', notes: 'Aus dem Marketing der Kartei', due: (x.d || heute()) + 'T00:00:00.000Z' }); x.g = 1; } if (FCC.aufgabenNeuLaden) FCC.aufgabenNeuLaden(); toast(offen.length + ' Aufgaben in Google Aufgaben'); }
        catch (e) { toast(e.message, true); }
        zeichnen();
      };
    }
    const speichern = async () => {
      lesen();
      if (!a.titel.trim()) throw new Error('Bitte gib der Aktion einen Namen.');
      if (a.von && a.bis && a.bis < a.von) throw new Error('„Bis“ liegt vor „Von“.');
      if (a.ziel.modus === 'filter') delete a.ziel.ids;
      if (a.kanaele.includes('Kundinnen direkt') && Array.isArray(a.ziel.ids) && a.ziel.modus !== 'filter') a.ziel.ids = zielgruppe(a.ziel).map(e => e.id);
      await aendern(() => { const i = D.aktionen.findIndex(x => x.id === a.id); if (i >= 0) { a.versand = Object.assign({}, D.aktionen[i].versand || {}, a.versand); D.aktionen[i] = a; } else D.aktionen.push(a); });
      neu = false;
    };
    s.$('#akSp').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await speichern(); s.zu(); toast('Aktion gespeichert'); neuZeichnen(); } catch (x) { toast(x.message, true); b.disabled = false; } };
    s.$('#akVs').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await speichern(); versand(a.id); } catch (x) { toast(x.message, true); b.disabled = false; } };
    const wg = s.$('#akWeg'); if (wg) zweiTipps(wg, 'Wirklich löschen?', async () => { await aendern(() => { D.aktionen = D.aktionen.filter(x => x.id !== a.id); }); s.zu(); toast('Aktion gelöscht'); neuZeichnen(); });
    if (!a.aufgaben.length && neu) a.aufgaben = [];
    a.kanaele.forEach(k => { if (!a.texte[k] && (a.text || a.titel)) a.texte[k] = vorschlag(a, k); });
    zeichnen();
  }

  // ---------- Versand an Kundinnen (Massenaktion) ----------
  async function versand(id) {
    await FCC.marketingLaden(true);
    const a = D.aktionen.find(x => x.id === id); if (!a) return;
    const text = a.texte['Kundinnen direkt'] || vorschlag(a, 'Kundinnen direkt');
    const s = sheet(a.titel, 'Versand an Kundinnen', '', `<button class="btn ghost" id="vsZu">Zurück zur Aktion</button><button class="btn" id="vsAlle">Alle Mails senden</button>`);
    function zeichnen() {
      const zg = zielgruppe(a.ziel).sort((x, y) => kname(x).localeCompare(kname(y), 'de'));
      const offenMail = zg.filter(e => kanalFuer(e) === 'mail' && !(a.versand || {})[e.id]);
      s.inhalt(`<div class="wrap sec">
        <p class="cmeta" style="margin:0">Mails gehen einzeln von info@facecolorconcept.de raus, mit Abmelde-Hinweis. WhatsApp öffnet den Chat mit fertigem Text, abschicken tust du selbst.</p>
        <div class="field full" style="margin-top:12px"><label for="vsB">Betreff der Mail</label><input id="vsB" value="${esc(a.betreff || a.titel)}"></div>
        <div class="field full" style="margin-top:10px"><label for="vsT">Text ({vorname} wird ersetzt)</label><textarea id="vsT" rows="7">${esc(text)}</textarea></div>
        <ul class="docs" style="margin-top:14px">${zg.map(e => { const k = kanalFuer(e); const v = (a.versand || {})[e.id];
          return `<li><span><b style="font-weight:500">${esc(kname(e))}</b><br><span class="cmeta">${v ? '✓ ' + ({ mail: 'Mail gesendet', wa: 'WhatsApp geöffnet', pers: 'persönlich angesprochen' }[v.k] || 'erledigt') + ' am ' + fmt(v.z) : k === 'pers' ? 'keine Einwilligung „Angebote“' : k === 'mail' ? esc(e.email) : 'WhatsApp ' + esc(e.telefon)}</span></span>
          <span class="row" style="gap:6px;flex-wrap:nowrap">${k === 'mail' ? `<button class="btn ghost small" data-vm="${esc(e.id)}">Mail</button>` : ''}${darfAngebote(e) && e.telefon ? `<button class="btn ghost small" data-vw="${esc(e.id)}">WhatsApp</button>` : ''}${!v ? `<button class="btn ghost small" data-vp="${esc(e.id)}">${k === 'pers' ? 'Angesprochen' : 'Erledigt'}</button>` : ''}</span></li>`; }).join('') || '<li class="cmeta">Keine Kundinnen ausgewählt.</li>'}</ul>
      </div>`);
      const al = s.$('#vsAlle'); al.textContent = offenMail.length ? `Alle Mails senden (${offenMail.length})` : 'Alle Mails gesendet'; al.disabled = !offenMail.length;
      s.$('#vsT').oninput = s.$('#vsB').oninput = () => { a.texte['Kundinnen direkt'] = s.$('#vsT').value; a.betreff = s.$('#vsB').value; };
      s.$$('[data-vm]').forEach(b => b.onclick = async () => { const e = finde(b.dataset.vm); const ok = Store.mailToken ? Store.mailToken() : Promise.resolve(); b.disabled = true; try { await ok; await senden(e); toast('Mail an ' + e.vorname + ' gesendet'); zeichnen(); } catch (x) { toast(x.message, true); b.disabled = false; } });
      s.$$('[data-vw]').forEach(b => b.onclick = async () => { const e = finde(b.dataset.vw); window.open('https://wa.me/' + waNr(e.telefon) + '?text=' + encodeURIComponent(fuellen(s.$('#vsT').value, e) + ABMELDEN), '_blank', 'noopener'); await vermerk(e.id, 'wa'); zeichnen(); });
      s.$$('[data-vp]').forEach(b => b.onclick = async () => { await vermerk(b.dataset.vp, 'pers'); zeichnen(); });
    }
    async function vermerk(kid, k) { await aendern(() => { const x = D.aktionen.find(y => y.id === id); if (!x) return; x.versand = x.versand || {}; x.versand[kid] = { k, z: jetzt() }; x.texte['Kundinnen direkt'] = s.$('#vsT').value; x.betreff = s.$('#vsB').value; Object.assign(a, x); }); }
    async function senden(e) {
      if (!darfAngebote(e) || !e.email) throw new Error(kname(e) + ' hat keine Einwilligung „Angebote“ oder keine E-Mail.');
      await Store.mailSenden({ an: e.email, betreff: s.$('#vsB').value.trim() || a.titel, text: fuellen(s.$('#vsT').value, e) + ABMELDEN });
      await vermerk(e.id, 'mail');
    }
    s.$('#vsZu').onclick = () => aktionBearbeiten(D.aktionen.find(x => x.id === id) || a, false);
    s.$('#vsAlle').onclick = async e => {
      const b = e.currentTarget; const ok = Store.mailToken ? Store.mailToken() : Promise.resolve();
      const liste = zielgruppe(a.ziel).filter(x => kanalFuer(x) === 'mail' && !(a.versand || {})[x.id]);
      b.disabled = true; let n = 0;
      try { await ok; for (const x of liste) { b.textContent = `Sende ${n + 1} von ${liste.length} …`; await senden(x); n++; } toast(n + ' Mails gesendet'); }
      catch (x) { toast((n ? n + ' gesendet, dann Fehler: ' : '') + x.message, true); }
      zeichnen(); neuZeichnen();
    };
    zeichnen();
  }

  // ---------- Gutscheine ----------
  async function gutscheinNeu(v) {
    await FCC.marketingLaden();
    const g = Object.assign({ art: 'wert', wert: 50, leistung: '', fuer: '', von: '', vonKid: '', gruss: '', zahlart: 'Karte (SumUp)' }, v || {});
    const L = FCC.rechnungLeistungen ? FCC.rechnungLeistungen() : [];
    const s = sheet('Neuer Gutschein', 'Gutscheine', '', '<button class="btn" id="gsSp">Gutschein anlegen</button>');
    function zeichnen() {
      s.inhalt(`<div class="wrap sec"><h3><span class="n">1</span>Was wird verschenkt?</h3>
          <div class="seg" style="margin-top:10px"><button type="button" data-gart="wert" aria-pressed="${g.art === 'wert'}">Betrag</button><button type="button" data-gart="leistung" aria-pressed="${g.art === 'leistung'}">Behandlung</button></div>
          ${g.art === 'wert' ? `<div class="chips">${[25, 50, 75, 100, 150].map(w => `<button type="button" class="chip ${zahl(g.wert) === w ? 'on' : ''}" data-gw="${w}">${w} €</button>`).join('')}</div>
            <div class="grid2"><div class="field"><label for="gsW">Anderer Betrag in €</label><input id="gsW" inputmode="decimal" value="${esc(String(g.wert).replace('.', ','))}"></div></div>`
          : `<div class="re-kacheln">${L.map(l => `<button type="button" class="re-kachel ${g.leistung === l.name ? 'mk-on' : ''}" data-gl="${esc(l.id)}"><b>${esc(l.name)}</b><span>${l.preis != null ? esc(eurKurz(l.preis)) : ''}</span></button>`).join('')}</div>`}
        </div>
        <div class="wrap sec"><h3><span class="n">2</span>Für wen, von wem?</h3>
          <div class="grid2"><div class="field"><label for="gsF">Für (Name auf dem Gutschein, freiwillig)</label><input id="gsF" value="${esc(g.fuer)}"></div>
            <div class="field"><label for="gsV">Von (Käuferin)</label><input id="gsV" value="${esc(g.von)}"></div>
            <div class="field full"><label for="gsG">Gruß (freiwillig, steht auf dem Gutschein)</label><input id="gsG" value="${esc(g.gruss)}" maxlength="120" placeholder="z. B. Alles Liebe zum Geburtstag"></div></div>
          <button type="button" class="btn ghost small" id="gsK" style="margin-top:10px">Käuferin aus der Kartei wählen</button>
        </div>
        <div class="wrap sec"><h3><span class="n">3</span>Bezahlt?</h3>
          <div class="chips">${['Karte (SumUp)', 'Überweisung'].map(z => `<button type="button" class="chip ${g.zahlart === z ? 'on' : ''}" data-gz="${esc(z)}">${g.zahlart === z ? '✓ ' : ''}Ja, ${esc(z)}</button>`).join('')}<button type="button" class="chip ${!g.zahlart ? 'on' : ''}" data-gz="">${!g.zahlart ? '✓ ' : ''}Noch nicht</button></div>
          <p class="cmeta" style="margin:10px 0 0">Gültig bis 31.12.${new Date().getFullYear() + 3} (drei Jahre zum Jahresende). Danach schreibst du die Rechnung an die Käuferin mit einem Tipp.</p>
        </div>`);
      const lies = () => { const v1 = s.$('#gsW'); if (v1) g.wert = zahl(v1.value); g.fuer = s.$('#gsF').value.trim(); g.von = s.$('#gsV').value.trim(); g.gruss = s.$('#gsG').value.trim(); };
      s.$$('#mkIn input').forEach(i => i.oninput = lies);
      s.$$('[data-gart]').forEach(b => b.onclick = () => { lies(); g.art = b.dataset.gart; zeichnen(); });
      s.$$('[data-gw]').forEach(b => b.onclick = () => { lies(); g.wert = +b.dataset.gw; zeichnen(); });
      s.$$('[data-gl]').forEach(b => b.onclick = () => { lies(); const l = L.find(x => x.id === b.dataset.gl); if (l) { g.leistung = l.name; g.wert = l.preis; } zeichnen(); });
      s.$$('[data-gz]').forEach(b => b.onclick = () => { lies(); g.zahlart = b.dataset.gz; zeichnen(); });
      s.$('#gsK').onclick = () => { lies(); const merk = JSON.parse(JSON.stringify(g)); kundinWaehlen('Käuferin', e => { Object.assign(g, merk, { von: kname(e), vonKid: e.id }); gutscheinNeu(g); }); };
    }
    s.$('#gsSp').onclick = async e => {
      const b = e.currentTarget;
      if (!(zahl(g.wert) > 0)) { toast(g.art === 'leistung' ? 'Bitte eine Behandlung mit Preis wählen.' : 'Bitte einen Betrag eintragen.', true); return; }
      b.disabled = true;
      try {
        const neu = await aendern(() => {
          const d = heute();
          const x = { id: uid(), nr: gNr(d.slice(0, 4)), datum: d, art: g.art, wert: rund(zahl(g.wert)), leistung: g.art === 'leistung' ? g.leistung : '', fuer: g.fuer, von: g.von, vonKid: g.vonKid, gruss: g.gruss,
            gueltig: gGueltig(d), bezahlt: g.zahlart ? { art: g.zahlart, datum: d } : null, einl: [], log: [{ zeit: jetzt(), was: 'angelegt' + (g.zahlart ? ', bezahlt ' + g.zahlart : '') }], aktion: g.aktion || '' };
          D.gutscheine.push(x); return x;
        });
        neuZeichnen(); gutscheinAnsehen(neu.id, true);
      } catch (x) { toast(x.message, true); b.disabled = false; }
    };
    zeichnen();
  }
  FCC.gutscheinNeu = gutscheinNeu;
  function gutscheinAnsehen(id, frisch) {
    const g = D.gutscheine.find(x => x.id === id); if (!g) return;
    const [st, cls] = gStatus(g);
    const s = sheet(g.nr, g.treue ? 'Geschenk aus der Treuekarte' : 'Gutschein', `<div class="wrap sec">
        ${g.treue ? '<div class="banner" style="margin-top:0;margin-bottom:12px"><span>Geschenk der Treuekarte, keine Einnahme und keine Rechnung nötig. Beim Termin in der Rechnung mit der Nummer einlösen.</span></div>' : ''}
        ${frisch ? `<div class="banner" style="margin-top:0"><span><b>Angelegt.</b> Jetzt das PDF ausdrucken oder schicken${!g.rnr ? ' und die Rechnung schreiben' : ''}.</span></div>` : ''}
        <div class="row between" style="margin-top:${frisch ? '14px' : '0'}"><div><span class="label">Wert</span><br><b class="mk-gross">${esc(g.art === 'leistung' ? g.leistung + ' (' + eurKurz(g.wert) + ')' : eurKurz(g.wert))}</b></div><span class="pill ${cls}">${esc(st)}</span></div>
        <div class="facts"><div><span class="label">Restwert</span><br>${esc(eur(gRest(g)))}</div><div><span class="label">Für</span><br>${esc(g.fuer || '–')}</div><div><span class="label">Von</span><br>${esc(g.von || '–')}</div><div><span class="label">Gültig bis</span><br>${fmt(g.gueltig)}</div><div><span class="label">Bezahlt</span><br>${g.bezahlt ? fmt(g.bezahlt.datum) + ' · ' + esc(g.bezahlt.art) : 'noch nicht'}</div><div><span class="label">Rechnung</span><br>${esc(g.rnr || 'noch keine')}</div></div>
      </div>
      ${!g.storniert && gRest(g) > 0 ? `<div class="wrap sec"><h3>Einlösen</h3><p class="cmeta" style="margin:4px 0 0">Am einfachsten direkt in der Rechnung: unter „Gutschein einlösen“ die Nummer ${esc(g.nr)} eintragen. Ohne Rechnung hier:</p>
        <div class="row" style="margin-top:10px"><div class="field" style="flex:0 1 160px"><label for="geB">Betrag in €</label><input id="geB" inputmode="decimal" value="${esc(String(gRest(g)).replace('.', ','))}"></div><button class="btn ghost small" id="geOk" style="align-self:flex-end">Einlösen</button></div>
        ${!g.bezahlt ? `<div class="chips" style="margin-top:10px">${['Karte (SumUp)', 'Überweisung'].map(z => `<button type="button" class="chip add" data-gbz="${esc(z)}">Bezahlt: ${esc(z)}</button>`).join('')}</div>` : ''}</div>` : ''}
      <div class="wrap sec"><h3>Verlauf</h3><ul class="docs">${(g.log || []).slice().reverse().map(l => `<li><span>${esc(l.was)}</span><span class="cmeta">${fmt(l.zeit)}</span></li>`).join('')}</ul>
        ${!g.storniert && !(g.einl || []).length ? '<button class="re-link" id="geSt" style="margin-top:10px">Gutschein stornieren (z. B. falsch angelegt)</button>' : ''}</div>`,
      `${!g.rnr && !g.treue && FCC.rechnungNeu ? '<button class="btn ghost" id="geRe">Rechnung schreiben</button>' : ''}<button class="btn" id="gePdf">PDF</button>`);
    s.$('#gePdf').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await pdfZeigen(await gutscheinPdf(g), `Gutschein_${g.nr}.pdf`); } catch (x) { toast('PDF ging nicht: ' + x.message, true); } b.disabled = false; };
    const re = s.$('#geRe'); if (re) re.onclick = () => { s.zu(); FCC.rechnungNeu({ kid: g.vonKid || '', kunde: g.vonKid ? undefined : { name: g.von }, pos: [{ text: `Wertgutschein ${g.nr}${g.art === 'leistung' ? ' für ' + g.leistung : ''}`, menge: 1, preis: g.wert }], zahlart: g.bezahlt ? g.bezahlt.art : '', gutscheinVerkauf: g.nr }); };
    const ok = s.$('#geOk'); if (ok) ok.onclick = async () => { const bt = zahl(s.$('#geB').value); if (!(bt > 0)) { toast('Bitte einen Betrag eintragen.'); return; } try { await FCC.gutscheinEinloesen(g.nr, bt, ''); toast(eur(bt) + ' eingelöst'); neuZeichnen(); gutscheinAnsehen(id); } catch (x) { toast(x.message, true); } };
    s.$$('[data-gbz]').forEach(b => b.onclick = async () => { await aendern(() => { const x = D.gutscheine.find(y => y.id === id); x.bezahlt = { art: b.dataset.gbz, datum: heute() }; x.log = (x.log || []).concat({ zeit: jetzt(), was: 'bezahlt ' + b.dataset.gbz }); }); neuZeichnen(); gutscheinAnsehen(id); });
    const sb = s.$('#geSt'); if (sb) zweiTipps(sb, 'Wirklich stornieren?', async () => { await aendern(() => { const x = D.gutscheine.find(y => y.id === id); x.storniert = heute(); x.log = (x.log || []).concat({ zeit: jetzt(), was: 'storniert' }); }); toast('Gutschein storniert' + (g.rnr ? '. Denk an die Stornorechnung zu ' + g.rnr + '.' : '')); neuZeichnen(); gutscheinAnsehen(id); });
  }

  // ---------- Freundinnen-Karte ----------
  async function freundinnenKarte(e) {
    await FCC.marketingLaden();
    let x = D.empfehlungen.find(y => y.kid === e.id && y.gueltig >= heute());
    if (!x) {
      const base = (e.vorname || 'FREUNDIN').normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 8) || 'FREUNDIN';
      x = await aendern(() => { let code; do { code = base + '-' + String(Math.floor(1000 + Math.random() * 9000)); } while (D.empfehlungen.some(y => y.code === code)); const n = { id: uid(), code, kid: e.id, name: kname(e), datum: heute(), gueltig: plusTage(heute(), 180), eingeloest: [], dank: [] }; D.empfehlungen.push(n); return n; });
      neuZeichnen();
    }
    empfAnsehen(x.id);
  }
  function empfAnsehen(id) {
    const x = D.empfehlungen.find(y => y.id === id); if (!x) return;
    const s = sheet('Freundinnen-Karte ' + x.code, x.name, `<div class="wrap sec">
        <p style="margin:0">Deine Kundin gibt die Karte an eine Freundin weiter. Die Freundin bekommt <b>${esc(D.einst.empfVorteil)}</b>, deine Kundin ${esc(D.einst.empfDank)}.</p>
        <div class="facts"><div><span class="label">Code</span><br><b>${esc(x.code)}</b></div><div><span class="label">Gültig bis</span><br>${fmt(x.gueltig)}</div><div><span class="label">Eingelöst</span><br>${x.eingeloest.length}×</div></div>
        <ul class="docs" style="margin-top:12px">${x.eingeloest.map((y, i) => `<li><span>${esc(y.name)} · ${fmt(y.datum)}</span>${(x.dank || [])[i] ? '<span class="pill ok">Dankeschön erledigt</span>' : `<button class="btn ghost small" data-dk="${i}">Dankeschön erledigt</button>`}</li>`).join('')}</ul>
        <button class="btn ghost small" id="emEin" style="margin-top:12px">Neue Kundin kam mit dieser Karte</button>
        <p class="cmeta" style="margin:10px 0 0">Den Vorteil ziehst du in der Rechnung der neuen Kundin als eigene Zeile ab. Wichtig: Die Karte ist kein Dank für Bewertungen.</p></div>`,
      '<button class="btn" id="emPdf">Karte als PDF</button>');
    s.$('#emPdf').onclick = async ev => { const b = ev.currentTarget; b.disabled = true; try { await pdfZeigen(await empfPdf(x), `Freundinnen-Karte_${x.code}.pdf`); } catch (er) { toast(er.message, true); } b.disabled = false; };
    s.$$('[data-dk]').forEach(b => b.onclick = async () => { await aendern(() => { const y = D.empfehlungen.find(z => z.id === id); y.dank = y.dank || []; y.dank[+b.dataset.dk] = heute(); }); neuZeichnen(); empfAnsehen(id); });
    s.$('#emEin').onclick = () => kundinWaehlen('Wer kam mit der Karte?', async n => {
      try {
        await aendern(() => { const y = D.empfehlungen.find(z => z.id === id); y.eingeloest.push({ kid: n.id, name: kname(n), datum: heute() }); });
        // Herkunft der neuen Kundin auf „Empfehlung“ setzen
        try { const c = await Store.load(n); c.herkunft = Array.isArray(c.herkunft) ? c.herkunft : []; if (!c.herkunft.includes('Empfehlung')) { c.herkunft.push('Empfehlung'); } c.notiz = [c.notiz, `Empfohlen von ${x.name} (Karte ${x.code})`].filter(Boolean).join('\n'); await Store.save(c); } catch (er) { console.warn(er); }
        toast('Vermerkt. Herkunft bei ' + n.vorname + ' ist jetzt „Empfehlung“.'); neuZeichnen(); empfAnsehen(id);
      } catch (er) { toast(er.message, true); }
    });
  }

  // ---------- Partnerinnen ----------
  function partnerBearbeiten(v) {
    const p = Object.assign({ id: uid(), name: '', art: 'Friseurin', kontakt: '', vereinbart: '', kundinnen: 0 }, v || {});
    const ARTP = ['Friseurin', 'Fotografin', 'Brautmode', 'Hochzeitsplanung', 'Nagelstudio', 'Fitness', 'Sonstiges'];
    const s = sheet(p.name || 'Neue Partnerin', 'Partnerinnen vor Ort', `<div class="wrap sec"><div class="grid2">
      <div class="field"><label for="ptN">Name / Betrieb</label><input id="ptN" value="${esc(p.name)}"></div>
      <div class="field"><label for="ptK">Kontakt (Telefon, Instagram)</label><input id="ptK" value="${esc(p.kontakt)}"></div>
      <div class="field full"><span class="flabel">Art</span><div class="chips">${ARTP.map(a => `<button type="button" class="chip ${p.art === a ? 'on' : ''}" data-pa="${esc(a)}">${esc(a)}</button>`).join('')}</div></div>
      <div class="field full"><label for="ptV">Was ist vereinbart?</label><textarea id="ptV" rows="3" placeholder="z. B. Flyer liegen aus, gegenseitige Empfehlung">${esc(p.vereinbart)}</textarea></div>
      <div class="field"><label for="ptZ">Kundinnen über sie</label><input id="ptZ" inputmode="numeric" value="${esc(p.kundinnen)}"></div></div></div>`,
      `${v ? '<button class="btn ghost" id="ptWeg">Entfernen</button>' : ''}<button class="btn" id="ptSp">Speichern</button>`);
    s.$$('[data-pa]').forEach(b => b.onclick = () => { p.art = b.dataset.pa; s.$$('[data-pa]').forEach(x => x.classList.toggle('on', x === b)); });
    s.$('#ptSp').onclick = async () => {
      p.name = s.$('#ptN').value.trim(); p.kontakt = s.$('#ptK').value.trim(); p.vereinbart = s.$('#ptV').value.trim(); p.kundinnen = Math.max(0, parseInt(s.$('#ptZ').value, 10) || 0);
      if (!p.name) { toast('Bitte einen Namen eintragen.'); return; }
      await aendern(() => { const i = D.partner.findIndex(x => x.id === p.id); if (i >= 0) D.partner[i] = p; else D.partner.push(p); }); s.zu(); neuZeichnen();
    };
    const w = s.$('#ptWeg'); if (w) zweiTipps(w, 'Wirklich entfernen?', async () => { await aendern(() => { D.partner = D.partner.filter(x => x.id !== p.id); }); s.zu(); neuZeichnen(); });
  }

  // ---------- Auswertungen für die Ansichten ----------
  function faellig() {
    const days = d => Math.floor((Date.now() - new Date(d + 'T12:00')) / 864e5);
    const out = [];
    kunden(false).forEach(e => {
      const last = a => (e.b || []).filter(b => b.a === a).sort((x, y) => y.d.localeCompare(x.d))[0];
      const pmu = last('PMU');
      if (pmu) {
        const n = days(pmu.d);
        if (String(pmu.t || '').split(', ').includes('Ersttermin') && n >= 21 && n <= 120) out.push({ e, t: 'pmu-nach', was: 'PMU-Nachbehandlung', d: pmu.d, n: n - 28 });
        else if (n >= 300 && n <= 500) out.push({ e, t: 'pmu-auff', was: 'PMU-Auffrischung', d: pmu.d, n: n - 365 });
      }
      [['Lash Lift', 'lash'], ['Brow Lift', 'brow']].forEach(([a, t]) => { const l = last(a); if (l) { const n = days(l.d); if (n >= 35 && n <= 120) out.push({ e, t, was: a, d: l.d, n: n - 42 }); } });
      const l = letzteBeh(e);
      if (l && days(l) > 150 && !out.some(x => x.e === e)) out.push({ e, t: 'lange', was: 'Lange nicht da', d: l, n: days(l) });
    });
    return out.sort((a, b) => b.n - a.n);
  }
  const zufriedenOhneFrage = () => kunden(false).filter(e => !(e.bw || {}).gebeten && !(e.bw || {}).erhalten && (e.b || []).some(b => b.z === 'ja' && Math.floor((Date.now() - new Date(b.d + 'T12:00')) / 864e5) <= 90));
  function umsatzJeKundin() {
    const re = FCC.rechnungen ? FCC.rechnungen() : [];
    const m = {};
    re.filter(r => r.nr && r.kid && r.bezahlt && !r.storniert && r.typ !== 'storno').forEach(r => { m[r.kid] = (m[r.kid] || 0) + (r.summe || 0); });
    const out = {};
    kunden(true).forEach(e => { out[e.id] = m[e.id] != null ? m[e.id] : (e.b || []).reduce((s, b) => s + (zahl((b.r || {}).pr) || 0), 0); });
    return { out, ausRechnungen: Object.keys(m).length > 0 };
  }

  // ---------- Hauptansicht ----------
  const st = { v: 'start', aSicht: 'plan', aFilter: '', gFilter: 'offen' };
  let browsEl = null;
  function neuZeichnen() { if (FCC.current && FCC.current() === 'brows') render(); if (FCC._mkAkte) FCC._mkAkte(); }
  const ICON = {
    aktion: '<path d="M8 3v4M16 3v4M4 9h16"/><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 13h3M8 16h6"/>',
    gutschein: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M12 7v12M3 11h18"/><path d="M12 7c-1.5-3-5-3-5 0M12 7c1.5-3 5-3 5 0"/>',
    zahlen: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    stern: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    zurueck: '<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v5h5"/>',
    herz: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    haus: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
    stempel: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="8" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="16" cy="12" r="1.6"/>',
    prompter: '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M9 7h6M9 10h6M9 13h3"/><circle cx="12" cy="17.5" r="1"/>',
    braue: '<path d="M3 11c3-3.5 7-4.5 10.5-3.5S19 10 21 11.5"/><circle cx="12" cy="16" r="2.5"/>'
  };
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const zurueckKnopf = () => '<button class="back mk-back" data-mv="start">← Marketing</button>';

  async function render() {
    const el = document.getElementById('mod-brows'); if (!el) return;
    if (!D) { el.innerHTML = '<div class="panel empty">Marketing wird geladen …</div>'; try { await FCC.marketingLaden(); } catch (e) { el.innerHTML = `<div class="panel empty">Marketing konnte nicht geladen werden: ${esc(e.message)}</div>`; return; } }
    if (FCC.rechnungenLaden) { try { await FCC.rechnungenLaden(); } catch (e) {} }
    if (FCC.prompterLaden) { try { await FCC.prompterLaden(); } catch (e) {} }
    const V = { start: vStart, treue: vTreue, aktionen: vAktionen, gutscheine: vGutscheine, zahlen: vZahlen, bewertungen: vBewertungen, wieder: vWieder, empfehlungen: vEmpf, partner: vPartner, brows: vBrows, prompter: vPrompter };
    (V[st.v] || vStart)(el);
    if (FCC.listen) FCC.listen.tabellen(el, st.v);
    el.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { st.v = b.dataset.mv; render(); window.scrollTo(0, 0); });
    el.querySelectorAll('[data-hilfe]').forEach(b => b.onclick = () => FCC.hilfe && FCC.hilfe(b.dataset.hilfe));
  }
  function wochenrunde() {
    const bis = plusTage(heute(), 7);
    const aufg = []; D.aktionen.forEach(a => (a.aufgaben || []).forEach(x => { if (!x.ok && x.t && (x.d || '') <= bis) aufg.push({ a, x }); }));
    aufg.sort((p, q) => String(p.x.d).localeCompare(String(q.x.d)));
    const zuf = zufriedenOhneFrage().length; const fae = faellig().filter(x => x.t !== 'lange' && x.n >= -7).length;
    const gsAlt = D.gutscheine.filter(g => !g.storniert && gRest(g) > 0 && (!g.bezahlt || tageBis(g.gueltig) <= 90)).length;
    const browsOffen = FCC.browsOffen ? FCC.browsOffen() : 0;
    const reel = !!(FCC.prompterOffen && FCC.prompterOffen());
    return { aufg, zuf, fae, gsAlt, browsOffen, reel };
  }
  function vStart(el) {
    const w = wochenrunde();
    const naechste = D.aktionen.filter(a => a.status !== 'fertig' && (a.bis || '9999') >= heute()).sort((a, b) => String(a.von).localeCompare(String(b.von))).slice(0, 3);
    const offenWert = D.gutscheine.filter(g => !g.storniert && !g.treue && g.bezahlt && (g.gueltig || '9999') >= heute()).reduce((s, g) => s + Math.max(0, gRest(g)), 0);
    const kachel = (v, ic, t, z) => `<button class="mk-kachel" data-mv="${v}"><span class="mk-ic">${svg(ICON[ic])}</span><b>${esc(t)}</b><span>${z}</span></button>`;
    el.innerHTML = `
      <div class="hello"><div class="row" style="gap:8px"><h1>Marketing</h1><button class="qhelp" data-hilfe="marketing" aria-label="Hilfe zum Marketing" title="Hilfe">?</button></div>
        </div>
      <div class="panel card">
        <div class="row between"><h2>Deine Wochenrunde</h2><span class="label">bis ${fmt(plusTage(heute(), 7))}</span></div>
        <ul class="todo">
          ${w.aufg.slice(0, 3).map(({ a, x }) => `<li><span class="sev ${x.d < heute() ? 'warn' : 'due'}" aria-hidden="true"></span><button class="mk-tick" data-wok="${esc(a.id)}|${esc(x.id)}" aria-label="erledigt"></button><button class="who" data-wa="${esc(a.id)}"><b>${esc(x.t)}</b><span class="cmeta">${esc(a.titel)} · ${x.d < heute() ? 'überfällig seit ' : ''}${fmt(x.d)}</span></button></li>`).join('')}
          ${w.zuf ? `<li><span class="sev info" aria-hidden="true"></span><button class="who" data-mv="bewertungen"><b>${w.zuf} zufriedene ${w.zuf === 1 ? 'Kundin' : 'Kundinnen'} nach Bewertung fragen</b><span class="cmeta">persönlich oder mit der Bewertungskarte</span></button></li>` : ''}
          ${w.fae ? `<li><span class="sev due" aria-hidden="true"></span><button class="who" data-mv="wieder"><b>${w.fae} ${w.fae === 1 ? 'Kundin ist' : 'Kundinnen sind'} wieder fällig</b><span class="cmeta">Nachbehandlung, Lifting oder Auffrischung</span></button></li>` : ''}
          ${w.gsAlt ? `<li><span class="sev warn" aria-hidden="true"></span><button class="who" data-mv="gutscheine"><b>${w.gsAlt} ${w.gsAlt === 1 ? 'Gutschein braucht' : 'Gutscheine brauchen'} Aufmerksamkeit</b><span class="cmeta">nicht bezahlt oder läuft bald ab</span></button></li>` : ''}
          ${w.browsOffen ? `<li><span class="sev due" aria-hidden="true"></span><button class="who" data-mv="brows"><b>Brauen-Reihe: ${w.browsOffen} ${w.browsOffen === 1 ? 'Folge wartet' : 'Folgen warten'}</b><span class="cmeta">nächster Schritt offen</span></button></li>` : ''}
          ${w.reel ? `<li><span class="sev info" aria-hidden="true"></span><button class="who" data-mv="prompter"><b>Reel der Woche filmen</b><span class="cmeta">Text schreiben und mit dem Teleprompter ablesen</span></button></li>` : ''}
          ${!w.aufg.length && !w.zuf && !w.fae && !w.gsAlt && !w.browsOffen && !w.reel ? '<li class="cmeta">Diese Woche ist nichts offen. Plan doch die nächste Aktion.</li>' : ''}
        </ul>
      </div>
      <div class="mk-kacheln">
        ${kachel('aktionen', 'aktion', 'Aktionen planen', `${D.aktionen.filter(a => a.status !== 'fertig').length} geplant`)}
        ${kachel('gutscheine', 'gutschein', 'Gutscheine', `${esc(eurKurz(offenWert))} offen`)}
        ${kachel('treue', 'stempel', 'Treuekarte', tE().an ? `${D.gutscheine.filter(g => g.treue && !g.storniert && gRest(g) > 0).length} Geschenke offen` : 'aus')}
        ${kachel('bewertungen', 'stern', 'Bewertungen', `${w.zuf} zu fragen`)}
        ${kachel('wieder', 'zurueck', 'Wiederkommen', `${faellig().length} auf der Liste`)}
        ${kachel('prompter', 'prompter', 'Teleprompter', FCC.prompterZahl && FCC.prompterZahl() ? `${FCC.prompterZahl()} zu filmen` : 'Text beim Filmen')}
      </div>
      ${FCC.falt({ k: 'mk-mehr', t: 'Weitere Bereiche', u: 'Freundinnen, Partnerinnen, Brauen-Reihe, Zahlen' }, `<div class="mk-kacheln">
        ${kachel('empfehlungen', 'herz', 'Freundinnen-Karten', `${D.empfehlungen.reduce((s, x) => s + x.eingeloest.length, 0)} eingelöst`)}
        ${kachel('partner', 'haus', 'Partnerinnen', `${D.partner.length} vor Ort`)}
        ${kachel('brows', 'braue', 'Brauen-Reihe', 'Instagram-Format')}
        ${kachel('zahlen', 'zahlen', 'Was bringt was?', 'Herkunft und Umsatz')}
      </div>`)}
      <div class="panel card">
        <div class="row between"><button class="htap" data-mv="aktionen"><h2>Als Nächstes ›</h2></button><button class="btn small" id="mkNeu">+ Aktion</button></div>
        ${naechste.length ? `<ul class="todo">${naechste.map(a => `<li><button class="who" data-wa="${esc(a.id)}"><b>${esc(a.titel)}</b><span class="cmeta">${esc(zeitraumText(a) || 'ohne Datum')} · ${esc((STATUS.find(x => x[0] === a.status) || [, ''])[1])} · ${esc(a.kanaele.join(', '))}</span></button></li>`).join('')}</ul>` : '<p class="cmeta" style="margin:10px 0 0">Noch keine Aktion. Im Jahresplan findest du Vorschläge wie Valentinstag oder Muttertag.</p>'}
      </div>`;
    el.querySelector('#mkNeu').onclick = () => aktionNeu();
    el.querySelectorAll('[data-wa]').forEach(b => b.onclick = () => { const a = D.aktionen.find(x => x.id === b.dataset.wa); if (a) aktionBearbeiten(a, false); });
    el.querySelectorAll('[data-wok]').forEach(b => b.onclick = async () => { const [aid, xid] = b.dataset.wok.split('|'); b.classList.add('on'); try { await aendern(() => { const a = D.aktionen.find(x => x.id === aid); const x = a && a.aufgaben.find(y => y.id === xid); if (x) x.ok = true; }); toast('Erledigt'); render(); } catch (e) { toast(e.message, true); } });
  }
  function vAktionen(el) {
    const jahrStart = new Date(); jahrStart.setDate(1);
    const monate = []; for (let i = 0; i < 12; i++) { const d = new Date(jahrStart.getFullYear(), jahrStart.getMonth() + i, 1); monate.push({ y: d.getFullYear(), m: d.getMonth() + 1 }); }
    const inMonat = (a, y, m) => { const s = `${y}-${p2(m)}-01`, e = `${y}-${p2(m)}-31`; return (a.von || '') <= e && (a.bis || a.von || '') >= s; };
    const q = (st.aFilter || '');
    const liste = D.aktionen.filter(a => !q || a.status === q).sort((a, b) => String(b.von).localeCompare(String(a.von)));
    el.innerHTML = `${zurueckKnopf()}
      <div class="hello row between"><div><span class="label">Marketing</span><h1>Aktionen planen</h1><p>Plane Angebote, Gutschein-Aktionen und Beiträge. Für „Kundinnen direkt“ suchst du die Kundinnen aus und schreibst sie an.</p></div><button class="btn" id="akNeu">+ Neue Aktion</button></div>
      <div class="seg" role="group" aria-label="Ansicht"><button type="button" data-as="plan" aria-pressed="${st.aSicht === 'plan'}">Jahresplan</button><button type="button" data-as="liste" aria-pressed="${st.aSicht === 'liste'}">Liste</button></div>
      ${st.aSicht === 'plan' ? `<div class="mk-monate">${monate.map(({ y, m }) => {
        const as = D.aktionen.filter(a => inMonat(a, y, m));
        const vor = ANLAESSE.filter(x => x.m === m && !D.aktionen.some(a => a.vorlage === x.id && String(a.von).startsWith(String(y))));
        return `<div class="panel mk-monat"><div class="row between"><b>${MONATE[m - 1]}</b><span class="cmeta">${y}</span></div>
          ${as.map(a => `<button class="mk-ak st-${esc(a.status)}" data-ak="${esc(a.id)}"><b>${esc(a.titel)}</b><span>${esc(fmt(a.von).slice(0, 6))} bis ${esc(fmt(a.bis).slice(0, 6))}</span></button>`).join('')}
          ${vor.map(x => `<button class="mk-vor" data-vor="${esc(x.id)}|${y}">+ ${esc(x.titel)}</button>`).join('')}</div>`; }).join('')}</div>
        <p class="cmeta">Gestrichelt sind Vorschläge. Ein Tipp legt die Aktion mit Text und Zeitraum an, du passt sie nur noch an.</p>`
      : `<div class="panel card"><div class="chips" style="margin:0">${[['', 'Alle']].concat(STATUS).map(([k, l]) => `<button type="button" class="chip ${q === k ? 'on' : ''}" data-af="${k}">${esc(l)} (${k ? D.aktionen.filter(a => a.status === k).length : D.aktionen.length})</button>`).join('')}</div>
        ${liste.length ? `<div style="overflow-x:auto"><table class="ktab re-liste"><thead><tr><th>Aktion</th><th>Zeitraum</th><th>Wo</th><th>Aufgaben</th><th>Stand</th></tr></thead><tbody>
          ${liste.map(a => `<tr data-ak="${esc(a.id)}" tabindex="0"><td>${esc(a.titel)}</td><td>${fmt(a.von)} bis ${fmt(a.bis)}</td><td>${esc(a.kanaele.join(', '))}</td><td>${a.aufgaben.filter(x => x.ok).length} / ${a.aufgaben.length}</td><td><span class="pill ${a.status === 'laeuft' ? 'warn' : a.status === 'fertig' ? 'ok' : ''}">${esc((STATUS.find(x => x[0] === a.status) || [, ''])[1])}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Keine Aktion in dieser Auswahl.</p>'}</div>`}`;
    el.querySelector('#akNeu').onclick = () => aktionNeu();
    el.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { st.aSicht = b.dataset.as; render(); });
    el.querySelectorAll('[data-af]').forEach(b => b.onclick = () => { st.aFilter = b.dataset.af; render(); });
    el.querySelectorAll('[data-ak]').forEach(b => { const go = () => { const a = D.aktionen.find(x => x.id === b.dataset.ak); if (a) aktionBearbeiten(a, false); }; b.onclick = go; b.onkeydown = ev => { if (ev.key === 'Enter') go(); }; });
    el.querySelectorAll('[data-vor]').forEach(b => b.onclick = () => {
      const [vid, y] = b.dataset.vor.split('|'); const x = ANLAESSE.find(z => z.id === vid); if (!x) return;
      let von = `${y}-${x.von}`, bis = `${y}-${x.bis}`; if (bis < heute()) { von = `${+y + 1}-${x.von}`; bis = `${+y + 1}-${x.bis}`; } if (von < heute()) von = heute();
      const kan = x.typ === 'Gutscheine' ? ['Instagram', 'Google-Beitrag', 'WhatsApp-Status', 'Website'] : ['Instagram', 'Google-Beitrag', 'WhatsApp-Status'];
      const a = { titel: x.titel, typ: x.typ, text: x.text, von, bis, kanaele: kan, vorlage: x.id, status: 'geplant' };
      a.aufgaben = aufgabenVorschlag(Object.assign({ kanaele: kan }, a));
      aktionNeu(a);
    });
  }
  function vGutscheine(el) {
    const F = { offen: g => !g.storniert && gRest(g) > 0, alle: () => true, eingeloest: g => gRest(g) <= 0 && !g.storniert, unbezahlt: g => !g.bezahlt && !g.storniert };
    const l = D.gutscheine.filter(F[st.gFilter] || F.alle).sort((a, b) => String(b.nr).localeCompare(String(a.nr), 'de', { numeric: true }));
    const jahr = String(new Date().getFullYear());
    const verk = D.gutscheine.filter(g => !g.storniert && !g.treue && g.datum.startsWith(jahr));
    const offen = D.gutscheine.filter(g => !g.storniert && !g.treue && g.bezahlt && gRest(g) > 0 && (g.gueltig || '9999') >= heute());
    el.innerHTML = `${zurueckKnopf()}
      <div class="hello row between"><div><span class="label">Marketing</span><h1>Gutscheine</h1><p>Verkaufen, als PDF verschenken, beim Termin einlösen. Die Rechnung schreibst du mit einem Tipp.</p></div><button class="btn" id="gsNeu">+ Gutschein</button></div>
      <div class="kpis">
        <button type="button" class="panel kpi tap" data-gf="offen"><b>${esc(eurKurz(offen.reduce((s, g) => s + gRest(g), 0)))}</b><span>offener Restwert · ${offen.length} Gutscheine</span></button>
        <button type="button" class="panel kpi tap" data-gf="alle"><b>${esc(eurKurz(verk.reduce((s, g) => s + (zahl(g.wert) || 0), 0)))}</b><span>verkauft ${jahr} · ${verk.length} Stück</span></button>
        <button type="button" class="panel kpi tap" data-gf="unbezahlt"><b>${D.gutscheine.filter(F.unbezahlt).length}</b><span>noch nicht bezahlt</span></button>
      </div>
      <div class="panel card"><div class="chips" style="margin:0">${[['offen', 'Offen'], ['eingeloest', 'Eingelöst'], ['unbezahlt', 'Nicht bezahlt'], ['alle', 'Alle']].map(([k, t]) => `<button type="button" class="chip ${st.gFilter === k ? 'on' : ''}" data-gf="${k}">${esc(t)}</button>`).join('')}</div>
        ${l.length ? `<div style="overflow-x:auto"><table class="ktab re-liste"><thead><tr><th>Nr.</th><th>Für</th><th>Von</th><th class="re-r">Wert</th><th class="re-r">Rest</th><th>Gültig bis</th><th>Stand</th></tr></thead><tbody>
          ${l.map(g => { const [s1, c1] = gStatus(g); return `<tr data-g="${esc(g.id)}" tabindex="0"><td>${esc(g.nr)}</td><td>${esc(g.fuer || '–')}</td><td>${esc(g.von || '–')}</td><td class="re-r">${esc(g.art === 'leistung' ? g.leistung : eur(g.wert))}</td><td class="re-r">${esc(eur(gRest(g)))}</td><td>${fmt(g.gueltig)}</td><td><span class="pill ${c1}">${esc(s1)}</span></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="empty">Keine Gutscheine in dieser Auswahl.</p>'}</div>`;
    el.querySelector('#gsNeu').onclick = () => gutscheinNeu();
    el.querySelectorAll('[data-gf]').forEach(b => b.onclick = () => { st.gFilter = b.dataset.gf; render(); });
    el.querySelectorAll('[data-g]').forEach(tr => { const go = () => gutscheinAnsehen(tr.dataset.g); tr.onclick = go; tr.onkeydown = ev => { if (ev.key === 'Enter') go(); }; });
  }
  function vZahlen(el) {
    const { out: um, ausRechnungen } = umsatzJeKundin();
    const HK = ['Instagram', 'Empfehlung', 'Google', 'Brauen-Reihe', 'Vorbeigekommen', 'Sonstiges', ''];
    const alle = kunden(true);
    const zeilen = HK.map(h => {
      const ks = alle.filter(e => h ? (e.hk || []).includes(h) : !(e.hk || []).length);
      const mitB = ks.filter(e => (e.b || []).length), wieder = ks.filter(e => (e.b || []).length >= 2);
      const s = ks.reduce((a, e) => a + (um[e.id] || 0), 0);
      return { h, l: h || 'ohne Angabe', n: ks.length, mitB: mitB.length, wieder: wieder.length, s, je: mitB.length ? s / mitB.length : 0 };
    }).filter(z => z.n);
    const max = Math.max(1, ...zeilen.map(z => z.s));
    el.innerHTML = `${zurueckKnopf()}
      <div class="hello"><span class="label">Marketing</span><h1>Was bringt was?</h1><p>Woher deine Kundinnen kommen und was sie dir bringen. Die Herkunft trägst du in der Akte unter „Wie hat sie dich gefunden?“ ein.</p></div>
      <div class="panel card"><div style="overflow-x:auto"><table class="ktab re-liste"><thead><tr><th>Gefunden über</th><th class="re-r">Kundinnen</th><th class="re-r">mit Behandlung</th><th class="re-r">kamen wieder</th><th>Umsatz</th><th class="re-r">je Kundin</th></tr></thead><tbody>
        ${zeilen.map(z => `<tr data-hk="${esc(z.h)}" tabindex="0"><td>${esc(z.l)}</td><td class="re-r">${z.n}</td><td class="re-r">${z.mitB}</td><td class="re-r">${z.wieder}${z.mitB ? ' (' + Math.round(z.wieder / z.mitB * 100) + ' %)' : ''}</td><td><div class="mk-bar"><i style="width:${Math.round(z.s / max * 100)}%"></i><span>${esc(eurKurz(z.s))}</span></div></td><td class="re-r">${esc(eurKurz(z.je))}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="cmeta" style="margin:10px 0 0">Umsatz ${ausRechnungen ? 'aus bezahlten Rechnungen; ohne Rechnung aus dem Preis im Behandlungsbogen' : 'aus dem Preis in den Behandlungsbögen (noch keine Rechnungen)'}. Eine Zeile antippen zeigt die Kundinnen.</p></div>
      ${D.aktionen.some(a => a.von && a.von <= heute()) ? `<div class="panel card"><h2>Aktionen im Vergleich</h2><div style="overflow-x:auto"><table class="ktab re-liste"><thead><tr><th>Aktion</th><th>Zeitraum</th><th class="re-r">neue Kundinnen</th><th class="re-r">Umsatz</th></tr></thead><tbody>
        ${D.aktionen.filter(a => a.von && a.von <= heute()).sort((a, b) => String(b.von).localeCompare(String(a.von))).map(a => { const r = aktionErgebnis(a); return `<tr data-ak="${esc(a.id)}" tabindex="0"><td>${esc(a.titel)}</td><td>${fmt(a.von)} bis ${fmt(a.bis)}</td><td class="re-r">${r.neu}</td><td class="re-r">${esc(eurKurz(r.umsatz))}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="cmeta" style="margin:10px 0 0">Zeitraum der Aktion plus zwei Wochen. Überschneiden sich Aktionen, zählen Kundinnen bei beiden.</p></div>` : ''}`;
    el.querySelectorAll('[data-hk]').forEach(tr => { const go = () => { const h = tr.dataset.hk; FCC.openList && FCC.openList('Gefunden über: ' + (h || 'ohne Angabe'), e => h ? (e.hk || []).includes(h) : !(e.hk || []).length, 'zuletzt'); }; tr.onclick = go; tr.onkeydown = ev => { if (ev.key === 'Enter') go(); }; });
    el.querySelectorAll('[data-ak]').forEach(tr => tr.onclick = () => { const a = D.aktionen.find(x => x.id === tr.dataset.ak); if (a) aktionBearbeiten(a, false); });
  }
  const ANTWORTEN = [
    ['Fünf Sterne mit Text', 'Liebe {vorname}, vielen Dank für deine lieben Worte! Es hat mir große Freude gemacht. Bis zum nächsten Mal im Studio, Kati'],
    ['Sterne ohne Text', 'Vielen Dank für deine Bewertung! Ich freue mich, dass du zufrieden warst. Liebe Grüße, Kati'],
    ['Kritische Bewertung', 'Liebe {vorname}, danke für deine ehrliche Rückmeldung. Das tut mir leid. Magst du mich kurz anrufen oder mir schreiben? Ich möchte das gern mit dir klären. Kati']
  ];
  function vBewertungen(el) {
    const zu = zufriedenOhneFrage();
    const alle = kunden(false);
    const geb = alle.filter(e => (e.bw || {}).gebeten && !(e.bw || {}).erhalten), erh = alle.filter(e => (e.bw || {}).erhalten);
    el.innerHTML = `${zurueckKnopf()}
      <div class="hello"><span class="label">Marketing</span><h1>Bewertungen</h1><p>Bewertungen bei Google bringen dich in der Suche nach oben. Frag persönlich am Ende des Termins. Belohnen darfst du dafür nicht.</p></div>
      <div class="kpis">
        <button type="button" class="panel kpi tap" data-bl="zu"><b>${zu.length}</b><span>zufrieden, noch nicht gefragt</span></button>
        <button type="button" class="panel kpi tap" data-bl="geb"><b>${geb.length}</b><span>gefragt, noch keine Bewertung</span></button>
        <button type="button" class="panel kpi tap" data-bl="erh"><b>${erh.length}</b><span>Bewertungen erhalten</span></button>
      </div>
      <div class="panel card"><div class="row between"><h2>Jetzt fragen</h2><button class="btn ghost small" id="bwK">Bewertungskarte (PDF)</button></div>
        ${zu.length ? `<ul class="todo">${zu.map(e => `<li><button class="who" data-akte="${esc(e.id)}"><b>${esc(kname(e))}</b><span class="cmeta">zufrieden · zuletzt ${fmt(letzteBeh(e))}</span></button><button class="btn ghost small" data-bw="${esc(e.id)}|gebeten">Gefragt</button><button class="btn ghost small" data-bw="${esc(e.id)}|erhalten">Bewertung kam</button></li>`).join('')}</ul>` : '<p class="cmeta" style="margin:10px 0 0">Gerade niemand. Hier landen Kundinnen, bei denen im Bogen „zufrieden: ja“ steht.</p>'}
        ${geb.length ? `<h3 style="margin-top:16px">Gefragt</h3><ul class="todo">${geb.map(e => `<li><button class="who" data-akte="${esc(e.id)}"><b>${esc(kname(e))}</b><span class="cmeta">gefragt am ${fmt(e.bw.gebeten)}</span></button><button class="btn ghost small" data-bw="${esc(e.id)}|erhalten">Bewertung kam</button></li>`).join('')}</ul>` : ''}
        <p class="cmeta" style="margin:12px 0 0">Per Mail fragen geht nur mit Einwilligung, das sieht der BGH als Werbung. Die Karte legst du an den Platz oder gibst sie mit.</p></div>
      <div class="panel card"><h2>Antworten auf Bewertungen</h2><p class="cmeta" style="margin:4px 0 0">Antworte auf jede Bewertung, das sehen auch andere. Kopieren, {vorname} ersetzen, bei Google einfügen.</p>
        <ul class="docs">${ANTWORTEN.map(([t, x], i) => `<li><span><b style="font-weight:500">${esc(t)}</b><br><span class="cmeta">${esc(x)}</span></span><button class="btn ghost small" data-aw="${i}">Kopieren</button></li>`).join('')}</ul></div>`;
    el.querySelector('#bwK').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await pdfZeigen(await bewertungPdf(), 'Bewertungskarte.pdf'); } catch (x) { toast(x.message, true); } b.disabled = false; };
    el.querySelectorAll('[data-aw]').forEach(b => b.onclick = () => kopieren(ANTWORTEN[+b.dataset.aw][1], b));
    el.querySelectorAll('[data-akte]').forEach(b => b.onclick = () => FCC.openCustomer && FCC.openCustomer(b.dataset.akte));
    el.querySelectorAll('[data-bl]').forEach(b => b.onclick = () => { const m = { zu: [zu, 'Zufrieden, noch nicht gefragt'], geb: [geb, 'Nach Bewertung gefragt'], erh: [erh, 'Bewertung erhalten'] }[b.dataset.bl]; const ids = new Set(m[0].map(x => x.id)); FCC.openList && FCC.openList(m[1], x => ids.has(x.id), 'name'); });
    el.querySelectorAll('[data-bw]').forEach(b => b.onclick = async () => {
      const [id, k] = b.dataset.bw.split('|'); b.disabled = true;
      try { const c = await Store.load(finde(id)); c.bewertung = c.bewertung || {}; c.bewertung[k] = heute(); if (k === 'erhalten' && !c.bewertung.gebeten) c.bewertung.gebeten = heute(); await Store.save(c); toast('Vermerkt'); render(); } catch (e) { toast(e.message, true); b.disabled = false; }
    });
  }
  function vWieder(el) {
    const l = faellig();
    const txt = x => `Hallo ${x.e.vorname || ''}, ${x.t === 'lange' ? 'lange nicht gesehen! Magst du mal wieder vorbeikommen?' : `dein${x.was === 'PMU-Nachbehandlung' || x.was === 'PMU-Auffrischung' ? 'e' : ''} ${x.was} ist ${x.n >= 0 ? 'wieder dran' : 'bald wieder dran'}. Magst du einen Termin?`} Liebe Grüße, ${INH}`;
    el.innerHTML = `${zurueckKnopf()}
      <div class="hello"><span class="label">Marketing</span><h1>Wiederkommen</h1><p>Wer wieder fällig ist oder lange nicht da war. Eine feste Kundin zu halten ist leichter, als eine neue zu finden.</p></div>
      <div class="panel card">${l.length ? `<ul class="todo">${l.map(x => { const mailOk = x.t !== 'lange' && FCC.erinnerungMoeglich && FCC.erinnerungMoeglich(x.e, x.t) && x.e.email; const waOk = darfAngebote(x.e) && x.e.telefon;
        return `<li><span class="sev ${x.t === 'lange' ? 'info' : x.n > 14 ? 'warn' : 'due'}" aria-hidden="true"></span><button class="who" data-akte="${esc(x.e.id)}"><b>${esc(kname(x.e))}</b><span class="cmeta">${esc(x.was)} · ${x.t === 'lange' ? 'zuletzt vor ' + x.n + ' Tagen' : x.n >= 0 ? 'seit ' + x.n + ' Tagen fällig' : 'in ' + (-x.n) + ' Tagen fällig'}</span></button>
          ${mailOk ? `<button class="btn ghost small" data-wm="${esc(x.e.id)}|${esc(x.t)}">Mail</button>` : ''}${waOk ? `<a class="btn ghost small" href="https://wa.me/${esc(waNr(x.e.telefon))}?text=${encodeURIComponent(txt(x))}" target="_blank" rel="noopener">WhatsApp</a>` : ''}${!mailOk && !waOk ? '<span class="cmeta">ohne Einwilligung: beim Kontakt persönlich ansprechen</span>' : ''}</li>`; }).join('')}</ul>`
        : '<p class="empty">Gerade ist niemand fällig.</p>'}
        <p class="cmeta" style="margin:12px 0 0">Mail-Erinnerungen gehen nur mit der Einwilligung „Mail-Erinnerung“, WhatsApp nur mit der Einwilligung „Angebote“. Mehrere auf einmal anschreiben: Liste als Aktion „Kundinnen direkt“.</p>
        ${l.length ? '<button class="btn ghost small" id="wdAk" style="margin-top:10px">Alle als Aktion anschreiben</button>' : ''}</div>`;
    el.querySelectorAll('[data-akte]').forEach(b => b.onclick = () => FCC.openCustomer && FCC.openCustomer(b.dataset.akte));
    el.querySelectorAll('[data-wm]').forEach(b => b.onclick = () => { const [id, t] = b.dataset.wm.split('|'); const x = l.find(y => y.e.id === id && y.t === t); if (x && FCC.erinnerungMail) FCC.erinnerungMail([{ e: x.e, t: x.t, datum: x.d }], () => render()); });
    const ak = el.querySelector('#wdAk'); if (ak) ak.onclick = () => FCC.aktionFuerListe([...new Set(l.map(x => x.e.id))], 'Wiederkommen ' + fmt(heute()));
  }
  function vEmpf(el) {
    const l = D.empfehlungen.slice().sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
    const dankOffen = l.reduce((s, x) => s + x.eingeloest.filter((_, i) => !(x.dank || [])[i]).length, 0);
    el.innerHTML = `${zurueckKnopf()}
      <div class="hello row between"><div><span class="label">Marketing</span><h1>Freundinnen-Karten</h1><p>Zufriedene Kundinnen geben eine Karte an Freundinnen weiter. Die Kartei merkt sich, wer wen gebracht hat.</p></div><button class="btn" id="emNeu">+ Karte für Kundin</button></div>
      <div class="kpis"><div class="panel kpi"><b>${l.length}</b><span>Karten ausgegeben</span></div><div class="panel kpi"><b>${l.reduce((s, x) => s + x.eingeloest.length, 0)}</b><span>neue Kundinnen darüber</span></div><div class="panel kpi"><b>${dankOffen}</b><span>Dankeschön offen</span></div></div>
      <div class="panel card"><div class="grid2"><div class="field"><label for="emV">Vorteil für die Freundin</label><input id="emV" value="${esc(D.einst.empfVorteil)}"></div><div class="field"><label for="emD">Dankeschön für deine Kundin</label><input id="emD" value="${esc(D.einst.empfDank)}"></div></div><button class="btn ghost small" id="emSp" style="margin-top:10px">Speichern</button></div>
      <div class="panel card">${l.length ? `<ul class="todo">${l.map(x => `<li><button class="who" data-em="${esc(x.id)}"><b>${esc(x.name)} · ${esc(x.code)}</b><span class="cmeta">ausgegeben ${fmt(x.datum)} · ${x.eingeloest.length}× eingelöst${x.gueltig < heute() ? ' · abgelaufen' : ''}</span></button></li>`).join('')}</ul>` : '<p class="cmeta" style="margin:0">Noch keine Karte. Tipp: Gib sie zufriedenen Kundinnen direkt nach dem Termin mit.</p>'}</div>`;
    el.querySelector('#emNeu').onclick = () => kundinWaehlen('Karte für welche Kundin?', e => freundinnenKarte(e));
    el.querySelector('#emSp').onclick = async () => { const v = el.querySelector('#emV').value.trim(), d = el.querySelector('#emD').value.trim(); await aendern(() => { if (v) D.einst.empfVorteil = v; if (d) D.einst.empfDank = d; }); toast('Gespeichert'); };
    el.querySelectorAll('[data-em]').forEach(b => b.onclick = () => empfAnsehen(b.dataset.em));
  }
  function vPartner(el) {
    el.innerHTML = `${zurueckKnopf()}
      <div class="hello row between"><div><span class="label">Marketing</span><h1>Partnerinnen vor Ort</h1><p>Friseurin, Fotografin, Brautmode: Wer empfiehlt dich, wen empfiehlst du? Einmal im Monat kurz pflegen.</p></div><button class="btn" id="ptNeu">+ Partnerin</button></div>
      <div class="panel card">${D.partner.length ? `<div style="overflow-x:auto"><table class="ktab re-liste"><thead><tr><th>Name</th><th>Art</th><th>Kontakt</th><th>Vereinbart</th><th class="re-r">Kundinnen</th><th></th></tr></thead><tbody>
        ${D.partner.slice().sort((a, b) => b.kundinnen - a.kundinnen).map(p => `<tr data-pt="${esc(p.id)}" tabindex="0"><td>${esc(p.name)}</td><td>${esc(p.art)}</td><td>${esc(p.kontakt)}</td><td>${esc(p.vereinbart)}</td><td class="re-r">${p.kundinnen}</td><td><button class="btn ghost small" data-pplus="${esc(p.id)}" title="Eine Kundin kam über sie">+1</button></td></tr>`).join('')}</tbody></table></div>`
        : '<p class="cmeta" style="margin:0">Noch keine Partnerin. Gut passen Betriebe mit Frauen als Kundschaft im Umkreis: Friseurin, Brautmode, Fotografin, Nagelstudio.</p>'}</div>`;
    el.querySelector('#ptNeu').onclick = () => partnerBearbeiten();
    el.querySelectorAll('[data-pt]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('[data-pplus]')) return; partnerBearbeiten(D.partner.find(p => p.id === tr.dataset.pt)); });
    el.querySelectorAll('[data-pplus]').forEach(b => b.onclick = async () => { await aendern(() => { const p = D.partner.find(x => x.id === b.dataset.pplus); if (p) p.kundinnen++; }); render(); });
  }
  function vBrows(el) {
    el.innerHTML = `${zurueckKnopf()}<div id="mkBrows"></div>`;
    browsEl = el.querySelector('#mkBrows');
    if (FCC.browsModul) FCC.browsModul.render(browsEl); else browsEl.innerHTML = '<p class="empty">Die Brauen-Reihe ist nicht geladen.</p>';
  }

  function vPrompter(el) {
    el.innerHTML = `${zurueckKnopf()}<div id="mkPrompter" class="mk-spalte"></div>`;
    const z = el.querySelector('#mkPrompter');
    if (FCC.prompterModul) FCC.prompterModul.render(z); else z.innerHTML = '<p class="empty">Der Teleprompter ist nicht geladen.</p>';
  }

  // ---------- Treuekarte ----------
  // Ein Stempel pro Besuchstag mit bezahlter, echter Rechnung (rechnung.js: FCC.treueBesuche).
  // Der Besuch, bei dem das Geschenk eingelöst wird, zählt nicht mit. Ist die Karte voll, legt die Kartei
  // einen Gutschein mit Nummer T-JJJJ-NNN an (keine Einnahme, kein Verkauf). Kein Login und kein Selbst-Stempeln:
  // Die Kundin bekommt nur ein Bild ihrer Karte (Vorname, Stempel, Geschenk), ohne Behandlungen.
  const TREUE_STD = { an: true, ziel: 6, leistung: 'Brow Lift', ab: '' };
  const T_PRE = 'T-';
  const tE = () => Object.assign({}, TREUE_STD, (D && D.einst.treue) || {});
  const vorname = e => (e && e.vorname) || String(kname(e || {})).split(' ')[0] || '';
  function treueStand(kid) {
    const e = tE(); const ziel = Math.max(2, parseInt(e.ziel, 10) || 6);
    const roh = FCC.treueBesuche ? FCC.treueBesuche(kid) : [];
    const tage = [...new Set(roh.filter(r => !String(r.gs || '').startsWith(T_PRE) && (!e.ab || r.datum >= e.ab)).map(r => r.datum))].sort();
    const praemien = ((D.treue.karten || {})[kid] || {}).praemien || [];
    const rest = tage.length - praemien.length * ziel;
    const stempel = Math.max(0, Math.min(ziel, rest));
    return { an: !!e.an, ziel, leistung: e.leistung || 'Brow Lift', tage, gesamt: tage.length, praemien, stempel, voll: rest >= ziel, fehlt: ziel - stempel };
  }
  const tGutscheine = kid => D.gutscheine.filter(g => g.treue && g.vonKid === kid);
  const tOffen = kid => tGutscheine(kid).filter(g => !g.storniert && gRest(g) > 0 && (g.gueltig || '9999') >= heute());
  function tNr(jahr) {
    const pre = T_PRE + jahr + '-';
    const max = D.gutscheine.filter(g => String(g.nr).startsWith(pre)).reduce((m, g) => Math.max(m, parseInt(String(g.nr).slice(pre.length), 10) || 0), 0);
    return pre + String(max + 1).padStart(3, '0');
  }
  function tPreis(name) {
    const L = FCC.rechnungLeistungen ? FCC.rechnungLeistungen() : [];
    const l = L.find(x => x.name === name) || L.find(x => String(x.name).toLowerCase() === String(name).toLowerCase());
    return l && zahl(l.preis) > 0 ? rund(zahl(l.preis)) : null;
  }
  // Nach jeder bezahlten Rechnung (rechnung.js) und beim Öffnen der Akte: volle Karte → Geschenk-Gutschein
  FCC.treueNachRechnung = async kid => {
    if (!kid) return null;
    await FCC.marketingLaden(true);
    const s0 = treueStand(kid); if (!s0.an || !s0.voll) return null;
    const preis = tPreis(s0.leistung);
    if (!preis) throw new Error(`Für „${s0.leistung}“ fehlt ein Preis in der Preisliste. Trag ihn in den Rechnungen ein, dann klappt das Geschenk.`);
    const e = finde(kid);
    const g = await aendern(() => {
      const st = treueStand(kid); if (!st.an || !st.voll) return null; // nach dem frischen Laden noch einmal prüfen
      const d = heute();
      const x = { id: uid(), nr: tNr(d.slice(0, 4)), datum: d, art: 'leistung', wert: preis, leistung: st.leistung, fuer: e ? kname(e) : '', von: 'Treuekarte', vonKid: kid, gruss: 'Danke für deine Treue',
        gueltig: gGueltig(d), bezahlt: { art: 'Treuekarte', datum: d }, treue: 1, einl: [], log: [{ zeit: jetzt(), was: `Treuekarte voll (${st.ziel} Stempel), Geschenk angelegt` }] };
      D.gutscheine.push(x);
      const k = D.treue.karten[kid] = D.treue.karten[kid] || { praemien: [], log: [] };
      k.praemien = (k.praemien || []).concat({ nr: x.nr, datum: d });
      return x;
    });
    if (g) neuZeichnen();
    return g;
  };
  // Kurze Zeile für die frisch geschriebene Rechnung
  FCC.treueZeile = kid => {
    if (!D || !kid) return '';
    const st = treueStand(kid); if (!st.an) return '';
    const off = tOffen(kid)[0];
    return `<div class="banner tr-zeile" style="margin-top:0;margin-bottom:12px"><span>${tPunkte(st, 'klein')}<span>Treuekarte: <b>${st.stempel} von ${st.ziel}</b>${off ? ` · Geschenk ${esc(off.nr)} offen` : ''}</span></span></div>`;
  };
  // Für die Datenauskunft (formulare.js)
  FCC.treueAuskunft = kid => {
    if (!D || !kid) return null;
    const st = treueStand(kid); const gs = tGutscheine(kid);
    if (!st.gesamt && !gs.length) return null;
    return [['Stempel auf der aktuellen Karte', `${st.stempel} von ${st.ziel}`], ['Besuche mit Stempel', st.tage.map(fmt).join(', ') || 'keine']]
      .concat(gs.map(g => [`Geschenk ${g.nr} vom ${fmt(g.datum)}`, `${g.leistung} · ${gStatus(g)[0]}${g.gueltig ? ' · gültig bis ' + fmt(g.gueltig) : ''}`]))
      .concat((((D.treue.karten || {})[kid] || {}).log || []).map(l => [`Karte geschickt am ${fmt(l.zeit)}`, l.was]));
  };
  FCC.treueLaden = () => FCC.marketingLaden();
  const tPunkte = (st, cls) => `<span class="tr-punkte ${cls || ''}" aria-hidden="true">${Array.from({ length: st.ziel }, (_, i) => `<i class="${i < st.stempel ? 'on' : ''}"></i>`).join('')}<i class="geschenk ${st.voll ? 'on' : ''}"></i></span>`;
  const tText = st => st.voll ? `Deine Karte ist voll. Dein ${st.leistung} ist geschenkt.` : st.fehlt === st.ziel ? `${st.ziel} Besuche, beim nächsten ist dein ${st.leistung} geschenkt.` : `Noch ${st.fehlt} ${st.fehlt === 1 ? 'Besuch' : 'Besuche'}, dann ist dein ${st.leistung} geschenkt.`;

  // Bild der Karte im Look von Facecolorconcept (Hochformat, passt in WhatsApp und Mail)
  const ladeBild = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Bild lädt nicht')); i.src = src; });
  async function treueBild(kid) {
    const st0 = treueStand(kid); const off = tOffen(kid)[0];
    // Gerade eingelöste Karte: das Geschenk wartet, also volle Karte zeigen
    const st = off && st0.stempel === 0 ? Object.assign({}, st0, { stempel: st0.ziel, voll: true, fehlt: 0 }) : st0;
    const e = finde(kid) || {};
    try { if (document.fonts) await Promise.all(['300 80px Fraunces', 'italic 300 80px Fraunces', '400 36px Manrope', '600 36px Manrope'].map(f => document.fonts.load(f))); } catch (x) {}
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
    const serif = 'Fraunces, "Cormorant Garamond", Georgia, serif', sans = 'Manrope, Jost, Helvetica, Arial, sans-serif';
    const GOLD = '#B08A5E', BRONZE = '#7A5B43', HELL = '#E9D3B4', INK = '#2A2422', GRAU = '#6E625A';
    x.fillStyle = '#F9F2E5'; x.fillRect(0, 0, W, H);
    x.strokeStyle = GOLD; x.lineWidth = 2; x.strokeRect(40, 40, W - 80, H - 80);
    x.strokeStyle = HELL; x.lineWidth = 1; x.strokeRect(54, 54, W - 108, H - 108);
    try { const logo = await ladeBild(window.FCC_LOGO); x.drawImage(logo, W / 2 - 115, 95, 230, 230); } catch (z) {}
    x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.font = `300 86px ${serif}`; const a = 'Deine '; const wa = x.measureText(a).width;
    x.font = `italic 300 86px ${serif}`; const b = 'Treuekarte'; const wb = x.measureText(b).width;
    const x0 = (W - wa - wb) / 2;
    x.font = `300 86px ${serif}`; x.fillStyle = INK; x.fillText(a, x0, 445);
    x.font = `italic 300 86px ${serif}`; x.fillStyle = BRONZE; x.fillText(b, x0 + wa, 445);
    x.textAlign = 'center'; x.font = `400 38px ${sans}`; x.fillStyle = GRAU;
    const vn = vorname(e); if (vn) x.fillText('für ' + vn, W / 2, 510);
    // Stempel: 4 pro Reihe, das Geschenk als letzter Kreis
    const n = st.ziel + 1, proReihe = n <= 4 ? n : n <= 8 ? Math.ceil(n / 2) : 4, r = 74, gap = 44;
    const reihen = Math.ceil(n / proReihe); let y = 640;
    for (let z = 0; z < reihen; z++) {
      const inReihe = Math.min(proReihe, n - z * proReihe); const bw = inReihe * 2 * r + (inReihe - 1) * gap; let cx = (W - bw) / 2 + r;
      for (let i = 0; i < inReihe; i++) {
        const idx = z * proReihe + i; const geschenk = idx === st.ziel;
        x.beginPath(); x.arc(cx, y, r, 0, Math.PI * 2);
        if (geschenk) {
          if (st.voll) { x.fillStyle = BRONZE; x.fill(); } else { x.setLineDash([8, 8]); x.strokeStyle = BRONZE; x.lineWidth = 3; x.stroke(); x.setLineDash([]); }
          x.fillStyle = st.voll ? '#FBF8F4' : BRONZE;
          const wort = st.leistung.length > 12 ? st.leistung.split(' ') : [st.leistung];
          x.font = `600 ${wort.length > 1 ? 24 : 26}px ${sans}`;
          wort.slice(0, 2).forEach((w, k) => x.fillText(w, cx, y - 6 + (k - (Math.min(2, wort.length) - 1) / 2) * 28));
          x.font = `400 21px ${sans}`; x.fillText('geschenkt', cx, y + 34);
        } else if (idx < st.stempel) {
          x.fillStyle = GOLD; x.fill();
          x.strokeStyle = '#FBF8F4'; x.lineWidth = 9; x.lineCap = 'round'; x.lineJoin = 'round';
          x.beginPath(); x.moveTo(cx - 28, y + 2); x.lineTo(cx - 8, y + 24); x.lineTo(cx + 30, y - 22); x.stroke();
        } else {
          x.fillStyle = '#FBF8F4'; x.fill(); x.strokeStyle = HELL; x.lineWidth = 3; x.stroke();
          x.fillStyle = HELL; x.font = `300 52px ${serif}`; x.fillText(String(idx + 1), cx, y + 18);
        }
        cx += 2 * r + gap;
      }
      y += 2 * r + 40;
    }
    y += 30;
    x.fillStyle = INK; x.font = `400 36px ${sans}`;
    const satz = off ? `Dein ${st.leistung} ist geschenkt. Nenn beim Termin einfach die Nummer ${off.nr}.` : tText(st);
    const zeilen = []; let zz = ''; satz.split(' ').forEach(w => { const t = zz ? zz + ' ' + w : w; if (x.measureText(t).width > W - 220 && zz) { zeilen.push(zz); zz = w; } else zz = t; }); zeilen.push(zz);
    zeilen.forEach((t, i) => x.fillText(t, W / 2, y + i * 50));
    x.fillStyle = GOLD; x.fillRect(W / 2 - 30, H - 175, 60, 2);
    x.fillStyle = BRONZE; x.font = `600 30px ${sans}`; x.fillText('facecolorconcept.de', W / 2, H - 125);
    x.fillStyle = GRAU; x.font = `400 22px ${sans}`; x.fillText(`Ein Stempel pro Besuch · Stand ${fmt(heute())}`, W / 2, H - 88);
    return new Promise((res, rej) => cv.toBlob(bl => bl ? res(bl) : rej(new Error('Bild ging nicht.')), 'image/png'));
  }
  const tLog = (kid, was) => aendern(() => { const k = D.treue.karten[kid] = D.treue.karten[kid] || { praemien: [], log: [] }; k.log = (k.log || []).concat({ zeit: jetzt(), was }).slice(-30); });

  function treueAnsehen(kid) {
    const e = finde(kid); if (!e) { toast('Kundin nicht gefunden.', true); return; }
    const st = treueStand(kid); const gs = tGutscheine(kid); const ew = darfAngebote({ ew: FCC.einwilligungKurz ? FCC.einwilligungKurz(e) : (e.ew || {}) });
    const s = sheet('Treuekarte', kname(e), `<div class="wrap sec">
        <div class="tr-vorschau"><div class="tr-bild" id="trBild"><span class="cmeta">Karte wird gezeichnet …</span></div></div>
        <p class="cmeta" style="margin:12px 0 0;text-align:center">${esc(tText(st))}</p>
        ${!st.an ? '<div class="banner"><span>Die Treuekarte ist ausgeschaltet. Einschalten: Marketing › Treuekarte.</span></div>' : ''}
        ${!ew ? '<div class="banner"><span>Ohne Einwilligung „Angebote“: Karte im Studio zeigen oder schicken, wenn die Kundin darum bittet.</span></div>' : ''}
      </div>
      <div class="wrap sec"><h3>Besuche mit Stempel (${st.gesamt})</h3>
        <p class="cmeta" style="margin:4px 0 0">${st.tage.length ? st.tage.map(fmt).join(' · ') : 'Noch kein Stempel. Er kommt mit der ersten bezahlten Rechnung.'}</p>
        ${gs.length ? `<ul class="docs" style="margin-top:10px">${gs.map(g => `<li><span>Geschenk ${esc(g.nr)}<br><span class="cmeta">${esc(g.leistung)} · ${esc(gStatus(g)[0])} · gültig bis ${fmt(g.gueltig)}</span></span><button class="btn ghost small" data-trg="${esc(g.id)}">Öffnen</button></li>`).join('')}</ul>` : ''}
      </div>`,
      `<button class="btn ghost" id="trTeil">${'ontouchend' in document ? 'Teilen' : 'Bild speichern'}</button>${e.email ? '<button class="btn" id="trMail">Per Mail</button>' : ''}`);
    let blob = null;
    const bauen = async () => { if (!blob) blob = await treueBild(kid); return blob; };
    bauen().then(b => { const u = URL.createObjectURL(b); const el = s.$('#trBild'); if (el) el.innerHTML = `<img src="${u}" alt="Treuekarte mit ${st.stempel} von ${st.ziel} Stempeln">`; }).catch(x => { const el = s.$('#trBild'); if (el) el.innerHTML = `<span class="cmeta">${esc(x.message)}</span>`; });
    const name = `Treuekarte_${(vorname(e) || 'Kundin').replace(/[^\wÄÖÜäöüß-]/g, '')}.png`;
    s.$$('[data-trg]').forEach(b => b.onclick = () => gutscheinAnsehen(b.dataset.trg));
    s.$('#trTeil').onclick = async ev => {
      const bt = ev.currentTarget; bt.disabled = true;
      try {
        const f = new File([await bauen()], name, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [f] }) && 'ontouchend' in document) {
          try { await navigator.share({ files: [f], title: 'Deine Treuekarte' }); await tLog(kid, 'geteilt (z. B. WhatsApp)'); } catch (x) { if (x.name !== 'AbortError') throw x; }
        } else {
          const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
          toast('Bild gespeichert');
        }
      } catch (x) { toast('Ging nicht: ' + x.message, true); }
      bt.disabled = false;
    };
    const mb = s.$('#trMail'); if (mb) mb.onclick = async ev => {
      const bt = ev.currentTarget; bt.disabled = true;
      try {
        if (!Store.mailSenden) throw new Error('Mail-Versand ist hier nicht verfügbar.');
        const off = tOffen(kid)[0];
        await Store.mailSenden({ an: e.email, betreff: 'Deine Treuekarte von Facecolorconcept', anhang: { name, blob: await bauen(), typ: 'image/png' },
          text: `Hallo ${vorname(e)},\n\nhier ist deine Treuekarte. ${off ? `Dein ${off.leistung} ist geschenkt. Nenn beim nächsten Termin einfach die Nummer ${off.nr}.` : tText(st)}\n\nLiebe Grüße\n${INH}` });
        await tLog(kid, 'per Mail an ' + e.email); toast('Treuekarte gesendet'); neuZeichnen();
      } catch (x) { toast('Mail ging nicht: ' + x.message, true); }
      bt.disabled = false;
    };
  }
  FCC.treueAnsehen = treueAnsehen;

  function vTreue(el) {
    const e0 = tE();
    const liste = kunden(false).map(e => ({ e, st: treueStand(e.id), off: tOffen(e.id) })).filter(x => x.st.gesamt || x.off.length);
    const fast = liste.filter(x => !x.st.voll && x.st.fehlt === 1);
    const offen = liste.filter(x => x.off.length);
    const sort = st.trS || 'stempel';
    const tab = (st.trF === 'fast' ? fast : st.trF === 'offen' ? offen : liste).slice().sort((a, b) => sort === 'name' ? kname(a.e).localeCompare(kname(b.e), 'de') : sort === 'zuletzt' ? String(b.st.tage.slice(-1)[0] || '').localeCompare(String(a.st.tage.slice(-1)[0] || '')) : (b.st.stempel - a.st.stempel) || (b.off.length - a.off.length));
    const L = FCC.rechnungLeistungen ? FCC.rechnungLeistungen() : [];
    const zeile = x => `<li><button class="who" data-tra="${esc(x.e.id)}"><b>${esc(kname(x.e))}</b><span class="cmeta">${tPunkte(x.st, 'klein')} ${x.st.stempel} von ${x.st.ziel}${x.off.length ? ' · Geschenk ' + esc(x.off[0].nr) + ' offen' : ''}</span></button></li>`;
    el.innerHTML = `${zurueckKnopf()}
      <div class="hello"><div class="row" style="gap:8px"><h1>Treuekarte</h1><button class="qhelp" data-hilfe="treue" aria-label="Hilfe zur Treuekarte" title="Hilfe">?</button></div>
        <p>${esc(e0.ziel)} Besuche, beim nächsten ist ${esc(e0.leistung)} geschenkt. Die Stempel kommen von selbst mit jeder bezahlten Rechnung.</p></div>
      <div class="mk-ziel">
        <button type="button" class="panel kpi tap" data-trf="alle"><b>${liste.length}</b><span>Kundinnen mit Stempeln</span></button>
        <button type="button" class="panel kpi tap" data-trf="fast"><b>${fast.length}</b><span>nur noch 1 Besuch</span></button>
        <button type="button" class="panel kpi tap" data-trf="offen"><b>${offen.length}</b><span>Geschenke offen</span></button>
      </div>
      ${fast.length && !st.trF ? `<div class="panel card"><h2>Nur noch 1 Besuch</h2><ul class="todo">${fast.map(zeile).join('')}</ul></div>` : ''}
      ${offen.length && !st.trF ? `<div class="panel card"><h2>Geschenke offen</h2><ul class="todo">${offen.map(zeile).join('')}</ul></div>` : ''}
      <div class="panel card"><div class="row between"><h2>${st.trF === 'fast' ? 'Nur noch 1 Besuch' : st.trF === 'offen' ? 'Geschenke offen' : 'Alle Karten'}</h2>
        <div class="seg" role="group" aria-label="Sortieren">${[['stempel', 'Stempel'], ['zuletzt', 'Zuletzt da'], ['name', 'Name']].map(([k, t]) => `<button type="button" data-trs="${k}" aria-pressed="${sort === k}">${t}</button>`).join('')}</div></div>
        ${tab.length ? `<ul class="todo">${tab.map(zeile).join('')}</ul>` : '<p class="cmeta" style="margin:10px 0 0">Noch keine Stempel. Der erste kommt mit der nächsten bezahlten Rechnung.</p>'}
      </div>
      <div class="panel card"><h2>Einstellungen</h2>
        <div class="seg" style="margin-top:12px" role="group" aria-label="Treuekarte an oder aus"><button type="button" data-tran="1" aria-pressed="${!!e0.an}">An</button><button type="button" data-tran="0" aria-pressed="${!e0.an}">Aus</button></div>
        <span class="flabel" style="margin-top:14px">Wie viele Besuche?</span>
        <div class="chips">${[5, 6, 8, 10].map(n => `<button type="button" class="chip ${+e0.ziel === n ? 'on' : ''}" data-trz="${n}">${n}</button>`).join('')}</div>
        <span class="flabel" style="margin-top:14px">Was ist geschenkt?</span>
        <div class="grid2"><div class="field"><select id="trL" aria-label="Was ist geschenkt?">${L.filter(l => zahl(l.preis) > 0).map(l => `<option value="${esc(l.name)}" ${e0.leistung === l.name ? 'selected' : ''}>${esc(l.name)} · ${esc(eurKurz(l.preis))}</option>`).join('')}${L.some(l => l.name === e0.leistung) ? '' : `<option selected>${esc(e0.leistung)} (ohne Preis)</option>`}</select></div></div>
        <div class="grid2" style="margin-top:14px"><div class="field"><label for="trAb">Stempel zählen ab</label><input id="trAb" type="date" value="${esc(e0.ab)}"></div></div>
        <p class="cmeta" style="margin:8px 0 0">Leer lassen zählt alle bezahlten Besuche. Änderungen gelten für neue Stempel, schon verschenkte Gutscheine bleiben.</p>
      </div>`;
    const setze = async o => { try { await aendern(() => { D.einst.treue = Object.assign({}, tE(), o); }); render(); } catch (x) { toast(x.message, true); } };
    el.querySelectorAll('[data-tra]').forEach(b => b.onclick = () => treueAnsehen(b.dataset.tra));
    el.querySelectorAll('[data-trf]').forEach(b => b.onclick = () => { st.trF = b.dataset.trf === 'alle' ? '' : b.dataset.trf; render(); });
    el.querySelectorAll('[data-trs]').forEach(b => b.onclick = () => { st.trS = b.dataset.trs; render(); });
    el.querySelectorAll('[data-tran]').forEach(b => b.onclick = () => setze({ an: b.dataset.tran === '1' }));
    el.querySelectorAll('[data-trz]').forEach(b => b.onclick = () => setze({ ziel: +b.dataset.trz }));
    el.querySelector('#trL').onchange = ev => setze({ leistung: ev.target.value });
    el.querySelector('#trAb').onchange = ev => { if (!ev.target.value) setze({ ab: '' }); else { if (ev.target.value > heute()) { toast('Bitte ein Datum bis heute wählen.', true); ev.target.value = tE().ab || ''; return; } setze({ ab: ev.target.value }); } };
  }

  // ---------- In der Akte: Karte „Marketing“ ----------
  FCC.marketingKarte = async (c, el, u) => {
    if (!el) return;
    try { await FCC.marketingLaden(); } catch (e) { el.innerHTML = ''; return; }
    const ak = D.aktionen.filter(a => (a.versand || {})[c.id] || (Array.isArray((a.ziel || {}).ids) && a.ziel.ids.includes(c.id) && a.ziel.modus !== 'filter'));
    if (FCC.rechnungenLaden) { try { await FCC.rechnungenLaden(); } catch (e) {} }
    const tst = treueStand(c.id); const toff = tOffen(c.id);
    if (tst.an && tst.voll && el.dataset.trVersucht !== c.id) { el.dataset.trVersucht = c.id; FCC.treueNachRechnung(c.id).then(g => { if (g) { toast(`Treuekarte voll: ${g.leistung} geschenkt (${g.nr})`); FCC.marketingKarte(c, el, u); } }).catch(x => toast(x.message, true)); }
    const gs = D.gutscheine.filter(g => g.vonKid === c.id && !g.treue);
    const em = D.empfehlungen.filter(x => x.kid === c.id);
    const geworben = D.empfehlungen.find(x => x.eingeloest.some(y => y.kid === c.id));
    el.innerHTML = `<div class="panel card">
      <div class="row between"><div class="row" style="gap:6px"><h2>Marketing</h2><button class="qhelp" data-hilfe="marketing" aria-label="Hilfe zum Marketing" title="Hilfe">?</button></div></div>
      ${tst.an || tst.gesamt ? `<button class="tr-akte" id="mkT"><span>${tPunkte(tst)}</span><span><b>Treuekarte ${tst.stempel} von ${tst.ziel}</b><span class="cmeta">${toff.length ? `Geschenk ${esc(toff[0].nr)} offen: ${esc(toff[0].leistung)}` : !tst.an ? 'ausgeschaltet' : `noch ${tst.fehlt} ${tst.fehlt === 1 ? 'Besuch' : 'Besuche'} bis zum Geschenk (${esc(tst.leistung)})`}</span></span><span class="tr-pfeil" aria-hidden="true">›</span></button>` : ''}
      <div class="mk-akte">
        <button class="mk-mini" id="mkA">${svg(ICON.aktion)}<span>Aktion für ${esc(c.vorname || 'sie')}</span></button>
        <button class="mk-mini" id="mkG">${svg(ICON.gutschein)}<span>Gutschein</span></button>
        <button class="mk-mini" id="mkE">${svg(ICON.herz)}<span>Freundinnen-Karte</span></button>
        <button class="mk-mini" id="mkB">${svg(ICON.braue)}<span>+ Brauen-Folge</span></button>
      </div>
      ${geworben ? `<p class="cmeta" style="margin:10px 0 0">Kam über die Freundinnen-Karte von ${esc(geworben.name)}.</p>` : ''}
      ${ak.length || gs.length || em.length ? `<ul class="docs" style="margin-top:8px">
        ${ak.map(a => { const v = (a.versand || {})[c.id]; return `<li><span>Aktion „${esc(a.titel)}“<br><span class="cmeta">${v ? ({ mail: 'Mail gesendet', wa: 'WhatsApp geöffnet', pers: 'persönlich angesprochen' }[v.k] || '') + ' am ' + fmt(v.z) : 'noch nicht angeschrieben'}</span></span><button class="btn ghost small" data-mka="${esc(a.id)}">Öffnen</button></li>`; }).join('')}
        ${gs.map(g => `<li><span>Gutschein ${esc(g.nr)} gekauft<br><span class="cmeta">${esc(g.art === 'leistung' ? g.leistung : eur(g.wert))} · ${esc(gStatus(g)[0])}</span></span><button class="btn ghost small" data-mkg="${esc(g.id)}">Öffnen</button></li>`).join('')}
        ${em.map(x => `<li><span>Freundinnen-Karte ${esc(x.code)}<br><span class="cmeta">${x.eingeloest.length}× eingelöst</span></span><button class="btn ghost small" data-mke="${esc(x.id)}">Öffnen</button></li>`).join('')}</ul>` : ''}
      ${!darfAngebote({ ew: FCC.einwilligungKurz ? FCC.einwilligungKurz(c) : {} }) ? '<button type="button" class="btn ghost small" id="mkEw" style="margin-top:12px">Einwilligung für Angebote einholen</button>' : ''}
    </div>`;
    const e = finde(c.id) || c;
    const me = el.querySelector('#mkEw'); if (me) me.onclick = () => FCC.formStart(c, 'angebote', { u: { rerender: () => Promise.resolve(FCC.openCustomer(c.id)).then(() => FCC.akteTab('extras')) } });
    el.querySelector('#mkA').onclick = () => aktionNeu({ titel: 'Angebot für ' + (c.vorname || ''), kanaele: ['Kundinnen direkt'], ziel: { ids: [c.id], modus: 'liste', label: kname(c) }, von: heute(), bis: plusTage(heute(), 14) });
    el.querySelector('#mkG').onclick = () => gutscheinNeu({ von: kname(c), vonKid: c.id });
    el.querySelector('#mkE').onclick = () => freundinnenKarte(e);
    el.querySelector('#mkB').onclick = () => u && u.brows && u.brows();
    const tb = el.querySelector('#mkT'); if (tb) tb.onclick = () => treueAnsehen(c.id);
    el.querySelectorAll('[data-hilfe]').forEach(b => b.onclick = () => FCC.hilfe && FCC.hilfe(b.dataset.hilfe));
    el.querySelectorAll('[data-mka]').forEach(b => b.onclick = () => { const a = D.aktionen.find(x => x.id === b.dataset.mka); if (a) aktionBearbeiten(a, false); });
    el.querySelectorAll('[data-mkg]').forEach(b => b.onclick = () => gutscheinAnsehen(b.dataset.mkg));
    el.querySelectorAll('[data-mke]').forEach(b => b.onclick = () => empfAnsehen(b.dataset.mke));
    FCC._mkAkte = () => { if (document.body.contains(el)) FCC.marketingKarte(c, el, u); else FCC._mkAkte = null; };
  };

  // ---------- Globale Suche: Gutscheine, Codes, Aktionen ----------
  FCC.searchProviders = FCC.searchProviders || [];
  FCC.searchProviders.push(q => {
    if (!D) return [];
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    const passt = h => w.every(x => h.toLowerCase().includes(x));
    const out = [];
    D.gutscheine.filter(g => passt([g.nr, g.fuer, g.von].join(' '))).slice(0, 3).forEach(g => out.push({ titel: 'Gutschein ' + g.nr, text: `${g.art === 'leistung' ? g.leistung : eur(g.wert)} · Rest ${eur(gRest(g))} · ${gStatus(g)[0]}`, words: w, open: () => { FCC.show('brows'); st.v = 'gutscheine'; render(); gutscheinAnsehen(g.id); } }));
    D.empfehlungen.filter(x => passt([x.code, x.name].join(' '))).slice(0, 2).forEach(x => out.push({ titel: 'Freundinnen-Karte ' + x.code, text: x.name, words: w, open: () => empfAnsehen(x.id) }));
    D.aktionen.filter(a => passt(a.titel)).slice(0, 2).forEach(a => out.push({ titel: 'Aktion ' + a.titel, text: zeitraumText(a), words: w, open: () => aktionBearbeiten(a, false) }));
    return out;
  });

  // ---------- Beispielmodus ----------
  async function demoFuellen() {
    const y = new Date().getFullYear(); const d = heute();
    D.einst.demo = 1;
    const w = ANLAESSE.find(x => x.id === 'weihnachten');
    const a = { id: uid(), titel: w.titel, typ: w.typ, text: w.text, von: d, bis: `${y}-12-24`, kanaele: ['Instagram', 'Google-Beitrag', 'WhatsApp-Status', 'Website'], vorlage: 'weihnachten', status: 'laeuft', texte: {}, ziel: {}, versand: {}, notiz: '' };
    a.kanaele.forEach(k => { a.texte[k] = vorschlag(a, k); }); a.aufgaben = aufgabenVorschlag(a); a.aufgaben[0].ok = true;
    D.aktionen.push(a);
    D.gutscheine.push({ id: uid(), nr: `G-${y}-001`, datum: d, art: 'wert', wert: 50, leistung: '', fuer: 'Mama', von: 'Laura Beispiel', vonKid: 'demo1', gruss: 'Frohe Weihnachten!', gueltig: gGueltig(d), bezahlt: { art: 'Karte (SumUp)', datum: d }, einl: [], log: [{ zeit: jetzt(), was: 'angelegt, bezahlt Karte (SumUp)' }] });
    D.partner.push({ id: uid(), name: 'Salon Haarmonie', art: 'Friseurin', kontakt: 'Instagram @haarmonie', vereinbart: 'Flyer liegen aus', kundinnen: 1 });
    await Store.adminSchreiben(DATEI, D);
  }

  // ---------- Gestaltung ----------
  const css = document.createElement('style');
  css.textContent = `
    .mk-kacheln{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
    @media(max-width:820px){.mk-kacheln{grid-template-columns:repeat(2,minmax(0,1fr))}}
    .mk-kachel{display:flex;flex-direction:column;align-items:flex-start;gap:4px;border:1px solid var(--line);background:var(--paper);border-radius:var(--r);padding:16px;min-height:118px;font:inherit;color:var(--ink);text-align:left;cursor:pointer;transition:transform .15s,border-color .15s}
    .mk-kachel:hover{transform:translateY(-2px);border-color:var(--rose)}
    .mk-kachel b{font-family:var(--display);font-size:20px;font-weight:600;line-height:1.15;margin-top:6px}.mk-kachel>span:last-child{font-size:13px;color:var(--muted)}
    .mk-ic{width:40px;height:40px;border-radius:12px;background:var(--rose-soft);color:var(--rose-ink);display:flex;align-items:center;justify-content:center}.mk-ic svg{width:22px;height:22px}
    .mk-spalte{display:flex;flex-direction:column;gap:16px}
    .mk-back{display:block!important;margin-bottom:-6px}
    .mk-tick{width:26px;height:26px;border-radius:50%;border:1.5px solid var(--rose);background:transparent;flex-shrink:0;padding:0;position:relative;cursor:pointer}
    .mk-tick.on{background:var(--rose-soft)}.mk-tick.on::after{content:"";position:absolute;left:8px;top:4px;width:6px;height:11px;border:solid var(--rose-ink);border-width:0 2px 2px 0;transform:rotate(45deg)}
    .mk-monate{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
    .mk-monat{padding:12px;display:flex;flex-direction:column;gap:6px;min-height:110px}
    .mk-ak{border:0;border-left:4px solid var(--rose);background:var(--rose-soft);border-radius:8px;padding:6px 10px;text-align:left;font:inherit;color:var(--ink);cursor:pointer;display:flex;flex-direction:column}
    .mk-ak b{font-weight:500;font-size:14px}.mk-ak span{font-size:12px;color:var(--muted)}.mk-ak.st-idee{border-left-color:var(--line)}.mk-ak.st-fertig{opacity:.6}.mk-ak.st-laeuft{border-left-color:var(--ok)}
    .mk-vor{border:1px dashed var(--rose);background:transparent;border-radius:8px;padding:6px 10px;text-align:left;font:inherit;font-size:13px;color:var(--rose-ink);cursor:pointer}
    .mk-ziel{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:14px}.mk-ziel .kpi b{font-size:30px}
    @media(max-width:520px){.mk-ziel{grid-template-columns:1fr}}
    .mk-aufg{display:flex;flex-direction:column;gap:8px;margin-top:10px}
    .mk-azl{display:grid;grid-template-columns:28px minmax(0,1fr) 150px 40px;gap:6px;align-items:center}
    .mk-azl input{width:100%;padding:9px;border:1px solid var(--line);border-radius:10px;background:var(--bg);min-height:42px}
    @media(max-width:520px){.mk-azl{grid-template-columns:28px minmax(0,1fr) 36px}.mk-azl input[type=date]{grid-column:2/3}}
    .mk-bar{position:relative;min-width:120px;height:22px;background:var(--bg);border-radius:6px;overflow:hidden}.mk-bar i{position:absolute;inset:0 auto 0 0;background:var(--rose-soft);border-right:2px solid var(--rose)}.mk-bar span{position:relative;padding-left:8px;font-size:13px;line-height:22px}
    .mk-gross{font-family:var(--display);font-size:28px;font-weight:600}
    .mk-on{border-color:var(--rose)!important;background:var(--rose-soft)!important}
    .mk-akte{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}
    @media(max-width:600px){.mk-akte{grid-template-columns:repeat(2,minmax(0,1fr))}}
    .mk-mini{display:flex;flex-direction:column;align-items:center;gap:6px;border:1px solid var(--line);background:var(--bg);border-radius:12px;padding:12px 6px;font:inherit;font-size:13.5px;color:var(--ink);cursor:pointer;text-align:center}
    .mk-mini svg{width:22px;height:22px;color:var(--rose-ink)}.mk-mini:hover{border-color:var(--rose)}
    .tr-punkte{display:inline-flex;gap:5px;align-items:center;vertical-align:middle}.tr-punkte i{width:18px;height:18px;border-radius:50%;border:1.5px solid var(--line);background:var(--bg);display:inline-block}
    .tr-punkte i.on{background:var(--rose);border-color:var(--rose)}.tr-punkte i.geschenk{border:1.5px dashed var(--rose-ink);width:22px;height:22px}.tr-punkte i.geschenk.on{background:var(--rose-ink);border-style:solid}
    .tr-punkte.klein{gap:3px;margin-right:6px}.tr-punkte.klein i{width:10px;height:10px;border-width:1px}.tr-punkte.klein i.geschenk{width:12px;height:12px}
    .tr-akte{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:12px;align-items:center;width:100%;margin-top:12px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--bg);font:inherit;color:var(--ink);text-align:left;cursor:pointer}
    .tr-akte:hover{border-color:var(--rose)}.tr-akte b{display:block;font-weight:600}.tr-pfeil{font-size:22px;color:var(--muted)}
    @media(max-width:520px){.tr-akte{grid-template-columns:minmax(0,1fr) auto}.tr-akte>span:first-child{grid-column:1/-1}}
    .tr-zeile>span{display:flex;align-items:center;flex-wrap:wrap;gap:4px}
    .tr-vorschau{display:flex;justify-content:center}.tr-bild{width:min(100%,340px);aspect-ratio:4/5;border-radius:12px;overflow:hidden;background:var(--bg);display:flex;align-items:center;justify-content:center;box-shadow:0 2px 12px rgba(0,0,0,.08)}.tr-bild img{width:100%;height:100%;display:block}`;
  document.head.append(css);

  // Tipp auf „Marketing“ in der Leiste: immer zurück zur Startseite des Registers
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#modnav [data-mod="brows"]')) st.v = 'start'; }, true);
  FCC.register && FCC.register({
    id: 'brows', titel: 'Marketing', el: 'mod-brows', order: 3, render: () => { render(); },
    icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10v4h3l6 4V6L6 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/></svg>'
  });
})();
