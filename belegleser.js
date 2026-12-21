// Belegleser: macht aus dem Text eines Belegs die Angaben Händler, Datum, Betrag, Rechnungsnummer und Kategorie.
// Reines Rechnen, keine Oberfläche, kein Netz. Den Text liefert Store.texterkennung (Google Drive) oder die E-Rechnung selbst (XML).
// Jede Angabe bekommt ein Kennzeichen „sicher“. Unsichere Felder zeigt belege.js orange zum Prüfen.
(function () {
  'use strict';
  const FCC = globalThis.FCC = globalThis.FCC || {};
  const p2 = n => String(n).padStart(2, '0');
  const rund = n => Math.round((n || 0) * 100) / 100;

  // ---------- Beträge ----------
  // Deutsch 1.234,56 und englisch 1,234.56; keine Datumsteile, keine Prozentwerte, keine langen Nummern
  const GELD = /(?<![\d.,/-])(-?)\s?(\d{1,3}(?:[.' ]\d{3})+|\d{1,6}),\s?(\d{2})(?![\d]|[.,]\d|\s?%)|(?<![\d.,/-])(-?)(\d{1,3}(?:,\d{3})+|\d{1,6})\.(\d{2})(?![\d]|[.,]\d|\s?%)/g;
  function gelder(z) {
    const out = []; let m; GELD.lastIndex = 0;
    while ((m = GELD.exec(z))) {
      const de = m[2] != null; const g = (de ? m[2] : m[5]).replace(/[.,' ]/g, ''), c = de ? m[3] : m[6];
      out.push({ v: ((de ? m[1] : m[4]) ? -1 : 1) * (parseInt(g, 10) + parseInt(c, 10) / 100), i: m.index });
    }
    return out;
  }
  const STARK = /zu zahlen|zahlbetrag|gesamt\s?betrag|rechnungs\s?betrag|end\s?betrag|gesamt\s?summe|end\s?summe|rechnungs\s?summe|brutto\s?betrag|gesamt\s?\(?brutto|summe\s?brutto|zu überweisen|amount due|amount paid|grand total|total due|total amount|gesamtpreis|abbuchung/i;
  const MITTEL = /\b(summe|total|gesamt|betrag|insgesamt|bezahlt|brutto)\b|\bsumme\s?(eur|€)/i;
  const NICHT = /zwischensumme|subtotal|sub-total|netto|excl|exkl|ohne (mwst|ust|umsatz)|mwst|ust\b|u\.?st|umsatzsteuer|steuer(betrag|satz)|\bvat\b|\btax\b|rückgeld|zurück|gegeben|rabatt|ersparnis|gespart|skonto|punkte|guthaben|pfand|stundensatz|einzelpreis|unit price|versicherungssumme/i;
  function betragFinden(zeilen) {
    const alle = []; // { v, punkte, zeile }
    zeilen.forEach((z, n) => {
      const g = gelder(z).filter(x => x.v > 0 && x.v < 100000);
      const brutto = /inkl|incl|brutto/i.test(z);
      g.forEach((x, k) => {
        let p = 0;
        if (STARK.test(z)) p = 10; else if (MITTEL.test(z) && (!NICHT.test(z) || brutto)) p = 6;
        if (NICHT.test(z) && !brutto && p < 10) p = -3;
        if (NICHT.test(z) && STARK.test(z) && /netto|zwischen|rückgeld|excl|exkl|ohne/i.test(z)) p = -3;
        if (p > 0 && k === g.length - 1) p += 1; // bei mehreren Beträgen steht die Endsumme rechts
        alle.push({ v: x.v, p, z, n });
      });
      // Bezeichnung und Betrag stehen nach der Texterkennung oft untereinander
      if (!g.length && (STARK.test(z) || (MITTEL.test(z) && z.length < 24)) && !NICHT.test(z)) {
        for (let j = n + 1; j <= n + 3 && j < zeilen.length; j++) {
          const h = gelder(zeilen[j]).filter(x => x.v > 0); if (!h.length) continue;
          if (!NICHT.test(zeilen[j])) alle.push({ v: h[h.length - 1].v, p: STARK.test(z) ? 7 : 4, z: z + ' ' + zeilen[j], n: j });
          break;
        }
      }
    });
    if (!alle.length) return null;
    // Probe: Netto + Steuer = Brutto mit 19 % oder 7 %. Passt das, ist der Bruttobetrag sehr sicher.
    const werte = [...new Set(alle.map(a => rund(a.v)))].sort((a, b) => b - a).slice(0, 40);
    let probe = null;
    for (const g of werte) { for (const satz of [19, 7]) {
      const s = rund(g - g / (1 + satz / 100)), net = rund(g - s);
      const hatS = werte.some(w => Math.abs(w - s) <= 0.015), hatN = werte.some(w => Math.abs(w - net) <= 0.015);
      if (hatS && hatN && g > 1) { probe = { g, satz, s }; break; }
      if (hatS && !probe && s > 0.5 && alle.some(a => rund(a.v) === g && a.p > 0)) probe = { g, satz, s, halb: 1 };
    } if (probe && !probe.halb) break; }
    const punkte = a => a.p + (probe && Math.abs(a.v - probe.g) < 0.005 ? (probe.halb ? 3 : 8) : 0);
    const best = alle.slice().sort((a, b) => punkte(b) - punkte(a) || b.v - a.v)[0];
    const pb = punkte(best);
    if (pb <= 0) { // kein Stichwort: größter Betrag, der nicht „gegeben“ o. Ä. ist
      const frei = alle.filter(a => a.p === 0).sort((a, b) => b.v - a.v)[0]; if (!frei) return null;
      return { v: rund(frei.v), sicher: false, zeile: frei.z, satz: null };
    }
    // Zwei verschiedene Beträge mit gleich starkem Hinweis: lieber nachfragen
    const strittig = alle.some(a => Math.abs(a.v - best.v) > 0.005 && punkte(a) >= pb);
    return { v: rund(best.v), sicher: pb >= 7 && !strittig, zeile: best.z, satz: probe && Math.abs(probe.g - best.v) < 0.005 ? probe.satz : null, steuer: probe && Math.abs(probe.g - best.v) < 0.005 ? probe.s : null };
  }

  // ---------- Datum ----------
  const MON = { jan: 1, feb: 2, mär: 3, mar: 3, mae: 3, mrz: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
  const okDatum = (y, m, d) => { y = +y; m = +m; d = +d; if (y < 100) y += 2000; const x = new Date(y, m - 1, d, 12); return y > 2000 && y < 2100 && x.getMonth() === m - 1 && x.getDate() === d ? `${y}-${p2(m)}-${p2(d)}` : ''; };
  function daten(z) {
    const out = []; let m;
    const a = /(?<!\d)(\d{1,2})\s?[./]\s?(\d{1,2})\s?[./]\s?(\d{4}|\d{2})(?!\d)/g; while ((m = a.exec(z))) { const d = okDatum(m[3], m[2], m[1]); if (d) out.push(d); }
    const b = /(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)/g; while ((m = b.exec(z))) { const d = okDatum(m[1], m[2], m[3]); if (d) out.push(d); }
    const c = /(?<!\d)(\d{1,2})\.?\s+(jan|feb|mär|mar|mae|mrz|apr|mai|may|jun|jul|aug|sep|okt|oct|nov|dez|dec)[a-zä]*\.?,?\s+(20\d{2})/gi; while ((m = c.exec(z))) { const d = okDatum(m[3], MON[m[2].toLowerCase()], m[1]); if (d) out.push(d); }
    const e = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2}),?\s+(20\d{2})/gi; while ((m = e.exec(z))) { const d = okDatum(m[3], MON[m[1].toLowerCase()], m[2]); if (d) out.push(d); }
    return out;
  }
  const D_JA = /rechnungs\s?datum|beleg\s?datum|ausstellungs|invoice date|date of issue|issue date|kauf\s?datum|bestell\s?datum|order date|\bdatum\b|\bdate\b|\bvom\b/i;
  const D_NEIN = /geburt|fällig|zahlbar|zahlungsziel|bis zum|gültig|\bdue\b|liefer|leistungs|zeitraum|period|mindesthalt|mhd|haltbar|abgelaufen|seit |storno bis|rückgabe|umtausch/i;
  function datumFinden(zeilen, heute) {
    const grenze = (() => { const x = new Date(heute + 'T12:00'); x.setDate(x.getDate() + 1); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`; })();
    const min = (+heute.slice(0, 4) - 4) + '-01-01'; const k = [];
    zeilen.forEach((z, n) => {
      daten(z).forEach(d => { if (d <= grenze && d >= min) k.push({ d, p: D_NEIN.test(z) ? (D_JA.test(z) && /rechnungs\s?datum|invoice date/i.test(z) ? 4 : -2) : D_JA.test(z) ? (/rechnungs|beleg|invoice|issue/i.test(z) ? 6 : 4) : 1, n, z }); });
      if (D_JA.test(z) && !D_NEIN.test(z) && !daten(z).length) for (let j = n + 1; j <= n + 3 && j < zeilen.length; j++) { const h = daten(zeilen[j]).filter(d => d <= grenze && d >= min); if (h.length) { k.push({ d: h[0], p: 3, n: j, z: z + ' ' + zeilen[j] }); break; } }
    });
    if (!k.length) return null;
    k.sort((a, b) => b.p - a.p || a.n - b.n);
    const beste = k[0]; const einDatum = new Set(k.filter(x => x.p > 0).map(x => x.d)).size === 1;
    return { v: beste.d, sicher: beste.p >= 3 || (beste.p > 0 && einDatum), zeile: beste.z };
  }
  function faelligFinden(zeilen) {
    for (const z of zeilen) { if (/fällig|zahlbar|zahlungsziel|bis zum|\bdue\b|überweisen sie.*bis/i.test(z)) { const d = daten(z); if (d.length) return d[d.length - 1]; } }
    return '';
  }

  // ---------- Händler ----------
  // [Muster, Name, Kategorie, Anbieter im Ausland]. Reihenfolge zählt: Genaueres zuerst.
  const HAENDLER = [
    [/google ads|adwords/i, 'Google Ads', 'werb', 1], [/google (cloud|workspace|ireland|commerce)/i, 'Google Workspace', 'edv', 1],
    [/meta platforms|facebook ireland|instagram ads/i, 'Meta (Instagram)', 'werb', 1], [/canva/i, 'Canva', 'edv', 1], [/adobe/i, 'Adobe', 'edv', 1],
    [/anthropic|claude\.ai/i, 'Anthropic (Claude)', 'edv', 1], [/openai|chatgpt/i, 'OpenAI', 'edv', 1], [/github/i, 'GitHub', 'edv', 1], [/\bwix(\.com)?\b/i, 'Wix', 'edv', 1],
    [/microsoft/i, 'Microsoft', 'edv', 1], [/apple (distribution|services)|itunes/i, 'Apple', 'edv'], [/wint\.global|strato|ionos|hetzner|all-inkl/i, '', 'edv'],
    [/lexware|haufe-lexware|lexoffice|\bwiso\b|buhl data|sevdesk/i, '', 'edv'],
    [/sumup/i, 'SumUp', 'geb'], [/paypal (europe|\(europe)/i, 'PayPal', 'geb'], [/kontoführung|sparkasse|volksbank|kontist|\bn26\b|commerzbank/i, '', 'geb'],
    [/handwerkskammer/i, 'Handwerkskammer', 'beitrag'], [/berufsgenossenschaft|\bbgw\b/i, 'Berufsgenossenschaft', 'beitrag'], [/haftpflicht|versicherung(s|en)?\b.*\b(ag|vvag)|allianz|\bhiscox|ergo |signal iduna/i, '', 'beitrag'],
    [/steuerberat/i, '', 'beratung'], [/rechtsanw/i, '', 'beratung'],
    [/telekom|vodafone|telef[oó]nica|\bo2\b|1&1|1und1|congstar|aldi talk/i, '', 'tel'],
    [/deutsche post|\bdhl\b|hermes|\bdpd\b|\bgls\b/i, '', 'buero'],
    [/flyeralarm|vistaprint|saxoprint|wir-?machen-?druck|onlineprinters|printful/i, '', 'werb'],
    [/stadtwerke|\benbw\b|e\.on|süwag|energieversorg/i, '', 'raum'],
    [/deutsche bahn|db vertrieb|db fernverkehr|flixbus|\bvrn\b|taxi/i, '', 'bahn'], [/hotel|booking\.com|airbnb|pension/i, '', 'hotel'],
    [/phibrows|phiacademy|swiss color|biotek|artyst|long.?time.?liner|purebeau|goldeneye|perma ?blend|nouveau contour|tina davies|world famous|refectocil|lash ?lift|wimpern|brow ?henna|\bpmu\b|permanent make|cosmeti[ck]|kosmetikbedarf|nadelmodul|cartridge|pigment|tattoo|waxing|\bwachs\b/i, '', 'ware'],
    [/akademie|academy|schulung|seminar|fortbildung|\bkurs(gebühr)?\b|workshop|lehrgang/i, '', 'fort'],
    [/\bikea\b/i, 'IKEA', 'ger'], [/media ?markt/i, 'MediaMarkt', 'ger'], [/saturn/i, 'Saturn', 'ger'],
    [/\bdm[- ]drogerie|\bdm\b/i, 'dm', 'ware'], [/rossmann/i, 'Rossmann', 'ware'], [/müller (handels|drogerie)/i, 'Müller', 'ware'],
    [/bauhaus|hornbach|\bobi\b|toom baumarkt|hagebau/i, '', 'umbau'],
    [/amazon/i, 'Amazon', 'buero'], [/\bebay\b/i, 'eBay', 'buero'], [/\blidl\b/i, 'Lidl', 'buero'], [/\baldi\b/i, 'Aldi', 'buero'], [/kaufland/i, 'Kaufland', 'buero'], [/\brewe\b/i, 'REWE', 'buero'], [/\bedeka\b/i, 'Edeka', 'buero'], [/\bmcpaper\b/i, 'McPaper', 'buero'], [/\btedi\b/i, 'TEDi', 'buero'], [/\baction\b/i, 'Action', 'buero']
  ];
  const ICH = /perschka|facecolorconcept|elisabeth-silbereisen|lobbach|lobenfeld/i;
  const FIRMA = /\b(gmbh|ag|kg|ug|ohg|gbr|e\.?\s?k\.?|e\.?\s?v\.?|ltd|limited|inc|llc|b\.?v\.?|s\.?r\.?l\.?|s\.?a\.?r?\.?l?|sp\. z o\.?o\.?|se|d\.?o\.?o\.?)\b/i;
  const KEINNAME = /^(rechnung|invoice|quittung|kassenbon|beleg|seite|page|kunden|datum|date|tel|fax|www|http|ust|steuer|iban|bic|herr|frau|an\b|bill to|lieferschein|original|kopie|bar|summe|eur|€|bestell|vielen dank|_+|\d)/i;
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
  function saubererName(z) {
    let s = z.split(/\s[·•|]\s|\s-\s|,|;|\s{3,}/)[0].replace(/^(von|from|verkäufer|seller|sold by)\s*:?\s*/i, '').replace(/[^\wäöüÄÖÜß&.+'’() -]/g, '').trim();
    s = s.replace(/\s+(gmbh\s*&\s*co\.?\s*kg|gmbh|ug|ag|kg|e\.?\s?k\.?|ltd\.?|limited|inc\.?|b\.v\.|s\.r\.l\.?).*$/i, m => m.match(/^\s+(gmbh\s*&\s*co\.?\s*kg|gmbh|ug|ag|kg|e\.?\s?k\.?|ltd\.?|limited|inc\.?|b\.v\.|s\.r\.l\.?)/i)[0]);
    return s.slice(0, 50).trim();
  }
  function haendlerFinden(zeilen, gelernt) {
    // 1. Was Kati schon einmal bestätigt hat, gewinnt: zuerst im Kopf des Belegs, dann überall.
    //    Bezahldienste zählen nur im Kopf, sonst würde „bezahlt mit PayPal“ zum Händler.
    const DIENST = /sumup|paypal|klarna|sparkasse|volksbank|visa|mastercard/;
    const suche = (z, ohneDienst) => { const nt = ' ' + norm(z.join(' ')) + ' '; return Object.keys(gelernt || {}).filter(k => k.length > 1 && !(ohneDienst && DIENST.test(k)) && nt.includes(' ' + k + ' ')).sort((a, b) => b.length - a.length)[0]; };
    const g = suche(zeilen.slice(0, 8)) || suche(zeilen, true);
    if (g) return { v: gelernt[g].name, sicher: true, kat: gelernt[g].kat, anteil: gelernt[g].anteil, ausland: gelernt[g].ausland, gelernt: true };
    // 2. Firmenzeile aus dem Beleg
    const firma = zeilen.slice(0, 60).find(z => FIRMA.test(z) && !ICH.test(z) && z.length < 90 && /[a-zäöü]{3}/i.test(z) && !/bank|iban|bic|sparkasse/i.test(z))
      || zeilen.find(z => FIRMA.test(z) && !ICH.test(z) && z.length < 120 && !/iban|bic/i.test(z));
    // 3. Bekannte Händler: zuerst im Kopf des Belegs suchen, dann im ganzen Text
    const kopf = zeilen.slice(0, 12).filter(z => !ICH.test(z)).join('\n'), rest = zeilen.filter(z => !ICH.test(z)).join('\n');
    const mitName = HAENDLER.find(x => x[1] && x[0].test(kopf)) || HAENDLER.find(x => firma && x[0].test(firma)) || HAENDLER.find(x => x[0].test(kopf));
    const h = mitName || HAENDLER.find(x => x[2] !== 'geb' && x[0].test(rest)); // aus dem übrigen Text nur die Kategorie
    const erste = zeilen.find(z => !ICH.test(z) && !KEINNAME.test(z) && /[a-zäöü]{3}/i.test(z) && z.length < 60 && !gelder(z).length && !daten(z).length);
    const name = mitName && mitName[1] ? mitName[1] : saubererName(firma || erste || '');
    return { v: name, sicher: !!(mitName && mitName[1]) || !!firma, kat: h ? h[2] : '', ausland: h ? !!h[3] : false };
  }

  // ---------- Rechnungsnummer und Besonderheiten ----------
  function nummerFinden(zeilen) {
    const W = /(?:rechnungs?\s?-?\s?(?:nr|nummer|no)\b\.?|rechnung\s(?:nr\.?|nummer)|invoice\s?(?:number|no\.?|#|id)|beleg\s?-?\s?(?:nr|nummer)\b\.?|bon\s?-?\s?nr\.?|quittungs?\s?-?\s?nr\.?)\s*[:#.]*\s*/i;
    const N = /^([A-Z0-9][A-Z0-9\-/_.]{2,29})/i;
    for (let i = 0; i < zeilen.length; i++) {
      const m = zeilen[i].match(W); if (!m) continue;
      const rest = zeilen[i].slice(m.index + m[0].length).trim(); let n = rest.match(N);
      if (n && /\d/.test(n[1]) && !daten(n[1]).length) return n[1].replace(/[.\-/_]+$/, '');
      if (!rest) for (let j = i + 1; j <= i + 2 && j < zeilen.length; j++) { n = zeilen[j].trim().match(N); if (n && /\d/.test(n[1]) && !daten(zeilen[j]).length && !gelder(zeilen[j]).length) return n[1].replace(/[.\-/_]+$/, ''); }
    }
    const r = zeilen.join(' ').match(/\brechnung\s+([A-Z]{0,4}-?\d[\w\-/]{2,20})/i); return r ? r[1] : '';
  }
  const RC = /reverse[\s-]?charge|steuerschuldnerschaft des leistungsempf|umkehr(ung)? der steuerschuld|leistungsempfänger(s|in)? schuldet|§\s?13\s?b|article 196|art\.? 196/i;

  // Text eines Belegs → Angaben
  FCC.belegLesen = function (text, o) {
    o = o || {}; const heute = o.heute || new Date().toISOString().slice(0, 10);
    const zeilen = String(text || '').replace(/\uFEFF/g, '').split(/\r?\n|\t+/).map(z => z.replace(/\s+/g, ' ').trim()).filter(z => z && !/^_+$/.test(z));
    if (!zeilen.length) return { leer: true, sicher: {} };
    const b = betragFinden(zeilen), d = datumFinden(zeilen, heute), h = haendlerFinden(zeilen, o.gelernt);
    const ganz = zeilen.join('\n'); const rc = RC.test(ganz);
    // SumUp-Abrechnung: nicht der Umsatz zählt, sondern die Gebühr
    if (b && /^sumup$/i.test(h.v)) { const z = zeilen.filter(x => /geb[uü]hr|\bfee/i.test(x) && gelder(x).length); if (z.length) { const l = z.find(x => /gesamt|summe|total/i.test(x)) || z[z.length - 1]; const g = gelder(l); b.v = Math.abs(g[g.length - 1].v); b.zeile = l; b.sicher = false; b.satz = null; b.steuer = null; } }
    const fremd = /\bUSD\b|US-?\$|\$\s?\d|\bCHF\b|\bGBP\b|£\s?\d/.test(ganz) && !/€|\bEUR\b/.test(ganz);
    // Eigene Rechnung (z. B. aus Lexware): mein Absender und der Hinweis auf § 19
    const ichOben = ICH.test(zeilen.slice(0, 2).join(' '));
    const eigene = (ichOben || /info@facecolorconcept|facecolorconcept@gmail/i.test(ganz)) && /19\s?(abs(atz|\.)?\s?\d\s?)?u\s?st\s?g/i.test(ganz);
    // Steht mein Name ganz oben, ist die nächste Zeile oft eine Kundin. Deren Name darf hier nie landen.
    if (ichOben && !h.gelernt && !FIRMA.test(h.v) && !HAENDLER.some(x => x[1] === h.v)) { h.v = ''; h.sicher = false; }
    const nr = nummerFinden(zeilen);
    const computer = /laptop|notebook|macbook|\bipad\b|tablet|computer|drucker|monitor/i.test(ganz);
    return {
      haendler: eigene ? (nr ? 'Rechnung ' + nr : 'Eigene Rechnung') : h.v, datum: d ? d.v : '', betrag: b ? b.v : null, nr,
      kat: eigene ? 'e_kunde' : h.kat || '', anteil: h.anteil || 100, satz: b ? b.satz : null, steuer: b ? b.steuer : null, rc: !eigene && rc, ausland: h.ausland, fremd, eigene, computer,
      faellig: faelligFinden(zeilen), gelernt: !!h.gelernt,
      sicher: { haendler: eigene ? !!nr : h.sicher, datum: !!(d && d.sicher), betrag: !!(b && b.sicher && !fremd), kat: !!h.gelernt || (eigene && !!nr) },
      gelesen: { betrag: b ? String(b.zeile).slice(0, 80) : '', datum: d ? String(d.zeile).slice(0, 80) : '' }
    };
  };
  FCC.belegNorm = norm;

  // ---------- E-Rechnung (XRechnung als XML, ZUGFeRD als PDF mit eingebetteter XML) ----------
  // Hier steht alles schon strukturiert in der Datei, es muss nichts erkannt werden.
  FCC.eRechnungLesen = function (xml) {
    if (!/CrossIndustryInvoice|<[\w:]*Invoice[\s>]/.test(xml)) return null;
    const doc = new DOMParser().parseFromString(xml, 'application/xml'); if (doc.getElementsByTagName('parsererror').length) return null;
    const alle = (n, in_) => [...(in_ || doc).getElementsByTagNameNS('*', n)]; const txt = e => e ? e.textContent.trim() : '';
    let r;
    if (alle('CrossIndustryInvoice').length) {
      const kopf = alle('ExchangedDocument')[0], v = alle('SellerTradeParty')[0]; const dt = kopf && alle('DateTimeString', kopf)[0];
      const s = txt(dt).match(/^(\d{4})(\d{2})(\d{2})/); const tot = alle('SpecifiedTradeSettlementHeaderMonetarySummation')[0];
      const f = alle('DueDateDateTime')[0]; const fs = f && txt(f).match(/^(\d{4})(\d{2})(\d{2})/);
      r = { haendler: v ? txt([...v.children].find(x => x.localName === 'Name')) : '', datum: s ? `${s[1]}-${s[2]}-${s[3]}` : '', nr: kopf ? txt([...kopf.children].find(x => x.localName === 'ID')) : '', betrag: tot ? parseFloat(txt(alle('GrandTotalAmount', tot)[0]) || txt(alle('DuePayableAmount', tot)[0])) : NaN,
        steuer: tot ? parseFloat(txt(alle('TaxTotalAmount', tot)[0])) : NaN, waehrung: txt(alle('InvoiceCurrencyCode')[0]), faellig: fs ? `${fs[1]}-${fs[2]}-${fs[3]}` : '' };
    } else {
      const v = alle('AccountingSupplierParty')[0], kopf = doc.documentElement, kind = n => txt([...kopf.children].find(x => x.localName === n)); const tt = [...kopf.children].find(x => x.localName === 'TaxTotal');
      r = { haendler: v ? (txt(alle('RegistrationName', v)[0]) || txt(alle('Name', v)[0])) : '', datum: kind('IssueDate').slice(0, 10), nr: kind('ID'), betrag: parseFloat(txt(alle('TaxInclusiveAmount')[0]) || txt(alle('PayableAmount')[0])), steuer: tt ? parseFloat(txt(alle('TaxAmount', tt)[0])) : NaN, waehrung: kind('DocumentCurrencyCode'), faellig: kind('DueDate').slice(0, 10) };
    }
    if (!isFinite(r.betrag)) return null;
    return r;
  };
  // XML aus einem ZUGFeRD-PDF holen (nur kleine Datenströme, höchstens 60)
  FCC.zugferdXml = async function (bytes) {
    const lat = new TextDecoder('latin1').decode(bytes);
    if (!/factur-x|zugferd|xrechnung|\/EmbeddedFile/i.test(lat) || typeof DecompressionStream === 'undefined') return '';
    const re = /stream\r?\n/g; let m, n = 0;
    while ((m = re.exec(lat)) && n < 60) {
      if (lat.slice(m.index - 3, m.index) === 'end') continue;
      const kopf = lat.slice(Math.max(0, m.index - 400), m.index); if (!/EmbeddedFile|text#2Fxml|text\/xml/i.test(kopf.slice(kopf.lastIndexOf('obj')))) continue;
      const a = m.index + m[0].length, e = lat.indexOf('endstream', a); if (e < 0 || e - a > 2e6) continue; n++;
      const roh = bytes.subarray(a, e);
      try {
        let t = new TextDecoder().decode(roh);
        if (!/<\?xml|Invoice/.test(t.slice(0, 400))) {
          // Das Ende kann Zeilenumbrüche enthalten: lesen, so weit es geht
          const ds = new DecompressionStream('deflate'); const w = ds.writable.getWriter(); w.write(roh).catch(() => {}); w.close().catch(() => {});
          const rd = ds.readable.getReader(); const teile = []; let len = 0;
          try { for (;;) { const { done, value } = await rd.read(); if (done || len > 5e6) break; teile.push(value); len += value.length; } } catch (x) {}
          const u = new Uint8Array(len); let o = 0; teile.forEach(x => { u.set(x, o); o += x.length; }); t = new TextDecoder().decode(u);
        }
        if (/Invoice/.test(t)) return t;
      } catch (x) {}
    }
    return '';
  };

  // ---------- Kategorien und Zeilen der Anlage EÜR ----------
  // z = Zeile im Vordruck 2026. Für 2025 liegen die Ausgaben ab Zeile 28 eine Zeile höher (im Vordruck 2026 kam Zeile 27 dazu).
  FCC.BELEG_KAT = [
    { id: 'ware', l: 'Material', b: 'Pigmente, Nadeln, Wachs, Hygiene', z: 29, el: 'Waren, Rohstoffe und Hilfsstoffe' },
    { id: 'ger', l: 'Geräte & Möbel', b: 'PMU-Gerät, Liege, Lampe, iPad', z: 37, el: 'Geringwertige Wirtschaftsgüter' },
    { id: 'fort', l: 'Kurse', b: 'Schulung, Seminar, Workshop', z: 46, el: 'Fortbildungskosten' },
    { id: 'werb', l: 'Werbung', b: 'Flyer, Anzeigen, Visitenkarten', z: 55, el: 'Werbekosten' },
    { id: 'edv', l: 'Programme & Web', b: 'Google, Canva, Domain', z: 51, el: 'Laufende EDV-Kosten' },
    { id: 'tel', l: 'Telefon & Internet', b: 'Handy, Anschluss', z: 44, el: 'Aufwendungen für Telekommunikation' },
    { id: 'buero', l: 'Büro & Kleinkram', b: 'Papier, Porto, Fachbuch', z: 52, el: 'Arbeitsmittel (Bürobedarf, Porto, Fachliteratur)' },
    { id: 'geb', l: 'Gebühren', b: 'SumUp, Konto, PayPal', z: 61, el: 'Übrige unbeschränkt abziehbare Betriebsausgaben' },
    { id: 'beitrag', l: 'Beiträge', b: 'Handwerkskammer, Versicherung', z: 50, el: 'Beiträge, Gebühren, Abgaben und Versicherungen' },
    { id: 'raum', l: 'Studio & Strom', b: 'Strom, Wasser, Reinigung', z: 42, el: 'Sonstige Aufwendungen für betrieblich genutzte Grundstücke' },
    { id: 'bahn', l: 'Bahn & Taxi', b: 'Fahrkarten, Parken', z: 71, el: 'Sonstige tatsächliche Fahrtkosten' },
    { id: 'hotel', l: 'Hotel', b: 'Übernachtung bei Kursen', z: 45, el: 'Übernachtungs- und Reisenebenkosten' },
    { id: 'beratung', l: 'Steuer & Beratung', b: 'Steuerberatung, Anwalt', z: 47, el: 'Rechts- und Steuerberatung, Buchführung' },
    { id: 'bewirt', l: 'Bewirtung', b: 'Geschäftsessen, zählt zu 70 %', z: 64, el: 'Bewirtungsaufwendungen (70 %)', f: 0.7 },
    { id: 'gesch', l: 'Geschenke', b: 'bis 50 € je Person und Jahr', z: 63, el: 'Geschenke' },
    { id: 'steuer', l: 'Umsatzsteuer gezahlt', b: 'an das Finanzamt', z: 59, el: 'An das Finanzamt gezahlte Umsatzsteuer' },
    { id: 'sonst', l: 'Sonstiges', b: 'passt sonst nirgends', z: 61, el: 'Übrige unbeschränkt abziehbare Betriebsausgaben' },
    { id: 'umbau', l: 'Umbau Studio', b: 'erst klären, zählt noch nicht', z: 0, el: 'Umbau, noch zu klären' },
    { id: 'privat', l: 'Privat', b: 'zählt nicht mit', z: 0, el: 'Privat' },
    { id: 'fahrt', l: 'Fahrt mit dem Auto', b: '0,30 € je Kilometer', z: 72, el: 'Fahrtkosten für nicht zum Betriebsvermögen gehörende Fahrzeuge', versteckt: 1 }
  ];
  FCC.BELEG_EIN = [
    { id: 'e_kunde', l: 'Behandlungen', b: 'z. B. Rechnungen aus Lexware', z: 12, el: 'Betriebseinnahmen als umsatzsteuerlicher Kleinunternehmer' },
    { id: 'e_sonst', l: 'Andere Einnahme', b: 'Provision, Bonus', z: 12, el: 'Betriebseinnahmen als umsatzsteuerlicher Kleinunternehmer' },
    { id: 'e_verkauf', l: 'Gerät verkauft', b: 'gebrauchtes Gerät, Möbel', z: 19, el: 'Veräußerung oder Entnahme von Anlagevermögen' },
    { id: 'e_nicht', l: 'Zählt nicht', b: 'Gründungszuschuss, eigenes Geld', z: 0, el: 'Keine Betriebseinnahme' }
  ];
  FCC.belegKat = id => FCC.BELEG_KAT.concat(FCC.BELEG_EIN).find(k => k.id === id) || null;
  // 2025 stand Material in Zeile 27, alles danach eine Zeile höher als 2026
  FCC.eurZeile = (z, jahr) => (+jahr >= 2026 || z < 28 ? z : z === 29 ? 27 : z - 1);

  // ---------- Rechnen ----------
  const GWG = 800; // Grenze ohne Umsatzsteuer (§ 6 Abs. 2 EStG), gilt auch für Kleinunternehmerinnen
  FCC.belegNetto = b => b.steuer > 0 ? rund(b.betrag - b.steuer) : (b.satz ? rund(b.betrag / (1 + b.satz / 100)) : b.betrag);
  FCC.istAnlage = b => b.kat === 'ger' && FCC.belegNetto(b) > GWG;
  const anteil = b => (b.anteil == null ? 100 : b.anteil) / 100;
  // Abschreibung eines Geräts im Jahr: gleichmäßig über die Nutzungsdauer, ab dem Kaufmonat. 1 Jahr (Computer) = sofort voll.
  FCC.afa = function (b, jahr) {
    const ak = rund(b.betrag * anteil(b)), nd = Math.max(1, Math.round(b.nd || 0)), kj = +b.datum.slice(0, 4), km = +b.datum.slice(5, 7); jahr = +jahr;
    if (!b.nd || jahr < kj) return 0;
    if (nd === 1) return jahr === kj ? ak : 0;
    const monate = j => Math.max(0, Math.min(nd * 12, (j - kj) * 12 + 13 - km)); // Monate bis Ende des Jahres j
    return rund(rund(ak * monate(jahr) / (nd * 12)) - (jahr > kj ? rund(ak * monate(jahr - 1) / (nd * 12)) : 0));
  };
  // Werte für die Anlage AVEÜR (Verzeichnis der Geräte): Kaufpreis, Wert am Anfang, Zugang, Abschreibung, Wert am Ende
  FCC.anlageWerte = function (b, jahr) {
    jahr = +jahr; const ak = rund(b.betrag * anteil(b)), kj = +b.datum.slice(0, 4); let weg = 0; for (let j = kj; j < jahr; j++) weg += FCC.afa(b, j);
    const afa = FCC.afa(b, jahr), anfang = kj < jahr ? rund(ak - weg) : 0, zugang = kj === jahr ? ak : 0;
    return { ak, anfang, zugang, afa, ende: rund(anfang + zugang - afa), gruppe: b.nd === 1 || b.nd === 13 ? 'Büroausstattung' : 'Andere bewegliche Wirtschaftsgüter' };
  };
  // Einnahmen = [{ nr, datum, betrag, art }] aus den Rechnungen, ohne Namen. Belege = bestätigte Belege aus belege.json.
  FCC.euerRechnen = function (belege, einnahmen, jahr) {
    jahr = String(jahr); const Z = {}; const nicht = [], anlagen = []; let rcNetto = 0; const rcPosten = [];
    const dazu = (z, el, betrag, p) => { const k = z + '|' + el; const x = Z[k] = Z[k] || { z: FCC.eurZeile(z, jahr), el, betrag: 0, posten: [], ein: z < 24 }; x.betrag = rund(x.betrag + betrag); x.posten.push(Object.assign({ betrag }, p)); };
    einnahmen.filter(e => e.datum.slice(0, 4) === jahr && e.betrag).forEach(e => dazu(12, FCC.BELEG_EIN[0].el, e.betrag, { titel: e.nr, sub: e.art, datum: e.datum, re: e.nr }));
    belege.filter(b => b.nr && !b.weg).forEach(b => {
      const k = FCC.belegKat(b.kat); if (!k) return; const p = { titel: b.haendler, sub: b.nr, datum: b.bezahlt || b.datum, id: b.id };
      if (FCC.istAnlage(b)) { const a = FCC.afa(b, jahr); if (b.datum.slice(0, 4) <= jahr) anlagen.push({ b, afa: a }); if (a) dazu(34, 'Abschreibung auf bewegliche Wirtschaftsgüter (AfA)', a, Object.assign(p, { sub: `${b.nr} · ${b.nd === 1 ? 'sofort' : 'über ' + b.nd + ' Jahre'}`, datum: b.datum })); return rcDazu(b); }
      // Geräte zählen im Jahr des Kaufs, alles andere im Jahr der Zahlung
      const tag = b.kat === 'ger' ? b.datum : b.bezahlt; if (b.kat !== 'ger' && !tag) return;
      if (tag.slice(0, 4) === jahr) { if (!k.z) nicht.push(b); else dazu(k.z, k.el, rund(b.betrag * anteil(b) * (k.f || 1)), p); }
      rcDazu(b);
    });
    function rcDazu(b) { if (b.rc && b.datum.slice(0, 4) === jahr && b.kat !== 'privat') { rcNetto = rund(rcNetto + b.betrag); rcPosten.push(b); } }
    const zeilen = Object.values(Z).sort((a, b) => a.z - b.z || a.el.localeCompare(b.el));
    const ein = rund(zeilen.filter(z => z.ein).reduce((a, z) => a + z.betrag, 0)), aus = rund(zeilen.filter(z => !z.ein).reduce((a, z) => a + z.betrag, 0));
    zeilen.forEach(z => z.posten.sort((a, b) => a.datum < b.datum ? -1 : 1));
    return { jahr, zeilen, ein, aus, gewinn: rund(ein - aus), nicht, anlagen, rc: { netto: rcNetto, steuer: rund(rcNetto * 0.19), posten: rcPosten } };
  };
})();
