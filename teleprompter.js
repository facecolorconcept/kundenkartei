// Teleprompter im Register „Marketing“: Text schreiben, Kamera an, der Text läuft beim Sprechen durchs Bild.
// Texte liegen in Drive im Ordner „Administration“ (teleprompter.json), damit sie auf Notebook, iPad und iPhone da sind.
// Das Video bleibt auf dem Gerät: Es wird nirgendwo hochgeladen, Kati sichert es selbst in ihre Fotos.
(function () {
  'use strict';
  const FCC = window.FCC = window.FCC || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = n => String(n).padStart(2, '0');
  const heute = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const fmt = d => d ? String(d).slice(0, 10).split('-').reverse().join('.') : '–';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const toast = (m, l) => FCC.toast && FCC.toast(m, l);
  const grenze = (n, a, b) => Math.min(b, Math.max(a, n));
  const uhr = s => `${Math.floor(s / 60)}:${p2(Math.floor(s % 60))}`;
  const DATEI = 'teleprompter.json';

  // ---------- Texte (Drive) ----------
  let D = null;
  const normal = o => { o = o && typeof o === 'object' ? o : {}; if (!Array.isArray(o.texte)) o.texte = []; return o; };
  FCC.prompterLaden = async () => { if (!D) D = normal(await Store.adminLesen(DATEI, null)); return D; };
  async function aendern(fn) {
    const f = await Store.adminLesen(DATEI, null);
    const neu = normal(f || (D && JSON.parse(JSON.stringify(D))));
    fn(neu);
    await Store.adminSchreiben(DATEI, neu);
    D = neu;
  }
  // Für die Wochenrunde: In den letzten sieben Tagen noch kein Reel gefilmt?
  FCC.prompterOffen = () => {
    if (!D) return false;
    const d = new Date(); d.setDate(d.getDate() - 6);
    const ab = `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
    return !D.texte.some(t => (t.gefilmt || '') >= ab);
  };
  FCC.prompterZahl = () => D ? D.texte.filter(t => !t.gefilmt).length : 0;

  // ---------- Einstellungen (nur auf diesem Gerät) ----------
  const E = { tempo: 130, groesse: 30, kamera: 'user', vorlauf: 5, stopp: true, spiegel: false, modus: 'kamera', hoeren: true, art: 'lauf' };
  try { const g = JSON.parse(localStorage.getItem('fcc_tp') || '{}'); Object.keys(E).forEach(k => { if (typeof g[k] === typeof E[k]) E[k] = g[k]; }); } catch (e) {}
  E.tempo = grenze(E.tempo, 60, 200); E.groesse = grenze(E.groesse, 20, 80);
  const merken = () => { try { localStorage.setItem('fcc_tp', JSON.stringify(E)); } catch (e) {} };
  // Text zerlegen: Wörter, *betonte Wörter* und Regie wie (Pause) oder (Lächeln). Regie wird gezeigt, aber nicht mitgelesen.
  const REGIE = /\(\s*((?:kurze |lange )?(?:pause|lächeln|luft holen|luftholen|langsam|leise|lauter|zeigen|in die kamera|blick)[^()\n]{0,20})\)/gi;
  const KURZ = /^[„"(]*(z|b|d|h|u|a|s|bzw|ca|dr|nr|st|usw|etc|inkl|min|max|evtl|ggf|tel)\.$/i;
  let zerlegtText = null, zerlegtErg = [];
  function zerlegen(text) {
    text = String(text || '').trim(); if (text === zerlegtText) return zerlegtErg;
    const out = []; let satz = 0;
    text.split('\n').forEach((z, absatz) => {
      z = z.replace(REGIE, (m, x) => ' \u0002' + x.trim().replace(/\s+/g, '\u00a0') + ' ').replace(/\*([^*\n]+)\*/g, (m, x) => x.split(' ').map(w => w && w[0] !== '\u0002' ? '\u0001' + w : w).join(' '));
      const teile = z.match(/[^ \t]+/g) || [];
      teile.forEach((w, i) => {
        const regie = w[0] === '\u0002', betont = w.includes('\u0001'); w = w.replace(/[\u0001\u0002]/g, '');
        const wort = !regie && /[\p{L}\p{N}]/u.test(w);
        const letzt = i === teile.length - 1, ende = !regie && /[.!?…:]["“”)]*$/.test(w) && !KURZ.test(w) && !(/^\d+\.$/.test(w) && !letzt);
        out.push({ w, regie, betont, wort, absatz, satz, sek: regie ? (/pause|luft/i.test(w) ? 1.5 : .8) : 0, e: (wort ? 1 : 0) + (letzt && !regie ? 1.2 : ende ? .6 : 0) });
        if (ende || letzt) satz++;
      });
    });
    zerlegtText = text; zerlegtErg = out; return out;
  }
  const worte = t => zerlegen(t).filter(x => x.wort).length;
  const dauer = (t, tempo) => Math.max(3, worte(t) / (tempo || E.tempo) * 60 + zerlegen(t).reduce((a, x) => a + x.sek, 0));
  const dauerText = t => { const s = Math.round(dauer(t) / 5) * 5; return !worte(t) ? 'noch kein Text' : s < 60 ? `etwa ${s} Sekunden` : `etwa ${uhr(s)} Minuten`; };

  const BEISPIEL = 'Hallo, ich bin Kati. (Lächeln)\n\nMir gehört das Studio Facecolorconcept in Lobbach.\n\nIch bin staatlich anerkannte Kosmetikerin und kümmere mich um deine Brauen und Wimpern.\n\nBevor ich anfange, schaue ich mir dein Gesicht in Ruhe an. Dann zeichne ich deine Brauen vor, und du schaust in den Spiegel.\n\nErst wenn es *dir* gefällt, geht es los.\n\n(Pause)\n\nDu hast Fragen? Schreib mir einfach eine Nachricht.';

  // ---------- Übersicht der Texte ----------
  const st = { f: 'offen', q: '' };
  let wo = null;
  const liste = async el => {
    wo = el;
    el.innerHTML = '<div class="panel empty">Texte werden geladen …</div>';
    try { await FCC.prompterLaden(); } catch (e) { el.innerHTML = `<div class="panel empty">Texte konnten nicht geladen werden: ${esc(e.message)}</div>`; return; }
    zeichnen();
  };
  FCC.prompterModul = { render: liste };
  function zeichnen() {
    const el = wo; if (!el || !el.isConnected || !D) return;
    const F = { offen: t => !t.gefilmt, gefilmt: t => !!t.gefilmt, alle: () => true };
    if (st.f === 'offen' && !D.texte.some(F.offen) && D.texte.length) st.f = 'alle';
    const w = st.q.toLowerCase().trim();
    const l = D.texte.filter(F[st.f]).filter(t => !w || (t.titel + ' ' + t.text).toLowerCase().includes(w)).sort((a, b) => String(b.stand).localeCompare(String(a.stand)));
    el.innerHTML = `
      <div class="hello row between"><div><span class="label">Marketing</span><div class="row" style="gap:8px"><h1>Teleprompter</h1><button class="qhelp" id="tpHilfe" aria-label="Hilfe zum Teleprompter" title="Hilfe">?</button></div>
        <p>Text schreiben, starten, ablesen. Du siehst dich im Bild und der Text läuft langsam mit.</p></div><button class="btn" id="tpNeu">+ Neuer Text</button></div>
      ${D.texte.length ? `<div class="panel card">
        <div class="chips" style="margin:0">${[['offen', 'Noch filmen'], ['gefilmt', 'Gefilmt'], ['alle', 'Alle']].map(([k, t]) => `<button type="button" class="chip ${st.f === k ? 'on' : ''}" data-tf="${k}">${t} (${D.texte.filter(F[k]).length})</button>`).join('')}</div>
        ${D.texte.length > 5 ? `<input class="search" id="tpSuche" type="search" placeholder="Text suchen" aria-label="Text suchen" value="${esc(st.q)}" style="margin-top:12px">` : ''}
        ${l.length ? `<ul class="todo">${l.map(t => `<li><button class="who" data-tt="${esc(t.id)}"><b>${esc(t.titel)}</b><span class="cmeta">${esc(dauerText(t.text))} · ${t.gefilmt ? 'gefilmt am ' + fmt(t.gefilmt) : 'geändert am ' + fmt(t.stand)}</span></button><button class="btn small" data-tl="${esc(t.id)}">Starten</button></li>`).join('')}</ul>` : '<p class="empty">Kein Text in dieser Auswahl.</p>'}
      </div>` : `<div class="panel card tp-leer"><h2>Dein erster Text</h2><p class="cmeta">Schreib auf, was du sagen willst, so wie du auch mit einer Kundin sprichst. Oder probier es erst mit dem Beispiel aus.</p><button class="btn ghost" id="tpBsp">Beispiel ausprobieren</button></div>`}`;
    const $ = q => el.querySelector(q);
    $('#tpNeu').onclick = () => bearbeiten();
    $('#tpHilfe').onclick = () => FCC.hilfe && FCC.hilfe('prompter');
    if ($('#tpBsp')) $('#tpBsp').onclick = () => bearbeiten({ titel: 'Wer ist Kati?', text: BEISPIEL });
    if ($('#tpSuche')) $('#tpSuche').oninput = e => { st.q = e.target.value; const pos = e.target.selectionStart; zeichnen(); const i = wo.querySelector('#tpSuche'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } };
    el.querySelectorAll('[data-tf]').forEach(b => b.onclick = () => { st.f = b.dataset.tf; zeichnen(); });
    el.querySelectorAll('[data-tt]').forEach(b => b.onclick = () => bearbeiten(D.texte.find(t => t.id === b.dataset.tt)));
    el.querySelectorAll('[data-tl]').forEach(b => b.onclick = () => { const t = D.texte.find(x => x.id === b.dataset.tl); if (t) buehne(t); });
  }

  // ---------- Klingt es gesprochen? Prüft auf dem Gerät, ohne KI und ohne Internet ----------
  const PAPIER = { zudem: 'außerdem', jedoch: 'aber', sowie: 'und', mittels: 'mit', bezüglich: 'zu', aufgrund: 'wegen', lediglich: 'nur', ebenfalls: 'auch', diverse: 'verschiedene', derzeit: 'gerade', hierbei: 'dabei', somit: 'also', anschließend: 'danach', durchgeführt: 'gemacht', durchführen: 'machen', erfolgt: 'passiert', beziehungsweise: 'oder', 'bzw.': 'oder', selbstverständlich: 'klar', 'ca.': 'etwa', 'inkl.': 'mit', 'evtl.': 'vielleicht', 'ggf.': 'vielleicht' };
  function sprechCheck(text) {
    const tk = zerlegen(text), out = [], saetze = {};
    tk.forEach(x => { if (x.wort) (saetze[x.satz] = saetze[x.satz] || []).push(x.w); });
    Object.values(saetze).filter(l => l.length > 13).sort((a, b) => b.length - a.length).slice(0, 2).forEach(l => out.push({ s: l.slice(0, 4).join(' '), t: `Langer Satz mit ${l.length} Wörtern: „${l.slice(0, 4).join(' ')} …“. Mach zwei daraus.` }));
    const da = {}; tk.forEach(x => { const k = x.w.toLowerCase().replace(/^[„"(]+|[,;:!?"“)]+$/g, ''), k2 = PAPIER[k] ? k : k.replace(/\.$/, ''); if (Object.prototype.hasOwnProperty.call(PAPIER, k2) && !da[k2]) { da[k2] = 1; out.push({ s: x.w, t: `„${x.w.replace(/[,;:!?]+$/, '')}“ klingt nach Papier. Sag lieber „${PAPIER[k2]}“.` }); } });
    if (/\bz\.\s?B\./.test(text)) out.push({ s: 'z.', t: 'Schreib „zum Beispiel“ aus, dann stolperst du nicht.' });
    const n = worte(text);
    if (n >= 30 && !/(^|[^\p{L}])(ich|du|dir|dich|dein\p{L}*)(?![\p{L}])/iu.test(text)) out.push({ s: '', t: 'Sprich jemanden an. Mit „ich“ und „du“ klingt es wie ein Gespräch.' });
    if (n >= 45 && !/\n\s*\n/.test(text.trim()) && !/\((kurze |lange )?pause/i.test(text)) out.push({ s: '', t: 'Setz Leerzeilen zwischen die Gedanken, damit du Luft holen kannst.' });
    return out.slice(0, 3);
  }

  // ---------- Mein Tempo messen: einmal laut lesen, die Kartei rechnet ----------
  function tempoMessen(text, fertig) {
    if (offen) return;
    const eigen = worte(text) >= 25, tk = zerlegen(eigen ? text : BEISPIEL).slice(); const l = []; let n = 0;
    for (const x of tk) { if (n >= 45 && l.length && l[l.length - 1].satz !== x.satz) break; if (!x.regie) { l.push(x); if (x.wort) n++; } }
    const el = document.createElement('div'); el.className = 'tp tp-mess'; el.tabIndex = -1; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Mein Tempo messen');
    el.innerHTML = '<div class="tp-mi"><b>Mein Tempo messen</b><p></p><div class="tp-lese"></div><div class="row" style="justify-content:center"></div></div>';
    let absatz = -1, z = null; const lese = el.querySelector('.tp-lese'); l.forEach(x => { if (x.absatz !== absatz) { absatz = x.absatz; z = document.createElement('p'); lese.append(z); } z.append(x.w + ' '); });
    const p = el.querySelector('p'), r = el.querySelector('.row'); let t0 = 0, neu = 0;
    const zu = () => { el.remove(); offen = null; };
    const start = () => { t0 = 0; lese.hidden = false; p.textContent = 'Tippe auf „Los“ und lies den Text laut vor. Sprich dabei wie mit einer Kundin, nicht wie eine Nachrichtensprecherin.'; r.innerHTML = '<button class="btn ghost tp-hell" data-m="zu">Abbrechen</button><button class="btn" data-m="los">Los</button>'; };
    el.onclick = e => {
      const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m;
      if (m === 'zu') zu();
      else if (m === 'los') { t0 = performance.now(); p.textContent = 'Lies jetzt laut. Beim letzten Wort tippst du auf „Fertig gelesen“.'; r.innerHTML = '<button class="btn" data-m="ende">Fertig gelesen</button>'; }
      else if (m === 'ende') {
        const wpm = n / ((performance.now() - t0) / 60000); lese.hidden = true;
        if (wpm < 60 || wpm > 230) { p.textContent = 'Das passt nicht zum Text. Vielleicht hast du zu früh oder zu spät getippt.'; r.innerHTML = '<button class="btn ghost tp-hell" data-m="zu">Abbrechen</button><button class="btn" data-m="neu">Noch einmal</button>'; return; }
        neu = grenze(Math.round(wpm / 5) * 5, 60, 200);
        p.textContent = `Du sprichst etwa ${neu} Wörter in der Minute. ${neu > 160 ? 'Das ist recht flott. Vor der Kamera darf es ruhiger sein.' : neu < 100 ? 'Das ist sehr ruhig. Für ein Reel darf es etwas lebendiger sein.' : 'Das ist ein natürliches Tempo.'}`;
        r.innerHTML = '<button class="btn ghost tp-hell" data-m="neu">Noch einmal</button><button class="btn" data-m="nimm">Übernehmen</button>';
      } else if (m === 'neu') start();
      else if (m === 'nimm') { E.tempo = neu; merken(); zu(); fertig && fertig(); toast('Tempo übernommen'); }
    };
    offen = { taste(k) { if (k === 'Escape') { zu(); return true; } return false; } };
    document.body.append(el); el.focus({ preventScroll: true }); start();
  }

  // ---------- Text schreiben ----------
  let blattZu = null; // schließt das offene Blatt (sichert vorher)
  function bearbeiten(vorlage) {
    const t = Object.assign({ id: uid(), titel: '', text: '', stand: heute(), gefilmt: '' }, vorlage || {});
    let gesichert = vorlage && vorlage.id ? JSON.stringify([t.titel, t.text, t.gefilmt]) : JSON.stringify(['', '', '']);
    const rt = document.getElementById('sheetRoot');
    rt.innerHTML = `<div class="sheet-bg" id="tpBg"><div class="sheet" role="dialog" aria-modal="true" aria-label="Text für den Teleprompter">
      <div class="sheet-head"><div class="wrap"><div><span class="label">Teleprompter</span><h2>${vorlage && vorlage.id ? 'Text ändern' : 'Neuer Text'}</h2></div><button class="btn ghost small" id="tpZu">Schließen</button></div></div>
      <div class="wrap sec">
        <div class="field"><label for="tpT">Worum geht es?</label><input id="tpT" value="${esc(t.titel)}" placeholder="z. B. Pflege nach dem Waxing" autocomplete="off"></div>
        <div class="field" style="margin-top:12px"><label for="tpX">Dein Text zum Ablesen</label><textarea id="tpX" rows="12" placeholder="Schreib so, wie du sprichst. Kurze Sätze, dazwischen eine Leerzeile.">${esc(t.text)}</textarea></div>
        <div class="chips tp-einf"><button type="button" class="chip" data-ei="(Pause)">+ Pause</button><button type="button" class="chip" data-ei="(Lächeln)">+ Lächeln</button><button type="button" class="chip" data-ei="*">+ Betonen</button></div>
        <div class="row between" style="margin-top:12px;gap:8px"><span class="cmeta" id="tpD" aria-live="polite"></span><button type="button" class="btn ghost small" id="tpMess">Mein Tempo messen</button></div>
        <div id="tpC"></div>
        <span class="flabel" style="margin-top:16px">Was soll zu sehen sein?</span>
        <div class="chips"><button type="button" class="chip" data-mo="kamera">Kamera und Text</button><button type="button" class="chip" data-mo="text">Nur der Text</button></div>
        <p class="cmeta" id="tpM" style="margin:8px 0 0"></p>
        ${vorlage && vorlage.id ? `<span class="flabel" style="margin-top:16px">Stand</span><div class="chips"><button type="button" class="chip" data-ge="0">Noch filmen</button><button type="button" class="chip" data-ge="1">Gefilmt</button></div>
        <div class="aktefuss"><button class="btn ghost small" id="tpWeg">Text löschen</button></div>` : ''}
      </div>
      <div class="sheet-foot"><div class="wrap"><button class="btn ghost" id="tpSp">Speichern</button><button class="btn" id="tpLos">Starten</button></div></div></div></div>`;
    document.body.style.overflow = 'hidden';
    const $ = q => rt.querySelector(q);
    const lesen = () => { t.titel = $('#tpT').value.trim(); t.text = $('#tpX').value; };
    const zeig = () => {
      lesen(); $('#tpD').textContent = worte(t.text) ? `${worte(t.text)} Wörter, ${dauerText(t.text)}` : 'Für ein kurzes Reel reichen 50 bis 100 Wörter.';
      rt.querySelectorAll('[data-mo]').forEach(b => { b.classList.toggle('on', b.dataset.mo === E.modus); b.setAttribute('aria-pressed', b.dataset.mo === E.modus); });
      rt.querySelectorAll('[data-ge]').forEach(b => { const an = !!t.gefilmt === (b.dataset.ge === '1'); b.classList.toggle('on', an); b.setAttribute('aria-pressed', an); });
      $('#tpM').textContent = E.modus === 'kamera' ? 'Du siehst dich, der Text läuft oben durchs Bild. Im fertigen Video ist der Text nicht zu sehen.' : 'Für ein zweites Gerät: Das iPad zeigt den Text, das iPhone filmt mit seiner normalen Kamera.';
    };
    const checken = () => {
      const c = $('#tpC'); if (!c) return; lesen(); if (worte(t.text) < 8) { c.innerHTML = ''; return; }
      const h = sprechCheck(t.text);
      c.innerHTML = `<div class="tp-check ${h.length ? '' : 'gut'}"><b>${h.length ? 'Damit es gesprochen klingt' : 'Klingt gesprochen'}</b>${h.length ? h.map((x, i) => x.s ? `<button type="button" data-ck="${i}">${esc(x.t)}</button>` : `<span>${esc(x.t)}</span>`).join('') : '<span>Kurze Sätze, keine Papierwörter. Lies ihn trotzdem einmal laut.</span>'}</div>`;
      c.querySelectorAll('[data-ck]').forEach(b => b.onclick = () => { const x = $('#tpX'), i = x.value.indexOf(h[+b.dataset.ck].s); x.focus(); if (i >= 0) x.setSelectionRange(i, i + h[+b.dataset.ck].s.length); });
    };
    let warte = 0;
    const einfuegen = m => {
      const x = $('#tpX'), a = x.selectionStart, b = x.selectionEnd, v = x.value; let neu, pos;
      if (m === '*') { let i = a, j = b; if (i === j) { while (i > 0 && /\S/.test(v[i - 1])) i--; while (j < v.length && /[\p{L}\p{N}]/u.test(v[j])) j++; } const wahl = v.slice(i, j).trim(); if (!wahl || wahl.includes('*') || wahl.includes('\n')) { toast('Markiere erst das Wort, das du betonen willst.'); x.focus(); return; } neu = v.slice(0, i) + '*' + wahl + '*' + (/\s$/.test(v.slice(i, j)) ? ' ' : '') + v.slice(j); pos = i + wahl.length + 2; }
      else { const vor = a && !/\s/.test(v[a - 1]) ? ' ' : '', nach = b < v.length && !/\s/.test(v[b]) ? ' ' : ''; neu = v.slice(0, a) + vor + m + nach + v.slice(b); pos = a + vor.length + m.length; }
      x.value = neu; x.focus(); x.setSelectionRange(pos, pos); zeig(); checken();
    };
    const weg = () => { blattZu = null; clearTimeout(warte); if ($('#tpBg')) rt.innerHTML = ''; document.body.style.overflow = ''; };
    // Sichert nur, wenn sich etwas geändert hat. false = ging nicht, Blatt bleibt offen.
    let laeuft = null;
    const sichern = () => laeuft || (laeuft = (async () => {
      try {
        lesen(); const nun = JSON.stringify([t.titel, t.text, t.gefilmt]);
        if (nun === gesichert || (!t.titel && !t.text.trim())) return true;
        if (!t.titel) t.titel = (zerlegen(t.text).filter(x => x.satz === 0 && !x.regie).map(x => x.w).join(' ') || 'Ohne Titel').slice(0, 50);
        const kopie = { id: t.id, titel: t.titel, text: t.text, stand: heute(), gefilmt: t.gefilmt || '' };
        await aendern(d => { const i = d.texte.findIndex(x => x.id === t.id); if (i >= 0) d.texte[i] = kopie; else d.texte.push(kopie); });
        if ($('#tpT') && !$('#tpT').value.trim()) $('#tpT').value = t.titel;
        gesichert = JSON.stringify([kopie.titel, kopie.text, kopie.gefilmt]); zeichnen(); return true;
      } catch (e) { toast('Speichern ging nicht: ' + (e.message || e) + '. Dein Text steht noch hier.', true); return false; } finally { laeuft = null; }
    })());
    const zu = blattZu = async () => { const b = $('#tpZu'); if (b) b.disabled = true; if (await sichern()) weg(); else if (b) b.disabled = false; };
    $('#tpZu').onclick = zu;
    $('#tpBg').onclick = e => { if (e.target.id === 'tpBg') zu(); };
    $('#tpX').oninput = () => { zeig(); clearTimeout(warte); warte = setTimeout(checken, 700); };
    rt.querySelectorAll('[data-ei]').forEach(b => { b.onpointerdown = e => e.preventDefault(); b.onclick = () => einfuegen(b.dataset.ei); });
    $('#tpMess').onclick = () => { lesen(); $('#tpX').blur(); tempoMessen(t.text, zeig); };
    rt.querySelectorAll('[data-mo]').forEach(b => b.onclick = () => { E.modus = b.dataset.mo; merken(); zeig(); });
    rt.querySelectorAll('[data-ge]').forEach(b => b.onclick = () => { t.gefilmt = b.dataset.ge === '1' ? (t.gefilmt || heute()) : ''; zeig(); });
    $('#tpSp').onclick = async e => { lesen(); if (!worte(t.text)) { toast('Schreib erst deinen Text.'); $('#tpX').focus(); return; } const b = e.currentTarget; b.disabled = true; const ok = await sichern(); b.disabled = false; if (ok) { toast('Gespeichert'); weg(); } };
    $('#tpLos').onclick = () => { lesen(); if (!worte(t.text)) { toast('Schreib erst deinen Text.'); $('#tpX').focus(); return; } sichern(); $('#tpX').blur(); buehne(t, d => { t.gefilmt = d; gesichert = JSON.stringify([t.titel, t.text, t.gefilmt]); zeig(); }); };
    const w = $('#tpWeg');
    if (w) zweiTipps(w, 'Wirklich löschen?', async () => { await aendern(d => { d.texte = d.texte.filter(x => x.id !== t.id); }); weg(); zeichnen(); toast('Text gelöscht'); });
    zeig(); checken(); if (!(vorlage && vorlage.text)) setTimeout(() => { const i = $('#tpT'); if (i) i.focus(); }, 50);
  }
  function zweiTipps(btn, frage, fn) {
    let scharf = false, uhrw = 0; const alt = btn.innerHTML;
    const ruhe = () => { scharf = false; clearTimeout(uhrw); btn.innerHTML = alt; btn.classList.remove('re-scharf'); };
    btn.onclick = async () => {
      if (!scharf) { scharf = true; btn.textContent = frage; btn.classList.add('re-scharf'); uhrw = setTimeout(ruhe, 4000); return; }
      ruhe(); btn.disabled = true;
      try { await fn(); } catch (e) { toast(e.message || String(e), true); } btn.disabled = false;
    };
  }

  // ---------- Kamera ----------
  // Bekannte Eigenheit (iPhone ab iOS 26.6 und manche Android-Geräte, WebKit-Fehler 323550): Die Kamera meldet Querformat,
  // zeigt aber hochkant, und die Aufnahme läge auf der Seite. Deshalb: quer anfragen, am gezeichneten Bild messen,
  // was wirklich zu sehen ist, und bei Bedarf über eine Zeichenfläche genau 9:16 aufnehmen.
  async function kameraAn(seite) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { const e = new Error(); e.name = 'NotSupportedError'; throw e; }
    const ton = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    let letzter;
    for (const v of [{ width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, { width: { ideal: 1280 }, height: { ideal: 720 } }, {}]) {
      try { return await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: seite }, v), audio: ton }); }
      catch (e) { letzter = e; if (e.name === 'NotAllowedError' || e.name === 'SecurityError' || e.name === 'NotFoundError') throw e; }
    }
    throw letzter;
  }
  function kameraFehler(e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return ['Die Kartei darf Kamera und Mikrofon noch nicht benutzen', 'Tippe auf „Noch einmal“ und dann auf „Erlauben“. Kommt keine Frage: Am iPhone und iPad in den Einstellungen bei Safari Kamera und Mikrofon auf „Fragen“ stellen. Am Notebook auf das Symbol links neben der Adresse klicken.'];
    if (n === 'NotFoundError') return ['Keine Kamera oder kein Mikrofon gefunden', 'Zum Filmen braucht das Gerät beides.'];
    if (n === 'NotReadableError' || n === 'AbortError') return ['Die Kamera ist gerade belegt', 'Schließe andere Apps, die die Kamera benutzen, zum Beispiel Instagram. Dann tippe auf „Noch einmal“.'];
    if (n === 'NotSupportedError') return ['Hier geht die Kamera nicht', 'Öffne die Kartei in Safari oder Chrome.'];
    return ['Die Kamera startet nicht', 'Tippe auf „Noch einmal“. Hilft das nicht, schließe die Kartei ganz und öffne sie neu.'];
  }
  function bildMasse(video, spur) {
    const s = spur && spur.getSettings ? spur.getSettings() : {};
    const gross = Math.max(s.width || 0, s.height || 0) || Math.max(video.videoWidth, video.videoHeight), klein = Math.min(s.width || 0, s.height || 0) || Math.min(video.videoWidth, video.videoHeight);
    try {
      if (video.readyState >= 2 && gross !== klein) {
        const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d', { willReadFrequently: true });
        x.scale(16 / gross, 16 / gross); x.drawImage(video, 0, 0);
        const px = x.getImageData(0, 0, 16, 16).data, da = (a, b) => px[(b * 16 + a) * 4 + 3] > 0;
        if (da(13, 2) && !da(2, 13)) return { w: gross, h: klein, spur: s };
        if (da(2, 13) && !da(13, 2)) return { w: klein, h: gross, spur: s };
      }
    } catch (e) {}
    return { w: video.videoWidth, h: video.videoHeight, spur: s };
  }
  function aufnahmeQuelle(video, stream) {
    const spur = stream.getVideoTracks()[0], m = bildMasse(video, spur);
    const roh = { stream, aus() {}, art: 'direkt' };
    const passt = Math.abs(m.w / m.h - 9 / 16) < 0.02, ehrlich = (m.spur.width || m.w) < (m.spur.height || m.h);
    if ((passt && ehrlich) || !HTMLCanvasElement.prototype.captureStream) return roh;
    // Mitte in 9:16 ausschneiden, gerade Pixelzahlen
    let sw = m.w, sh = m.h; if (m.w / m.h > 9 / 16) sw = m.h * 9 / 16; else sh = m.w * 16 / 9;
    const c = document.createElement('canvas'); c.width = Math.round(sw / 2) * 2; c.height = Math.round(sh / 2) * 2;
    const x = c.getContext('2d', { alpha: false }); if (!x) return roh;
    let an = true; const takt = video.requestVideoFrameCallback ? f => video.requestVideoFrameCallback(f) : f => requestAnimationFrame(f);
    const mal = () => { if (!an) return; try { x.drawImage(video, (m.w - sw) / 2, (m.h - sh) / 2, sw, sh, 0, 0, c.width, c.height); } catch (e) {} takt(mal); };
    mal();
    const bild = c.captureStream(30).getVideoTracks()[0];
    return { stream: new MediaStream([bild, ...stream.getAudioTracks()]), aus() { an = false; bild.stop(); }, art: 'zugeschnitten' };
  }
  const videoArt = () => window.MediaRecorder && ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(a => { try { return MediaRecorder.isTypeSupported(a); } catch (e) { return false; } });

  // ---------- Bühne: Bild, Text, Aufnahme ----------
  let offen = null; // offene Bühne
  const I = {
    zu: '<path d="M6 6l12 12M18 6 6 18"/>', rad: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    wechsel: '<path d="M20 11a8 8 0 0 0-14-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4.5l2-2.5M20 20v-5h-5"/>', pause: '<path d="M9 6v12M15 6v12"/>', weiter: '<path d="M8 5l11 7-11 7z"/>'
  };
  const svg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  function buehne(t, gefilmtRuf, mitEinst) {
    if (offen) return;
    const nurText = E.modus === 'text';
    const el = document.createElement('div'); el.className = 'tp' + (nurText ? ' tp-nur' : ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Teleprompter'); el.tabIndex = -1;
    el.innerHTML = `<div class="tp-bild">
        <video class="tp-live" playsinline muted autoplay disablepictureinpicture disableremoteplayback x-webkit-airplay="deny"></video>
        <div class="tp-fenster"><div class="tp-text"></div></div><i class="tp-marke" aria-hidden="true"></i>
        <div class="tp-kopf"><button class="tp-rund" data-a="zu" aria-label="Schließen">${svg(I.zu)}</button><span class="tp-uhr" role="timer"></span><button class="tp-rund" data-a="rad" aria-label="Einstellungen">${svg(I.rad)}</button></div>
        <div class="tp-warte" aria-live="polite" hidden></div>
        <div class="tp-zahl" aria-live="assertive" hidden></div>
        <div class="tp-meld" hidden></div>
        <div class="tp-fuss"></div>
        <video class="tp-fertig" playsinline controls hidden></video>
      </div><p class="tp-dreh">Dreh das Gerät bitte hochkant.</p>`;
    const vorherFokus = document.activeElement; document.body.append(el); el.focus({ preventScroll: true });
    const altOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const $ = q => el.querySelector(q); const live = $('.tp-live'), txt = $('.tp-text'), fen = $('.tp-fenster'), fertig = $('.tp-fertig'), fuss = $('.tp-fuss');
    live.muted = true;
    const tk = zerlegen(t.text), satzweise = E.art === 'satz'; el.classList.toggle('tp-satz', satzweise);
    { let ab = -1, zeile = null, sz = -1, sp = null;
      tk.forEach(x => {
        if (x.absatz !== ab) { if (zeile && x.absatz > ab + 1) { const l = document.createElement('div'); l.className = 'tp-luecke'; txt.append(l); } zeile = document.createElement('div'); txt.append(zeile); ab = x.absatz; sz = -1; }
        if (x.satz !== sz) { sp = document.createElement('span'); sp.className = 'tp-s'; zeile.append(sp); sz = x.satz; }
        const w = document.createElement('span'); w.textContent = x.w; if (x.regie) w.className = 'tp-regie'; else if (x.betont) w.className = 'tp-betont'; sp.append(w, ' '); x.el = w;
      }); }
    // z: laden, bereit, zaehlt, laeuft, fertig, fehler
    const s = { z: 'laden', p: 0, pause: false, film: false, stream: null, rek: null, quelle: null, teile: [], blob: null, url: '', gesichert: false, t0: 0, ende: 0, wach: null, runde: 0, zu: false, hand: false, spricht: false, y: 0, ohr: null };

    // Text: Fortschritt 0 bis 1. So bleibt die Stelle gleich, auch wenn Schrift oder Tempo sich ändern.
    // Jede Zeile bekommt so viel Zeit, wie ihre Wörter brauchen. Kurze Zeilen laufen dadurch nicht hinterher.
    let hoehe = 1, lese = 0, marken = [], jetztZeile = -1;
    const messen = () => {
      txt.style.fontSize = E.groesse + 'px'; txt.style.setProperty('--sp', E.spiegel && nurText ? -1 : 1);
      hoehe = Math.max(1, txt.offsetHeight); lese = Math.round(fen.clientHeight * (nurText ? .3 : .17)); $('.tp-marke').style.top = (fen.offsetTop + lese + E.groesse * .67) + 'px';
      const n = tk.filter(x => x.wort).length, je = n / E.tempo * 60 / (tk.reduce((q, x) => q + x.e, 0) || 1); let zeit = 0, letzt = null; const ges = tk.reduce((q, x) => q + x.e * je + x.sek, 0) || 1;
      marken = [];
      tk.forEach(x => {
        const oben = x.el.offsetTop, neu = satzweise ? !letzt || letzt.satz !== x.satz : !marken.length || oben > marken[marken.length - 1].y + 4;
        if (neu) marken.push({ p: zeit / ges, y: oben, el: [], stille: [] });
        const m = marken[marken.length - 1]; m.el.push(x.el); if (x.regie) m.stille.push([zeit / ges, (zeit + x.sek) / ges]);
        zeit += x.e * je + x.sek; letzt = x;
      });
      if (!marken.length) marken.push({ p: 0, y: 0, el: [], stille: [] });
      jetztZeile = -1; stellen(true);
    };
    const stelle = () => { let i = marken.length - 1; while (i > 0 && marken[i].p > s.p + 1e-6) i--; return i; };
    const stellen = (sofort, dt) => {
      const i = stelle(), m = marken[i], f = marken[i + 1] || { p: 1, y: hoehe };
      const ziel = satzweise ? m.y : m.y + (f.y - m.y) * grenze((s.p - m.p) / Math.max(1e-6, f.p - m.p), 0, 1);
      s.y = sofort ? ziel : s.y + (ziel - s.y) * (1 - Math.exp(-(dt || .016) / (satzweise ? .14 : .3)));
      txt.style.transform = `translate3d(0,${(lese - s.y).toFixed(2)}px,0) scaleX(var(--sp))`;
      if (i !== jetztZeile) { jetztZeile = i; marken.forEach((q, k) => q.el.forEach(w => { w.classList.toggle('tp-vorbei', k < i); w.classList.toggle('tp-spaeter', satzweise && k > i); })); }
    };

    // Zuhören: misst nur die Lautstärke auf dem Gerät. Schweigt Kati, wartet der Text. Keine Spracherkennung, nichts verlässt das Gerät.
    function ohrAn() {
      ohrAus(); if (nurText || !E.hoeren || !s.stream || !s.stream.getAudioTracks().length) return;
      try {
        const K = window.AudioContext || window.webkitAudioContext, k = new K(), a = k.createAnalyser(); a.fftSize = 1024;
        const q = k.createMediaStreamSource(new MediaStream(s.stream.getAudioTracks())); q.connect(a); if (k.state !== 'running') k.resume().catch(() => {});
        s.ohr = { k, a, q, d: new Uint8Array(a.fftSize), grund: .01, laut: 0, tot: 0, je: false };
      } catch (e) { s.ohr = null; }
    }
    function ohrAus() { if (s.ohr) { try { s.ohr.q.disconnect(); s.ohr.k.close(); } catch (e) {} s.ohr = null; } s.spricht = false; }
    function horchen(jetzt, dt) {
      const o = s.ohr; if (!o) return; o.a.getByteTimeDomainData(o.d);
      let q = 0; for (let i = 0; i < o.d.length; i++) { const v = (o.d[i] - 128) / 128; q += v * v; } const pegel = Math.sqrt(q / o.d.length);
      o.tot = o.k.state === 'running' && pegel > 0 ? 0 : o.tot + dt;
      const schwelle = grenze(o.grund * 2.8, .012, .06);
      if (pegel > schwelle) { o.laut = jetzt; if (s.z === 'laeuft') o.je = true; }
      // Grundgeräusch im Raum: sinkt schnell, steigt langsam
      if (pegel < o.grund) o.grund += (pegel - o.grund) * Math.min(1, dt * 4); else if (pegel <= schwelle) o.grund += (pegel - o.grund) * Math.min(1, dt * .5);
      s.spricht = o.laut > 0 && jetzt - o.laut < 450;
    }
    const darfLaufen = () => {
      if (!s.ohr || s.hand || s.spricht) return true;
      if ((1 - s.p) * dauer(t.text) < 1.8) return true; // Schluss immer zu Ende laufen lassen
      return marken[stelle()].stille.some(([a, b]) => s.p >= a - 1e-6 && s.p < b); // Regie-Pause: hier soll es ja still sein
    };
    let vorher = 0, bild = 0;
    const lauf = jetzt => {
      if (s.zu) return; bild = requestAnimationFrame(lauf);
      const dt = Math.min(.25, (jetzt - (vorher || jetzt)) / 1000); vorher = jetzt;
      horchen(jetzt, dt);
      if (s.z !== 'laeuft') return;
      if (s.ohr && !s.hand && s.ohr.tot > 1.5) { s.hand = true; toast('Das Mikrofon meldet nichts. Der Text läuft jetzt von selbst.'); }
      const geht = darfLaufen(); if (!s.pause && !zieh && geht) s.p = Math.min(1, s.p + dt / dauer(t.text));
      if (!zieh) stellen(false, dt);
      const wartet = !s.pause && !geht; if (el.classList.contains('tp-wartet') !== wartet) el.classList.toggle('tp-wartet', wartet);
      const hinweis = $('.tp-warte'), w = wartet ? (!s.ohr.je ? (jetzt - s.los > 7000 ? 'Ich höre dich nicht. Tippe auf den Text, dann läuft er von selbst.' : 'Sprich einfach los') : jetzt - s.ohr.laut > 1200 ? 'Der Text wartet auf dich' : '') : ''; if (hinweis.textContent !== w) { hinweis.textContent = w; hinweis.hidden = !w; }
      const sek = (performance.now() - s.t0) / 1000;
      const u = s.film ? uhr(sek) : `noch ${uhr((1 - s.p) * dauer(t.text))}`; if ($('.tp-uhr').textContent !== u) $('.tp-uhr').textContent = u;
      if (s.p >= 1) { if (!s.ende) s.ende = jetzt; if (s.film ? E.stopp && jetzt - s.ende > 2500 : jetzt - s.ende > 1500) halt(); } else s.ende = 0;
    };

    // Mit dem Finger verschieben, kurzer Tipp hält den Text an
    let zieh = null;
    fen.onpointerdown = e => { if (s.z !== 'bereit' && s.z !== 'laeuft') return; zieh = { y: e.clientY, p: s.p, weit: false }; try { fen.setPointerCapture(e.pointerId); } catch (x) {} };
    fen.onpointermove = e => { if (!zieh) return; const d = zieh.y - e.clientY; if (Math.abs(d) > 6) zieh.weit = true; if (zieh.weit) { s.p = grenze(zieh.p + d / hoehe, 0, 1); stellen(true); } };
    fen.onpointerup = fen.onpointercancel = e => { if (!zieh) return; const tipp = !zieh.weit && e.type === 'pointerup'; zieh = null; if (tipp && s.z === 'laeuft') pausieren(); };
    const pausieren = () => { if (s.ohr && !s.hand && !s.ohr.je) { s.hand = true; return; } s.pause = !s.pause; leiste(); };

    const wachHalten = async () => { try { if (navigator.wakeLock && !s.wach) { s.wach = await navigator.wakeLock.request('screen'); s.wach.addEventListener('release', () => { s.wach = null; }); } } catch (e) {} };
    const kameraAus = () => { ohrAus(); if (s.quelle) { s.quelle.aus(); s.quelle = null; } if (s.stream) { s.stream.getTracks().forEach(x => { x.onended = null; x.stop(); }); s.stream = null; } live.srcObject = null; };
    const meldung = (titel, text, knoepfe) => { const m = $('.tp-meld'); m.hidden = !titel; if (!titel) { m.innerHTML = ''; return; } m.innerHTML = `<b>${esc(titel)}</b><p>${esc(text)}</p>${knoepfe || ''}`; };

    async function kamera() {
      const runde = ++s.runde; kameraAus(); s.z = 'laden'; meldung(); leiste();
      if (nurText) { s.z = 'bereit'; leiste(); return; }
      try {
        const str = await kameraAn(E.kamera);
        if (s.zu || runde !== s.runde) { str.getTracks().forEach(x => x.stop()); return; }
        s.stream = str; live.srcObject = str;
        const echt = (str.getVideoTracks()[0].getSettings() || {}).facingMode;
        live.classList.toggle('tp-vorn', (echt || E.kamera) !== 'environment'); // vorne wie im Spiegel, das Video selbst ist nicht gespiegelt
        try { await live.play(); } catch (e) {}
        str.getTracks().forEach(x => { x.onended = () => { if (s.zu || runde !== s.runde) return; if (s.z === 'laeuft' && s.film) halt(); else if (s.z !== 'fertig') { s.runde++; kameraAus(); s.z = 'fehler'; fehler({ name: 'NotReadableError' }); } }; });
        s.z = 'bereit'; leiste();
      } catch (e) { if (s.zu || runde !== s.runde) return; kameraAus(); s.z = 'fehler'; fehler(e); }
    }
    function fehler(e) {
      const [a, b] = kameraFehler(e); leiste();
      meldung(a, b, '<div class="row" style="justify-content:center"><button class="btn" data-a="nochmalKamera">Noch einmal</button><button class="btn ghost tp-hell" data-a="ohne">Nur Text zeigen</button></div>');
    }

    async function los(film) {
      if (s.z !== 'bereit') return;
      if (film && !videoArt()) { toast('Dieser Browser kann nicht aufnehmen. Öffne die Kartei in Safari oder Chrome.', true); return; }
      wachHalten(); s.film = film; s.pause = false; s.hand = false; s.ende = 0; if (s.p >= .98) s.p = 0; stellen(true); meldung(); ohrAn();
      s.z = 'zaehlt'; leiste(); const runde = ++s.runde; const zahl = $('.tp-zahl');
      for (let n = E.vorlauf; n > 0; n--) { zahl.hidden = false; zahl.textContent = n; await new Promise(r => setTimeout(r, 1000)); if (s.zu || runde !== s.runde) { zahl.hidden = true; return; } }
      zahl.hidden = true;
      if (film) {
        try {
          s.teile = []; s.quelle = aufnahmeQuelle(live, s.stream);
          const r = s.rek = new MediaRecorder(s.quelle.stream, { mimeType: videoArt(), videoBitsPerSecond: 10e6, audioBitsPerSecond: 128e3 });
          el.dataset.quelle = s.quelle.art;
          r.ondataavailable = e => { if (e.data && e.data.size) s.teile.push(e.data); };
          r.onerror = () => { if (s.z === 'laeuft') halt(); };
          r.onstop = () => auswerten(r);
          r.start();
        } catch (e) { s.rek = null; if (s.quelle) { s.quelle.aus(); s.quelle = null; } s.z = 'fehler'; leiste(); keineAufnahme(); return; }
      }
      s.z = 'laeuft'; s.t0 = s.los = performance.now(); leiste();
    }
    const keineAufnahme = () => meldung('Die Aufnahme hat nicht geklappt', 'Schließe die Kartei ganz und öffne sie neu. Hilft das nicht, starte das iPhone einmal neu oder öffne die Kartei direkt in Safari.', '<button class="btn" data-a="nochmalKamera">Noch einmal</button>');
    function abbrechen() { s.runde++; ohrAus(); $('.tp-zahl').hidden = true; s.z = 'bereit'; leiste(); }
    function halt() {
      if (s.z !== 'laeuft') return;
      ohrAus(); el.classList.remove('tp-wartet'); $('.tp-warte').hidden = true; $('.tp-warte').textContent = '';
      if (!s.film) { s.p = 0; stellen(true); s.z = 'bereit'; leiste(); return; }
      s.z = 'sichert'; leiste(); const r = s.rek;
      setTimeout(() => { if (s.rek === r && r) auswerten(r); }, 6000); // falls der Browser das Ende nie meldet
      try { if (r.state !== 'inactive') r.stop(); else auswerten(r); } catch (e) { auswerten(r); }
    }
    function auswerten(r) {
      if (s.zu || s.rek !== r) return; s.rek = null; s.runde++;
      const art = (r.mimeType || (s.teile[0] && s.teile[0].type) || 'video/mp4').split(';')[0];
      const blob = new Blob(s.teile, { type: art }); s.teile = []; kameraAus();
      if (blob.size < 5000) { s.z = 'fehler'; leiste(); keineAufnahme(); return; }
      s.blob = blob; s.url = URL.createObjectURL(blob); s.gesichert = false; s.p = 0; stellen(true);
      fertig.src = s.url; fertig.hidden = false; s.z = 'fertig'; leiste();
    }
    const videoWeg = () => { try { fertig.pause(); } catch (e) {} fertig.removeAttribute('src'); fertig.load(); fertig.hidden = true; if (s.url) URL.revokeObjectURL(s.url); s.url = ''; s.blob = null; };
    async function videoSichern() {
      const name = `Reel_${heute()}_${(t.titel || 'Video').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'Video'}.${s.blob.type.includes('mp4') ? 'mp4' : 'webm'}`;
      const f = new File([s.blob], name, { type: s.blob.type }); let ok = false;
      if (navigator.canShare && navigator.canShare({ files: [f] }) && 'ontouchend' in document) {
        try { await navigator.share({ files: [f] }); ok = true; } catch (e) { if (e.name === 'AbortError') return; }
      }
      if (!ok) { const a = document.createElement('a'); a.href = s.url; a.download = name; document.body.append(a); a.click(); a.remove(); toast('Video heruntergeladen'); }
      s.gesichert = true; leiste();
      try { const h = heute(); await aendern(d => { const x = d.texte.find(y => y.id === t.id); if (x) x.gefilmt = h; }); if (gefilmtRuf) gefilmtRuf(h); zeichnen(); } catch (e) { toast('Das Video ist gesichert. Nur der Vermerk „gefilmt“ konnte nicht gespeichert werden.', true); }
    }

    const regler = () => `<div class="tp-regler"><div><span>Tempo</span><button data-a="t-" aria-label="Langsamer">−</button><b>${E.tempo}</b><button data-a="t+" aria-label="Schneller">+</button></div><div><span>Schrift</span><button data-a="g-" aria-label="Kleiner">−</button><b>${E.groesse}</b><button data-a="g+" aria-label="Größer">+</button></div></div>`;
    function leiste() {
      el.dataset.z = s.z;
      const u = $('.tp-uhr'); u.classList.toggle('rot', s.z === 'laeuft' && s.film); if (s.z !== 'laeuft') u.textContent = s.z === 'laden' ? 'Kamera startet …' : s.z === 'sichert' ? 'Video wird fertig …' : s.z === 'fertig' ? 'Dein Video' : s.z === 'fehler' ? '' : dauerText(t.text); if (s.z !== 'laeuft') $('.tp-warte').hidden = true;
      const K = (a, klasse, inhalt, l) => `<button class="${klasse}" data-a="${a}"${l ? ` aria-label="${l}"` : ''}>${inhalt}</button>`;
      let h = '';
      if (s.z === 'bereit') h = regler() + `<div class="tp-knoepfe">${nurText ? '<span></span>' : K('wechsel', 'tp-klein', svg(I.wechsel) + `<span>${E.kamera === 'user' ? 'Vorne' : 'Hinten'}</span>`, 'Kamera wechseln, jetzt ' + (E.kamera === 'user' ? 'vorne' : 'hinten'))}${nurText ? K('ueben', 'btn', 'Text starten') : K('film', 'tp-auf', '<i></i>', 'Aufnahme starten')}${nurText ? '<span></span>' : K('ueben', 'tp-klein', svg(I.weiter) + '<span>Üben</span>')}</div>`;
      else if (s.z === 'zaehlt') h = `<div class="tp-knoepfe"><span></span>${K('ab', 'btn ghost tp-hell', 'Abbrechen')}<span></span></div>`;
      else if (s.z === 'laeuft') h = regler() + `<div class="tp-knoepfe">${K('pause', 'tp-klein', svg(s.pause ? I.weiter : I.pause) + `<span>${s.pause ? 'Weiter' : 'Text anhalten'}</span>`)}${K('halt', 'tp-auf an', '<i></i>', s.film ? 'Aufnahme beenden' : 'Text beenden')}<span></span></div>`;
      else if (s.z === 'fertig') h = `<div class="tp-ende">${K('sichern', 'btn', 'ontouchend' in document ? (s.gesichert ? 'Noch einmal sichern' : 'Video sichern') : 'Video herunterladen')}${K('neu', 'btn ghost tp-hell', 'Neu aufnehmen')}</div><p class="tp-tipp">${s.gesichert ? 'Gesichert. Jetzt kannst du es in Instagram hochladen.' : 'ontouchend' in document ? 'Tippe auf „Video sichern“ und dann noch einmal auf „Video sichern“. Es landet in deinen Fotos.' : 'Das Video liegt nur auf diesem Gerät.'}</p>`;
      fuss.innerHTML = h;
      const n = fuss.querySelector('[data-a="neu"]'); if (n && !s.gesichert) zweiTipps(n, 'Video verwerfen?', async () => tun('neu'));
      const z = $('[data-a="zu"]'); z.classList.remove('tp-frag'); z.innerHTML = svg(I.zu);
    }
    function einstellungen() {
      const chip = (a, an, l) => `<button type="button" class="chip ${an ? 'on' : ''}" aria-pressed="${an}" data-a="${a}">${l}</button>`;
      const m = $('.tp-meld'); m.hidden = false;
      m.innerHTML = `<b>Einstellungen</b>
        <span>So kommt der Text</span><div class="chips">${chip('a0', E.art === 'lauf', 'Fließend')}${chip('a1', E.art === 'satz', 'Satz für Satz')}</div>
        ${nurText ? '' : `<span>Wenn du eine Pause machst</span><div class="chips">${chip('h1', E.hoeren, 'Text wartet auf mich')}${chip('h0', !E.hoeren, 'Text läuft weiter')}</div>`}
        <span>Vorlauf in Sekunden</span><div class="chips">${[3, 5, 10].map(n => chip('v' + n, E.vorlauf === n, n)).join('')}</div>
        ${nurText ? `<span>Text spiegeln (für eine Glasscheibe vor der Kamera)</span><div class="chips">${chip('m0', !E.spiegel, 'Nein')}${chip('m1', E.spiegel, 'Ja')}</div>` : `<span>Wenn der Text zu Ende ist</span><div class="chips">${chip('s1', E.stopp, 'Von selbst stoppen')}${chip('s0', !E.stopp, 'Ich stoppe selbst')}</div>`}
        <button class="btn" data-a="radzu">Fertig</button>`;
    }
    let zuFrage = 0;
    function schliessen() {
      if ((s.z === 'fertig' && !s.gesichert) || (s.z === 'laeuft' && s.film) || s.z === 'sichert') {
        if (Date.now() - zuFrage > 4000) { zuFrage = Date.now(); const b = $('[data-a="zu"]'); b.classList.add('tp-frag'); b.textContent = 'Video verwerfen?'; setTimeout(() => { if (!s.zu && b.isConnected && Date.now() - zuFrage >= 3900) { b.classList.remove('tp-frag'); b.innerHTML = svg(I.zu); } }, 4000); return; }
      }
      s.zu = true; s.runde++; cancelAnimationFrame(bild); try { if (s.rek && s.rek.state !== 'inactive') s.rek.stop(); } catch (e) {} s.rek = null;
      kameraAus(); videoWeg(); if (s.wach) { try { s.wach.release(); } catch (e) {} }
      removeEventListener('resize', messen); document.removeEventListener('visibilitychange', sicht); removeEventListener('beforeunload', warnen);
      el.remove(); offen = null; document.body.style.overflow = altOverflow; if (vorherFokus && vorherFokus.isConnected) vorherFokus.focus({ preventScroll: true });
    }
    function tun(a) {
      if (a === 'zu') schliessen();
      else if (a === 'rad') { if (s.z === 'bereit') { if ($('.tp-meld').hidden) einstellungen(); else meldung(); } }
      else if (a === 'radzu') meldung();
      else if (a === 'a0' || a === 'a1') { E.art = a === 'a1' ? 'satz' : 'lauf'; merken(); s.gesichert = true; schliessen(); buehne(t, gefilmtRuf, true); }
      else if (/^[vsmh]\d+$/.test(a)) { const n = +a.slice(1); if (a[0] === 'h') E.hoeren = !!n; else if (a[0] === 'v') E.vorlauf = n; else if (a[0] === 's') E.stopp = !!n; else E.spiegel = !!n; merken(); messen(); einstellungen(); }
      else if (/^[tg][+-]$/.test(a)) { const d = a[1] === '+' ? 1 : -1; if (a[0] === 't') E.tempo = grenze(E.tempo + d * 5, 60, 200); else E.groesse = grenze(E.groesse + d * 2, 20, 80); merken(); messen(); leiste(); }
      else if (a === 'wechsel') { E.kamera = E.kamera === 'user' ? 'environment' : 'user'; merken(); kamera(); }
      else if (a === 'film') los(true); else if (a === 'ueben') los(false); else if (a === 'ab') abbrechen(); else if (a === 'halt') halt(); else if (a === 'pause') pausieren();
      else if (a === 'sichern') return videoSichern();
      else if (a === 'neu') { videoWeg(); kamera(); }
      else if (a === 'nochmalKamera') kamera();
      else if (a === 'ohne') { E.modus = 'text'; merken(); schliessen(); buehne(t, gefilmtRuf); }
    }
    el.onclick = e => { const b = e.target.closest('[data-a]'); if (b && !b.onclick) tun(b.dataset.a); };
    // Anruf oder App-Wechsel: laufende Aufnahme beenden und behalten, danach Kamera neu starten
    const sicht = () => {
      if (document.hidden) { if (s.z === 'laeuft' && s.film) halt(); else if (s.z === 'zaehlt') abbrechen(); }
      else { if (s.z !== 'fertig') wachHalten(); const v = s.stream && s.stream.getVideoTracks()[0]; if (s.z === 'bereit' && !nurText && (!v || v.readyState === 'ended' || v.muted)) kamera(); else if (s.stream) live.play().catch(() => {}); }
    };
    const warnen = e => { if ((s.z === 'fertig' && !s.gesichert) || s.z === 'laeuft') { e.preventDefault(); e.returnValue = ''; } };
    document.addEventListener('visibilitychange', sicht); addEventListener('resize', messen); addEventListener('beforeunload', warnen);
    offen = { taste(k) {
      if (k === 'Escape') { if (!$('.tp-meld').hidden && s.z === 'bereit') meldung(); else if (s.z === 'zaehlt') abbrechen(); else if (s.z === 'laeuft') halt(); else schliessen(); return true; }
      if (k === ' ' || k === 'PageDown') { if (s.z === 'bereit') los(!nurText); else if (s.z === 'laeuft') pausieren(); else return false; return true; }
      return false;
    } };
    messen(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!s.zu) messen(); });
    bild = requestAnimationFrame(lauf); wachHalten(); kamera().then(() => { if (mitEinst && !s.zu && s.z === 'bereit') einstellungen(); });
  }
  document.addEventListener('keydown', e => {
    if (offen) { const knopf = e.key === ' ' && e.target.closest && e.target.closest('.tp button,.tp video'); if (!knopf && offen.taste(e.key)) { e.preventDefault(); } if (e.key === 'Escape') e.stopImmediatePropagation(); return; }
    if (e.key === 'Escape' && blattZu && document.getElementById('tpBg')) { e.stopImmediatePropagation(); blattZu(); }
  }, true);

  // ---------- Globale Suche ----------
  FCC.searchProviders = FCC.searchProviders || [];
  FCC.searchProviders.push(q => {
    if (!D) return [];
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    return D.texte.filter(t => w.every(x => ('teleprompter ' + t.titel + ' ' + t.text).toLowerCase().includes(x))).slice(0, 3).map(t => ({ titel: 'Teleprompter: ' + t.titel, text: dauerText(t.text), words: w, open: () => bearbeiten(t) }));
  });

  // ---------- Gestaltung ----------
  const css = document.createElement('style');
  css.textContent = `
    #tpX{line-height:1.5;resize:vertical;font-size:17px}.tp-leer{display:flex;flex-direction:column;gap:12px;align-items:flex-start}.tp-leer p{margin:0}
    .tp{position:fixed;inset:0;z-index:75;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px);touch-action:none;-webkit-user-select:none;user-select:none}
    .tp [hidden]{display:none!important}
    .tp-bild{position:relative;overflow:hidden;background:#111;width:min(100vw,calc((100vh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))*9/16));width:min(100vw,calc((100dvh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px))*9/16));aspect-ratio:9/16}
    .tp-nur .tp-bild{width:100%;height:100%;aspect-ratio:auto;background:#000}.tp-nur .tp-live{display:none}
    .tp-live,.tp-fertig{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.tp-live.tp-vorn{transform:scaleX(-1)}
    .tp-fertig{object-fit:contain;background:#000;height:calc(100% - 188px);top:60px}
    .tp-fenster{position:absolute;left:0;right:0;top:56px;height:41%;overflow:hidden;z-index:1;-webkit-mask-image:linear-gradient(transparent,#000 12%,#000 82%,transparent);mask-image:linear-gradient(transparent,#000 12%,#000 82%,transparent);cursor:grab}
    .tp-bild::after{content:"";position:absolute;inset:0 0 auto;height:calc(56px + 41%);background:linear-gradient(rgba(0,0,0,.62),rgba(0,0,0,.5) 75%,transparent);pointer-events:none}.tp-nur .tp-bild::after,.tp[data-z=fertig] .tp-bild::after{display:none}
    .tp-nur .tp-fenster{height:calc(100% - 210px)}
    .tp-text{position:relative;padding:0 12%;font-family:var(--body);font-weight:500;line-height:1.34;overflow-wrap:break-word;text-align:center;text-shadow:0 1px 4px rgba(0,0,0,.85);will-change:transform;max-width:900px;margin:0 auto}
    .tp-nur .tp-text{padding:0 26px}.tp-luecke{height:.6em}.tp-text span{transition:opacity .25s}.tp-text .tp-vorbei{opacity:.4}.tp-text .tp-spaeter{opacity:.5}
    .tp-satz .tp-s{display:block;margin-bottom:.7em}.tp-satz .tp-luecke{display:none}
    .tp-betont{color:#ffd9c7;font-weight:700}.tp-regie{color:#e8bba8;font-style:italic;font-size:.72em;border:1px solid rgba(232,187,168,.6);border-radius:99px;padding:.05em .5em;white-space:nowrap}
    .tp-warte{position:absolute;left:50%;transform:translateX(-50%);top:calc(56px + 43%);z-index:3;background:rgba(0,0,0,.6);border-radius:99px;padding:6px 16px;font-size:14px;text-align:center;width:max-content;max-width:86%}
    .tp-einf .chip{font-size:14px;min-height:38px;padding:6px 12px}.tp-check{margin-top:14px;border-left:4px solid var(--warn);background:var(--bg);border-radius:10px;padding:10px 14px;display:flex;flex-direction:column;gap:6px;font-size:14.5px}.tp-check.gut{border-left-color:var(--ok)}.tp-check b{font-weight:600}.tp-check button{border:0;background:none;padding:4px 0;text-align:left;color:var(--rose-ink);text-decoration:underline;text-underline-offset:3px}
    .tp-mess{padding:20px;touch-action:auto}.tp-mi{max-width:560px;width:100%;max-height:100%;overflow-y:auto;text-align:center;display:flex;flex-direction:column;gap:14px}.tp-mi>b{font-family:var(--display);font-size:28px}.tp-mi>p{margin:0;color:#d9cfc9}.tp-lese{font-size:21px;line-height:1.45;background:#1c1816;border-radius:16px;padding:6px 18px;text-align:left}.tp-lese p{margin:12px 0}
    .tp-marke{position:absolute;z-index:1;left:4px;width:0;height:0;margin-top:-8px;border:8px solid transparent;border-left:11px solid #e8bba8;border-right:0}
    .tp-kopf{position:absolute;inset:0 0 auto;height:60px;padding:8px;display:flex;align-items:center;justify-content:space-between;z-index:3}
    .tp-rund{min-width:44px;height:44px;border-radius:99px;border:0;background:rgba(0,0,0,.45);color:#fff;display:inline-flex;align-items:center;justify-content:center;padding:0;font-size:15px}.tp-rund svg{width:22px;height:22px}.tp-rund.tp-frag{background:#a8463b;padding:0 16px}
    .tp-uhr{font-size:15px;font-variant-numeric:tabular-nums}.tp-uhr.rot{background:#b3261e;border-radius:99px;padding:3px 12px;font-weight:600}
    .tp-zahl{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:var(--display);font-size:170px;font-weight:600;text-shadow:0 4px 30px rgba(0,0,0,.7);z-index:2;pointer-events:none;padding-top:30%}
    .tp-meld{position:absolute;left:14px;right:14px;top:50%;transform:translateY(-50%);max-width:460px;margin:0 auto;background:rgba(28,24,22,.97);border-radius:16px;padding:20px;z-index:5;text-align:center;display:flex;flex-direction:column;gap:10px;align-items:center;max-height:calc(100% - 130px);overflow-y:auto}
    .tp-meld>b{font-family:var(--display);font-size:23px;line-height:1.2}.tp-meld p{margin:0;color:#d9cfc9;font-size:15px}.tp-meld>span{font-size:13.5px;color:#d9cfc9;margin-top:6px}.tp-meld .chips{justify-content:center;margin:0}.tp-meld .chip{color:#fff;border-color:rgba(255,255,255,.35);min-height:44px}.tp-meld .chip.on{background:#e8bba8;color:#2b2522;border-color:#e8bba8}.tp-meld .btn{margin-top:8px}
    .tp .tp-hell{color:#fff;border-color:rgba(255,255,255,.6);background:rgba(0,0,0,.35)}
    .tp-fuss{position:absolute;inset:auto 0 0;padding:28px 14px 16px;display:flex;flex-direction:column;gap:14px;align-items:center;background:linear-gradient(transparent,rgba(0,0,0,.72) 45%);z-index:3}.tp-fuss:empty{display:none}
    .tp-regler{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}.tp-regler>div{display:flex;align-items:center;gap:4px;background:rgba(0,0,0,.5);border-radius:99px;padding:0 4px 0 12px;font-size:13px}.tp-regler b{min-width:26px;text-align:center;font-weight:500;font-variant-numeric:tabular-nums}
    .tp-regler button{width:40px;height:44px;border:0;background:none;color:#fff;font-size:22px;line-height:1;padding:0}
    .tp-knoepfe{display:grid;grid-template-columns:1fr auto 1fr;gap:14px;align-items:center;width:100%;max-width:420px}.tp-knoepfe>:first-child{justify-self:center}.tp-knoepfe>:last-child{justify-self:center}
    .tp-klein{border:0;background:none;color:#fff;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:13px;min-width:64px;min-height:52px;padding:4px}.tp-klein svg{width:26px;height:26px}
    .tp-auf{width:76px;height:76px;border-radius:50%;border:4px solid #fff;background:none;padding:5px;display:flex;align-items:center;justify-content:center}.tp-auf i{display:block;width:100%;height:100%;border-radius:50%;background:#d93a2f;transition:all .2s}.tp-auf.an i{width:30px;height:30px;border-radius:6px}
    .tp-ende{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}.tp-tipp{margin:0;font-size:13.5px;color:#e6dcd6;text-align:center}
    .tp[data-z=laden] .tp-fenster,.tp[data-z=fertig] .tp-fenster,.tp[data-z=fertig] .tp-marke,.tp[data-z=fehler] .tp-fenster,.tp[data-z=fehler] .tp-marke,.tp[data-z=laden] .tp-marke{visibility:hidden}
    .tp:not([data-z=bereit]) [data-a=rad]{visibility:hidden}.tp:focus{outline:0}.tp :focus-visible{outline-color:#fff}
    .tp-dreh{display:none}@media(orientation:landscape) and (max-height:480px){.tp:not(.tp-nur) .tp-bild{visibility:hidden}.tp:not(.tp-nur) .tp-dreh{display:block;position:absolute;font-size:20px}}`;
  document.head.append(css);
})();
