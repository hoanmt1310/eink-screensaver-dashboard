param([switch]$Test)
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { throw 'Windows x64 and .NET Framework 4.6.2 or later are required.' }
$frameworkRelease = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full').Release
if ($frameworkRelease -lt 394802) { throw '.NET Framework >=4.6.2 is required.' }
$version = '1.0.2903.40'
$expectedHash = 'EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
$package = Join-Path $PSScriptRoot 'webview2.nupkg'
$dependency = Join-Path $PSScriptRoot 'packages\webview2'
if (-not (Test-Path -LiteralPath $package)) {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile $package
}
if ((Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash -ne $expectedHash) { throw 'WebView2 package checksum mismatch.' }
if (-not (Test-Path -LiteralPath (Join-Path $dependency 'lib\net462\Microsoft.Web.WebView2.Core.dll'))) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    New-Item -ItemType Directory -Force (Split-Path $dependency) | Out-Null
    [IO.Compression.ZipFile]::ExtractToDirectory($package, $dependency)
}
$output = Join-Path $PSScriptRoot 'dist'
New-Item -ItemType Directory -Force $output | Out-Null
$core = Join-Path $dependency 'lib\net462\Microsoft.Web.WebView2.Core.dll'
$forms = Join-Path $dependency 'lib\net462\Microsoft.Web.WebView2.WinForms.dll'
$loader = Join-Path $dependency 'runtimes\win-x64\native\WebView2Loader.dll'
$arguments = @('/nologo','/optimize+','/platform:x64','/target:winexe',('/out:'+(Join-Path $output 'DashboardScreensaver.scr')),('/win32manifest:'+(Join-Path $PSScriptRoot 'app.manifest')),('/r:'+$core),('/r:'+$forms),'/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/r:System.Web.dll','/r:System.Web.Extensions.dll',('/resource:'+$core+',Microsoft.Web.WebView2.Core.dll'),('/resource:'+$forms+',Microsoft.Web.WebView2.WinForms.dll'),('/resource:'+$loader+',WebView2Loader.dll'),('/main:DashboardScreensaver.Bootstrap'),(Join-Path $PSScriptRoot 'DashboardScreensaver.cs'))
& $compiler @arguments
if ($LASTEXITCODE -ne 0) { throw '.scr compilation failed.' }
$license = Get-ChildItem -LiteralPath $dependency -Filter '*LICENSE*' | Select-Object -First 1
if ($license) { Copy-Item -LiteralPath $license.FullName -Destination (Join-Path $output 'WebView2-LICENSE.txt') }
Copy-Item -LiteralPath (Join-Path $dependency 'NOTICE.txt') -Destination (Join-Path $output 'WebView2-NOTICE.txt')
Write-Output ('Built: ' + (Join-Path $output 'DashboardScreensaver.scr'))
if ($Test) {
    $testArguments = $arguments | Where-Object { $_ -notlike '/out:*' -and $_ -notlike '/target:*' -and $_ -notlike '/main:*' -and $_ -notlike '*.cs' }
    $testArguments += @('/target:exe',('/out:'+(Join-Path $output 'ScreensaverTests.exe')),'/main:DashboardScreensaver.Tests',(Join-Path $PSScriptRoot 'DashboardScreensaver.cs'),(Join-Path $PSScriptRoot 'Tests.cs'))
    & $compiler @testArguments
    if ($LASTEXITCODE -ne 0) { throw 'Test compilation failed.' }
    & (Join-Path $output 'ScreensaverTests.exe')
    if ($LASTEXITCODE -ne 0) { throw 'Tests failed.' }
}
