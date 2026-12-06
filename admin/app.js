const loginView = document.querySelector("#login-view");
const appView = document.querySelector("#app-view");
const loginForm = document.querySelector("#login-form");
const loginStatus = document.querySelector("#login-status");
const currentUser = document.querySelector("#current-user");
const logoutButton = document.querySelector("#logout-button");
const enablePushButton = document.querySelector("#enable-push");
const menuButtons = document.querySelectorAll("button.menu-button");
const sections = document.querySelectorAll(".section-view");
const statsGrid = document.querySelector("#stats-grid");
const bookingsBody = document.querySelector("#bookings-body");
const pricesBody = document.querySelector("#prices-body");
const pitchesBody = document.querySelector("#pitches-body");
const usersBody = document.querySelector("#users-body");
const pageSelector = document.querySelector("#page-selector");
const pageStatus = document.querySelector("#page-status");
const contentFields = document.querySelector("#content-fields");
const contentImages = document.querySelector("#content-images");
const pricesStatus = document.querySelector("#prices-status");
const settingsForm = document.querySelector("#settings-form");
const settingsStatus = document.querySelector("#settings-status");
const userForm = document.querySelector("#user-form");
const userStatus = document.querySelector("#user-status");

const state = {
  session: null,
  bootstrap: null,
  currentPage: null,
  content: null,
  bookingFilter: 'new',
};

const api = async (url, options = {}) => {
  const response = await fetch(url, {
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const data = isJson ? await response.json() : null;

  if (!response.ok) {
    const error = new Error((data && data.error) || "Anfrage fehlgeschlagen.");
    error.status = response.status;
    throw error;
  }

  return data;
};

const formDataRequest = async (url, formData) => {
  const response = await fetch(url, {
    method: "POST",
    body: formData,
    credentials: "same-origin",
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Upload fehlgeschlagen.");
  }

  return data;
};

const setSection = (sectionName) => {
  menuButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.section === sectionName);
  });

  sections.forEach((section) => {
    section.classList.toggle("hidden", section.id !== `section-${sectionName}`);
  });
};

const renderStats = () => {
  const bootstrap = state.bootstrap;
  const cards = [
    { label: "Neue Buchungen", value: bootstrap.bookings.filter((booking) => booking.status === "new").length },
    { label: "Aktive Preise", value: bootstrap.prices.length },
    { label: "Aktive Stellplätze", value: bootstrap.pitches.filter((pitch) => pitch.active).length },
    { label: "Benutzer", value: bootstrap.users.length },
  ];

  statsGrid.innerHTML = cards
    .map(
      (card) => `
        <article class="stat-card">
          <p class="eyebrow">${card.label}</p>
          <strong>${card.value}</strong>
        </article>
      `,
    )
    .join("");
};

