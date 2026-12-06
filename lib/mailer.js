"use strict";

// E-Mail-Versand per SMTP über das Postfach des Campingplatzes (z. B. info@ beim Hoster).
// Konfiguration über Umgebungsvariablen; das Passwort kommt als Secret.
//   SMTP_HOST, SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USER, SMTP_PASS,
//   MAIL_FROM (Standard: SMTP_USER), MAIL_FROM_NAME
const nodemailer = require("nodemailer");

const env = (key, fallback = "") => String(process.env[key] ?? fallback).trim();

const config = () => {
  const port = Number(env("SMTP_PORT", "465")) || 465;
  return {
    host: env("SMTP_HOST"),
    port,
    secure: port === 465,
    user: env("SMTP_USER"),
    pass: String(process.env.SMTP_PASS || ""),
    from: env("MAIL_FROM") || env("SMTP_USER"),
    fromName: env("MAIL_FROM_NAME", "Hiasen Hof"),
  };
};

const isMailConfigured = () => {
  const c = config();
  return Boolean(c.host && c.user && c.pass && c.from);
};

let transport = null;
const getTransport = () => {
  if (transport) return transport;
  const c = config();
  transport = nodemailer.createTransport({
    host: c.host,
    port: c.port,
    secure: c.secure,
    requireTLS: !c.secure,
    auth: { user: c.user, pass: c.pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
  return transport;
};

// Für Tests: eigenen Transport (z. B. jsonTransport) einsetzen
const setTransport = (t) => {
  transport = t;
};

const clean = (list) =>
  (Array.isArray(list) ? list : [list]).map((e) => String(e || "").trim()).filter(Boolean);

/**
 * Verschickt eine Text-Mail. Wirft bei Fehlern.
 * @returns {Promise<boolean>} false, wenn der Versand nicht konfiguriert ist
 */
const sendMail = async ({ to, subject, text, replyTo, cc, fromName }) => {
  if (!isMailConfigured() && !transport) return false;
  const recipients = clean(to);
  if (recipients.length === 0) throw new Error("Keine Empfänger-Adresse angegeben.");
  const c = config();
  const name = String(fromName || c.fromName).replace(/["<>]/g, "").trim();
  await getTransport().sendMail({
    from: name ? { name, address: c.from } : c.from,
    to: recipients,
    cc: clean(cc).length ? clean(cc) : undefined,
    replyTo: clean(replyTo)[0] || undefined,
    subject: String(subject || "").replace(/[\r\n]+/g, " ").slice(0, 200),
    text,
  });
  return true;
};

/** Kurzer, speicherbarer Status für die Anfrage (wird in der App angezeigt). */
const mailStatus = async (fn) => {
  const at = new Date().toISOString();
  try {
    const sent = await fn();
    return sent ? { status: "sent", at } : { status: "disabled", at };
  } catch (error) {
    return { status: "failed", at, error: String(error?.message || error).slice(0, 300) };
  }
};

module.exports = { isMailConfigured, sendMail, mailStatus, setTransport };
