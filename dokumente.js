// Dokumente: Papier fotografieren oder PDF wählen, Text erkennen, Vorschläge prüfen, in der richtigen Akte ablegen.
// Später: ansehen, umbenennen, drehen, zuschneiden, in eine andere Akte legen, löschen. Digital unterschriebene Formulare bleiben unangetastet.
(function () {
  'use strict';
  const FCC = window.FCC = window.FCC || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = d => d ? String(d).slice(0, 10).split('-').reverse().join('.') : '';
  const heute = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const toast = (m, l) => FCC.toast && FCC.toast(m, l);
  const kname = e => `${e.vorname || ''} ${e.nachname || ''}`.trim();
  const eintrag = id => Store.list(true).find(x => x.id === id && !x.nurKontakt);
  const istPdf = f => /pdf/i.test(f.type || '') || /\.pdf$/i.test(f.name || '');
  const istBild = f => /^image\//.test(f.type || '') || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name || '');
  const endung = d => { const m = /\.[a-z0-9]{2,5}$/i.exec(d.name || ''); return m ? m[0] : ''; };
  const ohneEnd = n => String(n || '').replace(/\.(pdf|jpe?g|png|heic|heif|webp)$/i, '');
  const bildDok = d => d.mime ? /^image\//.test(d.mime) : /\.(jpe?g|png|webp)$/i.test(d.name || '');
  const datei = (n, end) => String(n || 'Dokument').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) + end;
  const ARTS = ['PMU', 'Lash Lift', 'Brow Lift', 'Waxing'];
  const ART_TYP = ['tfp', 'einverst', 'bogen', 'fragebogen'];
  const STAMM = { telefon: 'Telefon', email: 'E-Mail', geburtsdatum: 'Geburtsdatum', strasse: 'Straße', plz: 'PLZ', ort: 'Ort' };

  // ---------- Bilder ----------
  const bildLaden = blob => new Promise((ok, nein) => { const u = URL.createObjectURL(blob); const i = new Image(); i.onload = () => ok({ i, u }); i.onerror = () => { URL.revokeObjectURL(u); nein(new Error('Dieses Bild kann der Browser nicht öffnen. Bitte als JPG oder PDF wählen.')); }; i.src = u; });
  const jpeg = (cv, q) => new Promise((ok, nein) => cv.toBlob(b => b ? ok(b) : nein(new Error('Das Bild konnte nicht gespeichert werden.')), 'image/jpeg', q || 0.88));
  async function drehen(blob, grad) {
    const { i, u } = await bildLaden(blob); const q = grad % 180 !== 0; const cv = document.createElement('canvas');
    cv.width = q ? i.naturalHeight : i.naturalWidth; cv.height = q ? i.naturalWidth : i.naturalHeight;
    const x = cv.getContext('2d'); x.translate(cv.width / 2, cv.height / 2); x.rotate(grad * Math.PI / 180); x.drawImage(i, -i.naturalWidth / 2, -i.naturalHeight / 2); URL.revokeObjectURL(u);
    return jpeg(cv);
  }
  async function schneiden(blob, r) { // r: Anteile 0 bis 1
    const { i, u } = await bildLaden(blob); const cv = document.createElement('canvas'); const W = i.naturalWidth, H = i.naturalHeight;
    cv.width = Math.max(1, Math.round(W * r.w)); cv.height = Math.max(1, Math.round(H * r.h));
    cv.getContext('2d').drawImage(i, Math.round(W * r.x), Math.round(H * r.y), cv.width, cv.height, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
    return jpeg(cv);
  }
  // Mehrere Fotos zu einem PDF (DIN A4, ein Bild je Seite)
  async function zuPdf(blobs) {
    const enc = new TextEncoder(), teile = [], offs = []; let len = 0;
    const push = x => { const b = typeof x === 'string' ? enc.encode(x) : x; teile.push(b); len += b.length; };
    const obj = (n, f) => { offs[n] = len; push(n + ' 0 obj\n'); f(); push('\nendobj\n'); };
    const B = []; for (const b of blobs) { const { i, u } = await bildLaden(b); const cv = document.createElement('canvas'); cv.width = i.naturalWidth; cv.height = i.naturalHeight; cv.getContext('2d').drawImage(i, 0, 0); URL.revokeObjectURL(u); B.push({ w: cv.width, h: cv.height, d: new Uint8Array(await (await jpeg(cv, 0.85)).arrayBuffer()) }); }
    push('%PDF-1.4\n'); obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => push(`<< /Type /Pages /Count ${B.length} /Kids [${B.map((_, i) => (3 + i * 3) + ' 0 R').join(' ')}] >>`));
    B.forEach((b, i) => {
      const n = 3 + i * 3, quer = b.w > b.h, PW = quer ? 842 : 595, PH = quer ? 595 : 842, s = Math.min((PW - 24) / b.w, (PH - 24) / b.h), w = b.w * s, h = b.h * s;
      const c = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((PW - w) / 2).toFixed(2)} ${((PH - h) / 2).toFixed(2)} cm /B Do Q`;
      obj(n, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /B ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`));
      obj(n + 1, () => push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`));
      obj(n + 2, () => { push(`<< /Type /XObject /Subtype /Image /Width ${b.w} /Height ${b.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${b.d.length} >>\nstream\n`); push(b.d); push('\nendstream'); });
    });
    const N = 2 + B.length * 3, x = len; let xr = `xref\n0 ${N + 1}\n0000000000 65535 f \n`; for (let i = 1; i <= N; i++) xr += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    push(xr + `trailer\n<< /Size ${N + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`);
    return new Blob(teile, { type: 'application/pdf' });
  }

  // ---------- Fenster ----------
  let sperre = false;
  const wurzel = () => document.getElementById('sheetRoot');
  function zu() { if (sperre) return false; wurzel().innerHTML = ''; document.body.style.overflow = ''; return true; }
  function fenster(titel, unter, inhalt, fuss) {
    const alt = wurzel().querySelector('.sheet'), y = alt ? alt.scrollTop : 0;
    wurzel().innerHTML = `<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(titel)}">
      <div class="sheet-head"><div class="wrap"><div>${unter ? `<span class="label">${esc(unter)}</span>` : ''}<h2>${esc(titel)}</h2></div><button class="btn ghost small" id="dkZu">Schließen</button></div></div>${inhalt}
      <div class="sheet-foot"><div class="wrap">${fuss}</div></div></div></div>`;
    document.body.style.overflow = 'hidden'; wurzel().querySelector('.sheet').scrollTop = y;
    wurzel().querySelector('#dkZu').onclick = zu;
    return { $: s => wurzel().querySelector(s), $$: s => wurzel().querySelectorAll(s) };
  }
  const chips = (attr, l, an) => `<div class="chips">${l.map(([k, t]) => `<button type="button" class="chip ${an(k) ? 'on' : ''}" ${attr}="${esc(k)}" aria-pressed="${!!an(k)}">${esc(t)}</button>`).join('')}</div>`;

  // Zuschneiden: Rahmen mit vier Ecken, Vollbild
  function zuschneiden(blob) {
    return new Promise(async (fertig, nein) => {
      let u = '';
      try { u = (await bildLaden(blob)).u; } catch (e) { nein(e); return; }
      const o = document.createElement('div'); o.className = 'dk-crop'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Zuschneiden');
      o.innerHTML = `<div class="dk-cb"><div class="dk-ci"><img alt="Dokument" src="${u}" draggable="false"><div class="dk-r">${['lo', 'ro', 'lu', 'ru'].map(e => `<i data-e="${e}"></i>`).join('')}</div></div></div>
        <p>Zieh die Ecken an den Rand des Papiers.</p><div class="row" style="justify-content:center"><button class="btn ghost small lb-hell" data-ab>Abbrechen</button><button class="btn small" data-ok>Zuschneiden</button></div>`;
      document.body.append(o);
      const r = { x: 0.04, y: 0.04, w: 0.92, h: 0.92 }, box = o.querySelector('.dk-ci'), R = o.querySelector('.dk-r'); let zieh = null;
      const mal = () => { R.style.left = r.x * 100 + '%'; R.style.top = r.y * 100 + '%'; R.style.width = r.w * 100 + '%'; R.style.height = r.h * 100 + '%'; }; mal();
      R.onpointerdown = e => { e.preventDefault(); R.setPointerCapture(e.pointerId); zieh = { e: e.target.dataset.e || 'm', x: e.clientX, y: e.clientY, r: { ...r } }; };
      R.onpointermove = e => {
        if (!zieh) return; const b = box.getBoundingClientRect(), dx = (e.clientX - zieh.x) / b.width, dy = (e.clientY - zieh.y) / b.height, a = zieh.r, M = 0.08, g = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
        if (zieh.e === 'm') { r.x = g(a.x + dx, 0, 1 - a.w); r.y = g(a.y + dy, 0, 1 - a.h); }
        else {
          let l = a.x, t = a.y, re = a.x + a.w, un = a.y + a.h;
          if (zieh.e[0] === 'l') l = g(l + dx, 0, re - M); else re = g(re + dx, l + M, 1);
          if (zieh.e[1] === 'o') t = g(t + dy, 0, un - M); else un = g(un + dy, t + M, 1);
          Object.assign(r, { x: l, y: t, w: re - l, h: un - t });
        }
        mal();
      };
      R.onpointerup = R.onpointercancel = () => { zieh = null; };
      const weg = v => { o.remove(); URL.revokeObjectURL(u); fertig(v); };
      o.querySelector('[data-ab]').onclick = () => weg(null);
      o.querySelector('[data-ok]').onclick = async () => { try { weg(await schneiden(blob, r)); } catch (e) { o.remove(); nein(e); } };
    });
  }

  // ---------- Neu ablegen ----------
  // kid leer = Kundin wird aus dem Text vorgeschlagen (Schnellstart auf der Übersicht)
  FCC.dokumentNeu = async (dateien, kid) => {
    const l = [...dateien].filter(f => istPdf(f) || istBild(f));
    if (!l.length) { toast('Es gehen Fotos und PDF.', true); return; }
    if (l.some(f => f.size > 25 * 1024 * 1024)) { toast('Eine Datei ist größer als 25 MB. Bitte kleiner speichern.', true); return; }
    const pdfs = l.filter(istPdf);
    if (pdfs.length && l.length > 1) { toast('Bitte PDF einzeln ablegen. Mehrere Fotos auf einmal gehen.', true); return; }
    const S = { pdf: pdfs[0] || null, roh: l, seiten: [], kid: kid || '', typ: 'sonst', datum: heute(), name: '', art: '', stamm: {}, stammAn: {}, fb: true, tfp: true, treffer: [], hand: {}, liest: true, grund: '', beleg: false, suche: '' };
    try {
      if (!S.pdf) for (const f of l) { const b = await Store.bildKlein(f, 2400, 0.86); S.seiten.push({ orig: b, blob: b, geschnitten: false }); (await bildLaden(b)).u; }
    } catch (e) { toast(e.message, true); return; }
    S.name = vorschlagName(S);
    zeichnen(S); lesen(S);
  };
  const vorschlagName = S => `${FCC.dokTypName(S.typ)} ${fmt(S.datum)}`.trim();
  const neuName = S => { if (!S.hand.name) S.name = vorschlagName(S); };

  async function lesen(S) {
    try {
      const blob = S.pdf || (S.seiten.length > 1 ? await zuPdf(S.seiten.slice(0, 4).map(s => s.orig)) : S.seiten[0].orig);
      const text = await Store.dokText(blob);
      const kit = FCC.pdfKit && FCC.pdfKit.S;
      const e = FCC.dokLesen(text, Store.list(true).filter(x => !x.nurKontakt), { heute: heute(), studioTel: kit && kit.tel });
      S.leer = e.leer; S.treffer = e.treffer; S.beleg = e.beleg && !S.kid;
      if (!S.hand.typ && e.typ !== 'sonst') { S.typ = e.typ; S.erkannt = true; }
      if (!S.hand.datum && e.datum) { S.datum = e.datum; S.datumErkannt = true; }
      if (!S.kid && !S.hand.kid && e.kundin) { S.kid = e.kundin; S.kidErkannt = true; }
      S.stamm = e.stamm; S.anders = S.kid && e.treffer.length && !e.treffer.includes(S.kid) ? e.treffer[0] : '';
      neuName(S);
    } catch (x) { S.grund = x.message || String(x); console.warn(x); }
    S.liest = false;
    if (wurzel().querySelector('#dkNeu') && wurzel()._dk === S) { merken(S); zeichnen(S); }
  }
  // Was gerade im Fenster steht, vor dem Neuzeichnen übernehmen
  function merken(S) { const n = wurzel().querySelector('#dkName'); if (n) S.name = S.hand.name ? n.value : S.name; }

  // Welche Verbindungen ergeben sich? Alles sichtbar und abwählbar
  const behAm = S => { const e = eintrag(S.kid); return e ? (e.b || []).filter(b => b.d === S.datum) : []; };
  const tfpZiel = S => S.typ !== 'tfp' ? [] : behAm(S).filter(b => !b.tfp && !(FCC.behSperre && FCC.behSperre(S.kid, b)));
  const fbNeu = S => { const e = eintrag(S.kid); return S.typ === 'fragebogen' && e && (!e.fragebogen || e.fragebogen < S.datum); };

  function zeichnen(S) {
    const e = eintrag(S.kid), q = S.suche.trim().toLowerCase();
    const kl = q ? Store.list(true).filter(x => !x.nurKontakt && kname(x).toLowerCase().includes(q)).slice(0, 6) : S.treffer.map(eintrag).filter(Boolean).slice(0, 4);
    const st = e ? Object.keys(STAMM).filter(k => S.stamm[k] && !stammDa(S, k)) : [];
    const T = tfpZiel(S), nach = e && ART_TYP.includes(S.typ) && !behAm(S).length && S.typ !== 'fragebogen';
    const f = fenster('Dokument ablegen', e ? kname(e) : 'Neu', `<div id="dkNeu">
      <div class="wrap sec">${S.pdf ? `<p class="dk-pdf"><b>PDF</b> ${esc(S.pdf.name || '')}</p>` : `<div class="dk-seiten">${S.seiten.map((s, i) => `<div class="dk-seite"><img alt="Seite ${i + 1}" data-si="${i}"><span class="row"><button type="button" class="btn ghost small" data-dr="${i}">Drehen</button><button type="button" class="btn ghost small" data-zs="${i}">Zuschneiden</button>${S.seiten.length > 1 ? `<button type="button" class="btn ghost small" data-sw="${i}" aria-label="Seite ${i + 1} entfernen">Entfernen</button>` : ''}</span></div>`).join('')}</div>${S.seiten.length > 1 ? `<p class="cmeta">${S.seiten.length} Seiten werden zusammen ein PDF.</p>` : ''}`}
        <p class="dk-lauf" role="status">${S.liest ? 'Der Text wird gelesen. Du kannst schon weitermachen.' : S.grund ? 'Der Text ließ sich nicht lesen. Bitte von Hand ausfüllen.' : S.leer ? 'Kein Text erkannt. Bitte von Hand ausfüllen.' : 'Text gelesen. Bitte kurz prüfen, Handschrift wird nicht immer richtig erkannt.'}</p>
        ${S.beleg ? '<div class="banner"><span><b>Sieht nach einem Beleg für dein Studio aus.</b> Belege gehören nicht in eine Kundenakte.</span><button type="button" class="btn small" id="dkBeleg">Zu den Belegen</button></div>' : ''}
        ${S.anders ? `<div class="banner"><span>Auf dem Papier steht vermutlich <b>${esc(kname(eintrag(S.anders) || {}))}</b>. Ist das die richtige Akte?</span><button type="button" class="btn small" id="dkAnders">Akte wechseln</button></div>` : ''}</div>
      <div class="wrap sec"><h3>Kundin${S.kidErkannt ? ' <span class="cmeta">erkannt</span>' : ''}</h3>
        ${e ? `<div class="row between" style="margin-top:8px"><b>${esc(kname(e))}</b><button type="button" class="btn ghost small" id="dkKw">Andere Kundin</button></div>` : `<input class="search" id="dkQ" type="search" placeholder="Name der Kundin" value="${esc(S.suche)}" autocomplete="off" aria-label="Kundin suchen" style="margin-top:8px"><div class="chips">${kl.map(x => `<button type="button" class="chip add" data-kid="${esc(x.id)}">${esc(kname(x))}</button>`).join('')}</div>`}</div>
      <div class="wrap sec"><h3>Was ist es?${S.erkannt && !S.hand.typ ? ' <span class="cmeta">erkannt</span>' : ''}</h3>${chips('data-ty', FCC.dokTypen.map(t => [t.id, t.l]), k => S.typ === k)}
        <div class="grid2" style="margin-top:12px"><div class="field"><label for="dkDat">Datum auf dem Papier${S.datumErkannt && !S.hand.datum ? ' (erkannt)' : ''}</label><input type="date" id="dkDat" max="${heute()}" value="${esc(S.datum)}"></div><div class="field"><label for="dkName">Name</label><input id="dkName" value="${esc(S.name)}" autocomplete="off"></div></div></div>
      ${e && (fbNeu(S) || T.length || nach || st.length) ? `<div class="wrap sec"><h3>Gleich mit erledigen</h3>
        ${fbNeu(S) ? chips('data-fb', [['1', `Fragebogen vom ${fmt(S.datum)} in der Akte eintragen`]], () => S.fb) : ''}
        ${T.length ? chips('data-tf', [['1', `${T.map(b => b.a).join(', ')} am ${fmt(S.datum)} als TFP kennzeichnen`]], () => S.tfp) : ''}
        ${nach ? `<p class="cmeta" style="margin:10px 0 0">Für den ${fmt(S.datum)} gibt es noch keinen Behandlungsbogen. Nach dem Ablegen öffnen?</p>${chips('data-na', ARTS.map(a => [a, a + '-Bogen']), k => S.art === k)}` : ''}
        ${st.length ? `<p class="cmeta" style="margin:10px 0 0">Fehlt noch in der Akte. Antippen übernimmt es:</p>${chips('data-st', st.map(k => [k, `${STAMM[k]}: ${k === 'geburtsdatum' ? fmt(S.stamm[k]) : S.stamm[k]}`]), k => S.stammAn[k])}` : ''}</div>` : ''}</div>`,
      `<button class="btn ghost" id="dkAb">Abbrechen</button><button class="btn" id="dkOk" ${e ? '' : 'disabled'}>${e ? 'Ablegen' : 'Erst Kundin wählen'}</button>`);
    wurzel()._dk = S; const { $, $$ } = f, neu = fn => { merken(S); fn(); zeichnen(S); };
    $$('[data-si]').forEach(i => { const s = S.seiten[+i.dataset.si]; if (!s.u) s.u = URL.createObjectURL(s.blob); i.src = s.u; });
    const bearb = async (i, fn, schnitt) => { const s = S.seiten[i]; try { const b = await fn(s.blob); if (!b) return; if (s.u) URL.revokeObjectURL(s.u); s.u = ''; s.blob = b; if (schnitt) s.geschnitten = true; neu(() => {}); } catch (x) { toast(x.message, true); } };
    $$('[data-dr]').forEach(b => b.onclick = () => { b.disabled = true; bearb(+b.dataset.dr, x => drehen(x, 90)); });
    $$('[data-zs]').forEach(b => b.onclick = () => bearb(+b.dataset.zs, zuschneiden, true));
    $$('[data-sw]').forEach(b => b.onclick = () => neu(() => S.seiten.splice(+b.dataset.sw, 1)));
    $$('[data-kid]').forEach(b => b.onclick = () => neu(() => { S.kid = b.dataset.kid; S.hand.kid = true; S.kidErkannt = false; S.suche = ''; stammLaden(S); }));
    $$('[data-ty]').forEach(b => b.onclick = () => neu(() => { S.typ = b.dataset.ty; S.hand.typ = true; neuName(S); }));
    $$('[data-na]').forEach(b => b.onclick = () => neu(() => { S.art = S.art === b.dataset.na ? '' : b.dataset.na; }));
    $$('[data-st]').forEach(b => b.onclick = () => neu(() => { S.stammAn[b.dataset.st] = !S.stammAn[b.dataset.st]; }));
    $$('[data-fb]').forEach(b => b.onclick = () => neu(() => { S.fb = !S.fb; })); $$('[data-tf]').forEach(b => b.onclick = () => neu(() => { S.tfp = !S.tfp; }));
    if ($('#dkKw')) $('#dkKw').onclick = () => neu(() => { S.kid = ''; S.hand.kid = true; S.anders = ''; });
    if ($('#dkAnders')) $('#dkAnders').onclick = () => neu(() => { S.kid = S.anders; S.anders = ''; stammLaden(S); });
    if ($('#dkQ')) $('#dkQ').oninput = ev => { S.suche = ev.target.value; const p = ev.target.selectionStart; neu(() => {}); const m = wurzel().querySelector('#dkQ'); m.focus(); try { m.setSelectionRange(p, p); } catch (x) {} };
    $('#dkName').oninput = ev => { S.hand.name = true; S.name = ev.target.value; };
    $('#dkDat').onchange = ev => { if (ev.target.value) neu(() => { S.datum = ev.target.value; S.hand.datum = true; neuName(S); }); };
    if ($('#dkBeleg')) $('#dkBeleg').onclick = () => { zu(); FCC.belegAufnehmen(S.roh); };
    $('#dkAb').onclick = zu; $('#dkOk').onclick = () => ablegen(S, $('#dkOk'));
    if (S.kid && S.akteFuer !== S.kid) stammLaden(S);
  }
  const stammDa = (S, k) => S.akteFuer !== S.kid || !S.akte || !!S.akte[k];
  async function stammLaden(S) {
    const kid = S.kid; S.akteFuer = kid; S.akte = null; const e = eintrag(kid); if (!e) return;
    try { const c = await Store.load(e); if (S.kid !== kid) return; S.akte = c; if (Object.keys(S.stamm).length && wurzel()._dk === S && wurzel().querySelector('#dkNeu') && !sperre) { merken(S); zeichnen(S); } } catch (x) {}
  }

  async function ablegen(S, knopf) {
    const e = eintrag(S.kid); if (!e || sperre) return;
    if (!/^\d{4}-\d\d-\d\d$/.test(S.datum) || S.datum > heute()) { toast('Bitte ein gültiges Datum bis heute eintragen.', true); return; }
    sperre = true; knopf.disabled = true; knopf.textContent = 'Legt ab …';
    const hoch = []; let c = null, sicher = false;
    try {
      if (S.typ === 'tfp' && S.tfp && tfpZiel(S).length && FCC.behRechnungenFrisch) await FCC.behRechnungenFrisch();
      c = await Store.load(e); c.dokumente = c.dokumente || [];
      const name = S.name.trim() || vorschlagName(S);
      const pdf = !!S.pdf || S.seiten.length > 1; const blob = S.pdf ? new Blob([S.pdf], { type: 'application/pdf' }) : pdf ? await zuPdf(S.seiten.map(s => s.blob)) : S.seiten[0].blob;
      const end = pdf ? '.pdf' : '.jpg';
      const d = await Store.dokHoch(c, blob, datei(name, end)); hoch.push(d.fileId);
      const neu = { fileId: d.fileId, link: d.link, name: datei(name, end), datum: S.datum, hoch: heute(), typ: S.typ, mime: blob.type };
      // Nur wenn etwas weggeschnitten wurde: das ganze Papier zusätzlich aufheben
      if (S.seiten.some(s => s.geschnitten)) { const ob = S.seiten.length > 1 ? await zuPdf(S.seiten.map(s => s.orig)) : S.seiten[0].orig; const o = await Store.dokHoch(c, ob, datei('Original ' + name, end)); hoch.push(o.fileId); neu.orig = { fileId: o.fileId, link: o.link }; }
      c.dokumente.unshift(neu);
      if (fbNeu(S) && S.fb && (!c.fragebogen || c.fragebogen < S.datum)) c.fragebogen = S.datum;
      Object.keys(STAMM).forEach(k => { if (S.stammAn[k] && S.stamm[k] && !c[k]) c[k] = S.stamm[k]; });
      if (S.typ === 'tfp' && S.tfp) (c.behandlungen || []).filter(b => b.datum === S.datum && !b.tfp && !(FCC.behSperre && FCC.behSperre(c.id, { id: b.id, d: b.datum }))).forEach(b => { const alt = { datum: b.datum, tfp: false }; b.tfp = true; if (FCC.behVermerk) FCC.behVermerk(b, alt); });
      await Store.save(c); sicher = true;
    } catch (x) {
      if (!sicher) for (const id of hoch) { try { await Store.trash(id); } catch (y) {} }
      sperre = false; knopf.disabled = false; knopf.textContent = 'Ablegen'; toast('Nicht abgelegt: ' + (x.message || x), true); return;
    }
    sperre = false; zu(); toast('Dokument bei ' + kname(e) + ' abgelegt');
    const art = S.art && !behAm(S).length ? S.art : '';
    await FCC.openCustomer(c.id);
    if (art && FCC.bogenNachtragen) FCC.bogenNachtragen(c.id, art, { datum: S.datum, tfp: S.typ === 'tfp' });
  }

  // ---------- Liste in der Akte ----------
  FCC.dokumentListe = (c, el, u) => {
    if (!el) return;
    const l = (c.dokumente || []).filter(d => !d.formular).sort((a, b) => String(b.datum).localeCompare(String(a.datum)));
    el.innerHTML = l.length ? `<ul class="docs">${l.map(d => `<li><span>${esc(ohneEnd(d.name))}<br><span class="cmeta">${esc([d.typ && d.typ !== 'sonst' && !norm(d.name).includes(norm(FCC.dokTypName(d.typ))) ? FCC.dokTypName(d.typ) : '', fmt(d.datum), bildDok(d) ? 'Foto' : /pdf/i.test(d.mime || d.name) ? 'PDF' : ''].filter(Boolean).join(' · '))}</span></span><span class="row" style="gap:6px;flex-wrap:nowrap"><button class="btn ghost small" data-dkv="${esc(d.fileId)}">Ansehen</button><button class="btn ghost small" data-dke="${esc(d.fileId)}">Ändern</button></span></li>`).join('')}</ul>` : ((c.formulare || []).length ? '' : '<p class="cmeta">Hier landen unterschriebene Formulare und ältere Papiere. Fotografieren genügt, die Kartei liest Art und Datum.</p>');
    const von = id => c.dokumente.find(d => d.fileId === id);
    el.querySelectorAll('[data-dkv]').forEach(b => b.onclick = () => ansehen(von(b.dataset.dkv), b));
    el.querySelectorAll('[data-dke]').forEach(b => b.onclick = () => aendern(c, von(b.dataset.dke), u));
  };
  const norm = s => String(s || '').toLowerCase();
  const sicherLink = l => /^https:\/\/(drive|docs)\.google\.com\//.test(l || '') ? l : '';
  async function ansehen(d, btn) {
    if (!d) return;
    if (!bildDok(d)) { if (sicherLink(d.link)) window.open(d.link, '_blank', 'noopener'); else toast('Im Beispielmodus gibt es keine Drive-Ansicht.'); return; }
    const alt = btn.textContent; btn.disabled = true; btn.textContent = 'Lädt …';
    try { const u = URL.createObjectURL(await Store.dokDatei(d.fileId)); FCC.showPhoto(u, []); } catch (e) { toast('Das Dokument konnte nicht geladen werden: ' + e.message, true); }
    btn.disabled = false; btn.textContent = alt;
  }

  function aendern(c, d, u) {
    if (!d || d.formular) return;
    const S = { name: ohneEnd(d.name), typ: d.typ || 'sonst', datum: d.datum || heute(), blob: null, ur: null, geschnitten: false, loesch: false, wohin: '', q: '' };
    const bild = bildDok(d);
    const zeichne = () => {
      const e = S.wohin && eintrag(S.wohin); const tr = S.q.trim() ? Store.list(true).filter(x => !x.nurKontakt && x.id !== c.id && kname(x).toLowerCase().includes(S.q.trim().toLowerCase())).slice(0, 5) : [];
      const f = fenster('Dokument ändern', kname(c), `<div class="wrap sec">
        ${bild ? `<div class="dk-seiten"><div class="dk-seite gross">${S.blob ? '<img alt="Dokument" id="dkB">' : '<p class="cmeta">Bild wird geladen …</p>'}<span class="row"><button type="button" class="btn ghost small" id="dkDr" ${S.blob ? '' : 'disabled'}>Drehen</button><button type="button" class="btn ghost small" id="dkZs" ${S.blob ? '' : 'disabled'}>Zuschneiden</button></span></div></div>${d.orig && sicherLink(d.orig.link) ? `<p class="cmeta"><a href="${esc(d.orig.link)}" target="_blank" rel="noopener">Ganzes Original in Drive ansehen</a></p>` : ''}` : ''}
        <div class="field" style="margin-top:10px"><label for="dkName">Name</label><input id="dkName" value="${esc(S.name)}" autocomplete="off"></div>
        <div class="field" style="margin-top:10px"><label for="dkDat">Datum auf dem Papier</label><input type="date" id="dkDat" max="${heute()}" value="${esc(S.datum)}"></div>
        <div style="margin-top:12px"><span class="flabel">Art</span>${chips('data-ty', FCC.dokTypen.map(t => [t.id, t.l]), k => S.typ === k)}</div></div>
        <div class="wrap sec"><h3>Falsche Akte?</h3>${e ? `<div class="banner"><span>Kommt beim Speichern zu <b>${esc(kname(e))}</b>.</span><button type="button" class="btn ghost small" id="dkDoch">Doch nicht</button></div>` : `<input class="search" id="dkQ" type="search" placeholder="Richtige Kundin suchen" value="${esc(S.q)}" autocomplete="off" style="margin-top:8px" aria-label="Richtige Kundin suchen"><div class="chips">${tr.map(x => `<button type="button" class="chip add" data-wo="${esc(x.id)}">${esc(kname(x))}</button>`).join('')}</div>`}
        <div class="row" style="margin-top:14px"><button type="button" class="btn ghost small dk-weg" id="dkWeg">${S.loesch ? 'Wirklich löschen?' : 'Löschen'}</button><span class="cmeta">Liegt danach noch 30 Tage im Papierkorb von Google Drive.</span></div></div>`,
        '<button class="btn ghost" id="dkAb">Abbrechen</button><button class="btn" id="dkOk">Speichern</button>');
      const { $, $$ } = f; const neu = fn => { fn(); zeichne(); };
      if ($('#dkB')) { if (S.u) URL.revokeObjectURL(S.u); S.u = URL.createObjectURL(S.blob); $('#dkB').src = S.u; }
      const bearb = async (fn, schnitt) => { try { const b = await fn(S.blob); if (b) neu(() => { S.blob = b; S.anders = true; if (schnitt) S.geschnitten = true; }); } catch (x) { toast(x.message, true); } };
      if ($('#dkDr')) { $('#dkDr').onclick = () => { $('#dkDr').disabled = true; bearb(b => drehen(b, 90)); }; $('#dkZs').onclick = () => bearb(zuschneiden, true); }
      $('#dkName').oninput = ev => { S.name = ev.target.value; }; $('#dkDat').onchange = ev => { S.datum = ev.target.value; };
      $$('[data-ty]').forEach(b => b.onclick = () => neu(() => { S.typ = b.dataset.ty; })); $$('[data-wo]').forEach(b => b.onclick = () => neu(() => { S.wohin = b.dataset.wo; S.q = ''; }));
      if ($('#dkDoch')) $('#dkDoch').onclick = () => neu(() => { S.wohin = ''; });
      if ($('#dkQ')) $('#dkQ').oninput = ev => { S.q = ev.target.value; const p = ev.target.selectionStart; zeichne(); const m = wurzel().querySelector('#dkQ'); m.focus(); try { m.setSelectionRange(p, p); } catch (x) {} };
      $('#dkWeg').onclick = () => { if (!S.loesch) { neu(() => { S.loesch = true; }); return; } tun($('#dkWeg'), 'Löscht …', loeschen); };
      $('#dkAb').onclick = zu; $('#dkOk').onclick = () => tun($('#dkOk'), 'Speichert …', speichern);
    };
    async function tun(b, txt, fn) {
      if (sperre) return; sperre = true; const alt = b.textContent; b.disabled = true; b.textContent = txt;
      try { const m = await fn(); sperre = false; zu(); toast(m); if (u && u.rerender) u.rerender(); }
      catch (x) { sperre = false; b.disabled = false; b.textContent = alt; toast('Nicht gespeichert: ' + (x.message || x), true); }
    }
    const vermerk = (k, was) => { (k.dokuVerlauf = k.dokuVerlauf || []).push({ am: new Date().toISOString(), was }); };
    async function loeschen() {
      const i = c.dokumente.indexOf(d); if (i < 0) throw new Error('Das Dokument ist nicht mehr da.');
      c.dokumente.splice(i, 1); const v = (c.dokuVerlauf || []).slice(); vermerk(c, 'gelöscht: ' + d.name);
      try { await Store.save(c); } catch (x) { c.dokumente.splice(i, 0, d); c.dokuVerlauf = v; throw x; }
      for (const id of [d.fileId, d.orig && d.orig.fileId].filter(Boolean)) { try { await Store.trash(id); } catch (x) { console.warn(x); } }
      return 'Dokument gelöscht. Es liegt noch 30 Tage im Papierkorb von Google Drive.';
    }
    async function speichern() {
      if (!S.name.trim()) throw new Error('Der Name fehlt.');
      if (!/^\d{4}-\d\d-\d\d$/.test(S.datum) || S.datum > heute()) throw new Error('Bitte ein gültiges Datum bis heute eintragen.');
      const vorher = JSON.parse(JSON.stringify(c.dokumente)); const neu = { ...d, datum: S.datum, typ: S.typ }; const muell = []; let frisch = '';
      const end = S.anders ? '.jpg' : endung(d); neu.name = datei(S.name, end);
      const ziel = S.wohin ? await Store.load(eintrag(S.wohin)) : c; ziel.dokumente = ziel.dokumente || [];
      const i = c.dokumente.indexOf(d); if (i < 0) throw new Error('Das Dokument ist nicht mehr da.');
      try {
        if (S.anders) {
          const h = await Store.dokHoch(ziel, S.blob, neu.name); frisch = h.fileId; neu.fileId = h.fileId; neu.link = h.link; neu.mime = 'image/jpeg';
          if (S.geschnitten && !d.orig) neu.orig = { fileId: d.fileId, link: d.link }; else muell.push(d.fileId);
        } else if (neu.name !== d.name) await Store.dokName(d.fileId, neu.name);
        if (S.wohin) {
          vermerk(ziel, `aus einer anderen Akte übernommen: ${neu.name}`); ziel.dokumente.unshift(neu); await Store.save(ziel);
          c.dokumente.splice(i, 1); vermerk(c, `in eine andere Akte gelegt: ${d.name}`);
          try { await Store.save(c); } catch (x) { throw new Error('Das Dokument steht jetzt in beiden Akten, bitte hier noch einmal löschen. ' + x.message); }
          for (const id of [S.anders ? '' : d.fileId, neu.orig && neu.orig.fileId].filter(Boolean)) { try { await Store.dokZiehen(id, ziel); } catch (x) { console.warn(x); } }
        } else { c.dokumente[i] = neu; await Store.save(c); }
      } catch (x) {
        if (!S.wohin) { c.dokumente = vorher; d = c.dokumente[i]; if (frisch) { try { await Store.trash(frisch); } catch (y) {} } }
        throw x;
      }
      for (const id of muell) { try { await Store.trash(id); } catch (x) {} }
      return S.wohin ? 'Dokument liegt jetzt bei ' + kname(ziel) : 'Dokument gespeichert';
    }
    zeichne();
    if (bild) Store.dokDatei(d.fileId).then(b => { S.blob = b; if (wurzel().querySelector('#dkOk')) zeichne(); }).catch(() => { const p = wurzel().querySelector('.dk-seite .cmeta'); if (p) p.textContent = 'Das Bild konnte nicht geladen werden. Umbenennen geht trotzdem.'; });
  }
  // TFP-Vertrag auf Papier liegt für diesen Tag bei den Dokumenten (Hinweis im Behandlungsbogen)
  FCC.tfpPapier = (c, datum) => (c.dokumente || []).find(d => d.typ === 'tfp' && d.datum === datum) || null;
  FCC._dokTest = { zuPdf, drehen, schneiden };

  const css = document.createElement('style');
  css.textContent = `.dk-seiten{display:flex;flex-wrap:wrap;gap:12px}.dk-seite{flex:1 1 200px;max-width:320px;display:flex;flex-direction:column;gap:8px}.dk-seite.gross{max-width:460px}.dk-seite img{width:100%;max-height:340px;object-fit:contain;background:var(--bg);border:1px solid var(--line);border-radius:10px}.dk-seite .row{gap:6px}
    .dk-pdf{margin:0;padding:12px 14px;border:1px solid var(--line);border-radius:10px;overflow-wrap:anywhere}.dk-lauf{margin:12px 0 0;font-size:14px;color:var(--rose-ink)}.dk-weg{color:var(--bad)}
    .dk-crop{position:fixed;inset:0;z-index:400;background:#1b1512;color:#fff;display:flex;flex-direction:column;gap:10px;padding:14px 14px calc(16px + env(safe-area-inset-bottom,0px))}.dk-crop p{margin:0;text-align:center;font-size:14px}
    .dk-cb{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}.dk-ci{position:relative;touch-action:none;user-select:none;-webkit-user-select:none}.dk-ci img{display:block;max-width:calc(100vw - 28px);max-height:calc(100vh - 150px);pointer-events:none}
    .dk-r{position:absolute;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.5);cursor:move;touch-action:none}.dk-ci{overflow:hidden}.dk-r i{position:absolute;width:44px;height:44px}.dk-r i::after{content:"";position:absolute;inset:11px;border-radius:50%;background:#fff;border:3px solid #a9725e}
    .dk-r i[data-e=lo]{left:-12px;top:-12px}.dk-r i[data-e=ro]{right:-12px;top:-12px}.dk-r i[data-e=lu]{left:-12px;bottom:-12px}.dk-r i[data-e=ru]{right:-12px;bottom:-12px}`;
  document.head.append(css);
})();