const escHtml = (str) => String(str || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const fmtDate = (s) => {
  if (!s) return '–';
  const p = String(s).split('-');
  return p.length === 3 ? `${p[2]}.${p[1]}.${p[0]}` : s;
};

const statusLabel = { new: 'Neu', confirmed: 'Bestätigt', cancelled: 'Abgelehnt', done: 'Erledigt' };
const statusClass = { new: 'bk-badge-new', confirmed: 'bk-badge-confirmed', cancelled: 'bk-badge-cancelled', done: 'bk-badge-done' };

const renderBookingCard = (booking) => {
  const pax = [booking.adults ? `${booking.adults} Erw.` : '', booking.children ? `${booking.children} Kinder` : ''].filter(Boolean).join(', ');
  const confirmTpl = `wir freuen uns, Ihre Buchungsanfrage bestätigen zu können.\n\nWir erwarten Sie am ${fmtDate(booking.arrival)}${booking.preferredPitch ? ` auf ${booking.preferredPitch}` : ''}.\n\nBei Fragen stehen wir Ihnen gerne zur Verfügung.\n\nMit freundlichen Grüßen\nIhr Team vom Hiasen Hof am Thiersee`;
  const cancelTpl  = `vielen Dank für Ihre Anfrage.\n\nLeider müssen wir Ihnen mitteilen, dass wir Ihre Buchung für den gewünschten Zeitraum leider nicht ermöglichen können.\n\nWir hoffen, Sie zu einem anderen Zeitpunkt bei uns begrüßen zu dürfen.\n\nMit freundlichen Grüßen\nIhr Team vom Hiasen Hof am Thiersee`;
  const replyTpl   = `vielen Dank für Ihre Anfrage.\n\n\n\nMit freundlichen Grüßen\nIhr Team vom Hiasen Hof am Thiersee`;

  return `
    <div class="bk-card" data-id="${escHtml(booking.id)}">
      <div class="bk-card-top">
        <div class="bk-card-info">
          <span class="bk-name">${escHtml(booking.name)}</span>
          <span class="bk-sub">${escHtml(booking.preferredPitch || 'Kein Wunschplatz')}</span>
          <span class="bk-dates">${fmtDate(booking.arrival)} – ${fmtDate(booking.departure)}${pax ? ` · ${escHtml(pax)}` : ''}</span>
          <div class="bk-meta">
            ${booking.email ? `<span>${escHtml(booking.email)}</span>` : ''}
            ${booking.phone ? `<span>${escHtml(booking.phone)}</span>` : ''}
            ${booking.pitchTypes?.length ? `<span>${escHtml(booking.pitchTypes.join(', '))}</span>` : ''}
            ${booking.estimatedTotal ? `<span>${escHtml(booking.estimatedTotal)}</span>` : ''}
            <span class="bk-date-label">${booking.createdAt ? new Date(booking.createdAt).toLocaleString('de-AT') : ''}</span>
          </div>
          ${booking.message ? `<p class="bk-message">${escHtml(booking.message)}</p>` : ''}
        </div>
        <span class="bk-badge ${escHtml(statusClass[booking.status] || 'bk-badge-new')}">${escHtml(statusLabel[booking.status] || booking.status)}</span>
      </div>

      <div class="bk-actions">
        <button class="bk-btn bk-btn-danger bk-delete-btn" data-id="${escHtml(booking.id)}">Löschen</button>
        <button class="bk-btn bk-btn-outline bk-reply-toggle" data-id="${escHtml(booking.id)}">Antworten</button>
      </div>

      <div class="bk-reply hidden" data-id="${escHtml(booking.id)}">
        <textarea class="bk-textarea"
          data-confirm-tpl="${escHtml(confirmTpl)}"
          data-cancel-tpl="${escHtml(cancelTpl)}"
          data-reply-tpl="${escHtml(replyTpl)}"
          rows="6"
        >${escHtml(replyTpl)}</textarea>
        <p class="bk-status" style="display:none"></p>
        <div class="bk-btn-row">
          <button class="bk-btn bk-btn-primary bk-tpl-btn" data-action="confirm" data-id="${escHtml(booking.id)}">✅ Bestätigen</button>
          <button class="bk-btn bk-btn-danger bk-tpl-btn" data-action="cancel" data-id="${escHtml(booking.id)}">❌ Ablehnen</button>
          <button class="bk-btn bk-btn-outline bk-send-btn" data-id="${escHtml(booking.id)}" style="margin-left:auto">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            Senden
          </button>
        </div>
      </div>
    </div>
  `;
};

const renderBookings = () => {
  const filters = [
    { key: 'new', label: 'Neu' },
    { key: 'confirmed', label: 'Bestätigt' },
    { key: 'cancelled', label: 'Abgelehnt' },
    { key: 'all', label: 'Alle' },
  ];
  const bookings = state.bootstrap.bookings || [];
  const counts = {
    new: bookings.filter(b => b.status === 'new').length,
    confirmed: bookings.filter(b => b.status === 'confirmed').length,
    cancelled: bookings.filter(b => b.status === 'cancelled').length,
    all: bookings.length,
  };
  const filtered = state.bookingFilter === 'all'
    ? [...bookings]
    : bookings.filter(b => b.status === state.bookingFilter);
  filtered.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

  document.getElementById('booking-filters').innerHTML = filters.map(f => `
    <button class="bk-filter-tab ${state.bookingFilter === f.key ? 'is-active' : ''}" data-filter="${f.key}">
      ${f.label} (${counts[f.key] ?? filtered.length})
    </button>
  `).join('');

  bookingsBody.innerHTML = filtered.length === 0
    ? `<p class="bk-empty">Keine Anfragen in dieser Kategorie.</p>`
    : filtered.map(renderBookingCard).join('');

  // Filter-Tabs
  document.querySelectorAll('.bk-filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      state.bookingFilter = btn.dataset.filter;
      renderBookings();
    });
  });

  // Antworten-Toggle
  document.querySelectorAll('.bk-reply-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      const replyEl = document.querySelector(`.bk-reply[data-id="${id}"]`);
      const isOpen = !replyEl.classList.contains('hidden');
      document.querySelectorAll('.bk-reply').forEach(el => el.classList.add('hidden'));
      document.querySelectorAll('.bk-reply-toggle').forEach(b => b.textContent = 'Antworten');
      if (!isOpen) {
        replyEl.classList.remove('hidden');
        btn.textContent = 'Schließen';
        const ta = replyEl.querySelector('.bk-textarea');
        if (ta) ta.value = ta.dataset.replyTpl;
      }
    });
  });

  // Template laden (Bestätigen / Ablehnen)
  document.querySelectorAll('.bk-tpl-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const replyEl = btn.closest('.bk-reply');
      const ta = replyEl.querySelector('.bk-textarea');
      ta.value = btn.dataset.action === 'confirm' ? ta.dataset.confirmTpl : ta.dataset.cancelTpl;
      replyEl.dataset.pendingAction = btn.dataset.action;
      replyEl.querySelectorAll('.bk-tpl-btn').forEach(b => b.classList.remove('is-selected'));
      btn.classList.add('is-selected');
      ta.focus();
    });
  });

  // Löschen
  document.querySelectorAll('.bk-delete-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Anfrage wirklich löschen?')) return;
      btn.disabled = true;
      try {
        await api(`/api/admin/inquiries/booking/${btn.dataset.id}`, { method: 'DELETE' });
        state.bootstrap.bookings = state.bootstrap.bookings.filter(b => b.id !== btn.dataset.id);
        renderBookings();
        renderStats();
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
      }
    });
  });

  // Senden
  document.querySelectorAll('.bk-send-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id;
      const replyEl = btn.closest('.bk-reply');
      const action = replyEl.dataset.pendingAction || 'reply';
      const ta = replyEl.querySelector('.bk-textarea');
      const statusEl = replyEl.querySelector('.bk-status');
      const message = ta?.value?.trim();
      if (!message) { alert('Bitte eine Nachricht eingeben.'); return; }

      btn.disabled = true;
      statusEl.style.display = 'none';

      try {
        if (action === 'confirm') {
          const confirmBooking = (force = false) =>
            api(`/api/admin/inquiries/booking/${id}/confirm`, { method: 'POST', body: JSON.stringify({ message, force }) });
          try {
            await confirmBooking();
          } catch (err) {
            if (err.status !== 409 || !confirm(`${err.message}\n\nTrotzdem bestätigen?`)) throw err;
            await confirmBooking(true);
          }
        } else {
          await api(`/api/admin/inquiries/booking/${id}/reply`, { method: 'POST', body: JSON.stringify({ message }) });
          if (action === 'cancel') {
            await api(`/api/admin/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) });
          }
        }
        const toastMsg = action === 'confirm' ? 'Buchung bestätigt & E-Mail gesendet'
          : action === 'cancel' ? 'Absage gesendet' : 'Nachricht gesendet';
        const booking = state.bootstrap.bookings.find(b => b.id === id);
        if (booking) {
          if (action === 'confirm') booking.status = 'confirmed';
          else if (action === 'cancel') booking.status = 'cancelled';
          else booking.status = 'done';
        }
        renderBookings();
        renderStats();
        alert(toastMsg);
      } catch (err) {
        statusEl.style.display = 'block';
        statusEl.textContent = err.message;
        statusEl.style.color = 'var(--danger)';
        btn.disabled = false;
      }
    });
  });
};

const REQUIRED_PRICE_KEYS = ["adult", "touristTaxAdult", "child", "seeNight", "seeWeek", "oneNightHighSeason"];
const PRICE_CATEGORY_LABELS = { person: "Person", pitch: "Stellplatz / Fahrzeug", surcharge: "Zuschlag", misc: "Sonstiges" };

const priceRowTemplate = (price) => {
  const required = REQUIRED_PRICE_KEYS.includes(price.key);
  const category = price.category || "misc";
  const key = price.key || `custom_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  return `
  <tr data-key="${escHtml(key)}">
    <td><input data-field="label" value="${escHtml(price.label)}" required /></td>
    <td><input data-field="labelEn" value="${escHtml(price.labelEn)}" placeholder="optional" /></td>
    <td><input data-field="amount" type="number" step="0.01" min="0" value="${Number(price.amount || 0)}" /></td>
    <td><select data-field="category">${Object.entries(PRICE_CATEGORY_LABELS).map(([value, label]) =>
      `<option value="${value}"${value === category ? " selected" : ""}>${label}</option>`).join("")}</select></td>
    <td><select data-field="unit">
      <option value="night"${price.unit !== "flat" ? " selected" : ""}>pro Nacht</option>
      <option value="flat"${price.unit === "flat" ? " selected" : ""}>pauschal</option>
    </select></td>
    <td><input data-field="bookingOption" type="checkbox" ${price.bookingOption ? "checked" : ""} title="Im Buchungsformular als Auswahl anzeigen" /></td>
    <td class="row-actions">${required
      ? '<span class="muted" title="Wird vom Preisrechner verwendet">Pflicht</span>'
      : '<button class="remove-row" type="button">Entfernen</button>'}</td>
  </tr>
`;
};

const renderPrices = () => {
  pricesBody.innerHTML = state.bootstrap.prices.map(priceRowTemplate).join("");
  pricesBody.querySelectorAll(".remove-row").forEach((button) => {
    button.addEventListener("click", () => button.closest("tr").remove());
  });
};

const pitchRowTemplate = (pitch) => `
  <tr>
    <td><input data-field="id" value="${pitch.id || ""}" /></td>
    <td><input data-field="zone" value="${pitch.zone || ""}" /></td>
    <td><input data-field="zoneLabel" value="${pitch.zoneLabel || ""}" /></td>
    <td><input data-field="number" type="number" value="${pitch.number || 0}" /></td>
    <td>
      <select data-field="status">
        <option value="free" ${pitch.status === "free" ? "selected" : ""}>free</option>
        <option value="reserved" ${pitch.status === "reserved" ? "selected" : ""}>reserved</option>
        <option value="occupied" ${pitch.status === "occupied" ? "selected" : ""}>occupied</option>
      </select>
    </td>
    <td><input data-field="active" type="checkbox" ${pitch.active ? "checked" : ""} /></td>
    <td class="row-actions"><button class="remove-row" type="button">Entfernen</button></td>
  </tr>
`;

const renderPitches = () => {
  pitchesBody.innerHTML = state.bootstrap.pitches.map(pitchRowTemplate).join("");
  pitchesBody.querySelectorAll(".remove-row").forEach((button) => {
    button.addEventListener("click", () => button.closest("tr").remove());
  });
};

const renderUsers = () => {
  usersBody.innerHTML = state.bootstrap.users
    .map(
      (user) => `
        <tr>
          <td>${user.email}</td>
          <td>${user.role}</td>
          <td>${new Date(user.createdAt).toLocaleString("de-AT")}</td>
        </tr>
      `,
    )
    .join("");
};

const renderSettings = () => {
  const settings = state.bootstrap.settings;
  settingsForm.siteName.value = settings.siteName || "";
  settingsForm.bookingPhone.value = settings.bookingPhone || "";
  settingsForm.bookingRecipientEmail.value = settings.bookingRecipientEmail || "";
};

// ─── Website-Inhalte (strukturiert: nur Abweichungen von der Vorlage) ─────────
const loadContent = async () => {
  state.content = await api("/api/admin/content");
};

const renderPageSelector = () => {
  if (!state.content) return;
  const current = state.currentPage || state.content.pages[0]?.slug;
  pageSelector.innerHTML = [
    ...state.content.pages.map((page) => `<option value="${escHtml(page.slug)}">${escHtml(page.label)}</option>`),
    '<option value="*">Alle Seiten (Fußzeile, Standard-Kopfbild)</option>',
  ].join("");
  pageSelector.value = current;
  state.currentPage = pageSelector.value;
};

// Felder, die auf mehreren Seiten vorkommen (Fußzeile, Kopfbild), stehen unter „Alle Seiten“.
const fieldsForPage = (slug) =>
  state.content.fields.filter((field) => {
    const shared = field.shared || (field.kind === "text" && field.pages.length > 1);
    return slug === "*" ? shared : !shared && field.pages.includes(slug);
  });

const valueToEditor = (value) => (Array.isArray(value) ? value.join("\n") : value || "");

const renderContentEditor = () => {
  if (!state.content) return;
  const slug = pageSelector.value;
  state.currentPage = slug;
  const { texts, images } = state.content.content;
  const fields = fieldsForPage(slug);
  document.querySelector("#open-page-live").href = slug === "*" || slug === "index" ? "/" : `/${slug}.html`;

  contentImages.innerHTML = fields.filter((field) => field.kind === "image").map((field) => {
    const url = images[field.key] || (field.fallback && images[field.fallback]) || "";
    const own = Boolean(images[field.key]);
    const label = field.shared
      ? "Standard-Kopfbild (alle Seiten)"
      : field.type === "bg" ? (field.fallback ? "Kopfbild dieser Seite" : "Hintergrundbild") : `Bild: ${field.key}`;
    const usage = field.pages.length > 1 && !field.shared ? ` · auch auf: ${field.pages.join(", ")}` : "";
    return `
      <article class="content-image" data-image-key="${escHtml(field.key)}">
        <div class="content-image-preview"${url ? ` style="background-image:url('${escHtml(url)}')"` : ""}>${url ? "" : "<span>Vorlage</span>"}</div>
        <div>
          <strong>${escHtml(label)}</strong>
          <p class="muted">${own ? "Eigenes Bild" : url ? "Standard-Kopfbild" : "Bild aus der Vorlage"}${escHtml(usage)}</p>
          <label class="button-link secondary">Bild hochladen<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden data-image-upload /></label>
          ${own ? '<button type="button" class="ghost" data-image-reset>Zurücksetzen</button>' : ""}
        </div>
      </article>`;
  }).join("");

  contentFields.innerHTML = fields.filter((field) => field.kind === "text").map((field) => {
    const entry = texts[field.key] || {};
    const rows = field.type === "list" ? 4 : field.preview.length > 120 ? 4 : 2;
    const kind = field.tag === "a" ? "Button" : field.type === "list" ? "Aufzählung" : field.tag.toUpperCase();
    return `
      <article class="content-field${entry.de || entry.en ? " is-changed" : ""}" data-key="${escHtml(field.key)}" data-type="${field.type}">
        <p class="content-field-default"><span class="muted">${escHtml(kind)} · Vorlage:</span> ${escHtml(field.preview)}</p>
        <div class="content-field-inputs">
          <label><span>Deutsch</span><textarea data-lang="de" rows="${rows}" placeholder="(Vorlage)">${escHtml(valueToEditor(entry.de))}</textarea></label>
          <label><span>Englisch</span><textarea data-lang="en" rows="${rows}" placeholder="(automatisch)">${escHtml(valueToEditor(entry.en))}</textarea></label>
        </div>
      </article>`;
  }).join("") || '<p class="muted">Keine Textfelder auf dieser Seite.</p>';

  contentImages.querySelectorAll("[data-image-upload]").forEach((input) => {
    input.addEventListener("change", async () => {
      const key = input.closest("[data-image-key]").dataset.imageKey;
      if (!input.files?.length) return;
      pageStatus.textContent = "Bild wird hochgeladen …";
      try {
        const formData = new FormData();
        formData.append("image", input.files[0]);
        const result = await formDataRequest("/api/admin/upload-image", formData);
        await saveContent("de", { images: { [key]: result.url } });
        pageStatus.textContent = "Bild gespeichert und online.";
      } catch (error) {
        pageStatus.textContent = error.message;
      }
    });
  });
  contentImages.querySelectorAll("[data-image-reset]").forEach((button) => {
    button.addEventListener("click", async () => {
      const key = button.closest("[data-image-key]").dataset.imageKey;
      try {
        await saveContent("de", { images: { [key]: null } });
        pageStatus.textContent = "Bild zurückgesetzt.";
      } catch (error) {
        pageStatus.textContent = error.message;
      }
    });
  });
};

const saveContent = async (lang, payload) => {
  const result = await api("/api/admin/content", { method: "PUT", body: JSON.stringify({ lang, ...payload }) });
  state.content.content = result.content;
  renderContentEditor();
};

const collectChangedTexts = () => {
  const changes = { de: {}, en: {} };
  const { texts } = state.content.content;
  contentFields.querySelectorAll("[data-key]").forEach((article) => {
    const key = article.dataset.key;
    article.querySelectorAll("textarea[data-lang]").forEach((textarea) => {
      const lang = textarea.dataset.lang;
      const raw = textarea.value.trim();
      const before = valueToEditor((texts[key] || {})[lang]).trim();
      if (raw === before) return;
      const value = article.dataset.type === "list"
        ? raw.split("\n").map((line) => line.trim()).filter(Boolean)
        : raw.replace(/\n/g, "<br>");
      changes[lang][key] = raw ? value : null;
    });
  });
  return changes;
};

const collectRows = (tbody) =>
  Array.from(tbody.querySelectorAll("tr")).map((row) => {
    const values = {};

    row.querySelectorAll("[data-field]").forEach((field) => {
      if (field.type === "checkbox") {
        values[field.dataset.field] = field.checked;
      } else if (field.type === "number") {
        values[field.dataset.field] = Number(field.value || 0);
      } else {
        values[field.dataset.field] = field.value;
      }
    });

    return values;
  });

const refreshBootstrap = async () => {
  state.bootstrap = await api("/api/admin/bootstrap");
  currentUser.textContent = `${state.bootstrap.user.email} · ${state.bootstrap.user.role}`;
  renderStats();
  renderBookings();
  renderPrices();
  renderPitches();
  renderUsers();
  renderSettings();
  await loadContent();
  renderPageSelector();
  renderContentEditor();
};

const boot = async () => {
  const session = await api("/api/auth/session");
  state.session = session;

  if (!session.user) {
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
    return;
  }

  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  await refreshBootstrap();
};

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginStatus.textContent = "";

  try {
    const formData = new FormData(loginForm);
    await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: formData.get("email"),
        password: formData.get("password"),
      }),
    });
    loginForm.reset();
    await boot();
  } catch (error) {
    loginStatus.textContent = error.message;
  }
});

