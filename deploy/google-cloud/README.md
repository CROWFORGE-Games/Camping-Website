# Google Cloud Run Deployment

Die Website läuft als Cloud-Run-Service. Daten liegen in **Firestore** (gemeinsam mit der
Camping-App), Logins in **Firebase Authentication**, Bild-Uploads im Cloud-Storage-Bucket unter
`uploads/`. Der Service ist zustandslos: kein Volume-Mount, kein `max-instances=1` mehr.

## Voraussetzungen

- Firestore-Datenbank und Firebase Authentication (E-Mail/Passwort) im Projekt aktiv
- Admin angelegt (`npm run create-admin` im Repo Camping-App)
- Daten migriert (siehe `docs/FIRESTORE.md` im Repo Camping-App)
- `gcloud` mit eigenem Login – es werden keine Service-Account-Keys benötigt

## Deploy

```powershell
.\deploy\google-cloud\deploy.ps1 `
  -ProjectId "DEIN_GCP_PROJEKT" `
  -Region "europe-west3" `
  -ServiceName "camping-website" `
  -BucketName "dein-bestehender-state-bucket" `
  -FirestoreDatabaseId "deine-datenbank" `
  -FirebaseWebApiKey "AIza..." `
  -AdminEmail "admin@deinedomain.at" `
  -ResendFromEmail "noreply@deinedomain.at" `
  -ResendApiKeySecret "resend-api-key"
```

Das Skript

- aktiviert die nötigen APIs,
- gibt dem Service Account `roles/datastore.user`, `roles/firebaseauth.admin` und
  `roles/storage.objectAdmin` auf den Bucket,
- deployt ohne Volume-Mount und entfernt die alten Secrets `SESSION_SECRET`, `ADMIN_PASSWORD`
  und `GOOGLE_APPS_SCRIPT_TOKEN` aus der Service-Konfiguration.

Den bisherigen State-Bucket weiterzuverwenden ist gewollt: bereits hochgeladene Bilder liegen dort
schon unter `uploads/` und bleiben unter denselben URLs erreichbar.

## Variablen

| Variable | Zweck |
|---|---|
| `FIREBASE_PROJECT_ID` | GCP-/Firebase-Projekt |
| `FIRESTORE_DATABASE_ID` | eigene Datenbank-ID, leer = `(default)` |
| `FIREBASE_WEB_API_KEY` | für den Passwort-Login (kein Secret) |
| `STORAGE_BUCKET` | Bucket für Uploads |
| `ADMIN_EMAIL` | Login mit „admin“ → diese Adresse |
| `SESSION_DAYS` | Gültigkeit der Login-Session (1–14, Standard 7) |
| `RESEND_API_KEY` / `RESEND_FROM_EMAIL` / `RESEND_FROM_NAME` | E-Mail-Versand |
| `TRUST_PROXY=1`, `SESSION_COOKIE_SECURE=true` | hinter Cloud Run |
