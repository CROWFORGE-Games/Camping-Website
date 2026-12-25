'use strict';

// Firestore-Zugriff der Website. Gemeinsames Datenmodell mit der Camping-App
// (siehe Camping-App/docs/FIRESTORE.md).

const { db, col, FieldValue } = require('./firebase');
const { FieldPath } = require('firebase-admin/firestore');

const COL = {
  settings: 'settings',
  prices: 'prices',
  pitches: 'pitches',
  inquiries: 'inquiries',
  guests: 'guests',
  blocks: 'blocks',
  content: 'content',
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
  const snap = await col(COL.settings).doc('main').get();
  return snap.exists ? snap.data() : {};
});

// Ungecacht – im Admin sollen Änderungen aus der Camping-App sofort sichtbar sein
const getSettingsFresh = () => { invalidate('settings'); return getSettings(); };

const updateSettings = async (updates) => {
  await col(COL.settings).doc('main').set({ ...updates, updatedAt: now() }, { merge: true });
  invalidate('settings');
};

// VAPID-Schlüssel (privat, nie an Clients)
const getVapidKeys = async () => {
  const snap = await col(COL.private).doc('vapid').get();
  return snap.exists ? snap.data() : null;
};

const saveVapidKeys = async (keys) => {
  await col(COL.private).doc('vapid').set({ ...keys, createdAt: now() });
};

// ─── Preise ─────────────────────────────────────────────────────────────────
const listPrices = () => cached('prices', async () =>
  docs(await col(COL.prices).orderBy('sort').get()).map(({ id, sort, updatedAt, ...p }) => ({ ...p, key: id })));

// Ungecacht – für den Konflikt-Check beim Speichern
const listPricesFresh = () => { invalidate('prices'); return listPrices(); };

// Ersetzt alle Preise atomar (Batch: alte löschen, neue schreiben).
const replacePrices = async (prices) => {
  const existing = await col(COL.prices).get();
  const batch = db.batch();
  const keep = new Set(prices.map((p) => p.key));
  existing.docs.forEach((d) => { if (!keep.has(d.id)) batch.delete(d.ref); });
  prices.forEach((p, sort) => {
    const { key, ...data } = p;
    batch.set(col(COL.prices).doc(key), { ...data, sort, updatedAt: now() });
  });
  await batch.commit();
  invalidate('prices');
};

// ─── Stellplätze ────────────────────────────────────────────────────────────
const listPitches = () => cached('pitches', async () => docs(await col(COL.pitches).get()));

const replacePitches = async (pitches) => {
  const existing = await col(COL.pitches).get();
  const batch = db.batch();
  const keep = new Set(pitches.map((p) => p.id));
  existing.docs.forEach((d) => { if (!keep.has(d.id)) batch.delete(d.ref); });
  pitches.forEach((p) => {
    const { id, ...data } = p;
    batch.set(col(COL.pitches).doc(id), { ...data, updatedAt: now() });
  });
  await batch.commit();
  invalidate('pitches');
};

const savePitch = async (pitch) => {
  const { id, ...data } = pitch;
  await col(COL.pitches).doc(id).set({ ...data, updatedAt: now() });
  invalidate('pitches');
};

const deletePitch = async (id) => {
  await col(COL.pitches).doc(id).delete();
  invalidate('pitches');
};

// ─── Belegung (für Verfügbarkeit) ───────────────────────────────────────────
// Kurz gecacht: die öffentliche Seite fragt die Verfügbarkeit alle paar Sekunden ab.
// Änderungen aus der Camping-App sind damit nach spätestens OCCUPANCY_TTL_MS sichtbar.
const OCCUPANCY_TTL_MS = 10_000;
const cachedShort = async (key, loader) => {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;
  const value = await loader();
  cache.set(key, { value, expiresAt: Date.now() + OCCUPANCY_TTL_MS });
  return value;
};

