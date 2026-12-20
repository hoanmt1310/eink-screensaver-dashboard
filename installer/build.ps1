param([string]$OutputDirectory)
$ErrorActionPreference='Stop'
if (!$OutputDirectory) { throw 'Specify a new output folder with -OutputDirectory.' }
if (Test-Path -LiteralPath $OutputDirectory) { throw 'Output folder must not already exist.' }
$repo=Split-Path $PSScriptRoot
$csc=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$version='24.24.0'
$hash='97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
$cache=Join-Path $PSScriptRoot 'dist'
New-Item -ItemType Directory -Force $cache | Out-Null
$zip=Join-Path $cache "node-v$version-win-x64.zip"
if (!(Test-Path $zip)) { Invoke-WebRequest "https://nodejs.org/dist/v$version/node-v$version-win-x64.zip" -OutFile $zip }
if ((Get-FileHash $zip).Hash -ne $hash) { throw 'Node checksum mismatch.' }
$nodeDir=Join-Path $cache "node-v$version-win-x64"
if (!(Test-Path $nodeDir)) { Expand-Archive $zip $cache }
New-Item -ItemType Directory $OutputDirectory | Out-Null
New-Item -ItemType Directory "$OutputDirectory\runtime","$OutputDirectory\dashboard" | Out-Null
Copy-Item "$nodeDir\node.exe" "$OutputDirectory\runtime"
Copy-Item "$nodeDir\LICENSE" "$OutputDirectory\runtime\Node-LICENSE.txt"
Copy-Item "$repo\LICENSE" $OutputDirectory
Copy-Item "$PSScriptRoot\PORTABLE.md" $OutputDirectory
Copy-Item "$PSScriptRoot\PORTABLE.vi.md" $OutputDirectory
Copy-Item "$PSScriptRoot\package.json" $OutputDirectory
Get-ChildItem "$repo\dashboard" -File | Where-Object { $_.Name -match '\.js$|^package(-lock)?\.json$|^config.default.json$' -and $_.Name -notmatch '\.test\.js$' } | Copy-Item -Destination "$OutputDirectory\dashboard"
Copy-Item "$repo\dashboard\public" "$OutputDirectory\dashboard" -Recurse
# Runtime dependencies only; never copy local node_modules or real configuration.
& "$nodeDir\node.exe" "$nodeDir\node_modules\npm\bin\npm-cli.js" ci --omit=dev --ignore-scripts --prefix "$OutputDirectory\dashboard"
if ($LASTEXITCODE) { throw 'npm ci failed' }
& $csc /nologo /target:winexe /platform:x64 /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll "/out:$OutputDirectory\EinkTray.exe" "$repo\tray\Tray.cs"
if ($LASTEXITCODE) { throw 'Tray compilation failed' }
Write-Output $OutputDirectory
