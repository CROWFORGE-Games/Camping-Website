"use strict";

// Lokale Entwicklung: .env laden (auf Cloud Run kommen die Werte aus der Service-Konfiguration)
try {
  process.loadEnvFile(require("path").join(__dirname, ".env"));
} catch {
  /* keine .env vorhanden */
}

const express = require("express");
const compression = require("compression");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const webPush = require("web-push");

const repo = require("./lib/repo");
const mailer = require("./lib/mailer");
const { GUEST_MAIL_KEYS, GUEST_MAIL_DEFAULTS, GUEST_MAIL_PLACEHOLDERS, guestMailWithDefaults, renderGuestMail } = require("./lib/guest-mail");
const authService = require("./lib/auth");
const content = require("./lib/content");
const { createLageplanPdf } = require("./lib/lageplan-pdf");
const Pricing = require("./lib/pricing");

// Extras aus dem Formular: { key: Anzahl }, nur bekannte Schlüsselzeichen, 0–20.
function normalizeExtras(value) {
  const out = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return out;
  for (const [key, raw] of Object.entries(value).slice(0, 30)) {
    const cleanKey = String(key).trim().slice(0, 60);
    const qty = Math.max(0, Math.min(20, Math.floor(Number(raw) || 0)));
    if (cleanKey && /^[\w\-äöüÄÖÜß ]+$/.test(cleanKey) && qty > 0) out[cleanKey] = qty;
  }
  return out;
}
const { bucket, projectId, databaseId } = require("./lib/firebase");

const ROOT_DIR = __dirname;
const ADMIN_DIR = path.join(ROOT_DIR, "admin");

const parseBooleanEnv = (value, fallback = false) => {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }
  if (typeof value === "boolean") return value;
  return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
};

const PORT = Number(process.env.PORT || 3001);
// Login mit „admin“ statt E-Mail → diese Adresse
const ADMIN_EMAIL = String(process.env.ADMIN_EMAIL || "").trim();
const BOOKING_RECIPIENT_EMAIL = process.env.BOOKING_RECIPIENT_EMAIL || "info@hiasenhof-thiersee.at";
const BOOKING_PHONE = process.env.BOOKING_PHONE || "+43 664 885 305 24";
const MAIL_FROM_NAME = String(process.env.MAIL_FROM_NAME || "Hiasen Hof").trim();
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "";
const TRUST_PROXY = Number(process.env.TRUST_PROXY || 0);
const SESSION_COOKIE_SECURE = parseBooleanEnv(process.env.SESSION_COOKIE_SECURE, false);
// Firebase Hosting reicht nur ein Cookie namens "__session" durch.
const SESSION_COOKIE_NAME = "__session";

