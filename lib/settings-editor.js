'use strict';

// Einstellungs-Editor – EINE Quelle für App (Einstellungen) und Website (/admin).
// Camping-Website/lib/settings-editor.js ist eine Kopie dieser Datei – in beiden Repos gleich halten.
// Bringt sein eigenes CSS mit (Klassen set-*), damit er in App und Website gleich aussieht.
//
//   const editor = SettingsEditor.mount(container, {
//     load: async () => ({ settings, guestMailDefaults, guestMailPlaceholders }),
//     save: async (changes) => ({ settings }),   // bekommt nur geänderte Felder
//     onSettings: (settings) => {},              // nach Laden und Speichern
//     changePassword: async (current, next) => {},
//   });
//   editor.refresh(); editor.collapse(); editor.isDirty()
//   editor.group('System').prepend(element)      // eigene Zeilen ergänzen (z. B. Demomodus in der App)
(function (root, factory) {
  root.SettingsEditor = factory();
}(typeof self !== 'undefined' ? self : this, () => {
  const CSS = `
.set-root { display: flex; flex-direction: column; gap: 1rem; text-align: left; }
.set-heading { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-soft, #5f6f73); margin: 0.25rem 0 -0.5rem; }
.set-group { flex-shrink: 0; border: 1px solid var(--line, #e3ddd2); border-radius: 14px; overflow: hidden; background: var(--surface-raised, #fff); }
.set-item + .set-item { border-top: 1px solid var(--line, #e3ddd2); }
.set-row { display: flex; align-items: center; gap: 0.75rem; width: 100%; min-height: 58px; box-sizing: border-box; padding: 0.6rem 0.9rem;
  text-align: left; cursor: pointer; list-style: none; background: none; border: 0; border-radius: 0; font: inherit; color: var(--text, #163039); }
.set-row::-webkit-details-marker { display: none; }
.set-row:hover, .set-item[open] > .set-row { background: var(--bg, #f2eee7); }
.set-row:focus-visible { outline: 2px solid var(--lake, #2d7082); outline-offset: -2px; }
.set-icon { flex-shrink: 0; color: var(--forest, #3f5d4f); }
.set-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.set-title { font-size: 0.9rem; font-weight: 600; }
.set-sub { font-size: 0.75rem; font-weight: 400; color: var(--text-soft, #5f6f73); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.set-sub.is-on { color: #a4532f; font-weight: 600; }
.set-chevron { flex-shrink: 0; color: var(--text-muted, #7b8a8c); transition: transform 0.2s; }
button.set-row .set-chevron { transform: rotate(-90deg); }
.set-item[open] .set-chevron { transform: rotate(180deg); }
.set-body, .set-body form, .set-lang { display: flex; flex-direction: column; gap: 0.75rem; }
.set-lang[hidden] { display: none; }
.set-body { padding: 0.9rem; border-top: 1px solid var(--line, #e3ddd2); }
.set-field { display: flex; flex-direction: column; gap: 0.3rem; }
.set-field label { display: block; font-size: 0.78rem; font-weight: 600; color: var(--text-soft, #5f6f73); }
.set-input { width: 100%; box-sizing: border-box; padding: 0.65rem 0.8rem; font: inherit; font-size: 0.88rem; line-height: 1.5; color: var(--text, #163039);
  border: 1px solid var(--line-strong, #cfc6b6); border-radius: 10px; background: var(--surface, #fff); }
.set-input:focus { outline: none; border-color: var(--forest, #3f5d4f); }
textarea.set-input { resize: vertical; }
.set-hint { margin: 0; font-size: 0.72rem; line-height: 1.5; color: var(--text-soft, #5f6f73); }
.set-chips { display: flex; gap: 0.35rem; }
.set-btn { align-self: flex-start; padding: 0.45rem 0.85rem; border: 1px solid var(--line-strong, #cfc6b6); border-radius: 10px;
  background: transparent; color: var(--text, #163039); font: inherit; font-size: 0.78rem; font-weight: 600; cursor: pointer; }
.set-btn[aria-pressed] { border-radius: 999px; }
.set-btn[aria-pressed="true"], .set-btn-primary { background: var(--forest, #3f5d4f); border-color: var(--forest, #3f5d4f); color: #fff; }
.set-btn-primary { align-self: stretch; padding: 0.65rem 1rem; font-size: 0.85rem; }
.set-btn:disabled { opacity: 0.5; cursor: default; }
.set-status { margin: 0; padding: 0.5rem 0.7rem; border-radius: 8px; font-size: 0.8rem; text-align: center; background: #e8f2ec; color: var(--forest, #3f5d4f); }
.set-status.is-error { background: #fdecea; color: #b03a2e; }
.set-status[hidden] { display: none; }
`;
  const ICONS = {
    password: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    contact: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    receipt: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
    sender: '<rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22 6 12 13 2 6"/>',
    guestMail: '<polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  };
  const firstLine = (s) => String(s || '').split('\n')[0];

  const SECTIONS = [
    {
      id: 'contact', group: 'Betrieb', title: 'Name & Kontakt',
      sub: (s) => [s.bookingPhone, s.bookingRecipientEmail].filter(Boolean).join(' · '),
      fields: [
        { key: 'siteName', label: 'Name des Betriebs' },
        { key: 'bookingPhone', label: 'Telefon', type: 'tel', hint: 'Steht auf der Website und in der Bestätigungsmail.' },
        { key: 'bookingRecipientEmail', label: 'Buchungs-E-Mail', type: 'email', hint: 'Steht auf der Website. Hier kommen neue Anfragen und Antworten der Gäste an.' },
      ],
    },
    {
      id: 'receipt', group: 'Betrieb', title: 'Belege', sub: (s) => firstLine(s.receiptHeader) || 'Briefkopf und Fußzeile',
      fields: [
        { key: 'receiptHeader', label: 'Briefkopf', rows: 3, placeholder: 'Hiasen Hof am Thiersee\nAdresse\nUID / Steuernummer' },
        { key: 'receiptFooter', label: 'Fußzeile', placeholder: 'z.B. Steuerhinweis, Bankverbindung' },
      ],
    },
    {
      id: 'sender', group: 'E-Mail', title: 'Absender & Kopie',
      sub: (s) => [s.senderName, s.cc ? `Kopie an ${s.cc}` : 'keine Kopie'].filter(Boolean).join(' · '),
      fields: [
        { key: 'senderName', label: 'Absendername' },
        { key: 'cc', label: 'CC-E-Mail', type: 'email', placeholder: 'kopie@beispiel.at', hint: 'Bekommt eine Kopie jeder Antwort an Gäste. Leer = keine Kopie.' },
      ],
    },
    {
      id: 'guestMail', group: 'E-Mail', title: 'Bestätigungsmail an Gäste', sub: () => 'Automatisch bei Website-Anfragen',
      intro: 'Geht automatisch an jeden, der auf der Website eine Anfrage sendet, in der Sprache des Formulars. Leeres Feld = Standardtext.',
      langs: [['De', 'Deutsch'], ['En', 'Englisch']],
      fields: ['De', 'En'].flatMap((lang) => [
        { key: `guestMailSubject${lang}`, lang, label: 'Betreff', maxlength: 200 },
        { key: `guestMailText${lang}`, lang, label: 'Text', rows: 10 },
      ]),
    },
  ];

  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const norm = (s) => String(s ?? '').replace(/\r\n/g, '\n');
  const svg = (cls, size, body) => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

  const fieldHtml = (f) => {
    const attrs = `class="set-input" id="set-${f.key}" data-key="${f.key}" maxlength="${f.maxlength || 5000}" placeholder="${esc(f.placeholder)}" autocomplete="off"`;
    return `<div class="set-field"><label for="set-${f.key}">${esc(f.label)}</label>
      ${f.rows ? `<textarea ${attrs} rows="${f.rows}"></textarea>` : `<input ${attrs} type="${f.type || 'text'}" />`}
      ${f.hint ? `<p class="set-hint">${esc(f.hint)}</p>` : ''}</div>`;
  };
  const sectionHtml = (s) => `
    <details class="set-item" name="settings" data-section-id="${s.id}">
      <summary class="set-row">${svg('set-icon', 18, ICONS[s.id])}
        <span class="set-text"><span class="set-title">${esc(s.title)}</span><span class="set-sub"></span></span>
        ${svg('set-chevron', 16, '<polyline points="6 9 12 15 18 9"/>')}</summary>
      <div class="set-body"><form autocomplete="off">
        ${s.intro ? `<p class="set-hint">${esc(s.intro)}</p>` : ''}
        ${s.langs ? `<div class="set-chips" role="group" aria-label="Sprache">${s.langs.map(([l, name], i) => `<button type="button" class="set-btn" data-set-lang="${l}" aria-pressed="${!i}">${name}</button>`).join('')}</div>
          ${s.langs.map(([l], i) => `<div class="set-lang" data-lang="${l}"${i ? ' hidden' : ''}>${s.fields.filter((f) => f.lang === l).map(fieldHtml).join('')}</div>`).join('')}
          <p class="set-hint">Platzhalter: <span class="set-placeholders"></span></p>
          <button type="button" class="set-btn" data-set-defaults>Standardtext einsetzen (beide Sprachen)</button>`
    : s.fields.map(fieldHtml).join('')}
        <button type="submit" class="set-btn set-btn-primary">Speichern</button>
        <p class="set-status" role="status" hidden></p>
      </form></div>
    </details>`;

  const PASSWORD_FIELDS = [
    { key: 'current', label: 'Aktuelles Passwort', auto: 'current-password' },
    { key: 'next', label: 'Neues Passwort', auto: 'new-password' },
    { key: 'confirm', label: 'Neues Passwort bestätigen', auto: 'new-password' },
  ];
  const passwordHtml = `
    <details class="set-item" name="settings" data-section-id="password">
      <summary class="set-row">${svg('set-icon', 18, ICONS.password)}
        <span class="set-text"><span class="set-title">Passwort ändern</span><span class="set-sub">Für App und Website</span></span>
        ${svg('set-chevron', 16, '<polyline points="6 9 12 15 18 9"/>')}</summary>
      <div class="set-body"><form autocomplete="off">
        ${PASSWORD_FIELDS.map((f) => `<div class="set-field"><label for="set-pw-${f.key}">${f.label}</label>
          <input class="set-input" type="password" id="set-pw-${f.key}" name="${f.key}" autocomplete="${f.auto}" /></div>`).join('')}
        <button type="submit" class="set-btn set-btn-primary">Passwort ändern</button>
        <p class="set-status" role="status" hidden></p>
      </form></div>
    </details>`;

  const mount = (container, { load, save, onSettings = () => {}, changePassword }) => {
    if (!document.getElementById('settings-editor-css')) {
      const style = document.createElement('style');
      style.id = 'settings-editor-css';
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    const groups = [...new Set(SECTIONS.map((s) => s.group))];
    container.classList.add('set-root');
    container.innerHTML = groups.map((g) => `<p class="set-heading">${esc(g)}</p>
      <div class="set-group" data-group="${esc(g)}">${SECTIONS.filter((s) => s.group === g).map(sectionHtml).join('')}</div>`).join('')
      + `<p class="set-heading">System</p><div class="set-group" data-group="System">${passwordHtml}</div>`;

    const inputs = Object.fromEntries([...container.querySelectorAll('[data-key]')].map((el) => [el.dataset.key, el]));
    const sectionEl = (s) => container.querySelector(`[data-section-id="${s.id}"]`);
    let current = null; // zuletzt vom Server geladener Stand
    let defaults = {};
    let version = 0; // verwirft Ladeantworten, die von einem Speichern überholt wurden

    const changedKeys = (s) => (current ? s.fields.map((f) => f.key).filter((k) => inputs[k].value.trim() !== norm(current[k]).trim()) : []);
    const isDirty = () => SECTIONS.some((s) => changedKeys(s).length > 0);
    const updateSubs = () => SECTIONS.forEach((s) => {
      const dirty = changedKeys(s).length > 0;
      const sub = sectionEl(s).querySelector('.set-sub');
      sub.textContent = dirty ? 'Nicht gespeicherte Änderungen' : s.sub(current || {});
      sub.classList.toggle('is-on', dirty);
    });
    const setStatus = (s, text, error) => {
      const el = sectionEl(s).querySelector('.set-status');
      el.hidden = !text;
      el.textContent = text || '';
      el.classList.toggle('is-error', Boolean(error));
    };

    // Neuen Stand übernehmen, ohne gerade bearbeitete Felder zu überschreiben
    const apply = (settings, saved = []) => {
      const edited = current ? SECTIONS.flatMap(changedKeys).filter((k) => !saved.includes(k)) : [];
      current = settings;
      Object.entries(inputs).forEach(([key, el]) => {
        const value = norm(settings[key]);
        if (!edited.includes(key) && el.value !== value) el.value = value;
      });
      updateSubs();
      onSettings(settings);
    };

    const refresh = async () => {
      const started = version;
      const data = await load();
      if (started !== version) return;
      defaults = data.guestMailDefaults || defaults;
      if (data.guestMailPlaceholders) container.querySelector('.set-placeholders').textContent = data.guestMailPlaceholders.join(', ');
      apply(data.settings);
    };

    SECTIONS.forEach((s) => {
      const el = sectionEl(s);
      const form = el.querySelector('form');
      form.addEventListener('input', () => { setStatus(s, ''); updateSubs(); });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!current) { setStatus(s, 'Einstellungen sind noch nicht geladen.', true); return; }
        const keys = changedKeys(s);
        if (!keys.length) { setStatus(s, 'Keine Änderungen.'); return; }
        const btn = form.querySelector('[type="submit"]');
        btn.disabled = true;
        setStatus(s, '');
        version += 1;
        try {
          // Unveränderter Standardtext wird als „leer“ gespeichert
          const changes = Object.fromEntries(keys.map((k) => {
            const value = inputs[k].value.trim();
            return [k, value === norm(defaults[k]).trim() ? '' : value];
          }));
          const data = await save(changes);
          version += 1;
          apply(data.settings, keys);
          setStatus(s, '✓ Gespeichert – gilt für App und Website');
        } catch (err) {
          setStatus(s, `Nicht gespeichert: ${err.message}`, true);
        } finally {
          btn.disabled = false;
        }
      });
    });

    const PASSWORD = { id: 'password' };
    const pwForm = sectionEl(PASSWORD).querySelector('form');
    pwForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { current: cur, next, confirm } = pwForm.elements;
      if (!cur.value || !next.value) { setStatus(PASSWORD, 'Bitte alle Felder ausfüllen.', true); return; }
      if (next.value !== confirm.value) { setStatus(PASSWORD, 'Passwörter stimmen nicht überein.', true); return; }
      const btn = pwForm.querySelector('[type="submit"]');
      btn.disabled = true;
      setStatus(PASSWORD, '');
      try {
        await changePassword(cur.value, next.value);
        pwForm.reset();
        setStatus(PASSWORD, '✓ Passwort geändert');
      } catch (err) {
        setStatus(PASSWORD, err.message, true);
      } finally {
        btn.disabled = false;
      }
    });

    container.addEventListener('click', (e) => {
      const langBtn = e.target.closest('[data-set-lang]');
      if (langBtn) {
        const lang = langBtn.dataset.setLang;
        container.querySelectorAll('[data-set-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b === langBtn)));
        container.querySelectorAll('.set-lang').forEach((x) => { x.hidden = x.dataset.lang !== lang; });
      }
      if (e.target.closest('[data-set-defaults]')) {
        const s = SECTIONS.find((x) => x.id === 'guestMail');
        s.fields.forEach((f) => { if (defaults[f.key]) inputs[f.key].value = norm(defaults[f.key]); });
        updateSubs();
        setStatus(s, changedKeys(s).length ? 'Standardtext eingesetzt – zum Übernehmen speichern.' : 'Der Standardtext ist bereits aktiv.');
      }
    });

    // Zurück im Fenster: Änderungen aus App bzw. Website nachladen
    window.addEventListener('focus', () => { if (current && container.offsetParent) refresh().catch(() => {}); });

    const collapse = () => {
      container.querySelectorAll('details').forEach((d) => { d.open = false; });
      [...SECTIONS, PASSWORD].forEach((s) => setStatus(s, ''));
      pwForm.reset();
    };
    const group = (name) => container.querySelector(`[data-group="${name}"]`);
    return { refresh, collapse, isDirty, group };
  };

  return { mount };
}));
