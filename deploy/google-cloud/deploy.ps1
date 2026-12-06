# Deploy der Website auf Cloud Run (Daten in Firestore, Login über Firebase Auth,
# Bild-Uploads im Cloud-Storage-Bucket unter uploads/).
# Voraussetzung: gcloud mit eigenem Login. Es werden keine Service-Account-Keys erzeugt.
param(
  [string]$ProjectId = "crowforge-platform",
  [string]$Region = "europe-west1",
  [string]$ServiceName = "camping-website",
  # Bestehender State-Bucket kann weiterverwendet werden (Uploads liegen schon unter uploads/)
  [Parameter(Mandatory = $true)][string]$BucketName,
  [string]$ServiceAccountName = "camping-website-runner",
  [string]$FirestoreDatabaseId = "",
  [Parameter(Mandatory = $true)][string]$FirebaseWebApiKey,
  [string]$AdminEmail = "",
  [string]$BookingRecipientEmail = "info@hiasenhof-thiersee.at",
  [string]$BookingPhone = "+43 664 885 305 24",
  # E-Mail per SMTP über das Postfach beim Hoster (all-inkl: Server aus der KAS-Übersicht des Postfachs)
  [string]$SmtpHost = "",
  [string]$SmtpPort = "465",
  [string]$SmtpUser = "",
  [string]$MailFromName = "Hiasen Hof",
  # Name eines bestehenden Secrets im Secret Manager mit dem Postfach-Passwort (optional)
  [string]$SmtpPasswordSecret = ""
)

$ErrorActionPreference = "Stop"
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$ServiceAccountEmail = "$ServiceAccountName@$ProjectId.iam.gserviceaccount.com"

gcloud config set project $ProjectId

gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com `
  firestore.googleapis.com identitytoolkit.googleapis.com secretmanager.googleapis.com iam.googleapis.com storage.googleapis.com

$saExists = gcloud iam service-accounts list --filter="email:$ServiceAccountEmail" --format="value(email)"
if (-not $saExists) {
  gcloud iam service-accounts create $ServiceAccountName --display-name="Camping Website Cloud Run"
}

# Firestore lesen/schreiben + Firebase Auth (Sessions, Benutzerverwaltung)
foreach ($role in @("roles/datastore.user", "roles/firebaseauth.admin")) {
  gcloud projects add-iam-policy-binding $ProjectId --member="serviceAccount:$ServiceAccountEmail" --role=$role --condition=None | Out-Null
}

$bucketExists = gcloud storage buckets list --filter="name:$BucketName" --format="value(name)"
if (-not $bucketExists) {
  gcloud storage buckets create "gs://$BucketName" --location=$Region --uniform-bucket-level-access
}
gcloud storage buckets add-iam-policy-binding "gs://$BucketName" `
  --member="serviceAccount:$ServiceAccountEmail" --role="roles/storage.objectAdmin" | Out-Null

# Nur diese Variablen setzen/aktualisieren – bereits gesetzte (z. B. SMTP_PASS) bleiben erhalten.
$envVars = [ordered]@{
  NODE_ENV = "production"
  TRUST_PROXY = "1"
  SESSION_COOKIE_SECURE = "true"
  FIREBASE_PROJECT_ID = "$ProjectId"
  FIRESTORE_DATABASE_ID = "$FirestoreDatabaseId"
  FIREBASE_WEB_API_KEY = "$FirebaseWebApiKey"
  STORAGE_BUCKET = "$BucketName"
  ADMIN_EMAIL = "$AdminEmail"
  BOOKING_RECIPIENT_EMAIL = "$BookingRecipientEmail"
  BOOKING_PHONE = "$BookingPhone"
  SMTP_HOST = "$SmtpHost"
  SMTP_PORT = "$SmtpPort"
  SMTP_USER = "$SmtpUser"
  MAIL_FROM_NAME = "$MailFromName"
}
# Leere Werte nicht setzen, sonst würden bestehende Werte (z. B. SMTP_HOST) überschrieben.
foreach ($key in @($envVars.Keys)) { if ([string]::IsNullOrEmpty($envVars[$key])) { $envVars.Remove($key) } }

# Kein Volume-Mount und kein max-instances=1 mehr nötig: der Service ist zustandslos.
$deployArgs = @(
  "run", "deploy", $ServiceName,
  "--source", $ProjectRoot,
  "--region", $Region,
  "--service-account", $ServiceAccountEmail,
  "--allow-unauthenticated",
  "--port", "8080",
  "--max-instances", "3",
  "--concurrency", "80",
  "--clear-volumes", "--clear-volume-mounts"
)

# Listen- und Map-Flags über eine YAML-Datei an gcloud übergeben (--flags-file):
# gcloud.cmd zerlegt unter Windows PowerShell 5.1 Argumente an Kommas.
$yamlQuote = { param($v) "'" + ([string]$v).Replace("'", "''") + "'" }
$flags = [ordered]@{}
$flags["--update-env-vars"] = $envVars
# Alte Resend-Konfiguration entfernen (RESEND_API_KEY war eine normale Env-Variable)
$flags["--remove-env-vars"] = @("RESEND_API_KEY", "RESEND_FROM_EMAIL", "RESEND_FROM_NAME")
# Alte Secret-Referenzen entfernen: der neue Service Account hat darauf keinen Zugriff
$flags["--remove-secrets"] = @("ADMIN_PASSWORD", "SESSION_SECRET")
if ($SmtpPasswordSecret) {
  gcloud secrets add-iam-policy-binding $SmtpPasswordSecret --member="serviceAccount:$ServiceAccountEmail" --role="roles/secretmanager.secretAccessor" | Out-Null
  $flags["--update-secrets"] = [ordered]@{ SMTP_PASS = "$($SmtpPasswordSecret):latest" }
}
$yaml = foreach ($flag in $flags.Keys) {
  $value = $flags[$flag]
  "${flag}:"
  if ($value -is [System.Collections.IDictionary]) {
    foreach ($k in $value.Keys) { "  ${k}: $(& $yamlQuote $value[$k])" }
  } else {
    foreach ($item in $value) { "  - $(& $yamlQuote $item)" }
  }
}
$flagsFile = Join-Path ([System.IO.Path]::GetTempPath()) "$ServiceName-deploy-flags.yaml"
[System.IO.File]::WriteAllLines($flagsFile, [string[]]$yaml)
$deployArgs += @("--flags-file", $flagsFile)

& gcloud @deployArgs
if ($LASTEXITCODE -ne 0) {
  throw "gcloud run deploy fehlgeschlagen (Exit-Code $LASTEXITCODE)."
}
Write-Host "Deployment abgeschlossen."
