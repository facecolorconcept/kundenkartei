// Dokumentleser: macht aus dem erkannten Text eines Papiers Vorschläge für Art, Datum, Kundin und Kontaktdaten.
// Reines Rechnen, keine Oberfläche, kein Netz. Gesundheitsangaben werden bewusst nie übernommen.
(function () {
  'use strict';
  const FCC = globalThis.FCC = globalThis.FCC || {};
  const p2 = n => String(n).padStart(2, '0');
  const norm = s => String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9@.]+/g, ' ').trim();
  // Reihenfolge zählt: Genaueres zuerst
  const TYPEN = [
    { id: 'tfp', l: 'TFP-Vertrag', re: /\btfp\b|time for (print|picture|photo)|model.?vertrag|model.?release|unentgeltlich.*(foto|model)/i },
    { id: 'attest', l: 'Ärztliches Attest', re: /\battest\b|ärztliche (bescheinigung|bestätigung|freigabe)|arztbrief/i },
    { id: 'fragebogen', l: 'Fragebogen', re: /kontraindikation|anamnese|gesundheits.?(fragebogen|angaben|fragen)|fragebogen/i },
    { id: 'einverst', l: 'Einverständniserklärung', re: /einverständnis|einwilligung.*(behandlung|pigment|permanent)|behandlungsvertrag|aufklärung/i },
    { id: 'foto', l: 'Foto-Einwilligung', re: /(foto|bild|video).{0,40}(einwilligung|freigabe|nutzung|veröffentlich)|einwilligung.{0,40}(foto|bild|video)/i },
    { id: 'bogen', l: 'Behandlungsbogen', re: /behandlungs.?(bogen|protokoll|karte)|pigment.*nadel|nadel.*pigment/i },
    { id: 'rechnung', l: 'Rechnung', re: /\brechnung\b|rechnungs.?(nr|nummer|datum)|quittung|kassenbon/i },
    { id: 'sonst', l: 'Dokument', re: null }
  ];
  FCC.dokTypen = TYPEN.map(({ id, l }) => ({ id, l }));
  FCC.dokTypName = id => (TYPEN.find(t => t.id === id) || TYPEN[TYPEN.length - 1]).l;

  const ok = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += y > 30 ? 1900 : 2000; const x = new Date(y, m - 1, d, 12); return y > 1900 && y < 2100 && x.getMonth() === m - 1 && x.getDate() === d ? `${y}-${p2(m)}-${p2(d)}` : ''; };
  function daten(z) {
    const out = []; let m;
    const a = /(?<![\d.])(\d{1,2})\s?[./]\s?(\d{1,2})\s?[./]\s?(\d{4}|\d{2})(?!\d)/g; while ((m = a.exec(z))) { const d = ok(m[3], m[2], m[1]); if (d) out.push(d); }
    const b = /(?<!\d)((?:19|20)\d{2})-(\d{2})-(\d{2})(?!\d)/g; while ((m = b.exec(z))) { const d = ok(m[1], m[2], m[3]); if (d) out.push(d); }
    return out;
  }
  const STUDIO = /perschka|facecolorconcept|silbereisen/i;

  // kundinnen: [{ id, vorname, nachname, email, telefon }], o.heute als JJJJ-MM-TT
  FCC.dokLesen = (text, kundinnen, o) => {
    o = o || {}; const heute = o.heute || new Date().toISOString().slice(0, 10);
    const roh = String(text || '').replace(/\r/g, ''); const zeilen = roh.split('\n').map(z => z.trim()).filter(Boolean);
    const r = { leer: norm(roh).length < 12, typ: 'sonst', datum: '', kundin: '', treffer: [], stamm: {}, beleg: false };
    if (r.leer) return r;
    // Art: Treffer in den ersten Zeilen (Überschrift) gehen vor
    const oben = zeilen.slice(0, 8).join('\n');
    const t = TYPEN.find(x => x.re && x.re.test(oben)) || TYPEN.find(x => x.re && x.re.test(roh)); if (t) r.typ = t.id;
    // Datum: nahe bei Unterschrift, Behandlung oder „Datum“; Geburtsdaten und Zukunft nie
    const k = [];
    zeilen.forEach((z, i) => {
      const nah = (zeilen[i - 1] || '') + ' ' + z + ' ' + (zeilen[i + 1] || '');
      daten(z).forEach(d => {
        if (d > heute || d < '2015-01-01' || /geb/i.test(z)) return;
        k.push({ d, p: (/datum|\bden\b|\bam\b|behandlung|termin/i.test(z) ? 3 : 0) + (/unterschrift|ort,? ?datum/i.test(nah) ? 3 : 0) + (/geb/i.test(zeilen[i - 1] || '') ? -4 : 0) + (/stand|version|fassung/i.test(z) ? -4 : 0), i });
      });
    });
    k.sort((a, b) => b.p - a.p || b.i - a.i); if (k.length && k[0].p >= 0) r.datum = k[0].d;
    // Kundin: Vor- und Nachname als ganze Wörter, sonst E-Mail oder Telefon
    const ganz = ' ' + norm(roh).replace(/\./g, ' ') + ' ', ziff = roh.replace(/\D/g, ''), mailT = roh.toLowerCase();
    const wort = w => { const n = norm(w).replace(/\./g, ' ').trim(); return n.length > 1 && ganz.includes(' ' + n + ' '); };
    r.treffer = (kundinnen || []).filter(e => (e.vorname && e.nachname && wort(e.vorname) && wort(e.nachname)) || (e.email && mailT.includes(e.email.toLowerCase())) || (String(e.telefon || '').replace(/\D/g, '').length >= 9 && ziff.includes(String(e.telefon).replace(/\D/g, '').slice(-9)))).map(e => e.id);
    if (r.treffer.length === 1) r.kundin = r.treffer[0];
    // Kontaktdaten: nur als Vorschlag, nie die vom Studio
    const mail = (roh.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).find(m => !STUDIO.test(m)); if (mail) r.stamm.email = mail;
    const tz = zeilen.find(z => /tel|mobil|handy|phone/i.test(z) && /(\+49|\b0)[\d\s/()-]{7,}/.test(z) && !(o.studioTel && z.replace(/\D/g, '').includes(String(o.studioTel).replace(/\D/g, '').slice(-8))));
    if (tz) r.stamm.telefon = tz.match(/(\+49|\b0)[\d\s/()-]{7,}/)[0].trim();
    for (let i = 0; i < zeilen.length && !r.stamm.geburtsdatum; i++) if (/geb(\.|oren|urts)/i.test(zeilen[i])) { const g = daten(zeilen[i]).concat(daten(zeilen[i + 1] || '')).find(d => d < String(+heute.slice(0, 4) - 10)); if (g) r.stamm.geburtsdatum = g; }
    zeilen.forEach((z, i) => {
      if (STUDIO.test(z) || STUDIO.test(zeilen[i - 1] || '') ) return;
      const s = /([A-ZÄÖÜ][\wäöüß.-]*(?:\s[A-ZÄÖÜa-zäöüß.-]+){0,3}?(?:str(?:aße|asse|\.)|weg|gasse|platz|allee|ring)\s?\d{1,4}\s?[a-z]?)\b/i.exec(z); if (s && !r.stamm.strasse) r.stamm.strasse = s[1].replace(/^(anschrift|adresse|stra(ß|ss)e( und hausnummer)?)\s*:?\s+(?=\S+\s)/i, '').trim();
      const o2 = /(?<!\d)(\d{5})\s+([A-ZÄÖÜ][A-Za-zÄÖÜäöüß-]+(?:[ -][A-ZÄÖÜ][A-Za-zäöüß-]+)?)/.exec(z); if (o2 && !r.stamm.plz) { r.stamm.plz = o2[1]; r.stamm.ort = o2[2]; }
    });
    // Beleg eines Händlers: Rechnung oder Kassenzettel ohne Kundin und nicht vom Studio
    r.beleg = !r.treffer.length && !STUDIO.test(oben) && (r.typ === 'rechnung' || (r.typ === 'sonst' && /mwst|ust-?id|umsatzsteuer|\bsumme\b.*\d,\d\d/i.test(roh)));
    return r;
  };
})();
