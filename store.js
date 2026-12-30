// Speicher der Kundenkartei: Google Drive (echter Betrieb) oder Browser (Beispielmodus).
(function () {
  const C = window.FCC_CONFIG || {};
  // Mit fester Ordner-ID braucht die Kartei Zugriff auf Drive, weil sie den Ordner nicht selbst angelegt hat.
  const SCOPES = (C.ROOT_FOLDER_ID ? 'https://www.googleapis.com/auth/drive' : 'https://www.googleapis.com/auth/drive.file') +
    ' https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/contacts https://www.googleapis.com/auth/tasks';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const PEOPLE = 'https://people.googleapis.com/v1';
  const norm = s => String(s || '').toLowerCase().trim();
  const dig = s => String(s || '').replace(/\D/g, '').replace(/^(49|0)/, '');
  const sameKontakt = (a, b) => (a.kontaktId && a.kontaktId === b.kontaktId) ||
    (dig(a.telefon) && dig(a.telefon) === dig(b.telefon)) ||
    (norm(a.vorname) && norm(a.vorname) === norm(b.vorname) && norm(a.nachname) === norm(b.nachname));
  const API = 'https://www.googleapis.com/drive/v3';
  const UP = 'https://www.googleapis.com/upload/drive/v3';
  const CAL = 'https://www.googleapis.com/calendar/v3';
  const TASKS = 'https://tasks.googleapis.com/tasks/v1';
  const FOLDER = 'application/vnd.google-apps.folder';
  const INDEX = '_verzeichnis.json';

  const today = () => new Date().toISOString().slice(0, 10);
  const q = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  // Auffällige Ergebnisse, die in der Übersicht nicht untergehen sollen
  const liste = v => Array.isArray(v) ? v : (v ? [v] : []);
  function auffaellig(d) {
    const out = [];
    // Auswahlfelder können mehrere Werte haben (ältere Bögen: ein einzelner Wert)
    const treffer = (v, werte) => liste(v).filter(x => werte.includes(x)).join(', ');
    const rk = treffer(d.reaktion, ['Schwellung', 'starkes Nachbluten', 'Hautabriss', 'Pickelchen']);
    if (rk) out.push('Hautreaktion: ' + rk);
    const au = treffer(d.aufnahme, ['fleckig', 'schwach']);
    if (au) out.push('Pigmentaufnahme ' + au);
    const erg = treffer(liste(d.biegung).concat(liste(d.ergebnis)), ['zu schwach', 'zu stark']);
    if (erg) out.push('Ergebnis ' + erg);
    return out.join(', ');
  }

  function suchfelder(c) {
    const out = [
      c.telefon && 'Telefon: ' + c.telefon, c.email && 'E-Mail: ' + c.email, c.instagram && 'Instagram: @' + c.instagram,
      c.allergien && 'Allergien: ' + c.allergien, c.notiz && 'Notiz: ' + c.notiz,
      ...(c.dokumente || []).filter(d => !d.formular).map(d => 'Dokument: ' + d.name),
      ...(c.notizen || []).map(n => 'Notiz: ' + n.text)
    ];
    (c.behandlungen || []).forEach(x => {
      const d = x.daten || {};
      out.push(d.pigment1 && 'Pigment: ' + d.pigment1, d.charge1 && 'Charge: ' + d.charge1,
        d.pigment2 && 'Pigment: ' + d.pigment2, d.charge2 && 'Charge: ' + d.charge2,
        d.farbe && 'Farbe: ' + d.farbe, liste(d.technik).length && 'Technik: ' + liste(d.technik).join(', '),
        x.tfp && 'TFP-Model: ' + x.art, x.notizen && 'Notiz ' + x.art + ': ' + x.notizen, x.naechstes && 'Nächstes Mal: ' + x.naechstes);
    });
    return out.filter(Boolean).map(s => String(s).slice(0, 200));
  }

  // Kurzfassung eines Behandlungsbogens für die Auswertung (Einstellungen und Ergebnis)
  function kurzBogen(x) {
    const d = x.daten || {}, a = x.augen || {}, j = v => liste(v).join(', ');
    const o = { m: d.dauer, l1: d.lotion1, l2: d.lotion2, pad: [d.padL, d.padR].filter(Boolean).join(' / '),
      ws: [...new Set(liste((a.staerke || {}).L).concat(liste((a.staerke || {}).R)))].join(', '),
      hb: j(d.haut), te: j(d.technik), au: j(d.aufnahme), re: j(d.reaktion), er: j(liste(d.biegung).concat(liste(d.ergebnis))), ab: d.abgeheilt,
      pr: x.tfp ? '' : d.preis, wt: x.tfp ? d.preis : '', ch: [d.charge1, d.charge2].filter(Boolean).join(', ') };
    Object.keys(o).forEach(k => { if (!o[k]) delete o[k]; });
    return o;
  }

  // Kurzeintrag für die Kundenliste
  function entry(c, dateiId) {
    const last = [...(c.behandlungen || [])].sort((a, b) => b.datum.localeCompare(a.datum))[0];
    return {
      id: c.id, vorname: c.vorname, nachname: c.nachname, telefon: c.telefon || '', instagram: c.instagram || '', email: c.email || '',
      dateiId, ordnerId: c.ordnerId || '', kontaktId: c.kontaktId || '',
      letzte: last ? { datum: last.datum, art: last.art } : null,
      archiv: c.archiviert || '',
      // Kurzfassung für die Übersicht
      fragebogen: c.fragebogen || '', erstellt: c.erstellt || '',
      b: (c.behandlungen || []).map(x => ({ d: x.datum, a: x.art, t: liste((x.daten || {}).termin).join(', '), id: x.id,
        ...(x.tfp ? { tfp: 1 } : {}), z: (x.daten || {}).zufrieden || '', p: auffaellig(x.daten || {}), n: x.nachgefasst || '',
        nx: String(x.naechstes || '').slice(0, 300), r: kurzBogen(x) })),
      hk: liste(c.herkunft), bw: c.bewertung || {},
      // Einwilligungen in Kurzform (1 = ja, 0 = nein, fehlt = unbekannt) für Filter und Erinnerungs-Mails
      ew: window.FCC && FCC.einwilligungKurz ? FCC.einwilligungKurz(c) : {},
      pm: c.pflegeMail || '', em: (c.erinnerungsMails || []).slice(-1)[0] || '',
      // Suchtexte für die globale Suche (Telefon, Allergien, Notizen, Pigmente, Chargen …)
      // Brows-Reihe: Kurzform für Übersicht und Reiter
      w: (c.brows || []).map(x => window.FCC && FCC.browsKurz ? FCC.browsKurz(x) : { id: x.id, f: x.folge }),
      f: suchfelder(c), v: 6
    };
  }

  // Fotos vor dem Hochladen verkleinern (Handyfotos sind sonst 5–10 MB groß)
  async function compressImage(file, max, quality) {
    try {
      const bmp = await createImageBitmap(file);
      const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(bmp.width * s);
      cv.height = Math.round(bmp.height * s);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', quality));
      return blob || file;
    } catch (e) {
      return file;
    }
  }

  // ---------------- Google Drive ----------------
  const Drive = {
    mode: 'drive',
    token: null, expiry: 0, client: null,
    rootId: null, index: [], indexId: null, cache: {},

    loadGoogle() {
      return new Promise((res, rej) => {
        if (window.google && google.accounts && google.accounts.oauth2) return res();
        const s = document.createElement('script');
        s.src = 'https://accounts.google.com/gsi/client';
        s.onload = () => res();
        s.onerror = () => rej(new Error('Die Google-Anmeldung lädt nicht. Bitte Internetverbindung prüfen.'));
        document.head.append(s);
      });
    },

    async signIn() {
      await this.loadGoogle();
      if (!this.client) {
        this.client = google.accounts.oauth2.initTokenClient({ client_id: C.CLIENT_ID, scope: SCOPES, login_hint: C.LOGIN_HINT || undefined, callback: () => {} });
      }
      await new Promise((res, rej) => {
        this.client.callback = r => {
          if (r.error) return rej(new Error('Anmeldung nicht abgeschlossen.'));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES.split(' '))) {
            return rej(new Error('Bitte bei der Anmeldung alle Häkchen setzen (Drive, Kalender, Kontakte und Aufgaben). Tippe dann noch einmal auf „Mit Google anmelden“.'));
          }
          this.token = r.access_token;
          this.expiry = Date.now() + (Number(r.expires_in || 3600) - 120) * 1000;
          // Anmeldung merken, damit die Kartei beim nächsten Öffnen nicht erneut fragt (gilt etwa 1 Stunde)
          try { localStorage.setItem('fcc_tok', JSON.stringify({ t: this.token, e: this.expiry, sc: SCOPES })); } catch (e) {}
          res();
        };
        this.client.error_callback = e => rej(new Error(
          e && e.type === 'popup_closed' ? 'Das Anmeldefenster wurde geschlossen.' :
          'Anmeldung fehlgeschlagen. Ist ein Popup-Blocker aktiv?'));
        this.client.requestAccessToken({ prompt: '' });
      });
    },

    signOut() {
      try { if (this.token) google.accounts.oauth2.revoke(this.token, () => {}); } catch (e) {}
      try { if (this.mailTok && this.mailTok.t) google.accounts.oauth2.revoke(this.mailTok.t, () => {}); } catch (e) {}
      try { localStorage.removeItem('fcc_tok'); } catch (e) {}
      this.token = null; this.mailTok = null;
    },

    // Gemerkte Anmeldung laden; true, wenn sie noch gültig ist
    hasToken() {
      if (this.token && Date.now() < this.expiry) return true;
      try {
        const s = JSON.parse(localStorage.getItem('fcc_tok') || 'null');
        // Neue Berechtigung dazugekommen (z. B. Aufgaben): einmal neu anmelden
        if (s && s.t && Date.now() < s.e && s.sc === SCOPES) { this.token = s.t; this.expiry = s.e; return true; }
      } catch (e) {}
      return false;
    },

    async api(url, opts = {}, retry = true) {
      if (!this.hasToken()) await (this.onNeedLogin ? this.onNeedLogin() : this.signIn());
      const r = await fetch(url, { ...opts, headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + this.token } });
      if (r.status === 401 && retry) { this.token = null; try { localStorage.removeItem('fcc_tok'); } catch (e) {} return this.api(url, opts, false); }
      if (!r.ok) {
        let m = '';
        try { m = (await r.json()).error.message || ''; } catch (e) {}
        throw new Error('Google meldet einen Fehler (' + r.status + ')' + (m ? ': ' + m : ''));
      }
      return r;
    },
    async json(url, opts) { return (await this.api(url, opts)).json(); },

    async find(query) {
      const r = await this.json(`${API}/files?q=${encodeURIComponent(query)}&fields=files(id,name,parents,webViewLink)&pageSize=1000&spaces=drive`);
      return r.files || [];
    },

    async folder(name, parent) {
      const p = parent || 'root';
      const hit = (await this.find(`name='${q(name)}' and mimeType='${FOLDER}' and trashed=false and '${p}' in parents`))[0];
      if (hit) return hit.id;
      const r = await this.json(`${API}/files?fields=id`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, mimeType: FOLDER, parents: [p] })
      });
      return r.id;
    },

    async upload({ name, parent, mime, data, fileId }) {
      const b = 'fcc' + Math.random().toString(36).slice(2);
      const meta = fileId ? { name } : { name, parents: [parent] };
      const body = new Blob([
        `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${mime}\r\n\r\n`,
        data, `\r\n--${b}--`
      ]);
      const url = fileId
        ? `${UP}/files/${fileId}?uploadType=multipart&fields=id,name,webViewLink`
        : `${UP}/files?uploadType=multipart&fields=id,name,webViewLink`;
      return this.json(url, { method: fileId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body });
    },

    async start() {
      if (C.ROOT_FOLDER_ID) {
        try { await this.json(`${API}/files/${C.ROOT_FOLDER_ID}?fields=id`); }
        catch (e) { throw new Error('Der Kartei-Ordner in Google Drive ist nicht erreichbar. Grund laut Google: ' + e.message); }
        this.rootId = C.ROOT_FOLDER_ID;
      } else {
        this.rootId = await this.folder(C.ROOT_FOLDER_NAME || 'Facecolorconcept Kartei');
      }
      const f = (await this.find(`name='${INDEX}' and '${this.rootId}' in parents and trashed=false`))[0];
      if (f) {
        this.indexId = f.id;
        this.index = await (await this.api(`${API}/files/${f.id}?alt=media`)).json();
        // Ältere Verzeichnisse ohne Kurzfassung einmalig neu aufbauen
        if (this.index.some(e => e.v !== 6)) await this.rebuildIndex();
      } else {
        await this.rebuildIndex();
      }
      await this.ladeKontakte();
    },

    // Kundenliste = Akten in Drive + Google-Kontakte mit dem Label „Facecolorconcept“, die noch keine Akte haben
    // list(true) enthält auch archivierte Kundinnen; archivierte Akten werden nie gelöscht
    list(mitArchiv) {
      const extra = (this.kontakte || []).filter(k => !this.index.some(e => sameKontakt(e, k)))
        .map(k => ({ ...k, id: 'k_' + k.kontaktId.split('/').pop(), nurKontakt: true, letzte: null }));
      return (mitArchiv ? this.index : this.index.filter(e => !e.archiv)).concat(extra);
    },

    async writeIndex() {
      const r = await this.upload({ name: INDEX, parent: this.rootId, mime: 'application/json', data: JSON.stringify(this.index), fileId: this.indexId });
      this.indexId = r.id;
    },

    // Liest alle Akten neu ein, z. B. wenn auf einem zweiten Gerät gespeichert wurde
    // Übernimmt dabei auch Akten aus der alten Apps-Script-Kartei (kundenakte.json); die alte Datei bleibt liegen.
    async rebuildIndex() {
      const read = async id => (await this.api(`${API}/files/${id}?alt=media`)).json();
      const folders = await this.find(`'${this.rootId}' in parents and mimeType='${FOLDER}' and trashed=false`);
      this.index = [];
      for (const f of folders) {
        if (['Administration', 'Belege', 'Rechnungen'].includes(f.name)) continue; // keine Kundinnen-Ordner
        try {
          const files = await this.find(`'${f.id}' in parents and trashed=false and (name='kundin.json' or name='kundenakte.json')`);
          const neu = files.find(x => x.name === 'kundin.json');
          const alt = files.find(x => x.name === 'kundenakte.json');
          if (neu) {
            const c = await read(neu.id);
            c.ordnerId = f.id;
            this.index.push(entry(c, neu.id));
          } else if (alt) {
            const o = await read(alt.id);
            const info = [o.treatmentCategory, o.treatmentDate ? 'am ' + o.treatmentDate : ''].filter(Boolean).join(' ');
            const c = {
              id: o.id || uid(), vorname: o.firstName || '', nachname: o.lastName || f.name,
              telefon: o.phone || '', email: o.email || '', allergien: o.allergies || '',
              blutverduenner: '', fragebogen: '',
              notiz: [o.notes, info ? 'Aus der alten Kartei: ' + info : ''].filter(Boolean).join('\n'),
              dokumente: [], behandlungen: [], altdaten: o,
              ordnerId: f.id,
              fotosId: await this.folder('Bilder_Vorher_Nachher', f.id),
              dokuId: await this.folder('Dokumente_Rechnungen', f.id)
            };
            const r = await this.upload({ name: 'kundin.json', parent: f.id, mime: 'application/json', data: JSON.stringify(c, null, 1) });
            this.index.push(entry(c, r.id));
          }
        } catch (e) {}
      }
      await this.writeIndex();
      await this.ladeKontakte();
    },

    async load(e) {
      if (e.nurKontakt) {
        return { id: e.id, kontaktId: e.kontaktId, vorname: e.vorname, nachname: e.nachname, telefon: e.telefon, email: e.email,
          allergien: '', blutverduenner: '', fragebogen: '', notiz: '', dokumente: [], behandlungen: [] };
      }
      return (await this.api(`${API}/files/${e.dateiId}?alt=media`)).json();
    },

    async save(c) {
      try { await this.pushKontakt(c); } catch (e) { console.warn('Google Kontakte:', e.message); }
      if (!c.ordnerId) c.ordnerId = await this.folder(`${c.nachname}_${c.vorname}_${c.id.slice(-4)}`, this.rootId);
      if (!c.fotosId) c.fotosId = await this.folder('fotos', c.ordnerId);
      if (!c.dokuId) c.dokuId = await this.folder('dokumente', c.ordnerId);
      const e = this.index.find(x => x.id === c.id);
      const r = await this.upload({ name: 'kundin.json', parent: c.ordnerId, mime: 'application/json', data: JSON.stringify(c, null, 1), fileId: e && e.dateiId });
      const ne = entry(c, r.id);
      if (e) Object.assign(e, ne); else this.index.push(ne);
      await this.writeIndex();
    },

    async addPhoto(c, file, name) {
      if (!c.fotosId) await this.save(c);
      const blob = await compressImage(file, 2000, 0.85);
      const r = await this.upload({ name, parent: c.fotosId, mime: blob.type || 'image/jpeg', data: blob });
      return { fileId: r.id, link: r.webViewLink || '' };
    },

    async photoUrl(p) {
      if (this.cache[p.fileId]) return this.cache[p.fileId];
      const b = await (await this.api(`${API}/files/${p.fileId}?alt=media`)).blob();
      return (this.cache[p.fileId] = URL.createObjectURL(b));
    },

    async addDoc(c, file) {
      if (file.size > 5 * 1024 * 1024) throw new Error('Die Datei ist größer als 5 MB. Bitte verkleinern oder direkt in Drive ablegen.');
      if (!c.dokuId) await this.save(c);
      const r = await this.upload({ name: file.name, parent: c.dokuId, mime: file.type || 'application/octet-stream', data: file });
      return { fileId: r.id, name: r.name, link: r.webViewLink || '', datum: today() };
    },

    // Dokumente einer Kundin (dokumente.js): ablegen, Name ändern, laden, in eine andere Akte legen, Text erkennen
    async dokHoch(c, blob, name) {
      if (!c.dokuId) await this.save(c);
      const r = await this.upload({ name, parent: c.dokuId, mime: blob.type || 'application/octet-stream', data: blob });
      return { fileId: r.id, link: r.webViewLink || '' };
    },
    async dokName(fileId, name) { await this.json(`${API}/files/${fileId}?fields=id`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) }); },
    async dokDatei(fileId) { return (await this.api(`${API}/files/${fileId}?alt=media`)).blob(); },
    async dokZiehen(fileId, c) {
      if (!c.dokuId) await this.save(c);
      const alt = ((await this.json(`${API}/files/${fileId}?fields=parents`)).parents || []).filter(p => p !== c.dokuId);
      await this.json(`${API}/files/${fileId}?fields=id&addParents=${encodeURIComponent(c.dokuId)}${alt.length ? '&removeParents=' + encodeURIComponent(alt.join(',')) : ''}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    },
    async dokText(blob) { return this.texterkennung(blob, await this.adminOrdner()); },

    // In den Drive-Papierkorb legen (30 Tage wiederherstellbar), z. B. wenn eine Einwilligung zurückgezogen wurde
    async trash(fileId) {
      await this.api(`${API}/files/${fileId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });
    },

    // ---------- Ordner „Administration“: Einstellungen, Material, Anzahlungen (je eine JSON-Datei) ----------
    // Die Kartei liest den Ordner nie als Kundinnen-Akte (siehe rebuildIndex).
    async adminOrdner() {
      if (!this.adminId) this.adminId = await this.folder('Administration', this.rootId);
      return this.adminId;
    },
    async adminLesen(name, leer) {
      const ord = await this.adminOrdner();
      this.adminIds = this.adminIds || {};
      if (!this.adminIds[name]) { const f = (await this.find(`name='${q(name)}' and '${ord}' in parents and trashed=false`))[0]; if (f) this.adminIds[name] = f.id; }
      if (!this.adminIds[name]) return leer === undefined ? null : JSON.parse(JSON.stringify(leer));
      return (await this.api(`${API}/files/${this.adminIds[name]}?alt=media`)).json();
    },
    async adminSchreiben(name, obj) {
      const ord = await this.adminOrdner();
      this.adminIds = this.adminIds || {};
      if (!this.adminIds[name]) await this.adminLesen(name);
      const r = await this.upload({ name, parent: ord, mime: 'application/json', data: JSON.stringify(obj, null, 1), fileId: this.adminIds[name] });
      this.adminIds[name] = r.id;
    },

    // ---------- Belege (Ausgaben): eigener Ordner „Belege“, getrennt von allen Kundinnen-Ordnern ----------
    async belegOrdner(unter) {
      this.belegIds = this.belegIds || {};
      if (!this.belegIds['']) this.belegIds[''] = await this.folder('Belege', this.rootId);
      if (!this.belegIds[unter]) this.belegIds[unter] = await this.folder(unter, this.belegIds['']);
      return this.belegIds[unter];
    },
    async belegAblegen(name, blob, unter) {
      const r = await this.upload({ name, parent: await this.belegOrdner(unter), mime: blob.type || 'application/octet-stream', data: blob });
      return { fileId: r.id, link: r.webViewLink || '' };
    },
    async belegUmbenennen(fileId, name, unter) {
      const ziel = await this.belegOrdner(unter);
      const alt = ((await this.json(`${API}/files/${fileId}?fields=parents`)).parents || []).filter(p => p !== ziel);
      await this.json(`${API}/files/${fileId}?fields=id&addParents=${encodeURIComponent(ziel)}${alt.length ? '&removeParents=' + encodeURIComponent(alt.join(',')) : ''}`,
        { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
    },
    async belegDatei(fileId) { return (await this.api(`${API}/files/${fileId}?alt=media`)).blob(); },
    // Texterkennung über das eigene Google Drive: Drive wandelt Foto oder PDF in ein vorübergehendes Textdokument um,
    // die Kartei liest den Text und löscht das Textdokument sofort wieder. Kein anderer Dienst bekommt den Beleg zu sehen.
    async texterkennung(blob, ordner) {
      const b = 'fcc' + Math.random().toString(36).slice(2); const ord = ordner || await this.belegOrdner('Eingang');
      const meta = { name: '_Texterkennung (wird gelöscht)', mimeType: 'application/vnd.google-apps.document', parents: [ord] };
      const body = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${blob.type || 'image/jpeg'}\r\n\r\n`, blob, `\r\n--${b}--`]);
      let id = '';
      for (let n = 0; !id; n++) {
        try { id = (await this.json(`${UP}/files?uploadType=multipart&ocrLanguage=de&fields=id`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body })).id; }
        catch (e) { if (n >= 2 || !/\((403|429|5\d\d)\)/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 1500 * (n + 1))); }
      }
      try { return await (await this.api(`${API}/files/${id}/export?mimeType=${encodeURIComponent('text/plain')}`)).text(); }
      finally { try { await this.api(`${API}/files/${id}`, { method: 'DELETE' }); } catch (e) { try { await this.trash(id); } catch (x) {} } }
    },

    // ---------- Sicherung: alle Dateien im Kartei-Ordner (mit Unterordnern) ----------
    async alleDateien(fortschritt) {
      const out = [];
      const gehe = async (ordner, pfad) => {
        let page = '';
        do {
          const r = await this.json(`${API}/files?q=${encodeURIComponent(`'${ordner}' in parents and trashed=false`)}&fields=${encodeURIComponent('nextPageToken,files(id,name,mimeType,size,modifiedTime)')}&pageSize=1000&spaces=drive${page ? '&pageToken=' + encodeURIComponent(page) : ''}`);
          for (const f of r.files || []) {
            if (f.mimeType === FOLDER) await gehe(f.id, pfad + f.name + '/');
            else if (!/^application\/vnd\.google-apps\./.test(f.mimeType)) { out.push({ id: f.id, name: f.name, pfad: pfad + f.name, groesse: Number(f.size || 0), geaendert: f.modifiedTime || '' }); if (fortschritt) fortschritt(out.length); }
          }
          page = r.nextPageToken || '';
        } while (page);
      };
      await gehe(this.rootId, '');
      return out;
    },
    async dateiLaden(f) { return new Uint8Array(await (await this.api(`${API}/files/${f.id}?alt=media`)).arrayBuffer()); },

    // ---------- Google Kontakte ----------
    async kontaktGruppe() {
      if (this.gruppe) return this.gruppe;
      const name = C.KONTAKT_LABEL || 'Facecolorconcept';
      const r = await this.json(`${PEOPLE}/contactGroups?pageSize=1000&groupFields=name,groupType`);
      let g = (r.contactGroups || []).find(x => x.groupType === 'USER_CONTACT_GROUP' && (x.name === name || x.formattedName === name));
      if (!g) {
        g = await this.json(`${PEOPLE}/contactGroups`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contactGroup: { name } }) });
      }
      return (this.gruppe = g.resourceName);
    },

    async ladeKontakte() {
      try {
        const g = await this.kontaktGruppe();
        const r = await this.json(`${PEOPLE}/${g}?maxMembers=1000`);
        const ids = r.memberResourceNames || [];
        const people = [];
        for (let i = 0; i < ids.length; i += 200) {
          const qs = ids.slice(i, i + 200).map(x => 'resourceNames=' + encodeURIComponent(x)).join('&');
          const b = await this.json(`${PEOPLE}/people:batchGet?${qs}&personFields=names,phoneNumbers,emailAddresses`);
          (b.responses || []).forEach(x => { if (x.person) people.push(x.person); });
        }
        this.kontakte = people.map(p => {
          const n = (p.names || [])[0] || {};
          return {
            kontaktId: p.resourceName, vorname: n.givenName || '', nachname: n.familyName || n.displayName || '(ohne Namen)',
            telefon: ((p.phoneNumbers || [])[0] || {}).value || '', email: ((p.emailAddresses || [])[0] || {}).value || ''
          };
        });
        this.kontaktFehler = '';
      } catch (e) {
        this.kontakte = [];
        this.kontaktFehler = e.message;
      }
    },

    // Legt die Kundin in Google Kontakte an (Label „Facecolorconcept“) oder ergänzt Telefon/E-Mail beim bestehenden Kontakt.
    async pushKontakt(c) {
      const send = (url, method, data) => this.json(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      if (!c.kontaktId) {
        const m = (this.kontakte || []).find(k => sameKontakt(k, c));
        if (m) c.kontaktId = m.kontaktId;
      }
      const names = [{ givenName: c.vorname, familyName: c.nachname }];
      if (!c.kontaktId) {
        const p = { names };
        if (c.telefon) p.phoneNumbers = [{ value: c.telefon, type: 'mobile' }];
        if (c.email) p.emailAddresses = [{ value: c.email }];
        const r = await send(`${PEOPLE}/people:createContact?personFields=names`, 'POST', p);
        c.kontaktId = r.resourceName;
        await send(`${PEOPLE}/${await this.kontaktGruppe()}/members:modify`, 'POST', { resourceNamesToAdd: [c.kontaktId] });
        return;
      }
      const p = await this.json(`${PEOPLE}/${c.kontaktId}?personFields=names,phoneNumbers,emailAddresses`);
      const phones = p.phoneNumbers || [], mails = p.emailAddresses || [];
      if (c.telefon && !phones.some(x => dig(x.value) === dig(c.telefon))) phones.unshift({ value: c.telefon, type: 'mobile' });
      if (c.email && !mails.some(x => norm(x.value) === norm(c.email))) mails.unshift({ value: c.email });
      await send(`${PEOPLE}/${c.kontaktId}:updateContact?updatePersonFields=names,phoneNumbers,emailAddresses`, 'PATCH',
        { etag: p.etag, names, phoneNumbers: phones, emailAddresses: mails });
    },

    // ---------- Google Tasks (Aufgaben) ----------
    // Liest alle offenen Aufgaben aus allen Listen; neue Aufgaben landen in „Meine Aufgaben“
    async aufgaben() {
      const lists = (await this.json(`${TASKS}/users/@me/lists?maxResults=100`)).items || [];
      const out = [];
      for (const l of lists) {
        let page = '';
        do {
          const r = await this.json(`${TASKS}/lists/${encodeURIComponent(l.id)}/tasks?showCompleted=false&showHidden=false&maxResults=100${page ? '&pageToken=' + encodeURIComponent(page) : ''}`);
          (r.items || []).forEach(t => { if (t.title || t.notes) out.push({ ...t, liste: l.id, listeName: l.title }); });
          page = r.nextPageToken || '';
        } while (page);
      }
      return out;
    },
    async aufgabeNeu(t) {
      return { ...(await this.json(`${TASKS}/lists/@default/tasks`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(t) })), liste: '@default' };
    },
    async aufgabeAendern(liste, id, felder) {
      return this.json(`${TASKS}/lists/${encodeURIComponent(liste)}/tasks/${encodeURIComponent(id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(felder) });
    },
    async aufgabeLoeschen(liste, id) {
      await this.api(`${TASKS}/lists/${encodeURIComponent(liste)}/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
    // Erinnerung = kurzer Kalendertermin mit Mitteilung genau zur gewünschten Zeit
    async erinnerung(titel, wann, text) {
      const [d, h] = wann.split('T');
      const end = new Date(wann + ':00'); end.setMinutes(end.getMinutes() + 15);
      const pad = n => String(n).padStart(2, '0');
      const endS = `${end.getFullYear()}-${pad(end.getMonth() + 1)}-${pad(end.getDate())}T${pad(end.getHours())}:${pad(end.getMinutes())}:00`;
      const r = await this.json(`${CAL}/calendars/primary/events`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: titel, description: text, start: { dateTime: `${d}T${h}:00`, timeZone: 'Europe/Berlin' }, end: { dateTime: endS, timeZone: 'Europe/Berlin' },
          reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] } })
      });
      return r.id;
    },
    async erinnerungWeg(id) {
      try { await this.api(`${CAL}/calendars/primary/events/${encodeURIComponent(id)}`, { method: 'DELETE' }); }
      catch (e) { if (!/\((404|410)\)/.test(e.message)) throw e; }
    },

    // ---------- E-Mail über Gmail (nur Senden) ----------
    // Eigene Erlaubnis, die erst beim ersten Versand abgefragt wird. Die normale Anmeldung bleibt davon unberührt.
    // Wichtig für Safari (iPad/iPhone): Das Google-Fenster muss im selben Moment wie der Tipp aufgehen.
    // Deshalb kein await davor, wenn das Google-Skript nach der Anmeldung schon geladen ist.
    mailToken() {
      if (this.mailTok && Date.now() < this.mailTok.e) return Promise.resolve(this.mailTok.t);
      const MAIL = 'https://www.googleapis.com/auth/gmail.send';
      const los = () => new Promise((res, rej) => {
        const cl = google.accounts.oauth2.initTokenClient({ client_id: C.CLIENT_ID, scope: MAIL, include_granted_scopes: true, login_hint: C.LOGIN_HINT || undefined,
          callback: r => {
            if (r.error) return rej(new Error('Die Erlaubnis zum Senden wurde nicht erteilt.'));
            if (!google.accounts.oauth2.hasGrantedAllScopes(r, MAIL)) return rej(new Error('Bitte beim Google-Fenster das Häkchen „E-Mails in Ihrem Namen senden“ setzen.'));
            this.mailTok = { t: r.access_token, e: Date.now() + (Number(r.expires_in || 3600) - 120) * 1000 };
            res(r.access_token);
          },
          error_callback: e => rej(new Error(e && e.type === 'popup_closed' ? 'Das Google-Fenster wurde geschlossen.' : 'Google-Fenster konnte nicht geöffnet werden. Bitte noch einmal auf „Senden“ tippen. Hilft das nicht: Popup-Blocker für die Kartei ausschalten.')) });
        cl.requestAccessToken({ prompt: '' });
      });
      if (window.google && google.accounts && google.accounts.oauth2) return los();
      return this.loadGoogle().then(los);
    },
    // Adresse des angemeldeten Kontos (Absender)
    async absender() {
      if (this._absender) return this._absender;
      const r = await this.json(`${API}/about?fields=user(emailAddress)`);
      return (this._absender = (r.user && r.user.emailAddress) || '');
    },
    async mailSenden({ an, betreff, text, anhang }) {
      if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(String(an || ''))) throw new Error('Ungültige E-Mail-Adresse: ' + String(an || '').slice(0, 60));
      const tok = await this.mailToken();
      const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s).replace(/.{76}/g, '$&\r\n'); };
      const utf8b64 = t => btoa(unescape(encodeURIComponent(t)));
      const kopf = t => '=?UTF-8?B?' + utf8b64(t) + '?=';
      const grenze = 'fcc' + Math.random().toString(36).slice(2);
      // Ohne Anhang (z. B. Pflegehinweise, Erinnerungen) nur Text
      const mime = (anhang ? [
        `To: ${an}`, `Subject: ${kopf(betreff)}`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${grenze}"`, '',
        `--${grenze}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', utf8b64(text).replace(/.{76}/g, '$&\r\n'), '',
        `--${grenze}`, `Content-Type: ${/^[\w.+-]+\/[\w.+-]+$/.test(anhang.typ || '') ? anhang.typ : 'application/pdf'}; name="${kopf(anhang.name)}"`, `Content-Disposition: attachment; filename="${kopf(anhang.name)}"`, 'Content-Transfer-Encoding: base64', '',
        await b64(anhang.blob), '', `--${grenze}--`, ''
      ] : [
        `To: ${an}`, `Subject: ${kopf(betreff)}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
        utf8b64(text).replace(/.{76}/g, '$&\r\n'), ''
      ]).join('\r\n');
      const roh = utf8b64(mime).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: roh }) });
      if (!r.ok) {
        if (r.status === 401) this.mailTok = null;
        let m = ''; try { m = (await r.json()).error.message || ''; } catch (e) {}
        if (r.status === 403 && /has not been used|disabled/i.test(m)) throw new Error('Die Gmail-Schnittstelle ist bei Google noch nicht eingeschaltet. Anleitung in der Hilfe unter „Formulare und Unterschrift“.');
        throw new Error('Gmail meldet einen Fehler (' + r.status + ')' + (m ? ': ' + m : ''));
      }
      return r.json();
    },

    // Termine aus dem Google Kalender lesen (auch Online-Buchungen über die Google-Terminbuchung). Nur lesen, nichts ändern.
    async termine(von, bis) {
      const out = [];
      let page = '';
      for (let i = 0; i < 5; i++) {
        const u = `${CAL}/calendars/primary/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=${encodeURIComponent(von.toISOString())}&timeMax=${encodeURIComponent(bis.toISOString())}` +
          '&fields=' + encodeURIComponent('nextPageToken,items(id,status,summary,description,location,start,end,attendees(email,displayName,self,responseStatus),htmlLink,eventType)') + (page ? '&pageToken=' + encodeURIComponent(page) : '');
        const r = await this.json(u);
        (r.items || []).forEach(x => { if (x.status !== 'cancelled') out.push(x); });
        if (!r.nextPageToken) break;
        page = r.nextPageToken;
      }
      return out;
    },

    async remind(title, date, desc) {
      const end = new Date(date + 'T12:00');
      end.setDate(end.getDate() + 1);
      await this.json(`${CAL}/calendars/primary/events`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: title, description: desc, start: { date }, end: { date: end.toISOString().slice(0, 10) } })
      });
    }
  };

  // ---------------- Beispielmodus (nur im Browser) ----------------
  const Demo = {
    mode: 'demo', key: 'fcc_demo_v2', data: [],
    async signIn() {},
    signOut() {},
    hasToken() { return true; },
    async start() {
      try { this.data = JSON.parse(localStorage.getItem(this.key)) || null; } catch (e) { this.data = null; }
      if (!this.data) this.data = JSON.parse(JSON.stringify(window.FCC_DEMO || []));
    },
    persist() { try { localStorage.setItem(this.key, JSON.stringify(this.data)); } catch (e) {} },
    list(mitArchiv) { const l = this.data.map(c => entry(c, c.id)); return mitArchiv ? l : l.filter(e => !e.archiv); },
    async rebuildIndex() {},
    async load(e) { return JSON.parse(JSON.stringify(this.data.find(c => c.id === e.id))); },
    async save(c) {
      const copy = JSON.parse(JSON.stringify(c));
      const i = this.data.findIndex(x => x.id === c.id);
      if (i >= 0) this.data[i] = copy; else this.data.push(copy);
      this.persist();
    },
    async addPhoto(c, file) {
      const blob = await compressImage(file, 700, 0.7);
      const data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
      return { fileId: 'demo_' + Date.now(), data };
    },
    async photoUrl(p) { return p.data || ''; },
    async addDoc(c, file) { return { fileId: 'demo_' + Date.now(), name: file.name, link: '', datum: today() }; },
    async dokHoch(c, blob) { const id = 'demod_' + uid(); this.belege[id] = blob; return { fileId: id, link: '' }; },
    async dokName() {},
    async dokDatei(id) { if (!this.belege[id]) throw new Error('Im Beispielmodus ist die Datei nach dem Neuladen weg.'); return this.belege[id]; },
    async dokZiehen() {},
    async dokText() { await new Promise(r => setTimeout(r, 200)); return window.FCC_DEMO_TEXT || ''; },
    async trash() {},
    // Administration im Beispielmodus: nur im Browser
    async adminLesen(name, leer) { try { const v = JSON.parse(localStorage.getItem('fcc_demo_admin_' + name)); if (v != null) return v; } catch (e) {} return leer === undefined ? null : JSON.parse(JSON.stringify(leer)); },
    async adminSchreiben(name, obj) { try { localStorage.setItem('fcc_demo_admin_' + name, JSON.stringify(obj)); } catch (e) {} },
    // Belege im Beispielmodus: Dateien bleiben nur bis zum Neuladen im Speicher, keine Texterkennung
    belege: {},
    async belegAblegen(name, blob) { const id = 'demob_' + uid(); this.belege[id] = blob; return { fileId: id, link: '' }; },
    async belegUmbenennen() {},
    async belegDatei(id) { if (!this.belege[id]) throw new Error('Im Beispielmodus ist die Datei nach dem Neuladen weg.'); return this.belege[id]; },
    async texterkennung() { await new Promise(r => setTimeout(r, 300)); return ''; },
    // Sicherung im Beispielmodus: Akten als JSON, Fotos aus dem Browser
    async alleDateien() {
      const out = [{ id: 'idx', name: '_verzeichnis.json', pfad: '_verzeichnis.json', daten: JSON.stringify(this.list(true)) }];
      this.data.forEach(c => {
        const ord = `${c.nachname}_${c.vorname}_${String(c.id).slice(-4)}/`;
        out.push({ id: c.id, name: 'kundin.json', pfad: ord + 'kundin.json', daten: JSON.stringify(c, null, 1) });
        const fotos = (c.fotos || []).concat(...(c.behandlungen || []).map(b => b.fotos || []));
        fotos.filter(p => p.data).forEach((p, i) => out.push({ id: p.fileId, name: `foto_${i + 1}.jpg`, pfad: ord + `fotos/foto_${i + 1}.jpg`, daten: p.data }));
      });
      Object.keys(localStorage).filter(k => k.startsWith('fcc_demo_admin_')).forEach(k => out.push({ id: k, name: k.slice(15), pfad: 'Administration/' + k.slice(15), daten: localStorage.getItem(k) }));
      out.forEach(f => { f.groesse = String(f.daten).length; });
      return out;
    },
    async dateiLaden(f) {
      const d = String(f.daten);
      if (d.startsWith('data:')) { const b = atob(d.split(',')[1]); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
      return new TextEncoder().encode(d);
    },
    // Aufgaben im Beispielmodus: nur im Browser
    tk: 'fcc_demo_tasks',
    _t() { try { return JSON.parse(localStorage.getItem(this.tk)) || null; } catch (e) { return null; } },
    _ts(l) { try { localStorage.setItem(this.tk, JSON.stringify(l)); } catch (e) {} },
    async aufgaben() {
      let l = this._t();
      if (!l) {
        const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10) + 'T00:00:00.000Z'; };
        l = [{ id: 't1', title: 'Pigmente nachbestellen', due: d(1), notes: '', status: 'needsAction' },
          { id: 't2', title: 'Rückruf wegen Nachbehandlung', due: d(0), notes: '— Kartei: k=demo2', status: 'needsAction' },
          { id: 't3', title: 'Steuerunterlagen sortieren', due: d(-2), notes: '', status: 'needsAction' },
          { id: 't4', title: 'Neue Lash-Lift-Pads testen', notes: '', status: 'needsAction' }];
        this._ts(l);
      }
      return l.filter(t => t.status !== 'completed').map(t => ({ ...t, liste: '@default', listeName: 'Meine Aufgaben' }));
    },
    async aufgabeNeu(t) { const l = this._t() || []; const n = { ...t, id: 't' + Date.now(), status: 'needsAction' }; l.push(n); this._ts(l); return { ...n, liste: '@default' }; },
    async aufgabeAendern(liste, id, f) { const l = this._t() || []; const t = l.find(x => x.id === id); if (t) Object.assign(t, f); this._ts(l); return t; },
    async aufgabeLoeschen(liste, id) { this._ts((this._t() || []).filter(x => x.id !== id)); },
    async erinnerung() { return 'demo_' + Date.now(); },
    async absender() { return 'info@facecolorconcept.de (Beispielmodus)'; },
    async mailSenden() { await new Promise(r => setTimeout(r, 400)); return { id: 'demo' }; },
    async erinnerungWeg() {},
    async remind() {},
    // Beispieltermine für den Kalender (relativ zu heute)
    async termine(von, bis) {
      const mo = new Date(); mo.setHours(0, 0, 0, 0); mo.setDate(mo.getDate() - ((mo.getDay() + 6) % 7));
      const t = (tag, h, m, dauer, summary, mail) => { const s = new Date(mo); s.setDate(s.getDate() + tag); s.setHours(h, m); const e = new Date(s.getTime() + dauer * 6e4);
        return { id: 'demo' + tag + h, summary, start: { dateTime: s.toISOString() }, end: { dateTime: e.toISOString() }, attendees: mail ? [{ email: 'info@facecolorconcept.de', self: true }, { email: mail }] : [] }; };
      const ich = this.data[0] || {}; const mail0 = ich.email || 'laura@example.com';
      const l = [t(0, 10, 0, 90, 'Lash Lift (' + ((ich.vorname || 'Laura') + ' ' + (ich.nachname || '')).trim() + ')', mail0), t(1, 14, 0, 180, 'Powder Brows Ersttermin (Mia Neumann)', 'mia.neumann@example.com'),
        t(2, 9, 30, 60, 'Brow Lift (' + ((ich.vorname || 'Laura') + ' ' + (ich.nachname || '')).trim() + ')', mail0), t(3, 16, 0, 45, 'Waxing Oberlippe (Sophie Krämer)', 'sophie@example.com'), t(4, 11, 0, 30, 'Steuerbüro', '')];
      return l.filter(x => new Date(x.end.dateTime) > von && new Date(x.start.dateTime) < bis);
    }
  };

  Drive.bildKlein = Demo.bildKlein = compressImage; // für Belegfotos (belege.js)
  window.Store = C.CLIENT_ID ? Drive : Demo;
})();
