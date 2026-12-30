// Karte „Nach der Behandlung“ in der Akte: Rechnung, Pflegehinweise und Folgetermin in einer Liste.
// Der Stand kommt aus den Daten selbst und bleibt deshalb auch nach dem Neuladen richtig. „Nicht nötig“ steht im Bogen (b.danach).
(function () {
  'use strict';
  const FCC = window.FCC = window.FCC || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = d => String(d || '').slice(0, 10).split('-').reverse().join('.');
  const tag = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const letzte = c => [...(c.behandlungen || [])].reverse().filter(x => x.datum >= tag(-7) && x.datum <= tag(0)).sort((a, z) => z.datum.localeCompare(a.datum))[0];
  FCC.danachFuer = c => (letzte(c) || {}).id || '';
  let offenC = null; // { c, el, u } der gerade offenen Akte
  FCC.danachNeu = () => { if (offenC && offenC.el.isConnected) FCC.danachKarte(offenC.c, offenC.el, offenC.u); };
  FCC.danachKarte = async (c, el, u) => {
    if (!el) return; offenC = { c, el, u };
    const b = letzte(c);
    if (!b) { el.innerHTML = ''; return; }
    let reOk = true;
    try { await FCC.rechnungenLaden(); } catch (e) { reOk = false; }
    if (FCC.aufgabenHolen) { try { await FCC.aufgabenHolen(); } catch (e) {} }
    if (!el.isConnected) return;
    const d = b.danach || {}, S = [];
    if (reOk && FCC.rechnungOffen) {
      const offen = FCC.rechnungOffen(c.id, { id: b.id, d: b.datum, tfp: b.tfp });
      if (offen) S.push({ k: 're', t: 'Rechnung schreiben', x: 'Leistung und Preis sind schon eingetragen', a: 'Schreiben', fn: () => FCC.rechnungAusBehandlung(c.id, b.id) });
      else S.push({ ok: 1, t: b.tfp ? 'TFP, keine Rechnung nötig' : 'Rechnung ist da' });
    }
    if (FCC.pflegeMail && FCC.pflegeSchluessel && FCC.pflegeSchluessel(b).length) {
      if (b.pflegeMail) S.push({ ok: 1, t: 'Pflegehinweise gesendet' });
      else if (!d.pflege) S.push({ k: 'pflege', t: 'Pflegehinweise senden', x: c.email ? 'An ' + c.email : 'E-Mail-Adresse fehlt noch, du kannst sie gleich eintragen', a: 'Ansehen', fn: () => FCC.pflegeMail(c, b, () => u.rerender()), nein: 1 });
    }
    const f = FCC.folgeFuer && FCC.folgeFuer(b);
    if (f && f.due >= tag(0)) {
      if (FCC.aufgabeVorhanden && FCC.aufgabeVorhanden(c.id, f.t)) S.push({ ok: 1, t: 'Folgetermin ist gemerkt' });
      else if (!d.folge) S.push({ k: 'folge', t: 'Folgetermin merken', x: `${f.text}, also am ${fmt(f.due)}`, a: 'Anlegen', fn: () => FCC.folgeAnlegen(c, f), nein: 1 });
    }
    const offen = S.filter(x => !x.ok);
    if (!offen.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="panel card"><h2>Nach der Behandlung</h2><p class="cmeta" style="margin:4px 0 0">${esc(b.art)} am ${fmt(b.datum)}</p><ul class="docs">${S.map((x, i) => `<li><span><b style="font-weight:500">${x.ok ? '<span class="fo-st ok">✓</span> ' : ''}${esc(x.t)}</b>${x.x ? `<br><span class="cmeta">${esc(x.x)}</span>` : ''}</span>${x.ok ? '' : `<span class="row" style="gap:6px;flex-wrap:nowrap">${x.nein ? `<button class="btn ghost small" data-dn="${i}">Nicht nötig</button>` : ''}<button class="btn small" data-da="${i}">${esc(x.a)}</button></span>`}</li>`).join('')}</ul></div>`;
    el.querySelectorAll('[data-da]').forEach(k => k.onclick = () => S[+k.dataset.da].fn());
    el.querySelectorAll('[data-dn]').forEach(k => k.onclick = async () => {
      const s = S[+k.dataset.dn].k; k.disabled = true; const alt = b.danach; b.danach = { ...d, [s]: tag(0) };
      try { await Store.save(c); FCC.danachKarte(c, el, u); } catch (e) { b.danach = alt; k.disabled = false; FCC.toast(e.message, true); }
    });
  };
})();
