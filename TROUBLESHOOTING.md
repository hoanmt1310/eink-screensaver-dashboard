# Troubleshooting

[Tiếng Việt](TROUBLESHOOTING.vi.md) · [README](README.md)

## SmartScreen and unsigned packages

The portable app and .scr are unsigned. Review the source and release origin, compare `Get-FileHash <download.zip> -Algorithm SHA256` with the release checksum, or build from source. A hash checks integrity, not publisher identity. If policy blocks execution, ask your administrator; keep Windows protections enabled.

## Missing WebView2

The .scr requires Microsoft Edge WebView2 Evergreen Runtime (x64) and .NET Framework 4.6.2 or newer. Install the runtime from Microsoft using your organization's approved process. The browser kiosk can be used with Edge/Chrome while diagnosing the wrapper.

## Install or uninstall .scr

Extract the wrapper package to a stable folder, start the dashboard, then use the .scr Install context menu or Windows screensaver settings to select it. The wrapper does not start Node. To uninstall, select another screensaver or None in Windows settings, close the wrapper, then delete its extracted files. Back up settings under `%LOCALAPPDATA%/DashboardScreensaver` if needed. Do not remove system files. The portable tray does not automatically register the wrapper.

## Port 3001 conflict

If startup reports EADDRINUSE, inspect `Get-NetTCPConnection -LocalPort 3001` and identify the owning process and command line before taking action. Never stop all Node processes. Close only an instance you recognize through its own tray or identity-checking stop helper. Source foreground runs support PORT; wrapper URLs and helpers default to 3001 and must agree.

## Admin binding and authentication

Admin has no authentication and must remain on loopback (`127.0.0.1:3001`). Do not open firewall rules, bind to all interfaces or publish a reverse proxy. Visit http://localhost:3001/admin on this PC. Keep configuration and Kuma keys private.

## Tray does not start

Extract the entire portable ZIP, including Node and dashboard, into a writable folder; do not run inside the ZIP. Check whether the tray is already in the notification overflow area. Review local logs without sharing credentials; check port conflicts and security policy. Exit through the tray before retrying. The tray does not install automatic startup. Back up config before replacing files.

## Weather offline

Weather needs network access to Open-Meteo; SNTP and fonts also depend on external services. Check connectivity, location/timezone and widget switches in Admin. Cached or missing values can appear while offline; weather is cached for ten minutes. Retry after connectivity returns. Do not reset config or publish Admin to fix weather.
