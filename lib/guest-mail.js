"use strict";

// Eingangsbestätigung an Gäste: Betreff + Text pro Sprache, in den Einstellungen
// (settings/main) änderbar – in der Camping-App und im Website-Admin.
// Datei ist in Camping-App und Camping-Website identisch.

const GUEST_MAIL_KEYS = ["guestMailSubjectDe", "guestMailTextDe", "guestMailSubjectEn", "guestMailTextEn"];

const GUEST_MAIL_DEFAULTS = {
  guestMailSubjectDe: "Ihre Anfrage bei {betrieb}",
  guestMailTextDe: [
    "Guten Tag {name},",
    "",
    "vielen Dank für Ihre Anfrage. Wir haben sie erhalten und melden uns so bald wie möglich bei Ihnen. Eine Buchungsanfrage ist noch keine verbindliche Buchung.",
    "",
    "{details}",
    "",
    "Bei Fragen antworten Sie einfach auf diese E-Mail oder rufen Sie uns an: {telefon}",
    "",
    "Freundliche Grüße",
    "{betrieb}",
    "",
    "Sie erhalten diese Nachricht, weil diese Adresse auf unserer Website angegeben wurde. Falls Sie keine Anfrage gestellt haben, können Sie diese E-Mail ignorieren.",
  ].join("\n"),
  guestMailSubjectEn: "Your enquiry at {betrieb}",
  guestMailTextEn: [
    "Dear {name},",
    "",
    "thank you for your enquiry. We have received it and will get back to you as soon as possible. A booking request is not yet a confirmed booking.",
    "",
    "{details}",
    "",
    "If you have any questions, simply reply to this email or call us: {telefon}",
    "",
    "Kind regards",
    "{betrieb}",
    "",
    "You are receiving this message because this address was entered on our website. If you did not send an enquiry, please ignore this email.",
  ].join("\n"),
};

// Platzhalter, die im Text verwendet werden können (für die Hilfe in den Einstellungen)
const GUEST_MAIL_PLACEHOLDERS = ["{name}", "{anreise}", "{abreise}", "{personen}", "{details}", "{telefon}", "{betrieb}"];

/** Gespeicherte Werte, leere Felder durch den Standardtext ersetzt. */
const guestMailWithDefaults = (settings = {}) => {
  const result = {};
  GUEST_MAIL_KEYS.forEach((key) => {
    const value = String(settings[key] ?? "").trim();
    result[key] = value || GUEST_MAIL_DEFAULTS[key];
  });
  return result;
};

// Der Name kommt vom Gast. Nur Buchstaben, Leerzeichen, Bindestrich und Apostroph
// zulassen, damit niemand über das Formular Links oder Werbung verschicken kann.
const safeName = (value) =>
  String(value || "")
    .replace(/[^\p{L}\p{M} '\-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);

const formatDate = (value) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return match ? `${match[3]}.${match[2]}.${match[1]}` : "";
};

/**
 * Baut Betreff und Text für die Eingangsbestätigung.
 * @param {object} entry Anfrage (type, name, arrival, departure, adults, children)
 * @param {object} settings geladene Einstellungen (siteName, bookingPhone, guestMail*)
 * @param {"de"|"en"} lang Sprache des Formulars
 */
const renderGuestMail = (entry, settings = {}, lang = "de") => {
  const en = lang === "en";
  const templates = guestMailWithDefaults(settings);
  const isBooking = entry.type === "booking";
  const arrival = isBooking ? formatDate(entry.arrival) : "";
  const departure = isBooking ? formatDate(entry.departure) : "";
  const adults = Number(entry.adults || 0);
  const children = Number(entry.children || 0);
  const persons = isBooking
    ? en
      ? `${adults} adult${adults === 1 ? "" : "s"}${children ? `, ${children} child${children === 1 ? "" : "ren"}` : ""}`
      : `${adults} Erwachsene${children ? `, ${children} ${children === 1 ? "Kind" : "Kinder"}` : ""}`
    : "";
  const details = isBooking
    ? (en
        ? [`Arrival: ${arrival}`, `Departure: ${departure}`, `Guests: ${persons}`]
        : [`Anreise: ${arrival}`, `Abreise: ${departure}`, `Personen: ${persons}`]
      ).join("\n")
    : "";
  const vars = {
    name: safeName(entry.name),
    anreise: arrival,
    abreise: departure,
    personen: persons,
    details,
    telefon: String(settings.bookingPhone || "").trim(),
    betrieb: String(settings.siteName || "Hiasen Hof am Thiersee").trim(),
  };
  const fill = (template) => template.replace(/\{(\w+)\}/g, (match, key) => (key in vars ? vars[key] : match));

  const subject = fill(en ? templates.guestMailSubjectEn : templates.guestMailSubjectDe)
    .replace(/\s+/g, " ")
    .trim();
  const text = fill(en ? templates.guestMailTextEn : templates.guestMailTextDe)
    // „Guten Tag ,“ ohne Namen glätten, leere Platzhalter-Zeilen zusammenziehen
    .replace(/ +([,.!])/g, "$1")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { subject, text };
};

module.exports = {
  GUEST_MAIL_KEYS,
  GUEST_MAIL_DEFAULTS,
  GUEST_MAIL_PLACEHOLDERS,
  guestMailWithDefaults,
  renderGuestMail,
};
