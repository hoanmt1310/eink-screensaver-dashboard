# Helpers shared by the two entry points; no device actions.
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$script:DashboardRoot = [IO.Path]::GetFullPath($PSScriptRoot)
$script:DashboardServer = Join-Path $script:DashboardRoot 'server.js'
$script:DashboardState = Join-Path $script:DashboardRoot 'logs\screensaver-process.json'

function Get-DashboardListeners {
    @(Get-NetTCPConnection -State Listen -ErrorAction Stop | Where-Object LocalPort -eq 3001 | Select-Object -ExpandProperty OwningProcess -Unique)
}
function Get-DashboardProcess([int]$ProcessId) {
    Get-CimInstance Win32_Process -Filter "ProcessId=$ProcessId" -ErrorAction Stop
}
function Test-DashboardCommand($Process) {
    if (!$Process -or $Process.Name -ine 'node.exe' -or !$Process.CommandLine) { return $false }
    # Exact absolute script argument, not a substring or another server.js.
    $pattern = '(?i)(?:^|\s)(?:"' + [regex]::Escape($script:DashboardServer) + '"|' + [regex]::Escape($script:DashboardServer) + ')(?=\s|$)'
    return [regex]::IsMatch($Process.CommandLine, $pattern)
}
function Get-DashboardIdentity($Process) {
    $Process.CreationDate.ToUniversalTime().ToString('o')
}
function Save-DashboardProcess($Process) {
    $state = @{ pid = $Process.ProcessId; createdUtc = (Get-DashboardIdentity $Process); server = $script:DashboardServer }
    $temporary = "$script:DashboardState.$PID.tmp"
    $state | ConvertTo-Json | Set-Content -LiteralPath $temporary -Encoding UTF8
    Move-Item -LiteralPath $temporary -Destination $script:DashboardState -Force
}
function Test-DashboardHttp {
    try { return (Invoke-WebRequest 'http://127.0.0.1:3001/' -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200 }
    catch { return $false }
}
function Enter-DashboardLock {
    New-Item -ItemType Directory -Path (Join-Path $script:DashboardRoot 'logs') -Force | Out-Null
    $lockPath = Join-Path $script:DashboardRoot 'logs\dashboard.lock'
    $deadline = [DateTime]::UtcNow.AddSeconds(60)
    do {
        try { return [IO.File]::Open($lockPath, 'OpenOrCreate', 'ReadWrite', 'None') }
        catch [IO.IOException] { Start-Sleep -Milliseconds 250 }
    } while ([DateTime]::UtcNow -lt $deadline)
    throw 'Dashboard: het thoi gian cho khoa start/stop.'
}
