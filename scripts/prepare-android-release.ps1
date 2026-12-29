param(
  [Parameter(Mandatory = $true)]
  [string]$ApkPath,

  [string]$Version = "1.0.0",
  [int]$VersionCode = 1,
  [string]$OutputDir = "E:\CROP-CARE-CREW\dist\releases"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $ApkPath)) {
  throw "APK not found at: $ApkPath"
}

if (-not (Test-Path $OutputDir)) {
  New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

$targetName = "KrishiGuard-v$Version.apk"
$targetPath = Join-Path $OutputDir $targetName
Copy-Item -Path $ApkPath -Destination $targetPath -Force

$hashObj = Get-FileHash -Path $targetPath -Algorithm SHA256
$sha256 = $hashObj.Hash.ToLowerInvariant()
$shaFile = "$targetPath.sha256"
"$sha256  $targetName" | Out-File -FilePath $shaFile -Encoding ascii -Force

Write-Host "Prepared release artifact:"
Write-Host "  Tag:          v$Version"
Write-Host "  VersionCode:  $VersionCode"
Write-Host "  APK:          $targetPath"
Write-Host "  SHA-256:      $sha256"
Write-Host "  ChecksumFile: $shaFile"
