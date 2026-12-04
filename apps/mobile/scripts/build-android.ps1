param([string]$Architectures = 'arm64-v8a,x86_64', [string]$SdkPath)
$ErrorActionPreference = 'Stop'
$mobileRoot = Split-Path -Parent $PSScriptRoot
$repositoryRoot = [System.IO.Path]::GetFullPath((Join-Path $mobileRoot '..\..'))
$localSdk = Join-Path $repositoryRoot '.android-mobile\sdk'
if (-not $SdkPath) {
    if (Test-Path -LiteralPath (Join-Path $localSdk 'platforms\android-36')) { $SdkPath = $localSdk }
    elseif ($env:ANDROID_HOME) { $SdkPath = $env:ANDROID_HOME }
    else { $SdkPath = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
}
if (-not (Test-Path -LiteralPath (Join-Path $SdkPath 'platforms\android-36'))) { throw 'Falta Android SDK Platform 36. Revisa el README de Mobile V2.' }
$originalGradleHome = $env:GRADLE_USER_HOME
$originalAndroidHome = $env:ANDROID_HOME
$physicalSdkPath = $SdkPath
$physicalMobileRoot = $mobileRoot
$temporaryDrive = $null
try {
    # A temporary drive alias avoids Ninja's Windows path limit without moving files.
    foreach ($letter in @('R','S','T','U','V','W','X','Y','Z')) {
        if (-not (Test-Path -LiteralPath "${letter}:\")) {
            & subst.exe "${letter}:" $repositoryRoot
            if ($LASTEXITCODE -eq 0) {
                $temporaryDrive = "${letter}:"
                if ($SdkPath.StartsWith($repositoryRoot + '\', [System.StringComparison]::OrdinalIgnoreCase)) {
                    $SdkPath = $temporaryDrive + $SdkPath.Substring($repositoryRoot.Length)
                }
                break
            }
        }
    }
    if (-not $temporaryDrive) { throw 'No hay una unidad libre para la ruta temporal de compilacion Android.' }
    # Only caches use the alias; Metro must keep the physical project path.
    $env:GRADLE_USER_HOME = Join-Path ($temporaryDrive + '\') '.gradle-mobile'
    $env:ANDROID_HOME = $SdkPath
    [System.IO.File]::WriteAllText((Join-Path $mobileRoot 'android\local.properties'), "sdk.dir=$($SdkPath.Replace('\','/'))`n", [System.Text.UTF8Encoding]::new($false))
    Push-Location (Join-Path $mobileRoot 'android')
    try {
        & .\gradlew.bat :app:assembleRelease "-PreactNativeArchitectures=$Architectures" '-Pkotlin.compiler.execution.strategy=in-process' --console plain --no-daemon --max-workers=4
        if ($LASTEXITCODE -ne 0) { throw "La compilación Android terminó con código $LASTEXITCODE." }
    } finally { Pop-Location }
    $artifactDirectory = Join-Path $repositoryRoot 'artifacts\mobile-v2'
    New-Item -ItemType Directory -Path $artifactDirectory -Force | Out-Null
    $apk = Join-Path $artifactDirectory 'SDigitalCore-MobileV2-2.0.0-preview.8.apk'
    Copy-Item -LiteralPath (Join-Path $mobileRoot 'android\app\build\outputs\apk\release\app-release.apk') -Destination $apk -Force
    $hashAlgorithm = [System.Security.Cryptography.SHA256]::Create()
    $apkStream = [System.IO.File]::OpenRead($apk)
    try { $hash = [System.BitConverter]::ToString($hashAlgorithm.ComputeHash($apkStream)).Replace('-','').ToLowerInvariant() }
    finally { $apkStream.Dispose(); $hashAlgorithm.Dispose() }
    [System.IO.File]::WriteAllText("$apk.sha256", "$hash  $([System.IO.Path]::GetFileName($apk))`n", [System.Text.UTF8Encoding]::new($false))
    Write-Output "APK preparada: $apk"
    Write-Output "SHA256: $hash"
} finally {
    [System.IO.File]::WriteAllText((Join-Path $physicalMobileRoot 'android\local.properties'), "sdk.dir=$($physicalSdkPath.Replace('\','/'))`n", [System.Text.UTF8Encoding]::new($false))
    $env:GRADLE_USER_HOME = $originalGradleHome
    $env:ANDROID_HOME = $originalAndroidHome
    if ($temporaryDrive) { & subst.exe $temporaryDrive /D }
}
