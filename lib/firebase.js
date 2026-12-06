'use strict';

// Firebase Admin SDK – zentrale Initialisierung.
// Auf Cloud Run kommen die Credentials automatisch vom Service Account (ADC).
// Lokal: `gcloud auth application-default login` oder Emulatoren
// (FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST).

const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { getStorage } = require('firebase-admin/storage');

const projectId = String(process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '').trim();

const app = getApps()[0] || initializeApp(projectId ? { projectId } : undefined);
// Eigene (benannte) Firestore-Datenbank: FIRESTORE_DATABASE_ID, sonst "(default)".
const databaseId = String(process.env.FIRESTORE_DATABASE_ID || '').trim();
const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
db.settings({ ignoreUndefinedProperties: true });
const auth = getAuth(app);

// Bucket für Bild-Uploads (Firebase Storage = Cloud Storage).
const storageBucketName = String(process.env.STORAGE_BUCKET || process.env.FIREBASE_STORAGE_BUCKET || '').trim();
const bucket = storageBucketName ? getStorage(app).bucket(storageBucketName) : null;

module.exports = { app, db, auth, bucket, FieldValue, projectId, databaseId };
