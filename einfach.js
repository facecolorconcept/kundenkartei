// Bausteine für eine ruhige Oberfläche: aufklappbare Bereiche und die kurze Leiste am iPhone.
// Regel: Zuerst steht, was man jetzt braucht. Alles andere liegt einen Tipp entfernt.
(function () {
  'use strict';
  const FCC = window.FCC = window.FCC || {};
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const offen = {}; // gemerkt bis zum Neuladen, damit nach dem Speichern nichts zuklappt
  // o: { k: Schlüssel, t: Titel, u: Untertitel, auf: anfangs offen, karte: als eigene Karte }
  FCC.falt = (o, inhalt) => `<details class="falt ${o.karte ? 'panel card' : ''}" data-falt="${esc(o.k)}" ${(o.k in offen ? offen[o.k] : o.auf) ? 'open' : ''}><summary><span class="falt-t">${esc(o.t)}</span>${o.u ? `<span class="cmeta">${esc(o.u)}</span>` : ''}</summary><div class="falt-i">${inhalt}</div></details>`;
  FCC.faltAuf = k => { offen[k] = true; document.querySelectorAll('details.falt').forEach(d => { if (d.dataset.falt === k) d.open = true; }); };
  document.addEventListener('toggle', e => { const d = e.target; if (d.dataset && d.dataset.falt && d.isConnected) offen[d.dataset.falt] = d.open; }, true);

  const css = document.createElement('style');
  css.textContent = `
    .falt>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:4px 12px;min-height:44px;flex-wrap:wrap;padding-right:28px;position:relative}
    .falt>summary::-webkit-details-marker{display:none}
    .falt>summary::after{content:"";position:absolute;right:6px;top:50%;width:9px;height:9px;margin-top:-7px;border:solid var(--rose-ink);border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .15s}
    .falt[open]>summary::after{transform:rotate(225deg);margin-top:-2px}
    .falt>summary:focus-visible{outline:2px solid var(--rose);outline-offset:3px;border-radius:8px}
    .falt-t{font-weight:500;color:var(--rose-ink)}.falt.card>summary .falt-t{font-family:var(--display);font-size:22px;font-weight:600;color:var(--ink)}
    .falt.card{padding-block:10px}.falt.card>.falt-i{padding-bottom:8px}.falt-i{padding-top:6px}
    .falt .dcol .panel,.falt-i>.kpis .panel{background:var(--bg)}
    .wrap>.falt{margin-top:12px;border-top:1px solid var(--line);padding-top:6px}
    /* Akte */
    .akte-kontakt{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.akte-kontakt .btn{display:inline-flex;align-items:center;gap:7px;text-decoration:none}.akte-kontakt svg{width:18px;height:18px}
    .akte-kopf{flex-wrap:nowrap!important;align-items:flex-start}.akte-kopf>div:first-child{min-width:0;overflow-wrap:anywhere}#schnellFilter{display:grid;grid-template-columns:1fr 1fr;gap:8px}#schnellFilter[hidden]{display:none}#schnellFilter .re-select{width:100%;min-width:0}@media(max-width:520px){.akte-kontakt .btn{flex:1 1 0;justify-content:center;padding-inline:8px}}
    .akte-ges{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.akte-ges .pill{font-size:13px;padding:4px 10px}
    .akte-tabs{display:flex;gap:4px;background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:4px}
    .akte-tabs button{flex:1 1 0;min-width:0;border:0;background:transparent;color:var(--muted);font:inherit;font-size:14.5px;font-weight:500;min-height:44px;border-radius:10px;padding:4px 2px;cursor:pointer}
    .akte-tabs button[aria-selected="true"]{background:var(--rose-soft);color:var(--rose-ink)}.akte-tabs small{font-size:12px;opacity:.8;font-weight:400}
    .akte-teil{display:flex;flex-direction:column;gap:16px;min-width:0}.akte-teil[hidden],.akte-teil>div:empty{display:none}
    .zeile{border:0;background:none;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:44px;width:100%}.zeile:hover b{color:var(--rose-ink)}
    .docs li>.zeile{flex:1 1 200px;width:auto;min-width:0}
    @media(max-width:600px){.akte-tabs button{font-size:13px}.docs li.eng{flex-wrap:nowrap}.docs li.eng>.zeile{flex:1 1 0}}
    @media(max-width:820px){main.has-detail .ktoggle{display:none}}
    /* Kurze Leiste am iPhone: vier Bereiche und „Mehr“ */
    .modnav .mehr{display:none}
    @media(max-width:600px){.modnav button.neben{display:none}.modnav button.mehr{display:flex}.modnav button{font-size:12px!important;min-width:0}.modnav button span{hyphens:manual!important;-webkit-hyphens:manual!important;white-space:nowrap!important}}
    .mehr-k{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:16px 0}.mehr-k button{display:flex;align-items:center;gap:12px;min-height:68px;padding:12px 14px;text-align:left;font:inherit;font-weight:500;color:var(--ink);cursor:pointer}.mehr-k svg{width:26px;height:26px;color:var(--rose-ink);flex-shrink:0}
    /* Kurze Felder nebeneinander statt untereinander */
    @media(max-width:520px){.grid2.kurz{grid-template-columns:1fr 1fr}.grid2.kurz>.full{grid-column:1/-1}}
    .re-aktionen.re-zwei{grid-template-columns:1fr 1fr}.re-neben{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.re-neben .re-gross{min-height:0}`;
  document.head.append(css);
})();
