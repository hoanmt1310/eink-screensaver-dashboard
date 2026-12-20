# Stops only an authenticated dashboard process; never touches remote-control.
[CmdletBinding()]
param()
. (Join-Path $PSScriptRoot 'screensaver-process.ps1')
$lock = $null
try {
    $lock = Enter-DashboardLock
    $owners = @(Get-DashboardListeners)
    $saved = $null
    if (Test-Path -LiteralPath $script:DashboardState) {
        $saved = Get-Content -LiteralPath $script:DashboardState -Raw | ConvertFrom-Json
    }
    $targets = @($owners)
    if ($saved -and $targets -notcontains [int]$saved.pid) { $targets += [int]$saved.pid }
    foreach ($ownerId in $targets) {
        $process = Get-DashboardProcess $ownerId
        if (!$process) { continue }
        $verified = Test-DashboardCommand $process
        if ($saved -and [int]$saved.pid -eq $ownerId) {
            $verified = $verified -and $saved.server -ieq $script:DashboardServer -and ([datetime]$saved.createdUtc).ToUniversalTime() -eq $process.CreationDate.ToUniversalTime()
        }
        if (!$verified) { throw "Tu choi dung PID ${ownerId}: khong xac minh duoc dashboard/identity. Khong dung tien trinh khac." }
        # Keep an OS process handle open so a recycled PID cannot be stopped.
        $handle = Get-Process -Id $ownerId -ErrorAction Stop
        try {
            $null = $handle.Handle
            $again = Get-DashboardProcess $ownerId
            if (!$again -or !(Test-DashboardCommand $again) -or (Get-DashboardIdentity $again) -ne (Get-DashboardIdentity $process)) { throw 'Danh tinh tien trinh da thay doi.' }
            $handle.Kill()
            if (!$handle.WaitForExit(15000)) { throw 'Tien trinh chua dung sau 15 giay.' }
        } finally { $handle.Dispose() }
    }
    if (@(Get-DashboardListeners).Count) { throw 'Cong 3001 van con listener; khong dung them tien trinh.' }
    if (Test-Path -LiteralPath $script:DashboardState) { Remove-Item -LiteralPath $script:DashboardState }
    Write-Output 'Dashboard da dung; cong 3001 da giai phong.'
    exit 0
} catch { Write-Error $_ -ErrorAction Continue; exit 1 }
finally { if ($lock) { $lock.Dispose() } }
