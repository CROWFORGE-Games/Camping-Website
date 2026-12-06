# Google Cloud Run Deployment

Die Website läuft als Cloud-Run-Service. Daten liegen in **Firestore** (gemeinsam mit der
Camping-App), Logins in **Firebase Authentication**, Bild-Uploads im Cloud-Storage-Bucket unter
`uploads/`. Der Service ist zustandslos: kein Volume-Mount, kein `max-instances=1` mehr.

## Voraussetzungen

- Firestore-Datenbank und Firebase Authentication (E-Mail/Passwort) im Projekt aktiv
- Admin angelegt (`npm run create-admin` im Repo Camping-App)
- `gcloud` mit eigenem Login – es werden keine Service-Account-Keys benötigt

## Deploy

```powershell
.\deploy\google-cloud\deploy.ps1 `
  -BucketName "dein-bestehender-state-bucket" `
  -FirebaseWebApiKey "AIza..." `
  -AdminEmail "admin@deinedomain.at" `
  -SmtpHost "w01343d1.kasserver.com" `
  -SmtpUser "info@hiasenhof-thiersee.at" `
  -SmtpPasswordSecret "camping-smtp-password"
```

Standardwerte: Projekt `crowforge-platform`, Region `europe-west1`, Service `camping-website`.
Bereits gesetzte Variablen und Secrets (z. B. `SMTP_PASS`) bleiben erhalten.

Das Skript

- aktiviert die nötigen APIs,
- gibt dem Service Account `roles/datastore.user`, `roles/firebaseauth.admin` und
  `roles/storage.objectAdmin` auf den Bucket,
- deployt ohne Volume-Mount.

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
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` (Secret) | E-Mail-Versand über das Postfach beim Hoster |
| `MAIL_FROM` / `MAIL_FROM_NAME` | Absenderadresse (Standard `SMTP_USER`) und -name |
| `TRUST_PROXY=1`, `SESSION_COOKIE_SECURE=true` | hinter Cloud Run |