const listConfirmedBookings = () => cachedShort('confirmedBookings', async () =>
  docs(await col(COL.inquiries).where('status', '==', 'confirmed').get())
    .filter((i) => i.type === 'booking'));

const listGuests = () => cachedShort('guests', async () => docs(await col(COL.guests).get()));

const listBlocks = () => cachedShort('blocks', async () => docs(await col(COL.blocks).get()));

// ─── Anfragen ───────────────────────────────────────────────────────────────
const createInquiry = async (inquiry) => {
  const { id, ...data } = inquiry;
  await col(COL.inquiries).doc(id).create(data);
};

const listInquiries = async () =>
  docs(await col(COL.inquiries).orderBy('createdAt', 'desc').get());

const getInquiry = async (id) => {
  const snap = await col(COL.inquiries).doc(id).get();
  return snap.exists ? { ...snap.data(), id: snap.id } : null;
};

const updateInquiry = async (id, updates) => {
  invalidate('confirmedBookings');
  try {
    await col(COL.inquiries).doc(id).update({ ...updates, updatedAt: now() });
    return true;
  } catch (err) {
    if (err.code === 5) return false; // NOT_FOUND
    throw err;
  }
};

const deleteInquiry = async (id) => {
  const ref = col(COL.inquiries).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.delete();
  invalidate('confirmedBookings');
  return true;
};

// ─── Strukturierte Inhalte (Texte, Bilder, Stellplatz-Positionen) ──────────────
// Ein Dokument content/site: { texts: {key: {de, en}}, images: {key: url}, pitchPositions }
const getContent = () => cached('content', async () => {
  const snap = await col(COL.content).doc('site').get();
  const data = snap.exists ? snap.data() : {};
  return { texts: data.texts || {}, images: data.images || {}, pitchPositions: data.pitchPositions || {} };
});

// update: { texts: {key: value|null}, images: {key: url|null}, pitchPositions: {zone: {nr: pos}} }
// null löscht den Wert (= Vorlage).
const updateContent = async (update, lang, updatedBy) => {
  const ref = col(COL.content).doc('site');
  const args = [];
  const put = (fieldPath, value) => args.push(fieldPath, value === null ? FieldValue.delete() : value);
  Object.entries(update.texts || {}).forEach(([key, value]) => put(new FieldPath('texts', key, lang), value));
  Object.entries(update.images || {}).forEach(([key, value]) => put(new FieldPath('images', key), value));
  Object.entries(update.pitchPositions || {}).forEach(([zone, points]) =>
    Object.entries(points).forEach(([number, pos]) => put(new FieldPath('pitchPositions', zone, number), pos)));
  if (!args.length) return;
  put(new FieldPath('updatedAt'), now());
  put(new FieldPath('updatedBy'), String(updatedBy || ''));
  // update() braucht ein existierendes Dokument
  await ref.set({}, { merge: true });
  await ref.update(...args);
  invalidate('content');
};

// ─── Push-Abos ──────────────────────────────────────────────────────────────
const crypto = require('crypto');
const subscriptionId = (endpoint) => crypto.createHash('sha256').update(String(endpoint)).digest('hex').slice(0, 40);

const savePushSubscription = async (userId, subscription) => {
  await col(COL.pushSubscriptions).doc(subscriptionId(subscription.endpoint))
    .set({ userId, subscription, createdAt: now() }, { merge: true });
};

const listPushSubscriptions = async () => docs(await col(COL.pushSubscriptions).get());

const deletePushSubscription = async (id) => {
  await col(COL.pushSubscriptions).doc(id).delete();
};

module.exports = {
  COL,
  getSettings, getSettingsFresh, updateSettings, getVapidKeys, saveVapidKeys,
  listPrices, listPricesFresh, replacePrices,
  listPitches, replacePitches, savePitch, deletePitch,
  listConfirmedBookings, listGuests, listBlocks,
  createInquiry, listInquiries, getInquiry, updateInquiry, deleteInquiry,
  getContent, updateContent,
  savePushSubscription, listPushSubscriptions, deletePushSubscription,
};
