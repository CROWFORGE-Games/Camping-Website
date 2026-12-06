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
  -BucketName "dein-bestehender-state-bucket" `
  -FirebaseWebApiKey "AIza..." `
  -AdminEmail "admin@deinedomain.at" `
  -ResendFromEmail "noreply@deinedomain.at" `
  -ResendApiKeySecret "resend-api-key"
```

Standardwerte: Projekt `crowforge-platform`, Region `europe-west1`, Service `camping-website`.
Bereits gesetzte Variablen und Secrets (z. B. `RESEND_API_KEY`) bleiben erhalten.

Das Skript

- aktiviert die nötigen APIs,
- gibt dem Service Account `roles/datastore.user`, `roles/firebaseauth.admin` und
  `roles/storage.objectAdmin` auf den Bucket,
- deployt ohne Volume-Mount. Alte Variablen (`SESSION_SECRET`, `ADMIN_PASSWORD`, `GOOGLE_APPS_SCRIPT_*`,
  `DATA_DIR`) werden ignoriert und können nach erfolgreichem Test entfernt werden.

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
