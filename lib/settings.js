'use strict';

// Gemeinsame Einstellungen (Firestore settings/main): Felder und Standardwerte.
// Datei ist in Camping-App und Camping-Website identisch, damit beide dasselbe anzeigen.

const { GUEST_MAIL_KEYS, guestMailWithDefaults } = require('./guest-mail');

const SETTING_KEYS = [
  'siteName', 'bookingPhone', 'bookingRecipientEmail',
  'senderName', 'cc',
  'receiptHeader', 'receiptFooter',
  ...GUEST_MAIL_KEYS,
];

// Bewusst keine Server-Variablen: App und Website müssen dieselben Standardwerte haben.
const DEFAULT_SETTINGS = {
  siteName: 'Hiasen Hof am Thiersee',
  bookingPhone: '+43 664 885 305 24',
  bookingRecipientEmail: 'info@hiasenhof-thiersee.at',
  senderName: 'Hiasen Hof',
  receiptHeader: 'Hiasen Hof am Thiersee',
  receiptFooter: '',
};

/** Gespeicherte Werte plus Standardwerte. Leer = Standard, außer bei cc (leer = keine Kopie). */
const resolveSettings = (stored = {}) => {
  const settings = { ...DEFAULT_SETTINGS };
  Object.keys(settings).forEach((key) => {
    const value = String(stored[key] ?? '').trim();
    if (value) settings[key] = value;
  });
  // Kopie nie eingestellt → Buchungs-Empfänger, falls gespeichert; bewusst geleert → keine Kopie
  settings.cc = String(stored.cc ?? stored.bookingRecipientEmail ?? '').trim();
  return Object.assign(settings, guestMailWithDefaults(stored));
};

/** Nur bekannte Felder aus einer Anfrage übernehmen. */
const pickSettings = (body) => {
  const updates = {};
  SETTING_KEYS.forEach((key) => {
    if (body?.[key] !== undefined && body[key] !== null) updates[key] = String(body[key]).trim().slice(0, 5000);
  });
  return updates;
};

module.exports = { SETTING_KEYS, DEFAULT_SETTINGS, resolveSettings, pickSettings };