const DISPLAY_TIME_ZONE = "Europe/Vienna";
const displayDateTimeFormatter = new Intl.DateTimeFormat("de-AT", {
  timeZone: DISPLAY_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const formatDateOnlyForDisplay = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "-";
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}.${match[2]}.${match[1]}`;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  const d = String(date.getDate()).padStart(2, "0");
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const y = date.getFullYear();
  return `${d}.${m}.${y}`;
};

const formatDateTimeForDisplay = (value) => {
  if (!value) {
    return "";
  }

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value.trim())) {
    return value.trim();
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  const parts = Object.fromEntries(
    displayDateTimeFormatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );

  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
};

const PUBLIC_HTML_FILES = [
  "index.html",
  "campingplatz.html",
  "lageplan.html",
  "erlebnisse.html",
  "preise.html",
  "buchen.html",
  "anreise.html",
  "impressum.html",
];

const EDITABLE_FILES = [
  { slug: "index", label: "Startseite", file: "index.html" },
  { slug: "campingplatz", label: "Campingplatz", file: "campingplatz.html" },
  { slug: "lageplan", label: "Lageplan", file: "lageplan.html" },
  { slug: "erlebnisse", label: "Erlebnisse", file: "erlebnisse.html" },
  { slug: "preise", label: "Preise", file: "preise.html" },
  { slug: "buchen", label: "Buchen", file: "buchen.html" },
  { slug: "anreise", label: "Anreise", file: "anreise.html" },
  { slug: "impressum", label: "Impressum", file: "impressum.html" },
];

const defaultPrices = () => [
  { key: "adult", label: "Erwachsener ab 15 Jahre", amount: 7.5, category: "person", unit: "night", bookingOption: false, selectionValue: "adult" },
  { key: "touristTaxAdult", label: "Kurtaxe pro Erwachsenem", amount: 3.5, category: "person", unit: "night", bookingOption: false, selectionValue: "touristTaxAdult" },
  { key: "child", label: "Kind 5 bis 14 Jahre", amount: 4.5, category: "person", unit: "night", bookingOption: false, selectionValue: "child" },
  { key: "wohnmobil", label: "Wohnmobil", amount: 8.5, category: "pitch", unit: "night", bookingOption: true, selectionValue: "Wohnmobil" },
  { key: "wohnwagen", label: "Wohnwagen mit PKW", amount: 8.5, category: "pitch", unit: "night", bookingOption: true, selectionValue: "Wohnwagen" },
  { key: "transporter", label: "Transporter / Bus", amount: 7, category: "pitch", unit: "night", bookingOption: true, selectionValue: "Transporter / Bus" },
  { key: "pkw", label: "Auto / Caddy", amount: 4.5, category: "pitch", unit: "night", bookingOption: true, selectionValue: "PKW" },
  { key: "motorrad", label: "Motorrad", amount: 3, category: "pitch", unit: "night", bookingOption: true, selectionValue: "Motorrad" },
  { key: "zeltSmall", label: "Zelt bis 4 Personen", amount: 4, category: "pitch", unit: "night", bookingOption: true, selectionValue: "Zelt 1 bis 2 Personen" },
  { key: "zeltLarge", label: "Zelt ab 5 Personen", amount: 6, category: "pitch", unit: "night", bookingOption: true, selectionValue: "Zelt 3 plus Personen" },
  { key: "hund", label: "Hund", amount: 3.5, category: "pitch", unit: "night", bookingOption: true, selectionValue: "Hund" },
  { key: "strom", label: "Strom pauschal", amount: 4, category: "pitch", unit: "night", bookingOption: false, selectionValue: "Strom" },
  { key: "umwelt", label: "Umweltgebühr pro Nacht", amount: 2, category: "pitch", unit: "night", bookingOption: false, selectionValue: "Umwelt" },
  { key: "seeNight", label: "Stellplätze am See Zuschlag pro Nacht", amount: 2, category: "surcharge", unit: "night", bookingOption: false, selectionValue: "seeNight" },
  { key: "seeWeek", label: "Stellplätze am See Zuschlag ab einer Woche", amount: 10, category: "surcharge", unit: "flat", bookingOption: false, selectionValue: "seeWeek" },
  { key: "oneNightHighSeason", label: "Eine Nacht in der Hauptsaison Juli / August", amount: 2, category: "surcharge", unit: "flat", bookingOption: false, selectionValue: "oneNightHighSeason" },
];

const defaultPitches = () => {
  const zoneRanges = [
    { zone: "wiese3", label: "Wiese 3", start: 12, end: 18 },
    { zone: "wiese1", label: "Wiese 1", start: 1, end: 12 },
    { zone: "wiese2", label: "Wiese 2", start: 1, end: 11 },
    { zone: "see", label: "Seeplatz", start: 1, end: 26 },
  ];

  return zoneRanges.flatMap((zone) =>
    Array.from({ length: zone.end - zone.start + 1 }, (_, index) => {
      const number = zone.start + index;
      return {
        id: `${zone.zone}-${number}`,
        zone: zone.zone,
        zoneLabel: zone.label,
        number,
        status: "free",
        active: true,
      };
    }),
  );
};

const normalizeDateOnly = (value) => {
  const raw = String(value || "").trim();

  if (!raw) {
    return "";
  }

  const directMatch = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (directMatch) {
    return directMatch[1];
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const addDaysToDateOnly = (dateString, days) => {
  const normalized = normalizeDateOnly(dateString);

  if (!normalized) {
    return "";
  }

  const date = new Date(`${normalized}T00:00:00`);
  date.setDate(date.getDate() + Number(days || 0));
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const hasValidSelectedRange = (arrival, departure) => {
  const start = normalizeDateOnly(arrival);
  const end = normalizeDateOnly(departure);
  return Boolean(start && end && start < end);
};

const rangesOverlap = (selectedArrival, selectedDeparture, entryFrom, entryTo) => {
  const arrival = normalizeDateOnly(selectedArrival);
  const departure = normalizeDateOnly(selectedDeparture);

  if (!hasValidSelectedRange(arrival, departure)) {
    return false;
  }

  const from = normalizeDateOnly(entryFrom);
  const to = normalizeDateOnly(entryTo);

  if (!from && !to) {
    return true;
  }

  const effectiveFrom = from || to;
  let effectiveTo = to || from;

  if (!effectiveFrom) {
    return false;
  }

  if (!effectiveTo || effectiveTo <= effectiveFrom) {
    effectiveTo = addDaysToDateOnly(effectiveFrom, 1);
  }

  return arrival < effectiveTo && departure > effectiveFrom;
};


const normalizePitchZone = (value) => {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, "");

  if (normalized.startsWith("wiese1")) {
    return "wiese1";
  }
  if (normalized.startsWith("wiese2")) {
    return "wiese2";
  }
  if (normalized.startsWith("wiese3")) {
    return "wiese3";
  }
  if (normalized.startsWith("seeplatz") || normalized.startsWith("seeplatze") || normalized.startsWith("see")) {
    return "see";
  }

  return normalized;
};

const zoneLabelForZone = (zone) => {
  const map = {
    wiese1: "Wiese 1",
    wiese2: "Wiese 2",
    wiese3: "Wiese 3",
    see: "Seeplatz",
  };

  return map[String(zone || "").trim()] || String(zone || "Stellplatz").trim();
};


const parsePreferredPitch = (value) => {
  const raw = String(value || "").trim();
  const match = raw.match(/^(.*?),\s*Stellplatz\s*(\d+)$/i);

  if (!match) {
    return {
      label: raw,
      number: "",
    };
  }

  return {
    label: match[1].trim(),
    number: match[2].trim(),
  };
};

const parsePitchStatus = (status) => {
  const normalized = String(status || "").trim().toLowerCase();
  if (!normalized || normalized === "0" || normalized === "frei" || normalized === "free") return "free";
  if (normalized === "1" || normalized === "reserviert" || normalized === "reserved") return "reserved";
  if (normalized === "2" || normalized === "besetzt" || normalized === "occupied") return "occupied";
  return "free";
};

const sortPitches = (pitches) =>
  [...pitches].sort((a, b) => {
    if (a.zone === b.zone) {
      return Number(a.number || 0) - Number(b.number || 0);
    }
    return String(a.zone || "").localeCompare(String(b.zone || ""), "de");
  });

// ─── Daten aus Firestore (mit Defaults) ──────────────────────────────────────

const SETTING_KEYS = ["siteName", "bookingRecipientEmail", "bookingPhone", "senderName", "cc", ...GUEST_MAIL_KEYS];

const loadSettings = async () => {
  const stored = await repo.getSettings();
  const settings = {
    siteName: "Hiasen Hof am Thiersee",
    bookingRecipientEmail: BOOKING_RECIPIENT_EMAIL,
    bookingPhone: BOOKING_PHONE,
    senderName: MAIL_FROM_NAME,
    cc: "",
  };
  SETTING_KEYS.forEach((key) => {
    if (stored[key] !== undefined && stored[key] !== null && String(stored[key]).trim() !== "") {
      settings[key] = String(stored[key]);
    }
  });
  // Bestätigungsmail: leere Felder = Standardtext
  Object.assign(settings, guestMailWithDefaults(stored));
  return settings;
};

const loadPrices = async () => {
  const prices = await repo.listPrices();
  return prices.length > 0 ? prices : defaultPrices();
};

const loadPitches = async () => {
  const pitches = await repo.listPitches();
  if (pitches.length === 0) return defaultPitches();
  return sortPitches(
    pitches.map((pitch) => ({
      id: pitch.id,
      zone: normalizePitchZone(pitch.zone || pitch.zoneLabel),
      zoneLabel: pitch.zoneLabel || zoneLabelForZone(normalizePitchZone(pitch.zone)),
      number: Number(pitch.number || 0),
      status: parsePitchStatus(pitch.status),
      active: pitch.active !== false,
    })),
  );
};

// Verfügbarkeit: Grundstatus des Stellplatzes + alle Belegungen im Zeitraum
// (eingecheckte Gäste, bestätigte Buchungen, manuelle Sperren).
const loadOccupancyEvents = async () => {
  const [guests, bookings, blocks] = await Promise.all([
    repo.listGuests(),
    repo.listConfirmedBookings(),
    repo.listBlocks(),
  ]);
  const events = [];
  // Ausgecheckte Gäste (Historie) belegen keinen Platz mehr
  guests.filter((guest) => guest.status !== "checkedOut").forEach((guest) => {
    events.push({
      source: "guest",
      id: guest.id,
      bookingId: guest.bookingId || "",
      name: guest.name || "",
      zone: normalizePitchZone(guest.stellplatzZone || guest.stellplatz),
      number: Number(guest.stellplatznummer || 0),
      status: "occupied",
      from: guest.arrival,
      // Ohne Abreisedatum gilt der Platz bis zum Check-out als belegt
      to: guest.departure || "9999-12-31",
    });
  });
  bookings.forEach((booking) => {
    const preferred = parsePreferredPitch(booking.preferredPitch);
    events.push({
      source: "booking",
      id: booking.id,
      name: booking.name || "",
      zone: normalizePitchZone(booking.preferredPitchZone || preferred.label),
      number: Number(booking.preferredPitchNumber || preferred.number || 0),
      status: "reserved",
      from: booking.arrival,
      to: booking.departure,
    });
  });
  blocks.forEach((block) => {
    events.push({
      source: "block",
      id: block.id,
      name: block.note || block.reason || "Sperre",
      zone: normalizePitchZone(block.zone),
      number: Number(block.number || 0),
      status: parsePitchStatus(block.status),
      from: block.from,
      to: block.to,
    });
  });
  return events.filter((event) => event.zone && event.number);
};

// Überschneidungen für einen konkreten Stellplatz im Zeitraum finden
// (Gäste, bestätigte Buchungen, Sperren, Grundstatus). excludeInquiryId: die
// Anfrage selbst bzw. ein Gast, der aus ihr eingecheckt wurde.
const findPitchConflicts = async ({ zone, number, arrival, departure, excludeInquiryId = "" }) => {
  const key = `${normalizePitchZone(zone)}:${Number(number)}`;
  const conflicts = [];
  const pitches = await loadPitches();
  const pitch = pitches.find((entry) => `${normalizePitchZone(entry.zone)}:${Number(entry.number)}` === key);
  if (pitch && (!pitch.active || pitch.status !== "free")) {
    conflicts.push({ source: "pitch", name: pitch.active ? `Grundstatus ${pitch.status}` : "Stellplatz inaktiv" });
  }
  const events = await loadOccupancyEvents();
  events
    .filter((event) => `${event.zone}:${event.number}` === key)
    .filter((event) => !excludeInquiryId || (event.id !== excludeInquiryId && event.bookingId !== excludeInquiryId))
    .filter((event) => event.status !== "free")
    .filter((event) => rangesOverlap(arrival, departure, event.from, event.to))
    .forEach((event) => conflicts.push(event));
  return conflicts;
};

const describeConflicts = (conflicts) =>
  conflicts
    .map((c) => {
      if (c.source === "guest") return `Gast ${c.name} (${formatDateOnlyForDisplay(c.from)}–${formatDateOnlyForDisplay(c.to)})`;
      if (c.source === "booking") return `Buchung ${c.name} (${formatDateOnlyForDisplay(c.from)}–${formatDateOnlyForDisplay(c.to)})`;
      if (c.source === "block") return `Sperre (${formatDateOnlyForDisplay(c.from)}–${formatDateOnlyForDisplay(c.to)})`;
      return c.name;
    })
    .join(", ");

const resolvePitchAvailability = async (pitches, selectedRange = {}) => {
  if (!hasValidSelectedRange(selectedRange.arrival, selectedRange.departure)) {
    return pitches;
  }

  let events = [];
  try {
    events = await loadOccupancyEvents();
  } catch (error) {
    console.error("Belegung konnte nicht geladen werden.", error);
    return pitches;
  }

  const statusRank = { free: 0, reserved: 1, occupied: 2 };
  return pitches.map((pitch) => {
    const key = `${normalizePitchZone(pitch.zone)}:${Number(pitch.number)}`;
    const status = events
      .filter((event) => `${event.zone}:${event.number}` === key)
      .filter((event) => rangesOverlap(selectedRange.arrival, selectedRange.departure, event.from, event.to))
      .reduce((current, event) => (statusRank[event.status] > statusRank[current] ? event.status : current), pitch.status || "free");
    return { ...pitch, status };
  });
};

// ─── Anfragen ────────────────────────────────────────────────────────────────

const INQUIRY_STATUSES = ["new", "confirmed", "cancelled", "done"];

const normalizeInquiryStatus = (status) => {
  const normalized = String(status || "").trim().toLowerCase();
  return INQUIRY_STATUSES.includes(normalized) ? normalized : "new";
};

// Für die Admin-Oberfläche: Felder ohne "type" wie bisher
const toClientInquiry = ({ type, updatedAt, ...entry }) => ({
  ...entry,
  status: normalizeInquiryStatus(entry.status),
});

// ─── Editierbare Seiten ──────────────────────────────────────────────────────

const normalizeLanguage = (value) => (String(value || "").trim().toLowerCase() === "en" ? "en" : "de");
const templateCache = new Map();
const readTemplate = (file) => {
  if (!templateCache.has(file)) {
    templateCache.set(file, fs.readFileSync(path.join(ROOT_DIR, file), "utf8"));
  }
  return templateCache.get(file);
};

// Bekannte editierbare Felder aus den Vorlagen (data-c, data-c-img, data-c-bg)
const CONTENT_FIELDS = content.createContentModel(ROOT_DIR, EDITABLE_FILES);

// Wird auf jede ausgelieferte Seite angewendet – auch auf im Editor gespeicherte
// Fassungen aus Firestore, die alte <head>-Inhalte mitbringen können.
const FONT_PRELOADS = [
  "/assets/fonts/sora-latin-wght-normal.woff2",
  "/assets/fonts/cormorant-garamond-latin-wght-normal.woff2",
]
  .map((href) => `<link rel="preload" href="${href}" as="font" type="font/woff2" crossorigin>`)
  .join("\n    ");
const DEFAULT_HERO_IMAGE_URL = "https://hiasenhof-thiersee.at/wp-content/uploads/2021/09/header_hiasenhof.jpg";

const languageSwitchHtml = (language) => {
  const button = (code) =>
    `<button type="button" class="language-switch-button${language === code ? " is-active" : ""}" data-language="${code}">${code.toUpperCase()}</button>`;
  return `<div class="language-switch" aria-label="Sprache">${button("de")}${button("en")}</div>`;
};

const enhancePublicHtml = (html, language, heroImageUrl = DEFAULT_HERO_IMAGE_URL) => {
  let out = String(html || "");
  // Google Fonts entfernen (Schriften liegen jetzt selbst unter /assets/fonts).
  out = out.replace(/\s*<link[^>]+(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>/gi, "");
  if (!out.includes('rel="preload" href="/assets/fonts/')) {
    const heroOrigin = /^https:\/\//.test(heroImageUrl) ? new URL(heroImageUrl).origin : "";
    const headExtras = [
      FONT_PRELOADS,
      heroOrigin ? `<link rel="preconnect" href="${heroOrigin}">` : "",
      `<link rel="preload" href="${heroImageUrl.replace(/"/g, "&quot;")}" as="image">`,
    ].filter(Boolean).join("\n    ");
    out = out.replace(/<link rel="stylesheet" href="\.\/styles\.css"\s*\/?>/i, (match) => `${headExtras}\n    ${match}`);
  }
  // Sprachumschalter direkt im HTML, damit der Header nach dem Laden nicht springt.
  if (!out.includes('class="language-switch"')) {
    out = out.replace(/(<header class="site-header"[\s\S]*?)(<\/header>)/i, (_m, inner, close) => `${inner}  ${languageSwitchHtml(language)}\n      ${close}`);
  }
  // Menü: Element für den gleitenden Rahmen + Textkopie für reservierte Fettbreite,
  // damit schon der erste Frame stimmt (wichtig für den Seitenübergang).
  out = out.replace(/(<nav class="site-nav"[^>]*>)([\s\S]*?)(<\/nav>)/i, (_m, open, inner, close) => {
    let body = inner.replace(/<a (?![^>]*data-label)([^>]*)>([^<]*)<\/a>/g, (link, attrs, text) =>
      /nav-cta/.test(attrs) ? link : `<a ${attrs} data-label="${text.trim().replace(/"/g, "&quot;")}">${text}</a>`,
    );
    if (!body.includes("nav-indicator")) {
      body = `\n          <span class="nav-indicator" aria-hidden="true"></span>${body}`;
    }
    return `${open}${body}${close}`;
  });
  return out;
};

