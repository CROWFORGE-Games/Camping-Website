'use strict';

// KOPIE von Camping-App/price-editor.js – Änderungen in beiden Repos gleich halten.

// Preis-Editor – EINE Quelle für App und Website (Seiteneditor + /admin).
// Camping-Website/lib/price-editor.js ist eine Kopie dieser Datei.
// Braucht window.Pricing (pricing.js). Bringt sein eigenes CSS mit (Klassen pe-*),
// damit er in App und Website gleich aussieht.
//
//   const editor = PriceEditor.mount(container, {
//     prices, version,               // aktuelle Preise + Versions-Token vom Server
//     zones: [['wiese1', 'Wiese 1'], …],
//     save: async (prices, version) => ({ prices, version }),   // wirft Error mit .status 409 bei Konflikt
//     reload: async () => ({ prices, version }),                 // für „neu laden“ nach Konflikt
//     onClose: () => {},             // nach Speichern oder Verwerfen
//   });
//   editor.isDirty()
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.PriceEditor = factory(root.Pricing);
}(typeof self !== 'undefined' ? self : this, (Pricing) => {
  const CSS = `
.pe-root { --pe-line: var(--line, #e3ddd2); --pe-line-strong: var(--line-strong, #cfc6b6); --pe-muted: var(--text-muted, #7b8a8c);
  --pe-bg: var(--surface, #fff); --pe-accent: var(--forest, #3f5f4f); --pe-danger: var(--red, #c0392b);
  display: flex; flex-direction: column; gap: 0.9rem; font-size: 0.95rem; color: inherit; text-align: left; }
.pe-root * { box-sizing: border-box; }
.pe-note { font-size: 0.8rem; color: var(--pe-muted); margin: 0; }
.pe-group { display: flex; flex-direction: column; gap: 0.4rem; }
.pe-group h3 { font-size: 0.76rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--pe-muted); margin: 0.2rem 0 0; }
.pe-row { border: 1px solid var(--pe-line); border-radius: 12px; background: var(--pe-bg); overflow: hidden; }
.pe-row.is-open { border-color: var(--pe-line-strong); box-shadow: 0 2px 10px rgba(0,0,0,0.06); }
.pe-row.is-off { opacity: 0.55; }
.pe-head { display: grid; grid-template-columns: 1fr auto; gap: 0.1rem 0.75rem; width: 100%; text-align: left; padding: 0.6rem 0.75rem;
  background: none; border: 0; font: inherit; color: inherit; cursor: pointer; }
.pe-name { font-weight: 600; }
.pe-amount { font-weight: 700; font-variant-numeric: tabular-nums; }
.pe-rule { grid-column: 1 / -1; font-size: 0.76rem; color: var(--pe-muted); }
.pe-body { padding: 0.5rem 0.75rem 0.75rem; display: flex; flex-direction: column; gap: 0.6rem; border-top: 1px solid var(--pe-line); }
.pe-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0.5rem; }
.pe-field { display: flex; flex-direction: column; gap: 0.15rem; margin: 0; }
.pe-field > span { font-size: 0.72rem; color: var(--pe-muted); }
.pe-wide { grid-column: span 2; }
.pe-input { width: 100%; min-width: 0; padding: 0.45rem 0.55rem; border: 1px solid var(--pe-line-strong); border-radius: 8px;
  background: #fff; font: inherit; font-size: 0.9rem; color: inherit; }
.pe-check { display: inline-flex; align-items: center; gap: 0.35rem; margin: 0; font-size: 0.85rem; }
.pe-check input { width: auto; margin: 0; }
.pe-line { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.9rem; font-size: 0.85rem; }
.pe-line small { color: var(--pe-muted); }
.pe-tools { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.4rem; }
.pe-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.3rem; padding: 0.45rem 0.85rem; border-radius: 999px;
  border: 1px solid var(--pe-line-strong); background: #fff; color: inherit; font: inherit; font-size: 0.85rem; font-weight: 600; cursor: pointer; }
.pe-btn:disabled { opacity: 0.5; cursor: default; }
.pe-btn-primary { background: var(--pe-accent); border-color: var(--pe-accent); color: #fff; }
.pe-btn-danger { background: var(--pe-danger); border-color: var(--pe-danger); color: #fff; }
.pe-add { align-self: flex-start; }
.pe-example { border: 1px dashed var(--pe-line-strong); border-radius: 12px; padding: 0.6rem 0.75rem; }
.pe-example summary { font-weight: 600; cursor: pointer; }
.pe-qty { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0.4rem; margin-top: 0.5rem; }
.pe-qty label { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; padding: 0.3rem 0.5rem;
  border: 1px solid var(--pe-line); border-radius: 10px; font-size: 0.88rem; margin: 0; }
.pe-qty .pe-input { width: 4rem; text-align: center; padding: 0.3rem; }
.pe-lines { list-style: none; padding: 0; margin: 0.6rem 0 0; font-size: 0.85rem; }
.pe-lines li { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.2rem 0; border-bottom: 1px solid var(--pe-line); }
.pe-lines .pe-total { font-weight: 700; border-bottom: 0; }
.pe-actions { position: sticky; bottom: 0; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; padding: 0.75rem 0;
  background: var(--surface-raised, #fff); border-top: 1px solid var(--pe-line); z-index: 1; }
.pe-status { flex-basis: 100%; margin: 0; padding: 0.5rem 0.7rem; border-radius: 8px; font-size: 0.85rem; background: #fdecea; color: var(--pe-danger); }
.pe-status.is-ok { background: #e8f2ec; color: var(--pe-accent); }
.pe-status[hidden] { display: none; }
@media (max-width: 480px) { .pe-wide { grid-column: 1 / -1; } }
`;

  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const eur = (n) => `€ ${Number(n || 0).toFixed(2).replace('.', ',')}`;
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const addDays = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const newKey = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

  const injectCss = () => {
    if (typeof document === 'undefined' || document.getElementById('pe-style')) return;
    const style = document.createElement('style');
    style.id = 'pe-style';
    style.textContent = CSS;
    document.head.appendChild(style);
  };

  const mount = (container, opts = {}) => {
    injectCss();
    const st = {
      list: Pricing.normalizePrices(opts.prices),
      base: '',
      version: opts.version || '',
      open: null,
      ex: { arrival: todayStr(), departure: addDays(todayStr(), 3), adults: 2, childrenAge: '', zone: '', extras: {} },
    };
    st.base = JSON.stringify(st.list);
    const zones = () => {
      const map = new Map(Object.entries(Pricing.ZONES));
      (opts.zones || []).forEach(([z, l]) => { if (z && !map.has(z)) map.set(z, l || z); });
      return [...map];
    };
    if (!st.ex.zone) st.ex.zone = zones()[0]?.[0] || '';

    container.classList.add('pe-root');
    container.innerHTML = `
      <p class="pe-note">Antippen zum Bearbeiten. Nach „Speichern“ gilt die Änderung sofort für App und Website (Preisliste und Rechner).</p>
      <div data-pe="list"></div>
      <details class="pe-example" open><summary>Beispielrechnung</summary><div data-pe="example"></div></details>
      <div class="pe-actions">
        <p class="pe-status" data-pe="status" hidden></p>
        <button type="button" class="pe-btn" data-pa="cancel">Verwerfen</button>
        <button type="button" class="pe-btn pe-btn-primary" data-pa="save">Speichern</button>
      </div>`;
    const $ = (sel) => container.querySelector(sel);

    const status = (text, ok = false) => {
      const el = $('[data-pe="status"]');
      el.hidden = !text;
      el.textContent = text || '';
      el.classList.toggle('is-ok', ok);
    };

    const pf = (i, f, v) => `data-pi="${i}" data-pf="${f}"${v !== undefined ? ` value="${esc(v)}"` : ''}`;
    const sel = (i, f, options, cur) => `<select class="pe-input" ${pf(i, f)}>${Object.entries(options)
      .map(([v, l]) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    const field = (label, html, wide) => `<label class="pe-field${wide ? ' pe-wide' : ''}"><span>${label}</span>${html}</label>`;

    const body = (p, i) => {
      const others = st.list.filter((o, j) => j !== i && o.when === 'qty');
      return `
      <div class="pe-body">
        <div class="pe-grid">
          ${field('Bezeichnung', `<input class="pe-input" type="text" ${pf(i, 'label', p.label)} />`, true)}
          ${field('Betrag €', `<input class="pe-input" type="number" step="0.01" min="0" inputmode="decimal" ${pf(i, 'amount', p.amount)} />`)}
          ${field('Englisch (Website, optional)', `<input class="pe-input" type="text" ${pf(i, 'labelEn', p.labelEn)} />`, true)}
          ${field('Abrechnung', sel(i, 'charge', Pricing.CHARGES, p.charge))}
          ${field('Wann', sel(i, 'when', Pricing.WHEN, p.when))}
          ${field('Gruppe', sel(i, 'group', Pricing.GROUPS, p.group))}
          ${p.charge === 'childNight' ? `
          ${field('Frei unter (Jahre)', `<input class="pe-input" type="number" min="0" max="30" ${pf(i, 'ageFrom', p.ageFrom)} />`)}
          ${field('Kinderpreis bis (Jahre)', `<input class="pe-input" type="number" min="0" max="30" ${pf(i, 'ageTo', p.ageTo)} />`)}` : ''}
          ${field('Nur ab Nächten', `<input class="pe-input" type="number" min="0" placeholder="–" ${pf(i, 'minNights', p.minNights ?? '')} />`)}
          ${field('Nur bis Nächte', `<input class="pe-input" type="number" min="0" placeholder="–" ${pf(i, 'maxNights', p.maxNights ?? '')} />`)}
          ${field('Zeitraum von (TT.MM.)', `<input class="pe-input" type="text" placeholder="z. B. 01.07." ${pf(i, 'seasonFrom', Pricing.seasonToDisplay(p.seasonFrom))} />`)}
          ${field('Zeitraum bis (TT.MM.)', `<input class="pe-input" type="text" placeholder="z. B. 31.08." ${pf(i, 'seasonTo', Pricing.seasonToDisplay(p.seasonTo))} />`)}
          ${p.when === 'qty' ? field('Inklusive je Stück', sel(i, 'includes', { '': '– nichts –', ...Object.fromEntries(others.map((o) => [o.key, o.label])) }, p.includes), true) : ''}
        </div>
        <div class="pe-line"><span>Nur auf:</span>${zones().map(([z, l]) => `
          <label class="pe-check"><input type="checkbox" data-pi="${i}" data-pf="zone" value="${esc(z)}"${p.zones.includes(z) ? ' checked' : ''} /> ${esc(l)}</label>`).join('')}
          <small>(nichts angehakt = überall)</small></div>
        <div class="pe-line">
          <label class="pe-check"><input type="checkbox" ${pf(i, 'touristTax')}${p.touristTax ? ' checked' : ''} /> ist Ortstaxe (Bericht)</label>
          <label class="pe-check"><input type="checkbox" ${pf(i, 'active')}${p.active ? ' checked' : ''} /> aktiv (anzeigen &amp; berechnen)</label>
        </div>
        <div class="pe-tools">
          <button type="button" class="pe-btn" data-pa="move" data-i="${i}" data-dir="-1" aria-label="nach oben">↑</button>
          <button type="button" class="pe-btn" data-pa="move" data-i="${i}" data-dir="1" aria-label="nach unten">↓</button>
          <button type="button" class="pe-btn" data-pa="copy" data-i="${i}">Kopieren</button>
          <button type="button" class="pe-btn pe-btn-danger" data-pa="delete" data-i="${i}">Löschen</button>
        </div>
      </div>`;
    };

    const renderExample = () => {
      const ex = st.ex;
      const opt = st.list.filter((p) => p.active && (p.when === 'qty' || p.when === 'check'));
      const calc = Pricing.calculate({ ...ex, children: Pricing.parseAges(ex.childrenAge).length, prices: st.list });
      const box = $('[data-pe="example"]');
      const focused = container.ownerDocument.activeElement;
      const focusKey = focused && box.contains(focused) ? (focused.dataset.ex || `x:${focused.dataset.exExtra}`) : null;
      box.innerHTML = `
        <div class="pe-grid" style="margin-top:0.5rem">
          ${field('Anreise', `<input class="pe-input" type="date" data-ex="arrival" value="${esc(ex.arrival)}" />`)}
          ${field('Abreise', `<input class="pe-input" type="date" data-ex="departure" value="${esc(ex.departure)}" />`)}
          ${field('Erwachsene', `<input class="pe-input" type="number" min="0" data-ex="adults" value="${esc(ex.adults)}" />`)}
          ${field('Alter Kinder', `<input class="pe-input" type="text" placeholder="z. B. 4, 9" data-ex="childrenAge" value="${esc(ex.childrenAge)}" />`)}
          ${field('Zone', `<select class="pe-input" data-ex="zone">${zones().map(([z, l]) => `<option value="${esc(z)}"${z === ex.zone ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`)}
        </div>
        <div class="pe-qty">${opt.map((p) => (p.when === 'check'
          ? `<label><span>${esc(p.label)}</span><input type="checkbox" data-ex-extra="${esc(p.key)}"${ex.extras[p.key] ? ' checked' : ''} /></label>`
          : `<label><span>${esc(p.label)}</span><input class="pe-input" type="number" min="0" max="20" data-ex-extra="${esc(p.key)}" value="${ex.extras[p.key] || ''}" placeholder="0" /></label>`)).join('')}</div>
        <ul class="pe-lines">${calc.lines.map((l) => `<li><span>${esc(l.label)}</span><span>${eur(l.amount)}</span></li>`).join('') || '<li><span>Keine Nächte</span><span></span></li>'}
          <li class="pe-total"><span>Gesamt (${calc.nights} ${calc.nights === 1 ? 'Nacht' : 'Nächte'})</span><span>${eur(calc.total)}</span></li></ul>`;
      if (focusKey) {
        const el = focusKey.startsWith('x:') ? box.querySelector(`[data-ex-extra="${focusKey.slice(2)}"]`) : box.querySelector(`[data-ex="${focusKey}"]`);
        if (el) { el.focus(); if (el.type === 'text' || el.type === 'number') { const v = el.value; el.value = ''; el.value = v; } }
      }
    };

    const render = () => {
      $('[data-pe="list"]').innerHTML = Object.entries(Pricing.GROUPS).map(([g, title]) => {
        const rows = st.list.map((p, i) => [p, i]).filter(([p]) => p.group === g);
        return `
        <section class="pe-group">
          <h3>${esc(title)}</h3>
          ${rows.map(([p, i]) => `
            <div class="pe-row${p.active ? '' : ' is-off'}${st.open === i ? ' is-open' : ''}">
              <button type="button" class="pe-head" data-pa="toggle" data-i="${i}">
                <span class="pe-name">${esc(p.label || 'Neue Position')}</span>
                <span class="pe-amount">${eur(p.amount)}</span>
                <span class="pe-rule">${esc(Pricing.describeRule(p))}</span>
              </button>
              ${st.open === i ? body(p, i) : ''}
            </div>`).join('') || '<p class="pe-note">Keine Positionen.</p>'}
          <button type="button" class="pe-btn pe-add" data-pa="add" data-group="${g}">+ Position</button>
        </section>`;
      }).join('');
      renderExample();
    };

    const isDirty = () => JSON.stringify(st.list) !== st.base;

    const reset = (prices, version) => {
      st.list = Pricing.normalizePrices(prices);
      st.base = JSON.stringify(st.list);
      st.version = version || '';
      st.open = null;
      render();
    };

    const doSave = async (btn) => {
      const list = st.list.map((p) => ({ ...p, selectionValue: p.selectionValue || p.label }));
      const { errors } = Pricing.sanitizePrices(list);
      if (errors.length) { status(errors.join(' ')); return; }
      btn.disabled = true;
      status('Speichere …', true);
      try {
        const res = await opts.save(list, st.version);
        reset(res.prices || list, res.version);
        status('');
        if (opts.onSaved) opts.onSaved(res);
      } catch (err) {
        if (err.status === 409) {
          status('Die Preise wurden inzwischen woanders geändert (App oder Website). Bitte „Neu laden“ – deine Änderungen hier gehen dabei verloren.');
          if (!$('[data-pa="reload"]')) {
            btn.insertAdjacentHTML('beforebegin', '<button type="button" class="pe-btn" data-pa="reload">Neu laden</button>');
          }
        } else {
          status(`Nicht gespeichert: ${err.message}`);
        }
      } finally {
        btn.disabled = false;
      }
    };

    const actions = {
      toggle: (el) => { const i = Number(el.dataset.i); st.open = st.open === i ? null : i; render(); },
      add: (el) => {
        const g = el.dataset.group;
        const p = Pricing.normalizePrice({ key: newKey(), label: '', amount: 0, group: g, charge: g === 'person' ? 'personNight' : 'unitNight', when: g === 'pitch' ? 'qty' : 'always' });
        p.selectionValue = '';
        st.list.push(p);
        st.open = st.list.length - 1;
        render();
        container.querySelector(`[data-pi="${st.open}"][data-pf="label"]`)?.focus();
      },
      copy: (el) => {
        const i = Number(el.dataset.i);
        st.list.splice(i + 1, 0, { ...st.list[i], zones: [...st.list[i].zones], key: newKey(), label: `${st.list[i].label} (Kopie)`, selectionValue: '' });
        st.open = i + 1;
        render();
      },
      delete: (el) => {
        const i = Number(el.dataset.i);
        const p = st.list[i];
        if (!confirm(`„${p.label || 'Position'}“ löschen? Tipp: „aktiv“ abhaken blendet sie nur aus.`)) return;
        st.list.splice(i, 1);
        st.list.forEach((o) => { if (o.includes === p.key) o.includes = ''; });
        st.open = null;
        render();
      },
      move: (el) => {
        const i = Number(el.dataset.i);
        const dir = Number(el.dataset.dir);
        let j = i + dir;
        while (j >= 0 && j < st.list.length && st.list[j].group !== st.list[i].group) j += dir;
        if (j < 0 || j >= st.list.length) return;
        [st.list[i], st.list[j]] = [st.list[j], st.list[i]];
        st.open = j;
        render();
      },
      save: (el) => doSave(el),
      cancel: () => {
        if (isDirty() && !confirm('Änderungen verwerfen?')) return;
        reset(JSON.parse(st.base), st.version);
        status('');
        if (opts.onClose) opts.onClose();
      },
      reload: async (el) => {
        el.disabled = true;
        try {
          const res = await opts.reload();
          reset(res.prices, res.version);
          status('Aktuelle Preise geladen.', true);
          el.remove();
        } catch (err) {
          status(`Laden fehlgeschlagen: ${err.message}`);
          el.disabled = false;
        }
      },
    };

    container.addEventListener('click', (e) => {
      const el = e.target.closest('[data-pa]');
      if (!el || !container.contains(el)) return;
      e.preventDefault();
      actions[el.dataset.pa]?.(el);
    });

    const onField = (e) => {
      const t = e.target;
      if (t.dataset.ex) {
        st.ex[t.dataset.ex] = t.dataset.ex === 'adults' ? Number(t.value || 0) : t.value;
        renderExample();
        return;
      }
      if (t.dataset.exExtra) {
        st.ex.extras[t.dataset.exExtra] = t.type === 'checkbox' ? (t.checked ? 1 : 0) : Math.max(0, Math.min(20, Math.floor(Number(t.value) || 0)));
        renderExample();
        return;
      }
      if (t.dataset.pi === undefined) return;
      const p = st.list[Number(t.dataset.pi)];
      const f = t.dataset.pf;
      if (f === 'zone') p.zones = [...container.querySelectorAll(`[data-pi="${t.dataset.pi}"][data-pf="zone"]:checked`)].map((x) => x.value);
      else if (f === 'touristTax' || f === 'active') p[f] = t.checked;
      else if (f === 'amount') p.amount = t.value === '' ? 0 : Number(t.value);
      else if (['minNights', 'maxNights', 'ageFrom', 'ageTo'].includes(f)) p[f] = t.value === '' ? null : Number(t.value);
      else if (f === 'seasonFrom' || f === 'seasonTo') p[f] = Pricing.seasonFromDisplay(t.value);
      else p[f] = t.value;
      if (f === 'charge' && p.charge === 'childNight') { p.ageFrom = p.ageFrom ?? 5; p.ageTo = p.ageTo ?? 14; }
      if (f === 'group' || f === 'charge' || f === 'when') { render(); return; }
      const row = t.closest('.pe-row');
      if (row) {
        row.querySelector('.pe-name').textContent = p.label || 'Neue Position';
        row.querySelector('.pe-amount').textContent = eur(p.amount);
        row.querySelector('.pe-rule').textContent = Pricing.describeRule(p);
        row.classList.toggle('is-off', !p.active);
      }
      renderExample();
    };
    container.addEventListener('input', (e) => { if (!['checkbox', 'date'].includes(e.target.type) && e.target.tagName !== 'SELECT') onField(e); });
    container.addEventListener('change', (e) => { if (e.target.type === 'checkbox' || e.target.tagName === 'SELECT' || e.target.type === 'date') onField(e); });

    render();
    return { isDirty, reset, render };
  };

  return { mount };
}));
