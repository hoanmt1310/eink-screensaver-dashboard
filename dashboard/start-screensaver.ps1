# Windows PowerShell 5.1; starts only the dashboard, never opens the iPhone.
[CmdletBinding()]
param()
. (Join-Path $PSScriptRoot 'screensaver-process.ps1')
$lock = $null
$startupLog = Join-Path $PSScriptRoot 'logs\screensaver-start.log'
function Write-StartupLog([string]$Message) {
    Add-Content -LiteralPath $startupLog -Value ("{0} {1}" -f (Get-Date -Format 'o'), $Message) -Encoding UTF8
}
function Test-ExistingDashboard {
    try {
        $response = Invoke-WebRequest 'http://127.0.0.1:3001/' -UseBasicParsing -TimeoutSec 5
        $expected = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'public\index.html'))
        return $response.StatusCode -eq 200 -and $response.Content -ceq $expected
    } catch { return $false }
}
function Resolve-DashboardNode {
    # Scheduled tasks may inherit an older PATH. Prefer the standard installation.
    $candidates = @((Join-Path $env:ProgramFiles 'nodejs\node.exe'))
    $fromPath = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($fromPath) { $candidates += $fromPath.Source }
    if ($env:LOCALAPPDATA) { $candidates += Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe' }
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate -PathType Leaf) {
            $version = & $candidate --version
            if ($LASTEXITCODE -eq 0 -and $version -match '^v(\d+)\.' -and [int]$Matches[1] -ge 20) { return $candidate }
        }
    }
    throw 'Khong tim thay node.exe >=20 trong thu muc cai dat chuan hoac PATH.'
}
try {
    $lock = Enter-DashboardLock
    Write-StartupLog 'BEGIN start-screensaver'
    if (!(Test-Path -LiteralPath $script:DashboardServer -PathType Leaf)) { throw 'Khong tim thay server.js.' }
    $listeners = @(Get-DashboardListeners)
    if ($listeners.Count) {
        if (!(Test-ExistingDashboard)) { throw 'Cong 3001 da ban nhung HTTP khong tra 200 hoac noi dung khong khop dashboard cua du an.' }
        foreach ($ownerId in $listeners) {
            $existing = Get-DashboardProcess $ownerId
            if (!$existing -or $existing.Name -ine 'node.exe') { throw 'Cong 3001 dang do ung dung khac su dung; khong khoi chay.' }
            if (Test-DashboardCommand $existing) { Save-DashboardProcess $existing }
            else { Write-StartupLog "KEEP PID ${ownerId}: HTTP 200, index.html khop du an; duong dan process chua xac minh, khong nhan quan ly PID." }
        }
        Write-StartupLog ('SUCCESS exit=0: dashboard da khoe manh; giu nguyen PID ' + ($listeners -join ','))
        Write-Output 'Dashboard da chay: HTTP 200; khong tao tien trinh trung.'
        exit 0
    }
    $node = Resolve-DashboardNode
    Write-StartupLog "START node=$node; directory=$PSScriptRoot; port=3001"
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
    $logDir = Join-Path $PSScriptRoot 'logs'
    $oldPort = $env:PORT
    try {
        $env:PORT = '3001'
        $child = Start-Process -FilePath $node -ArgumentList ('"' + $script:DashboardServer + '"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir "$stamp.stdout.log") -RedirectStandardError (Join-Path $logDir "$stamp.stderr.log") -PassThru
    } finally { $env:PORT = $oldPort }
    $process = Get-DashboardProcess $child.Id
    if (!(Test-DashboardCommand $process)) { throw 'Khong xac minh duoc danh tinh Node vua khoi chay.' }
    Save-DashboardProcess $process
    $identity = Get-DashboardIdentity $process
    $deadline = [DateTime]::UtcNow.AddSeconds(45)
    do {
        $current = Get-DashboardProcess $child.Id
        if (!$current -or (Get-DashboardIdentity $current) -ne $identity) { throw 'Node da thoat truoc khi san sang; xem logs.' }
        $owners = @(Get-DashboardListeners)
        if ($owners.Count -and $owners -notcontains $child.Id) { throw 'Tien trinh khac da chiem cong 3001.' }
        if ($owners -contains $child.Id -and (Test-DashboardHttp)) {
            Write-StartupLog "SUCCESS exit=0: PID $($child.Id), LISTEN 3001, HTTP 200"
            Write-Output "Dashboard PID $($child.Id): cong 3001 LISTEN, HTTP 200."
            exit 0
        }
        Start-Sleep -Milliseconds 500
    } while ([DateTime]::UtcNow -lt $deadline)
    throw 'Dashboard chua san sang sau 45 giay; xem logs. PID duoc giu de dung an toan.'
} catch {
    try { Write-StartupLog ("ERROR: {0}; line={1}" -f $_.Exception.Message, $_.InvocationInfo.ScriptLineNumber) } catch {}
    Write-Error $_ -ErrorAction Continue; exit 1
}
finally { if ($lock) { $lock.Dispose() } }
