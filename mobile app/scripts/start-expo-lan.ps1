# Automatically detects active non-virtual LAN IPv4 address and launches Expo with --lan --clear
$ErrorActionPreference = "Stop"

$candidates = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object {
    $_.IPAddress -notlike "127.*" -and
    $_.IPAddress -notlike "169.254.*" -and
    $_.InterfaceAlias -notmatch "Loopback|vEthernet|WSL|Hyper-V|VMware|VirtualBox|Tailscale|ZeroTier"
  } |
  ForEach-Object {
    $adapter = Get-NetAdapter -InterfaceIndex $_.InterfaceIndex -ErrorAction SilentlyContinue
    if ($adapter -and $adapter.Status -eq "Up") {
      [PSCustomObject]@{
        IPAddress      = $_.IPAddress
        InterfaceAlias = $_.InterfaceAlias
        PrefixOrigin   = $_.PrefixOrigin
      }
    }
  }

$selected = $candidates | Select-Object -First 1
if (-not $selected) {
  Write-Host "WARNING: No active LAN IPv4 adapter detected. Starting Expo with automatic Metro host discovery..."
} else {
  $env:EXPO_PUBLIC_API_URL = "http://$($selected.IPAddress):5001"
  Write-Host "Detected active LAN IPv4 ($($selected.InterfaceAlias)): $($selected.IPAddress)"
  Write-Host "EXPO_PUBLIC_API_URL=$($env:EXPO_PUBLIC_API_URL)"
}

Set-Location (Join-Path $PSScriptRoot "..")
npx expo start --lan --clear

