# Script build file .apk Android bằng JDK 17 sẵn có trên máy
$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$jdk17 = "C:\Program Files\Eclipse Adoptium\jdk-17.0.19.10-hotspot"

if (Test-Path (Join-Path $jdk17 "bin\java.exe")) {
  $env:JAVA_HOME = $jdk17
  $env:Path = "$jdk17\bin;$env:Path"
}

Write-Output "=== 1. Build Web & PWA ==="
Set-Location $projectRoot
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Output "=== 2. Sync Capacitor Android ==="
npx cap sync android
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Output "=== 3. Gradle assembleDebug (JDK 17) ==="
Set-Location (Join-Path $projectRoot "android")
.\gradlew.bat assembleDebug
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$apkPath = Join-Path $projectRoot "android\app\build\outputs\apk\debug\app-debug.apk"
if (Test-Path $apkPath) {
  $sizeMB = [Math]::Round((Get-Item $apkPath).Length / 1MB, 2)
  Write-Output "=== BUILD THANH CONG! ==="
  Write-Output "APK: $apkPath ($sizeMB MB)"
}
