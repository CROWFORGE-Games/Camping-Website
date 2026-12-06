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
  [string]$ResendFromEmail = "",
  [string]$ResendFromName = "Hiasen Hof",
  # Name eines bestehenden Secrets im Secret Manager mit dem Resend-API-Key (optional)
  [string]$ResendApiKeySecret = ""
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

# Nur diese Variablen setzen/aktualisieren – bereits gesetzte (z. B. RESEND_API_KEY) bleiben erhalten.
$envVars = @(
  "NODE_ENV=production",
  "TRUST_PROXY=1",
  "SESSION_COOKIE_SECURE=true",
  "FIREBASE_PROJECT_ID=$ProjectId",
  "FIRESTORE_DATABASE_ID=$FirestoreDatabaseId",
  "FIREBASE_WEB_API_KEY=$FirebaseWebApiKey",
  "STORAGE_BUCKET=$BucketName",
  "ADMIN_EMAIL=$AdminEmail",
  "BOOKING_RECIPIENT_EMAIL=$BookingRecipientEmail",
  "BOOKING_PHONE=$BookingPhone",
  "RESEND_FROM_EMAIL=$ResendFromEmail",
  "RESEND_FROM_NAME=$ResendFromName"
)
# Leere Werte nicht setzen, sonst würden bestehende Werte (z. B. RESEND_FROM_EMAIL) überschrieben.
$envVars = @($envVars | Where-Object { $_ -notmatch '=$' })

# Kein Volume-Mount und kein max-instances=1 mehr nötig: der Service ist zustandslos.
$deployArgs = @(
  "run", "deploy", $ServiceName,
  "--source", $ProjectRoot,
  "--region", $Region,
  "--service-account", $ServiceAccountEmail,
  "--allow-unauthenticated",
  "--port", "8080",
  "--max-instances", "3",
  "--update-env-vars", ($envVars -join ","),
  "--concurrency", "80",
  "--clear-volumes", "--clear-volume-mounts",
  # Alte Secret-Referenzen entfernen: der neue Service Account hat darauf keinen Zugriff
  "--remove-secrets", "ADMIN_PASSWORD,SESSION_SECRET"
)
if ($ResendApiKeySecret) {
  gcloud secrets add-iam-policy-binding $ResendApiKeySecret --member="serviceAccount:$ServiceAccountEmail" --role="roles/secretmanager.secretAccessor" | Out-Null
  $deployArgs += @("--update-secrets", "RESEND_API_KEY=$($ResendApiKeySecret):latest")
}

& gcloud @deployArgs
if ($LASTEXITCODE -ne 0) {
  throw "gcloud run deploy fehlgeschlagen (Exit-Code $LASTEXITCODE)."
}
Write-Host "Deployment abgeschlossen."
Write-Host "Alte Variablen (GOOGLE_APPS_SCRIPT_*, DATA_DIR) werden nicht mehr genutzt und koennen spaeter entfernt werden."
