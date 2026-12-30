// Grundgerüst: Reiter-Navigation für alle Bereiche (Module) des Studios.
// Ein neues Modul = eine neue Datei, die sich mit FCC.register({...}) anmeldet, plus ein <script>-Eintrag in index.html.
(function () {
  const FCC = window.FCC = window.FCC || {};
  const mods = [];
  let cur = null;
  let wanted = null; // gewünschter Bereich, falls dessen Modul erst später geladen wird

  // Am iPhone stehen unten nur die täglichen Bereiche, der Rest unter „Mehr“
  const HAUPT = ['uebersicht', 'kalender', 'kartei', 'rechnungen'];
  function mehr() {
    const root = document.getElementById('sheetRoot');
    root.innerHTML = `<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="Mehr"><div class="sheet-head"><div class="wrap"><h2>Mehr</h2><button class="btn ghost small" id="mehrZu">Schließen</button></div></div>
      <div class="wrap"><div class="mehr-k">${mods.filter(m => !HAUPT.includes(m.id)).map(m => `<button type="button" class="panel" data-mehr="${m.id}">${m.icon || ''}<span>${m.titel}</span></button>`).join('')}</div></div></div></div>`;
    root.querySelector('#mehrZu').onclick = () => { root.innerHTML = ''; };
    root.querySelectorAll('[data-mehr]').forEach(b => { b.onclick = () => { root.innerHTML = ''; FCC.show(b.dataset.mehr); }; });
  }

  function build() {
    const nav = document.getElementById('modnav');
    if (!nav) return;
    nav.innerHTML = mods.map(m =>
      `<button type="button" class="${HAUPT.includes(m.id) ? '' : 'neben'}" data-mod="${m.id}"${m.id === cur ? ' aria-current="page"' : ''}>${m.icon || ''}${m.kurz ? `<span class="nl">${m.titel}</span><span class="nk">${m.kurz}</span>` : `<span>${m.titel}</span>`}</button>`
    ).join('') + `<button type="button" class="mehr" id="navMehr" aria-haspopup="dialog"${cur && !HAUPT.includes(cur) ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg><span>Mehr</span></button>`;
    nav.querySelector('#navMehr').onclick = mehr;
    nav.querySelectorAll('[data-mod]').forEach(b => { b.onclick = () => FCC.show(b.dataset.mod); });
  }

  // m = { id, titel, kurz (für die schmale Leiste am iPhone), el (id des Bereichs im HTML), order, icon (SVG), render() }
  FCC.register = m => {
    mods.push(m);
    mods.sort((a, b) => (a.order || 0) - (b.order || 0));
    build();
    if (wanted && m.id === wanted && cur !== wanted) FCC.show(wanted);
  };

  FCC.show = id => {
    const m = mods.find(x => x.id === id) || mods.find(x => x.id === cur) || mods[0];
    if (!m) return;
    if (m.id === id) wanted = null;
    cur = m.id;
    mods.forEach(x => { const el = document.getElementById(x.el); if (el) el.hidden = x.id !== cur; });
    build();
    try { history.replaceState(null, '', '#' + cur); } catch (e) {}
    if (m.render) m.render();
    window.scrollTo(0, 0);
  };

  FCC.current = () => cur;

  // Wird aufgerufen, sobald die Daten geladen sind
  FCC.ready = () => {
    const h = (location.hash || '').slice(1);
    wanted = h || 'uebersicht';
    FCC.show(wanted);
  };
})();
