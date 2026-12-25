# Hiasen Hof Plattform

Diese Version erweitert die bisher statische Website um eine geschützte Admin-App.

## Was jetzt enthalten ist

- Öffentliche Website für Besucher
- Geschützte Admin-App unter `/admin/`
- Login für berechtigte Benutzer
- Verwaltung für:
  - Preise
  - Stellplätze und Status
  - Buchungen
  - Website-Inhalte per Edit-Modus
  - Kontakt-E-Mail und Telefon
  - Benutzer
- Web-Push-Grundlage für neue Buchungen
- Website-Buchungen landen im Backend und können E-Mail + Push auslösen

## Starten

1. `.env.example` nach `.env` kopieren
2. Werte in `.env` anpassen
3. `npm install`
4. `npm start`
5. oder direkt `npm run local`
5. Öffnen:
   - Website: [http://localhost:3001/index.html](http://localhost:3001/index.html)
   - Admin-App: [http://localhost:3001/admin/](http://localhost:3001/admin/)

## Komfort-Start

- `npm run local`: startet den Server und öffnet direkt die Website im Browser
- `npm run open`: öffnet nur die Website im Browser
- `npm start`: startet nur den Server

## Zugang

Login über Firebase Authentication. Zugriff hat nur, wer den Custom Claim `admin: true` hat.
Den ersten Admin legst du mit `npm run create-admin -- <email>` im Repo **Camping-App** an,
weitere Benutzer in der Admin-App unter `Benutzer`. Es gibt keine Standard-Passwörter mehr.

## Wichtige Bereiche

### Admin-App

- `Übersicht`: schneller Status über Buchungen, Preise, Plätze und Benutzer
- `Buchungen`: neue Anfragen von der Website
- `Preise`: synchron gepflegte Preisdaten für Website und Buchung
- `Stellplätze`: Plätze hinzufügen, entfernen, aktivieren, Status ändern
- `Website-Inhalte`: HTML-Seiten direkt bearbeiten
- `Einstellungen`: Name & Kontakt, Belege, Absender & Kopie, Bestätigungsmail, Passwort. Derselbe Editor wie in der Camping-App und im Dialog auf der Website (`lib/settings-editor.js`, Felder und Standardwerte in `lib/settings.js`; beide Dateien in beiden Repos gleich halten)
- `Benutzer`: weitere berechtigte Personen anlegen

### Öffentliche Website

- Preise kommen aus `/api/public/bootstrap`
- Buchungsanfragen gehen an `/api/public/bookings`
- Stellplatzstatus wird dynamisch geladen
- Der Wunschplatz und der berechnete Preis werden mitgesendet

## Bilder und Edit-Modus

Im Admin-Bereich können Bilder hochgeladen werden. Die Dateien landen im Cloud-Storage-Bucket unter `uploads/`.

Die Seitenbearbeitung funktioniert aktuell als geschützter HTML-Editor für:

- `index.html`
- `campingplatz.html`
- `lageplan.html`
- `erlebnisse.html`
- `preise.html`
- `buchen.html`
- `anreise.html`

## Kontakt und Buchungen

Buchungsanfragen und Kontaktanfragen werden intern gespeichert.

Wichtig:

- Anfragen landen im Backend
- Kontaktanfragen sind in der Admin-Konsole sichtbar
- Buchungen und Kontaktanfragen können optional Push-Benachrichtigungen auslösen

## Datenhaltung: Firestore

Alle Daten (Anfragen, Preise, Stellplätze, Einstellungen, Seiteninhalte, Push-Abos) liegen in
Firestore, gemeinsam mit der Camping-App. Datenmodell und
Emulator-Setup: siehe `docs/FIRESTORE.md` im Repo **Camping-App**.

## E-Mail (SMTP)

Mails gehen per SMTP über das Postfach des Campingplatzes beim Hoster (`lib/mailer.js`).
Bei jeder Website-Anfrage:

- Benachrichtigung an `bookingRecipientEmail` (Einstellungen), „Antworten“ geht direkt an den Gast
- Eingangsbestätigung an den Gast, „Antworten“ geht an `bookingRecipientEmail`. Betreff/Text (DE/EN, Platzhalter) in den Einstellungen von App und Admin, Standard in `lib/guest-mail.js` (in beiden Repos identisch)
- Ergebnis steht an der Anfrage (`mail.notify`, `mail.guest`: `sent` | `failed` | `disabled`) und wird in der App angezeigt

Variablen: `SMTP_HOST`, `SMTP_PORT` (465 SSL / 587 STARTTLS), `SMTP_USER`, `SMTP_PASS` (Secret),
optional `MAIL_FROM` (Standard `SMTP_USER`) und `MAIL_FROM_NAME`. Ohne diese Werte wird nichts versendet (Status `disabled`).

Spamschutz: Honeypot-Feld `website` (per `script.js` eingefügt) plus Rate-Limit pro IP.

## Push-Benachrichtigungen

Die Admin-App kann Web-Push aktivieren.

Voraussetzungen:

- Browser mit Push-Unterstützung
- HTTPS in produktiver Umgebung
- Admin muss in der App auf `Push aktivieren` klicken

## Produktive nächste Schritte

Vor echtem Live-Betrieb sollte noch ergänzt werden:

1. HTTPS / Reverse Proxy
2. Backup-Konzept (Firestore-Export/PITR, Bucket-Versionierung)
3. Rollenrechte feiner trennen
4. Änderungsprotokoll für Inhalte und Preise
5. Optional echte visuelle CMS-Blöcke statt rohem HTML
6. Optional native Mobile-App oder PWA-Optimierung

## Google Cloud

- Anleitung: `deploy/google-cloud/README.md`
- Beispiel-Variablen: `deploy/google-cloud/cloudrun.env.yaml.example`
- Deploy-Skript: `deploy/google-cloud/deploy.ps1`

Der Service ist zustandslos (Firestore + Cloud Storage) und kann mit mehreren Instanzen laufen.

## Datenablage

- Firestore: siehe oben
- Cloud Storage `gs://<STORAGE_BUCKET>/uploads/`: hochgeladene Bilder (lokal ohne Bucket: `uploads/`)
- HTML-Dateien im Projektstamm: öffentliche Seiten und Vorlage für den Edit-Modus