logoutButton.addEventListener("click", async () => {
  await api("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
  location.reload();
});

menuButtons.forEach((button) => {
  button.addEventListener("click", () => setSection(button.dataset.section));
});

document.querySelector("#add-price").addEventListener("click", () => {
  pricesBody.insertAdjacentHTML(
    "beforeend",
    priceRowTemplate({ key: "", label: "", amount: 0, category: "misc", unit: "night", bookingOption: false }),
  );
  pricesBody.querySelector("tr:last-child .remove-row").addEventListener("click", (event) => {
    event.currentTarget.closest("tr").remove();
  });
});

document.querySelector("#save-prices").addEventListener("click", async () => {
  const prices = collectRows(pricesBody).map((values, index) => ({
    key: pricesBody.querySelectorAll("tr")[index].dataset.key,
    ...values,
  }));
  if (prices.some((price) => !String(price.label || "").trim())) {
    pricesStatus.textContent = "Jeder Preis braucht eine Bezeichnung.";
    return;
  }
  pricesStatus.textContent = "Speichere …";
  try {
    await api("/api/admin/prices", {
      method: "PUT",
      body: JSON.stringify({ prices }),
    });
    await refreshBootstrap();
    pricesStatus.textContent = "Preise gespeichert – Website und Preisrechner sind aktualisiert.";
  } catch (error) {
    pricesStatus.textContent = `Nicht gespeichert: ${error.message}`;
  }
});


document.querySelector("#add-pitch").addEventListener("click", () => {
  pitchesBody.insertAdjacentHTML(
    "beforeend",
    pitchRowTemplate({
      id: crypto.randomUUID(),
      zone: "custom",
      zoneLabel: "Neuer Bereich",
      number: 1,
      status: "free",
      active: true,
    }),
  );
  pitchesBody.querySelector("tr:last-child .remove-row").addEventListener("click", (event) => {
    event.currentTarget.closest("tr").remove();
  });
});

document.querySelector("#save-pitches").addEventListener("click", async () => {
  const pitches = collectRows(pitchesBody);
  await api("/api/admin/pitches", {
    method: "PUT",
    body: JSON.stringify({ pitches }),
  });
  await refreshBootstrap();
});

pageSelector.addEventListener("change", () => {
  const changes = collectChangedTexts();
  if ((Object.keys(changes.de).length || Object.keys(changes.en).length) &&
    !confirm("Ungespeicherte Änderungen verwerfen?")) {
    pageSelector.value = state.currentPage;
    return;
  }
  renderContentEditor();
});

document.querySelector("#save-content").addEventListener("click", async () => {
  const changes = collectChangedTexts();
  const count = Object.keys(changes.de).length + Object.keys(changes.en).length;
  if (!count) {
    pageStatus.textContent = "Keine Änderungen.";
    return;
  }
  pageStatus.textContent = "Speichere …";
  try {
    if (Object.keys(changes.de).length) await saveContent("de", { texts: changes.de });
    if (Object.keys(changes.en).length) await saveContent("en", { texts: changes.en });
    pageStatus.textContent = `${count} Änderung${count === 1 ? "" : "en"} gespeichert und online.`;
  } catch (error) {
    pageStatus.textContent = `Nicht gespeichert: ${error.message}`;
  }
});

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  settingsStatus.textContent = "";

  const formData = new FormData(settingsForm);
  await api("/api/admin/settings", {
    method: "PUT",
    body: JSON.stringify({
      siteName: formData.get("siteName"),
      bookingPhone: formData.get("bookingPhone"),
      bookingRecipientEmail: formData.get("bookingRecipientEmail"),
    }),
  });

  settingsStatus.textContent = "Einstellungen gespeichert.";
  await refreshBootstrap();
});

userForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  userStatus.textContent = "";
  const formData = new FormData(userForm);

  try {
    await api("/api/admin/users", {
      method: "POST",
      body: JSON.stringify({
        email: formData.get("email"),
        password: formData.get("password"),
        role: formData.get("role"),
      }),
    });
    userStatus.textContent = "Benutzer angelegt.";
    userForm.reset();
    await refreshBootstrap();
  } catch (error) {
    userStatus.textContent = error.message;
  }
});

enablePushButton.addEventListener("click", async () => {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    alert("Push wird in diesem Browser nicht unterstützt.");
    return;
  }

  const session = await api("/api/auth/session");

  if (!session.vapidPublicKey) {
    alert("Keine VAPID-Keys vorhanden.");
    return;
  }

  const registration = await navigator.serviceWorker.register("/admin/sw.js", { scope: "/admin/" });
  const convertedKey = Uint8Array.from(atob(session.vapidPublicKey.replace(/-/g, "+").replace(/_/g, "/")), (char) =>
    char.charCodeAt(0),
  );

  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: convertedKey,
  });

  await api("/api/admin/push/subscribe", {
    method: "POST",
    body: JSON.stringify({ subscription }),
  });

  enablePushButton.textContent = "Push aktiv";
});

boot().catch((error) => {
  loginStatus.textContent = error.message;
});
