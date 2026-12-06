'use strict';

// Firestore-Zugriff der Website. Gemeinsames Datenmodell mit der Camping-App
// (siehe Camping-App/docs/FIRESTORE.md).

const { db } = require('./firebase');

const COL = {
  settings: 'settings',
  prices: 'prices',
  pitches: 'pitches',
  inquiries: 'inquiries',
  guests: 'guests',
  blocks: 'blocks',
  pages: 'pages',
  pushSubscriptions: 'pushSubscriptions',
  private: 'private',
};

const now = () => new Date().toISOString();
const docs = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));

// Kurzer In-Memory-Cache für öffentliche, selten geänderte Daten
// (spart Firestore-Reads bei jedem Seitenaufruf).
const CACHE_TTL_MS = Number(process.env.CACHE_TTL_MS || 30_000);
const cache = new Map();
const cached = async (key, loader) => {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  const value = await loader();
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  return value;
};
const invalidate = (...keys) => keys.forEach((k) => cache.delete(k));

// ─── Einstellungen ──────────────────────────────────────────────────────────
const getSettings = () => cached('settings', async () => {
  const snap = await db.collection(COL.settings).doc('main').get();
  return snap.exists ? snap.data() : {};
});

const updateSettings = async (updates) => {
  await db.collection(COL.settings).doc('main').set({ ...updates, updatedAt: now() }, { merge: true });
  invalidate('settings');
};

// VAPID-Schlüssel (privat, nie an Clients)
const getVapidKeys = async () => {
  const snap = await db.collection(COL.private).doc('vapid').get();
  return snap.exists ? snap.data() : null;
};

const saveVapidKeys = async (keys) => {
  await db.collection(COL.private).doc('vapid').set({ ...keys, createdAt: now() });
};

// ─── Preise ─────────────────────────────────────────────────────────────────
const listPrices = () => cached('prices', async () =>
  docs(await db.collection(COL.prices).orderBy('sort').get()).map(({ id, sort, updatedAt, ...p }) => ({ ...p, key: id })));

// Ersetzt alle Preise atomar (Batch: alte löschen, neue schreiben).
const replacePrices = async (prices) => {
  const existing = await db.collection(COL.prices).get();
  const batch = db.batch();
  const keep = new Set(prices.map((p) => p.key));
  existing.docs.forEach((d) => { if (!keep.has(d.id)) batch.delete(d.ref); });
  prices.forEach((p, sort) => {
    const { key, ...data } = p;
    batch.set(db.collection(COL.prices).doc(key), { ...data, sort, updatedAt: now() });
  });
  await batch.commit();
  invalidate('prices');
};

// ─── Stellplätze ────────────────────────────────────────────────────────────
const listPitches = () => cached('pitches', async () => docs(await db.collection(COL.pitches).get()));

const replacePitches = async (pitches) => {
  const existing = await db.collection(COL.pitches).get();
  const batch = db.batch();
  const keep = new Set(pitches.map((p) => p.id));
  existing.docs.forEach((d) => { if (!keep.has(d.id)) batch.delete(d.ref); });
  pitches.forEach((p) => {
    const { id, ...data } = p;
    batch.set(db.collection(COL.pitches).doc(id), { ...data, updatedAt: now() });
  });
  await batch.commit();
  invalidate('pitches');
};

// ─── Belegung (für Verfügbarkeit) ───────────────────────────────────────────
const listConfirmedBookings = async () =>
  docs(await db.collection(COL.inquiries).where('status', '==', 'confirmed').get())
    .filter((i) => i.type === 'booking');

const listGuests = async () => docs(await db.collection(COL.guests).get());

const listBlocks = async () => docs(await db.collection(COL.blocks).get());

// ─── Anfragen ───────────────────────────────────────────────────────────────
const createInquiry = async (inquiry) => {
  const { id, ...data } = inquiry;
  await db.collection(COL.inquiries).doc(id).create(data);
};

const listInquiries = async () =>
  docs(await db.collection(COL.inquiries).orderBy('createdAt', 'desc').get());

const getInquiry = async (id) => {
  const snap = await db.collection(COL.inquiries).doc(id).get();
  return snap.exists ? { ...snap.data(), id: snap.id } : null;
};

const updateInquiry = async (id, updates) => {
  try {
    await db.collection(COL.inquiries).doc(id).update({ ...updates, updatedAt: now() });
    return true;
  } catch (err) {
    if (err.code === 5) return false; // NOT_FOUND
    throw err;
  }
};

const deleteInquiry = async (id) => {
  const ref = db.collection(COL.inquiries).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.delete();
  return true;
};

// ─── Editierbare Seiten ─────────────────────────────────────────────────────
const pageId = (slug, lang) => `${lang}_${slug}`;

const getPage = (slug, lang) => cached(`page:${pageId(slug, lang)}`, async () => {
  const snap = await db.collection(COL.pages).doc(pageId(slug, lang)).get();
  return snap.exists ? String(snap.data().content || '') : null;
});

const savePage = async (slug, lang, content, updatedBy) => {
  await db.collection(COL.pages).doc(pageId(slug, lang)).set({ slug, lang, content, updatedBy, updatedAt: now() });
  invalidate(`page:${pageId(slug, lang)}`);
};

const deletePage = async (slug, lang) => {
  await db.collection(COL.pages).doc(pageId(slug, lang)).delete();
  invalidate(`page:${pageId(slug, lang)}`);
};

// ─── Push-Abos ──────────────────────────────────────────────────────────────
const crypto = require('crypto');
const subscriptionId = (endpoint) => crypto.createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 40);

const savePushSubscription = async (userId, subscription) => {
  await db.collection(COL.pushSubscriptions).doc(subscriptionId(subscription.endpoint))
    .set({ userId, subscription, createdAt: now() }, { merge: true });
};

const listPushSubscriptions = async () => docs(await db.collection(COL.pushSubscriptions).get());

const deletePushSubscription = async (id) => {
  await db.collection(COL.pushSubscriptions).doc(id).delete();
};

module.exports = {
  COL,
  getSettings, updateSettings, getVapidKeys, saveVapidKeys,
  listPrices, replacePrices,
  listPitches, replacePitches,
  listConfirmedBookings, listGuests, listBlocks,
  createInquiry, listInquiries, getInquiry, updateInquiry, deleteInquiry,
  getPage, savePage, deletePage,
  savePushSubscription, listPushSubscriptions, deletePushSubscription,
};
