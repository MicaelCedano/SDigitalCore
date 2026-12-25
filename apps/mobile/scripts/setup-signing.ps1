# Crea la llave de firma de la app (una sola vez) y la guarda en los secretos de
# GitHub. Sin la misma llave, Android no deja actualizar la app instalada.
# Requiere keytool (viene con Java) y gh (GitHub CLI) con sesión iniciada.
$ErrorActionPreference = 'Stop'
$repo = 'MicaelCedano/SDigitalCore'
$folder = Join-Path $HOME 'sdigitalcore-firma'
$store = Join-Path $folder 'sdigitalcore-release.jks'
$passwordFile = Join-Path $folder 'clave.txt'
if (-not (Get-Command keytool -ErrorAction SilentlyContinue)) { throw 'No se encontró keytool. Instala Java 17.' }
gh auth status | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Instala GitHub CLI y ejecuta: gh auth login' }

if (Test-Path $store) {
  # Nunca se crea otra llave encima: solo se vuelven a guardar los secretos.
  if (-not (Test-Path $passwordFile)) { throw "Existe $store pero falta clave.txt. No se crea otra llave." }
  $password = (Get-Content $passwordFile -Raw).Trim()
} else {
  New-Item -ItemType Directory -Force $folder | Out-Null
  $bytes = New-Object byte[] 24
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $password = [Convert]::ToBase64String($bytes) -replace '[^a-zA-Z0-9]', 'x'
  keytool -genkeypair -keystore $store -storetype PKCS12 -alias sdigitalcore -keyalg RSA -keysize 4096 -validity 10000 -storepass $password -keypass $password -dname 'CN=SDigitalCore, O=SDigitalCore, C=DO'
  if ($LASTEXITCODE -ne 0) { throw 'keytool no pudo crear la llave.' }
  Set-Content -Path $passwordFile -Value $password -NoNewline
}

[Convert]::ToBase64String([IO.File]::ReadAllBytes($store)) | gh secret set ANDROID_KEYSTORE_BASE64 --repo $repo
$password | gh secret set ANDROID_KEYSTORE_PASSWORD --repo $repo
'sdigitalcore' | gh secret set ANDROID_KEY_ALIAS --repo $repo
if ($LASTEXITCODE -ne 0) { throw 'No se pudieron guardar los secretos en GitHub.' }

Write-Host "Listo. HAZ UNA COPIA de la carpeta $folder (por ejemplo en una memoria USB)."
Write-Host 'Si se pierde, habrá que desinstalar la app para instalar versiones nuevas.'