const escapeHtml = (value) => String(value ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const formatEuro = (amount) =>
  `€&nbsp;${Number(amount || 0).toLocaleString("de-AT", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Preisliste serverseitig, damit sie sofort (ohne JS) stimmt.
const renderPriceRows = (prices, lang) => Pricing.normalizePrices(prices)
  .filter((price) => price.active)
  .map((price) => `
        <div class="pricing-row">
          <span>${escapeHtml(lang === "en" && price.labelEn ? price.labelEn : price.label)}</span>
          <strong>${formatEuro(price.amount)}</strong>
        </div>`)
  .join("");

const toTelHref = (phone) => `tel:${String(phone || "").replace(/[^\d+]/g, "")}`;

const applyDynamicData = (html, { prices, settings, lang }) => {
  let out = html.replace(/(<!--prices-->)[\s\S]*?(<!--\/prices-->)/, (_m, open, close) => `${open}${renderPriceRows(prices, lang)}\n      ${close}`);
  // Kontaktdaten aus den Einstellungen (wie updateContactLinks im Browser)
  const phone = settings.bookingPhone || BOOKING_PHONE;
  const email = settings.bookingRecipientEmail || BOOKING_RECIPIENT_EMAIL;
  out = out.replace(/<a\b([^>]*?)href="tel:[^"]*"([^>]*)>[\s\S]*?<\/a>/g, (_m, before, after) =>
    `<a${before}href="${escapeHtml(toTelHref(phone))}"${after}>${escapeHtml(phone)}</a>`);
  out = out.replace(/<a\b([^>]*?)href="mailto:[^"]*"([^>]*)>([\s\S]*?)<\/a>/g, (_m, before, after, text) =>
    `<a${before}href="mailto:${escapeHtml(email)}"${after}>${/class="[^"]*\bbutton\b/.test(before + after) ? text : escapeHtml(email)}</a>`);
  return out;
};

const publicPageContent = async (file, language = "de") => {
  const lang = normalizeLanguage(language);
  const entry = EDITABLE_FILES.find((e) => e.file === file);
  let html = readTemplate(file);
  let heroImageUrl = DEFAULT_HERO_IMAGE_URL;
  try {
    const [siteContent, prices, settings] = await Promise.all([repo.getContent(), loadPrices(), loadSettings()]);
    html = content.applyContent(html, siteContent, lang);
    html = applyDynamicData(html, { prices, settings, lang });
    if (entry) {
      heroImageUrl = siteContent.images[`${entry.slug}-hero`] || siteContent.images.hero || DEFAULT_HERO_IMAGE_URL;
      if (heroImageUrl.startsWith("/uploads/") || heroImageUrl.startsWith("./")) heroImageUrl = heroImageUrl.replace(/^\.\//, "/");
    }
  } catch (error) {
    console.error("Inhalte konnten nicht geladen werden, Vorlage wird genutzt.", error);
  }
  return enhancePublicHtml(html, lang, heroImageUrl);
};

// ─── Web Push ────────────────────────────────────────────────────────────────

let vapidKeysPromise = null;
const getVapidKeys = () => {
  if (!vapidKeysPromise) {
    vapidKeysPromise = (async () => {
      if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
        return { publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY };
      }
      const stored = await repo.getVapidKeys();
      if (stored && stored.publicKey && stored.privateKey) return stored;
      const generated = webPush.generateVAPIDKeys();
      await repo.saveVapidKeys(generated);
      return generated;
    })().catch((error) => {
      vapidKeysPromise = null;
      throw error;
    });
  }
  return vapidKeysPromise;
};

const sendPushNotification = async (title, body) => {
  const subscriptions = await repo.listPushSubscriptions();
  if (subscriptions.length === 0) return;

  const [keys, settings] = await Promise.all([getVapidKeys(), loadSettings()]);
  webPush.setVapidDetails(`mailto:${settings.bookingRecipientEmail || "admin@hiasenhof.local"}`, keys.publicKey, keys.privateKey);

  const payload = JSON.stringify({ title, body, url: "/admin/" });
  await Promise.all(
    subscriptions.map(async (entry) => {
      try {
        await webPush.sendNotification(entry.subscription, payload);
      } catch (error) {
        if (error && (error.statusCode === 404 || error.statusCode === 410)) {
          await repo.deletePushSubscription(entry.id).catch(() => {});
        }
      }
    }),
  );
};

// ─── E-Mail per SMTP (lib/mailer.js) ─────────────────────────────────────────

const sendMailWithSettings = async ({ to, subject, text, replyTo, cc }) => {
  const settings = await loadSettings();
  return mailer.sendMail({
    to: to || settings.bookingRecipientEmail,
    subject,
    text,
    replyTo,
    cc,
    fromName: settings.senderName,
  });
};

const bookingDetailLines = (booking) => {
  const pitchList = Array.isArray(booking.pitchTypes) && booking.pitchTypes.length ? booking.pitchTypes.join(", ") : "-";
  return [
    `Anreise: ${formatDateOnlyForDisplay(booking.arrival)}`,
    `Abreise: ${formatDateOnlyForDisplay(booking.departure)}`,
    `Wunschstellplatz: ${booking.preferredPitch || "-"}`,
    `Platzwahl: ${pitchList}`,
    `Strom: ${booking.electricity ? "ja" : "nein"}`,
    `Erwachsene: ${booking.adults}`,
    `Kinder: ${booking.children}`,
    `Alter der Kinder: ${booking.childrenAge || "-"}`,
    `Geschätzter Gesamtpreis: ${booking.estimatedTotal || "-"}`,
  ];
};

// Benachrichtigung an den Campingplatz – „Antworten“ geht direkt an den Gast
const sendBookingNotification = (booking) =>
  sendMailWithSettings({
    subject: `Neue Buchungsanfrage ${formatDateOnlyForDisplay(booking.arrival)} bis ${formatDateOnlyForDisplay(booking.departure)} – ${booking.name}`,
    text: [
      "Neue Buchungsanfrage über die Website",
      "",
      `Name: ${booking.name}`,
      `Straße: ${booking.street}`,
      `PLZ / Ort: ${booking.city}`,
      `Land: ${booking.country}`,
      `E-Mail: ${booking.email}`,
      `Telefon: ${booking.phone}`,
      "",
      ...bookingDetailLines(booking),
      "",
      `Zusätzliche Informationen: ${booking.message || "-"}`,
      "",
      `Erstellt: ${formatDateTimeForDisplay(booking.createdAt)}`,
    ].join("\n"),
    replyTo: booking.email,
  });

const sendContactNotification = (contactRequest) =>
  sendMailWithSettings({
    subject: `Neue Kontaktanfrage${contactRequest.subject ? `: ${contactRequest.subject}` : ""} – ${contactRequest.name}`,
    text: [
      "Neue Kontaktanfrage über die Website",
      "",
      `Name: ${contactRequest.name}`,
      `E-Mail: ${contactRequest.email}`,
      `Telefon: ${contactRequest.phone || "-"}`,
      `Betreff: ${contactRequest.subject || "-"}`,
      "",
      `Nachricht: ${contactRequest.message || "-"}`,
      "",
      `Erstellt: ${formatDateTimeForDisplay(contactRequest.createdAt)}`,
    ].join("\n"),
    replyTo: contactRequest.email,
  });

// Eingangsbestätigung an den Gast – Betreff/Text aus den Einstellungen (DE/EN, Platzhalter).
// Vom Gast frei eingegebene Texte kommen nicht hinein (nur der bereinigte Name),
// damit das Formular nicht zum Versand beliebiger Inhalte missbraucht werden kann.
const sendGuestAcknowledgement = async (entry) => {
  const settings = await loadSettings();
  const { subject, text } = renderGuestMail(entry, settings, entry.lang);
  return mailer.sendMail({
    to: entry.email,
    subject,
    text,
    replyTo: settings.bookingRecipientEmail,
    fromName: settings.senderName,
  });
};

// Beide Mails parallel versenden, Ergebnis an der Anfrage speichern (App zeigt es an)
const notifyNewInquiry = async (entry) => {
  const notify = entry.type === "booking" ? sendBookingNotification : sendContactNotification;
  const [notifyStatus, guestStatus] = await Promise.all([
    mailer.mailStatus(() => notify(entry)),
    mailer.mailStatus(() => sendGuestAcknowledgement(entry)),
  ]);
  if (notifyStatus.status === "failed") console.error("Benachrichtigungs-Mail fehlgeschlagen:", notifyStatus.error);
  if (guestStatus.status === "failed") console.error("Eingangsbestätigung fehlgeschlagen:", guestStatus.error);
  try {
    await repo.updateInquiry(entry.id, { mail: { notify: notifyStatus, guest: guestStatus } });
  } catch (error) {
    console.error("Mail-Status konnte nicht gespeichert werden.", error);
  }
};

const sendInquiryReply = async (entry, replyMessage) => {
  const settings = await loadSettings();
  const inquiryType = entry.type === "booking" ? "Buchungsanfrage" : "Kontaktanfrage";
  const summaryLines =
    entry.type === "booking"
      ? [
          `Anreise: ${formatDateOnlyForDisplay(entry.arrival)}`,
          `Abreise: ${formatDateOnlyForDisplay(entry.departure)}`,
          `Wunschstellplatz: ${entry.preferredPitch || "-"}`,
        ]
      : [`Betreff: ${entry.subject || "-"}`];

  const sent = await mailer.sendMail({
    to: entry.email,
    subject: `Antwort auf Ihre ${inquiryType}`,
    text: [
      `Guten Tag ${entry.name || ""}`.trim(),
      "",
      replyMessage,
      "",
      "---",
      `${inquiryType} vom ${formatDateTimeForDisplay(entry.createdAt)}`,
      ...summaryLines,
    ].join("\n"),
    replyTo: settings.bookingRecipientEmail,
    cc: settings.cc,
    fromName: settings.senderName,
  });

  if (!sent) {
    throw new Error("Der E-Mail-Versand ist aktuell nicht eingerichtet.");
  }

  return true;
};


// Einfaches In-Memory Rate Limiting (kein externes Package nötig)
const rateLimitStore = new Map();

const rateLimit = (maxRequests, windowMs = 60000) => (req, res, next) => {
  const key = req.ip || "unknown";
  const now = Date.now();
  const windowStart = now - windowMs;
  const timestamps = (rateLimitStore.get(key) || []).filter((t) => t > windowStart);

  if (timestamps.length >= maxRequests) {
    res.status(429).json({ error: "Zu viele Anfragen. Bitte warten Sie einen Moment." });
    return;
  }

  timestamps.push(now);
  rateLimitStore.set(key, timestamps);

  // Alten Einträge gelegentlich bereinigen (jede 500. Anfrage)
  if (rateLimitStore.size > 500) {
    for (const [ip, ts] of rateLimitStore.entries()) {
      if (ts.every((t) => t <= windowStart)) {
        rateLimitStore.delete(ip);
      }
    }
  }

  next();
};


const ALLOWED_IMAGE_MIMETYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"];
const ALLOWED_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_IMAGE_MIMETYPES.includes(file.mimetype) || !ALLOWED_IMAGE_EXTENSIONS.includes(ext)) {
      callback(new Error("Nur Bilddateien (JPG, PNG, GIF, WebP, AVIF) sind erlaubt."));
      return;
    }
    callback(null, true);
  },
});

// Lokaler Fallback, falls kein Bucket konfiguriert ist (nur Entwicklung)
const LOCAL_UPLOADS_DIR = path.join(ROOT_DIR, "uploads");
const UPLOAD_PREFIX = "uploads/";

const saveUpload = async (file) => {
  const extension = path.extname(file.originalname).toLowerCase();
  const fileName = `${Date.now()}-${crypto.randomUUID()}${extension}`;
  if (bucket) {
    await bucket.file(`${UPLOAD_PREFIX}${fileName}`).save(file.buffer, {
      contentType: file.mimetype,
      resumable: false,
      metadata: { cacheControl: "public, max-age=31536000, immutable" },
    });
  } else {
    fs.mkdirSync(LOCAL_UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(LOCAL_UPLOADS_DIR, fileName), file.buffer);
  }
  return fileName;
};

// ─── Auth ────────────────────────────────────────────────────────────────────

const parseCookies = (header) =>
  String(header || "")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((acc, part) => {
      const index = part.indexOf("=");
      if (index > 0) {
        try {
          acc[part.slice(0, index)] = decodeURIComponent(part.slice(index + 1));
        } catch {
          /* ungültiges Cookie ignorieren */
        }
      }
      return acc;
    }, {});

const sessionToken = (req) => parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME] || "";

const setSessionCookie = (res, token) => {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: SESSION_COOKIE_SECURE,
    maxAge: authService.SESSION_MS,
    path: "/",
  });
};

const clearSessionCookie = (res) => {
  res.clearCookie(SESSION_COOKIE_NAME, { httpOnly: true, sameSite: "lax", secure: SESSION_COOKIE_SECURE, path: "/" });
};

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const requireAuth = asyncRoute(async (req, res, next) => {
  const user = await authService.verifySession(sessionToken(req));
  if (!user) {
    res.status(401).json({ error: "Nicht angemeldet." });
    return;
  }
  req.user = user;
  next();
});

const sendAuthError = (res, error, fallback) => {
  if (error instanceof authService.AuthError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  console.error(fallback, error);
  res.status(500).json({ error: fallback });
};

// ─── Express ─────────────────────────────────────────────────────────────────

const app = express();
app.disable("x-powered-by");

if (TRUST_PROXY > 0) {
  app.set("trust proxy", TRUST_PROXY);
}

app.use(compression());
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/assets/fonts", express.static(path.join(ROOT_DIR, "assets", "fonts"), { maxAge: "365d", immutable: true }));
app.use("/assets", express.static(path.join(ROOT_DIR, "assets"), { maxAge: "7d" }));
app.use("/admin", express.static(ADMIN_DIR));

app.get("/uploads/:file", asyncRoute(async (req, res) => {
  const fileName = path.basename(String(req.params.file || ""));
  if (!fileName || fileName.startsWith(".")) {
    res.status(404).end();
    return;
  }
  if (!bucket) {
    res.sendFile(path.join(LOCAL_UPLOADS_DIR, fileName), (error) => {
      if (error) res.status(404).end();
    });
    return;
  }
  const file = bucket.file(`${UPLOAD_PREFIX}${fileName}`);
  const [exists] = await file.exists();
  if (!exists) {
    res.status(404).end();
    return;
  }
  const [metadata] = await file.getMetadata();
  res.setHeader("Content-Type", metadata.contentType || "application/octet-stream");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  file.createReadStream()
    .on("error", () => res.destroy())
    .pipe(res);
}));

const todayInVienna = () => new Date().toLocaleDateString("sv-SE", { timeZone: DISPLAY_TIME_ZONE });
const MAX_STAY_NIGHTS = 120;

const validateBooking = (booking) => {
  if (!isValidEmail(booking.email)) return "Bitte eine gültige E-Mail-Adresse angeben.";
  if (!hasValidSelectedRange(booking.arrival, booking.departure)) return "Die Abreise muss nach der Anreise liegen.";
  if (booking.arrival < todayInVienna()) return "Die Anreise darf nicht in der Vergangenheit liegen.";
  const nights = Math.round((new Date(`${booking.departure}T00:00:00Z`) - new Date(`${booking.arrival}T00:00:00Z`)) / 86400000);
  if (nights > MAX_STAY_NIGHTS) return `Online-Anfragen sind für maximal ${MAX_STAY_NIGHTS} Nächte möglich. Bitte kontaktieren Sie uns direkt.`;
  if (!Number.isFinite(booking.adults) || booking.adults < 1 || booking.adults > 50) return "Bitte mindestens einen Erwachsenen angeben.";
  if (!Number.isFinite(booking.children) || booking.children < 0 || booking.children > 50) return "Ungültige Anzahl Kinder.";
  return "";
};

// ─── Öffentliche API ─────────────────────────────────────────────────────────

// Lageplan als PDF (A4 hoch) aus den aktuellen Daten. Kurz zwischengespeichert,
// neu erzeugt, sobald sich Stellplätze, Positionen oder Einstellungen ändern.
let lageplanPdfCache = { key: "", buffer: null, at: 0 };
app.get("/lageplan.pdf", asyncRoute(async (_req, res) => {
  const [siteContent, pitches, settings] = await Promise.all([repo.getContent(), loadPitches(), loadSettings()]);
  const html = content.applyContent(readTemplate("lageplan.html"), siteContent, "de");
  const key = JSON.stringify([siteContent.pitchPositions, pitches, settings.siteName, settings.bookingPhone, settings.bookingRecipientEmail, todayInVienna()]);
  if (lageplanPdfCache.key !== key || !lageplanPdfCache.buffer) {
    const doc = createLageplanPdf({ html, pitches, settings });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    const done = new Promise((resolve, reject) => { doc.on("end", resolve); doc.on("error", reject); });
    doc.end();
    await done;
    lageplanPdfCache = { key, buffer: Buffer.concat(chunks), at: Date.now() };
  }
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", 'inline; filename="Lageplan-Hiasenhof.pdf"');
  res.setHeader("Cache-Control", "public, max-age=300");
  res.end(lageplanPdfCache.buffer);
}));

app.get("/api/public/bootstrap", asyncRoute(async (req, res) => {
  const [settings, prices, pitches] = await Promise.all([loadSettings(), loadPrices(), loadPitches()]);
  const resolved = await resolvePitchAvailability(pitches.filter((pitch) => pitch.active), {
    arrival: String(req.query.arrival || "").trim(),
    departure: String(req.query.departure || "").trim(),
  });
  res.json({
    settings: {
      siteName: settings.siteName,
      bookingPhone: settings.bookingPhone,
      bookingRecipientEmail: settings.bookingRecipientEmail,
    },
    prices,
    pitches: resolved,
  });
}));

// Honeypot: unsichtbares Feld „website“ – Menschen lassen es leer, Bots füllen es.
// Bots bekommen „ok“, es wird aber nichts gespeichert oder versendet.
const isHoneypotTriggered = (body) => String((body || {}).website || "").trim() !== "";
const isValidEmail = (value) => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(String(value || "")) && String(value).length <= 254;

app.post("/api/public/bookings", rateLimit(10), asyncRoute(async (req, res) => {
  const body = req.body || {};
  if (isHoneypotTriggered(body)) {
    res.json({ ok: true, bookingId: crypto.randomUUID() });
    return;
  }
  const preferredPitch = String(body.preferredPitch || "").trim();
  const parsedPitch = parsePreferredPitch(preferredPitch);
  const booking = {
    id: crypto.randomUUID(),
    type: "booking",
    status: "new",
    lang: body.lang === "en" ? "en" : "de",
    createdAt: new Date().toISOString(),
    name: String(body.name || "").trim(),
    street: String(body.street || "").trim(),
    city: String(body.city || "").trim(),
    country: String(body.country || "").trim(),
    email: String(body.email || "").trim(),
    phone: String(body.phone || "").trim(),
    arrival: normalizeDateOnly(body.arrival),
    departure: normalizeDateOnly(body.departure),
    preferredPitch,
    preferredPitchZone: parsedPitch.number ? parsedPitch.label : "",
    preferredPitchNumber: Number(parsedPitch.number || 0),
    pitchTypes: Array.isArray(body.pitchTypes) ? body.pitchTypes.map((entry) => String(entry).trim()).filter(Boolean).slice(0, 20) : [],
    extras: normalizeExtras(body.extras),
    electricity: body.electricity === true || body.electricity === "true" || body.electricity === "on",
    adults: Number(body.adults || 0),
    children: Number(body.children || 0),
    childrenAge: String(body.childrenAge || "").trim(),
    estimatedTotal: String(body.estimatedTotal || "").trim(),
    message: String(body.message || "").trim().slice(0, 5000),
  };

  const missing = ["name", "street", "city", "country", "email", "phone", "arrival", "departure"].filter(
    (key) => !booking[key],
  );

  if (missing.length > 0) {
    res.status(400).json({ error: "Bitte alle Pflichtfelder ausfüllen." });
    return;
  }

  const validationError = validateBooking(booking);
  if (validationError) {
    res.status(400).json({ error: validationError });
    return;
  }

  // Konkreter Wunschplatz: serverseitig prüfen, ob er im Zeitraum noch frei ist
  // (die Anzeige im Browser kann veraltet sein).
  if (booking.preferredPitchZone && booking.preferredPitchNumber) {
    try {
      const conflicts = await findPitchConflicts({
        zone: booking.preferredPitchZone,
        number: booking.preferredPitchNumber,
        arrival: booking.arrival,
        departure: booking.departure,
      });
      if (conflicts.length > 0) {
        res.status(409).json({ error: "Der gewählte Stellplatz ist in diesem Zeitraum leider nicht mehr frei. Bitte einen anderen Platz wählen." });
        return;
      }
    } catch (error) {
      console.error("Verfügbarkeit konnte nicht geprüft werden.", error);
    }
  }

  // Preis serverseitig berechnen – der Wert aus dem Browser ist nicht vertrauenswürdig
  try {
    const prices = await loadPrices();
    const calc = Pricing.calculate({
      arrival: booking.arrival,
      departure: booking.departure,
      adults: booking.adults,
      children: booking.children,
      childrenAge: booking.childrenAge,
      pitchTypes: booking.pitchTypes,
      extras: booking.extras,
      electricity: booking.electricity,
      zone: booking.preferredPitchZone || booking.preferredPitch,
      prices,
    });
    booking.estimatedTotal = calc.total > 0 ? Pricing.format(calc.total) : "";
    if (Object.keys(booking.extras).length) {
      booking.extras = Pricing.resolveExtras({ extras: booking.extras, prices });
      booking.pitchTypes = Pricing.describeExtras(booking.extras, prices);
    }
  } catch (error) {
    console.error("Preis konnte nicht berechnet werden.", error);
    booking.estimatedTotal = "";
  }

  await repo.createInquiry(booking);

  try {
    await sendPushNotification(
      "Neue Buchungsanfrage",
      `${booking.name} · ${formatDateOnlyForDisplay(booking.arrival)} bis ${formatDateOnlyForDisplay(booking.departure)}`,
    );
  } catch (error) {
    console.error("Push-Benachrichtigung konnte nicht gesendet werden.", error);
  }

  await notifyNewInquiry(booking);

  res.json({ ok: true, bookingId: booking.id });
}));

app.post("/api/public/contact", rateLimit(10), asyncRoute(async (req, res) => {
  const body = req.body || {};
  if (isHoneypotTriggered(body)) {
    res.json({ ok: true, contactRequestId: crypto.randomUUID() });
    return;
  }
  const contactRequest = {
    id: crypto.randomUUID(),
    type: "contact",
    status: "new",
    lang: body.lang === "en" ? "en" : "de",
    createdAt: new Date().toISOString(),
    name: String(body.name || "").trim(),
    email: String(body.email || "").trim(),
    phone: String(body.phone || "").trim(),
    subject: String(body.subject || "").trim(),
    message: String(body.message || "").trim().slice(0, 5000),
  };

  const missing = ["name", "email", "message"].filter((key) => !contactRequest[key]);

  if (missing.length > 0) {
    res.status(400).json({ error: "Bitte alle Pflichtfelder ausfüllen." });
    return;
  }

  if (!isValidEmail(contactRequest.email)) {
    res.status(400).json({ error: "Bitte eine gültige E-Mail-Adresse angeben." });
    return;
  }

  await repo.createInquiry(contactRequest);

  try {
    await sendPushNotification(
      "Neue Kontaktanfrage",
      `${contactRequest.name} · ${contactRequest.subject || "Allgemeine Anfrage"}`,
    );
  } catch (error) {
    console.error("Push-Benachrichtigung für Kontaktanfrage konnte nicht gesendet werden.", error);
  }

  await notifyNewInquiry(contactRequest);

  res.json({ ok: true, contactRequestId: contactRequest.id });
}));

// ─── Auth-Routen ─────────────────────────────────────────────────────────────

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  const login = String(email || "").trim();
  if (!login || !password) {
    res.status(400).json({ error: "E-Mail und Passwort sind erforderlich." });
    return;
  }
  const resolvedEmail = !login.includes("@") && login.toLowerCase() === "admin" && ADMIN_EMAIL ? ADMIN_EMAIL : login;
  try {
    const { token, user } = await authService.login(resolvedEmail, password);
    setSessionCookie(res, token);
    res.json({ ok: true, user });
  } catch (error) {
    if (error instanceof authService.AuthError && error.status === 401) {
      res.status(401).json({ error: "Ungültige Zugangsdaten." });
      return;
    }
    sendAuthError(res, error, "Anmeldung fehlgeschlagen.");
  }
});

app.post("/api/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get("/api/auth/session", asyncRoute(async (req, res) => {
  const user = await authService.verifySession(sessionToken(req));
  if (!user) {
    res.json({ user: null });
    return;
  }
  const keys = await getVapidKeys().catch(() => null);
  res.json({ user, vapidPublicKey: keys ? keys.publicKey : "" });
}));

app.patch("/api/admin/account/password", requireAuth, async (req, res) => {
  const currentPassword = String((req.body || {}).currentPassword || "");
  const newPassword = String((req.body || {}).newPassword || "");

  if (!currentPassword || !newPassword) {
    res.status(400).json({ error: "Aktuelles Passwort und neues Passwort sind erforderlich." });
    return;
  }

  try {
    const { token } = await authService.changePassword(req.user, currentPassword, newPassword);
    setSessionCookie(res, token);
    res.json({ ok: true });
  } catch (error) {
    sendAuthError(res, error, "Passwort konnte nicht geändert werden.");
  }
});

// ─── Admin-API ───────────────────────────────────────────────────────────────

app.get("/api/admin/bootstrap", requireAuth, asyncRoute(async (req, res) => {
  const [settings, prices, pitches, inquiries, users, keys] = await Promise.all([
    loadSettings(),
    loadPrices(),
    loadPitches(),
    repo.listInquiries(),
    authService.listAdminUsers(),
    getVapidKeys().catch(() => null),
  ]);
  res.json({
    user: req.user,
    settings,
    prices,
    pitches,
    bookings: inquiries.filter((entry) => entry.type === "booking").map(toClientInquiry),
    contactRequests: inquiries.filter((entry) => entry.type === "contact").map(toClientInquiry),
    users,
    vapidPublicKey: keys ? keys.publicKey : "",
    guestMailDefaults: GUEST_MAIL_DEFAULTS,
    guestMailPlaceholders: GUEST_MAIL_PLACEHOLDERS,
  });
}));

app.put("/api/admin/settings", requireAuth, asyncRoute(async (req, res) => {
  const incoming = req.body || {};
  const updates = {};
  SETTING_KEYS.forEach((key) => {
    if (incoming[key] !== undefined && incoming[key] !== null) {
      updates[key] = String(incoming[key]).trim().slice(0, 5000);
    }
  });
  if (Object.keys(updates).length > 0) {
    await repo.updateSettings(updates);
  }
  res.json({ ok: true, settings: await loadSettings() });
}));

// Diese Preise nutzt der Preisrechner (Website + App) fest – sie dürfen
// umbenannt und geändert, aber nicht gelöscht werden.
// Preise bearbeiten – derselbe Editor (price-editor.js) und dieselbe Prüfung wie in der App (PUT /api/app/prices).
app.get("/api/admin/prices", requireAuth, asyncRoute(async (_req, res) => {
  const prices = await repo.listPricesFresh();
  res.json({ prices, version: Pricing.versionOf(prices) });
}));

app.put("/api/admin/prices", requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};
  // Gleichzeitiges Bearbeiten (App + Website): nur speichern, wenn die Preise seit dem Laden unverändert sind
  if (body.version && body.version !== Pricing.versionOf(await repo.listPricesFresh())) {
    res.status(409).json({ error: "Die Preise wurden inzwischen geändert. Bitte neu laden." });
    return;
  }
  const { prices, errors } = Pricing.sanitizePrices(body.prices);
  if (errors.length) {
    res.status(400).json({ error: errors.join(" "), errors });
    return;
  }
  if (!prices.length) {
    res.status(400).json({ error: "Mindestens eine Preisposition ist nötig." });
    return;
  }
  await repo.replacePrices(prices);
  const saved = await repo.listPricesFresh();
  res.json({ ok: true, prices: saved, version: Pricing.versionOf(saved) });
}));

app.put("/api/admin/pitches", requireAuth, asyncRoute(async (req, res) => {
  const incoming = Array.isArray((req.body || {}).pitches) ? req.body.pitches : [];
  const seen = new Set();
  const pitches = incoming
    .map((pitch) => {
      const zone = normalizePitchZone(pitch.zone || pitch.zoneLabel) || "custom";
      const number = Number(pitch.number || 0);
      return {
        id: String(pitch.id || `${zone}-${number}` || crypto.randomUUID()).replace(/\//g, "-"),
        zone,
        zoneLabel: String(pitch.zoneLabel || zoneLabelForZone(zone) || "Stellplatz"),
        number,
        status: ["free", "reserved", "occupied"].includes(pitch.status) ? pitch.status : "free",
        active: Boolean(pitch.active),
      };
    })
    .filter((pitch) => {
      if (!pitch.number || seen.has(pitch.id)) return false;
      seen.add(pitch.id);
      return true;
    });

  await repo.replacePitches(pitches);
  res.json({ ok: true, pitches: await loadPitches() });
}));

// ─── Einzelne Stellplätze (Edit-Modus der Website) ──────────────────────────
// Anlegen, Ändern, Löschen pro Platz. Löschen und Umnummerieren sind gesperrt,
// solange eine offene/bestätigte Buchung, ein eingecheckter Gast oder eine
// laufende/künftige Sperre auf den Platz verweist (sonst hängen diese Einträge
// in der App ins Leere). Inaktiv schalten geht immer.

const PITCH_POSITION_KEY = (zone) => `${zone}v2`;

const parsePitchNumber = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 999 ? number : 0;
};

const parsePitchPosition = (value) => {
  const toPercent = (raw) => {
    const number = parseFloat(raw);
    return Number.isFinite(number) ? `${Math.max(0, Math.min(100, number)).toFixed(2)}%` : "";
  };
  const left = toPercent(value && value.left);
  const top = toPercent(value && value.top);
  return left && top ? { left, top } : null;
};

const findPitchReferences = async (zone, number) => {
  const key = `${normalizePitchZone(zone)}:${Number(number)}`;
  const today = todayInVienna();
  const [inquiries, guests, blocks] = await Promise.all([repo.listInquiries(), repo.listGuests(), repo.listBlocks()]);
  const refs = [];
  inquiries
    .filter((entry) => entry.type === "booking" && ["new", "confirmed"].includes(entry.status || "new"))
    .filter((entry) => !entry.departure || entry.departure >= today)
    .forEach((entry) => {
      const preferred = parsePreferredPitch(entry.preferredPitch);
      const zoneKey = normalizePitchZone(entry.preferredPitchZone || preferred.label);
      const pitchNumber = Number(entry.preferredPitchNumber || preferred.number || 0);
      if (`${zoneKey}:${pitchNumber}` === key) {
        const label = entry.status === "confirmed" ? "Bestätigte Buchung" : "Offene Anfrage";
        refs.push(`${label} ${entry.name || ""} (${formatDateOnlyForDisplay(entry.arrival)}–${formatDateOnlyForDisplay(entry.departure)})`.replace("  ", " "));
      }
    });
  guests
    .filter((guest) => `${normalizePitchZone(guest.stellplatzZone || guest.stellplatz)}:${Number(guest.stellplatznummer || 0)}` === key)
    .forEach((guest) => refs.push(`Eingecheckter Gast ${guest.name || ""}`.trim()));
  blocks
    .filter((block) => `${normalizePitchZone(block.zone)}:${Number(block.number || 0)}` === key)
    .filter((block) => !block.to || block.to >= today)
    .forEach((block) => refs.push(`Sperre ${block.note || block.reason || ""} (${formatDateOnlyForDisplay(block.from)}–${formatDateOnlyForDisplay(block.to)})`.replace("  ", " ")));
  return refs;
};

// Firestore leer = Website zeigt die Standardplätze. Vor der ersten Einzeländerung
// werden diese gespeichert, damit nichts verschwindet.
const ensureStoredPitches = async () => {
  if ((await repo.listPitches()).length === 0) {
    await repo.replacePitches(defaultPitches());
  }
};

const pitchesResponse = async (res, extra = {}) => res.json({ ok: true, ...extra, pitches: await loadPitches() });

app.get("/api/admin/pitches", requireAuth, asyncRoute(async (_req, res) => pitchesResponse(res)));

app.post("/api/admin/pitches", requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const zone = normalizePitchZone(body.zone);
  const number = parsePitchNumber(body.number);
  if (!zone || !zoneLabelForZone(zone)) return res.status(400).json({ error: "Unbekannte Zone." });
  if (!number) return res.status(400).json({ error: "Nummer muss zwischen 1 und 999 liegen." });
  await ensureStoredPitches();
  const id = `${zone}-${number}`;
  if ((await loadPitches()).some((pitch) => pitch.id === id)) {
    return res.status(409).json({ error: `${zoneLabelForZone(zone)} ${number} gibt es schon.` });
  }
  await repo.savePitch({ id, zone, zoneLabel: zoneLabelForZone(zone), number, status: "free", active: body.active !== false });
  const position = parsePitchPosition(body.position);
  if (position) {
    await repo.updateContent({ pitchPositions: { [PITCH_POSITION_KEY(zone)]: { [number]: position } } }, "de", req.user?.email);
  }
  return pitchesResponse(res, { id });
}));

app.patch("/api/admin/pitches/:id", requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};
  await ensureStoredPitches();
  const current = (await repo.listPitches()).find((pitch) => pitch.id === req.params.id);
  if (!current) return res.status(404).json({ error: "Stellplatz nicht gefunden." });
  const zone = normalizePitchZone(current.zone || current.zoneLabel);
  const oldNumber = Number(current.number || 0);
  const number = body.number === undefined ? oldNumber : parsePitchNumber(body.number);
  if (!number) return res.status(400).json({ error: "Nummer muss zwischen 1 und 999 liegen." });
  const status = ["free", "reserved", "occupied"].includes(body.status) ? body.status : parsePitchStatus(current.status);
  const active = body.active === undefined ? current.active !== false : Boolean(body.active);
  const next = { ...current, id: `${zone}-${number}`, zone, zoneLabel: current.zoneLabel || zoneLabelForZone(zone), number, status, active };
  delete next.updatedAt;

  if (number !== oldNumber) {
    if ((await repo.listPitches()).some((pitch) => pitch.id === next.id)) {
      return res.status(409).json({ error: `${zoneLabelForZone(zone)} ${number} gibt es schon.` });
    }
    const refs = await findPitchReferences(zone, oldNumber);
    if (refs.length) {
      return res.status(409).json({ error: `Umnummerieren nicht möglich, der Platz wird noch verwendet: ${refs.join(" · ")}`, references: refs });
    }
    await repo.savePitch(next);
    await repo.deletePitch(current.id);
    const position = parsePitchPosition(body.position);
    await repo.updateContent({
      pitchPositions: { [PITCH_POSITION_KEY(zone)]: { [oldNumber]: null, ...(position ? { [number]: position } : {}) } },
    }, "de", req.user?.email);
  } else {
    await repo.savePitch(next);
  }
  return pitchesResponse(res, { id: next.id });
}));

app.delete("/api/admin/pitches/:id", requireAuth, asyncRoute(async (req, res) => {
  await ensureStoredPitches();
  const current = (await repo.listPitches()).find((pitch) => pitch.id === req.params.id);
  if (!current) return res.status(404).json({ error: "Stellplatz nicht gefunden." });
  const zone = normalizePitchZone(current.zone || current.zoneLabel);
  const number = Number(current.number || 0);
  const refs = await findPitchReferences(zone, number);
  if (refs.length) {
    return res.status(409).json({ error: `Löschen nicht möglich, der Platz wird noch verwendet: ${refs.join(" · ")}. Du kannst ihn stattdessen inaktiv schalten.`, references: refs });
  }
  await repo.deletePitch(current.id);
  await repo.updateContent({ pitchPositions: { [PITCH_POSITION_KEY(zone)]: { [number]: null } } }, "de", req.user?.email);
  return pitchesResponse(res);
}));

// ─── Website-Inhalte ─────────────────────────────────────────────────────────

app.get("/api/admin/content", requireAuth, asyncRoute(async (_req, res) => {
  res.json({
    fields: [...CONTENT_FIELDS.values()],
    pages: EDITABLE_FILES.map(({ slug, label }) => ({ slug, label })),
    content: await repo.getContent(),
  });
}));

app.put("/api/admin/content", requireAuth, asyncRoute(async (req, res) => {
  const body = req.body || {};
  const { update, errors, lang } = content.normalizeContentUpdate(body, CONTENT_FIELDS, normalizeLanguage(body.lang));
  if (errors.length) {
    res.status(400).json({ error: errors.join(" · ") });
    return;
  }
  await repo.updateContent(update, lang, req.user.email);
  res.json({ ok: true, content: await repo.getContent() });
}));

app.post("/api/admin/users", requireAuth, async (req, res) => {
  const email = String((req.body || {}).email || "").trim().toLowerCase();
  const password = String((req.body || {}).password || "");
  const role = String((req.body || {}).role || "editor");

  if (!email || !password) {
    res.status(400).json({ error: "E-Mail und Passwort sind erforderlich." });
    return;
  }

  try {
    await authService.createAdminUser({ email, password, role });
    res.json({ ok: true, users: await authService.listAdminUsers() });
  } catch (error) {
    sendAuthError(res, error, "Benutzer konnte nicht angelegt werden.");
  }
});

const updateInquiryStatusRoute = (label) => asyncRoute(async (req, res) => {
  const nextStatus = normalizeInquiryStatus((req.body || {}).status);
  const ok = await repo.updateInquiry(req.params.id, { status: nextStatus });
  if (!ok) {
    res.status(404).json({ error: "Anfrage nicht gefunden." });
    return;
  }
  res.json({ ok: true, [label]: { id: req.params.id, status: nextStatus } });
});

app.patch("/api/admin/bookings/:id", requireAuth, updateInquiryStatusRoute("booking"));
app.patch("/api/admin/contact-requests/:id", requireAuth, updateInquiryStatusRoute("contactRequest"));

app.post("/api/admin/inquiries/:type/:id/reply", requireAuth, asyncRoute(async (req, res) => {
  const inquiryType = String(req.params.type || "").trim().toLowerCase();
  const message = String((req.body || {}).message || "").trim();

  if (!message) {
    res.status(400).json({ error: "Bitte eine Antwort eingeben." });
    return;
  }

  const source = await repo.getInquiry(req.params.id);
  if (!source || source.type !== inquiryType) {
    res.status(404).json({ error: "Anfrage nicht gefunden." });
    return;
  }

  if (!source.email) {
    res.status(400).json({ error: "Für diese Anfrage ist keine E-Mail-Adresse vorhanden." });
    return;
  }

  try {
    await sendInquiryReply(source, message);
  } catch (error) {
    res.status(500).json({ error: error.message || "Antwort konnte nicht versendet werden." });
    return;
  }

  const updates = { repliedAt: new Date().toISOString(), repliedBy: req.user.email };
  // Bestätigte/abgelehnte Buchungen behalten ihren Status
  if (!["confirmed", "cancelled"].includes(source.status)) updates.status = "done";
  await repo.updateInquiry(source.id, updates);

  res.json({ ok: true });
}));

app.post("/api/admin/inquiries/booking/:id/confirm", requireAuth, asyncRoute(async (req, res) => {
  const message = String((req.body || {}).message || "").trim();
  const source = await repo.getInquiry(req.params.id);

  if (!source || source.type !== "booking") {
    res.status(404).json({ error: "Buchungsanfrage nicht gefunden." });
    return;
  }

  if (!source.email) {
    res.status(400).json({ error: "Für diese Buchungsanfrage ist keine E-Mail-Adresse vorhanden." });
    return;
  }

  const preferredPitch = parsePreferredPitch(source.preferredPitch);
  const zoneLabel = String(source.preferredPitchZone || preferredPitch.label || "").trim();
  const pitchNumber = Number(source.preferredPitchNumber || preferredPitch.number || 0);

  if (!zoneLabel || !pitchNumber) {
    res.status(400).json({ error: "Für die Buchungsbestätigung wird ein konkreter Wunschstellplatz benötigt." });
    return;
  }

  if (!normalizeDateOnly(source.arrival) || !normalizeDateOnly(source.departure)) {
    res.status(400).json({ error: "Für die Buchungsbestätigung werden An- und Abreisedatum benötigt." });
    return;
  }

  if (!message) {
    res.status(400).json({ error: "Bitte eine Nachricht eingeben." });
    return;
  }

  // Doppelbuchung verhindern: Platz im Zeitraum schon belegt/reserviert/gesperrt?
  // Mit force=true kann bewusst trotzdem bestätigt werden.
  if (!(req.body || {}).force) {
    const conflicts = await findPitchConflicts({
      zone: zoneLabel,
      number: pitchNumber,
      arrival: source.arrival,
      departure: source.departure,
      excludeInquiryId: source.id,
    });
    if (conflicts.length > 0) {
      res.status(409).json({ error: `Stellplatz im Zeitraum bereits vergeben: ${describeConflicts(conflicts)}.`, conflict: true });
      return;
    }
  }

  // Kritisch: E-Mail muss erfolgreich versendet werden
  try {
    await sendInquiryReply(source, message);
  } catch (error) {
    res.status(500).json({ error: error.message || "Buchungsbestätigung konnte nicht versendet werden." });
    return;
  }

  // Status "confirmed" → Stellplatz gilt im Zeitraum automatisch als reserviert
  // (Website-Verfügbarkeit und Camping-App lesen denselben Datensatz).
  const nowIso = new Date().toISOString();
  await repo.updateInquiry(source.id, {
    status: "confirmed",
    preferredPitchZone: zoneLabel,
    preferredPitchNumber: pitchNumber,
    repliedAt: nowIso,
    repliedBy: req.user.email,
    confirmedAt: nowIso,
  });

  res.json({ ok: true });
}));

app.delete("/api/admin/inquiries/:type/:id", requireAuth, asyncRoute(async (req, res) => {
  const inquiryType = String(req.params.type || "").trim().toLowerCase();
  if (!["booking", "contact"].includes(inquiryType)) {
    res.status(400).json({ error: "Ungültiger Anfragetyp." });
    return;
  }

  const source = await repo.getInquiry(req.params.id);
  if (!source || source.type !== inquiryType) {
    res.status(404).json({ error: "Anfrage nicht gefunden." });
    return;
  }

  await repo.deleteInquiry(source.id);
  res.json({ ok: true, id: req.params.id, type: inquiryType });
}));

app.post("/api/admin/upload-image", requireAuth, (req, res, next) => {
  upload.single("image")(req, res, async (uploadError) => {
    if (uploadError) {
      res.status(400).json({ error: uploadError.message || "Upload fehlgeschlagen." });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: "Kein Bild hochgeladen." });
      return;
    }

    try {
      const fileName = await saveUpload(req.file);
      res.json({ ok: true, fileName, url: `/uploads/${fileName}` });
    } catch (error) {
      next(error);
    }
  });
});

app.post("/api/admin/push/subscribe", requireAuth, asyncRoute(async (req, res) => {
  const subscription = (req.body || {}).subscription;

  if (!subscription || !subscription.endpoint) {
    res.status(400).json({ error: "Ungültige Subscription." });
    return;
  }

  await repo.savePushSubscription(req.user.id, subscription);
  res.json({ ok: true });
}));

// ─── Seiten ──────────────────────────────────────────────────────────────────

PUBLIC_HTML_FILES.forEach((file) => {
  const routes = file === "index.html" ? ["/", "/index.html"] : [`/${file}`];
  routes.forEach((route) => {
    app.get(route, asyncRoute(async (req, res) => {
      const content = await publicPageContent(file, req.query.lang);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(content);
    }));
  });
});

app.get("/styles.css", (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, "styles.css"));
});

app.get("/price-editor.js", (_req, res) => {
  res.type("application/javascript");
  res.sendFile(path.join(ROOT_DIR, "lib", "price-editor.js"));
});

app.get("/pricing.js", (_req, res) => {
  res.type("application/javascript");
  res.sendFile(path.join(ROOT_DIR, "lib", "pricing.js"));
});

app.get("/script.js", (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, "script.js"));
});

app.get("/admin/*", (_req, res) => {
  res.sendFile(path.join(ADMIN_DIR, "index.html"));
});

app.all("/api/*", (_req, res) => {
  res.status(404).json({ error: "Nicht gefunden." });
});

// Zentrale Fehlerbehandlung
// eslint-disable-next-line no-unused-vars
app.use((error, _req, res, _next) => {
  console.error("Fehler:", error);
  if (res.headersSent) return;
  res.status(500).json({ error: "Interner Fehler." });
});

app.listen(PORT, () => {
  console.log(`Hiasenhof-Plattform läuft auf http://localhost:${PORT}`);
  console.log(`  Firestore: Projekt ${projectId || "(ADC)"} · Datenbank ${databaseId || "(default)"}`);
  console.log(`  Uploads: ${bucket ? `gs://${bucket.name}/${UPLOAD_PREFIX}` : LOCAL_UPLOADS_DIR + " (lokal)"}`);
});
