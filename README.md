# E-ink Screensaver Dashboard

[![Latest release](https://img.shields.io/github/v/release/hoanmt1310/eink-screensaver-dashboard)](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/hoanmt1310/eink-screensaver-dashboard/total)](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/hoanmt1310/eink-screensaver-dashboard?style=social)](https://github.com/hoanmt1310/eink-screensaver-dashboard/stargazers)

A quiet e-ink second screen for AI-using developers. Use it as a Windows screensaver or an e-ink dashboard on a second monitor: clock, tasks, weather and optional AI quota. Self-hosted, English and Vietnamese UI, no account needed.

**Download v1.2.1:** [Portable with Node](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.1/eink-dashboard-1.2.1-win-x64.zip) · [.scr wrapper](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.1/eink-screensaver-dashboard-v1.2.1-windows-x64.zip) · [Tiếng Việt](README.vi.md)

1. Download the portable ZIP and extract it into a writable folder.
2. Open `EinkTray.exe` (unsigned: review the source and SHA-256 before running).
3. Open http://localhost:3001/admin to configure; view http://localhost:3001/ on your second monitor. The optional `.scr` package needs a running dashboard and WebView2.

**[Live demo](https://hoanmt1310.github.io/eink-screensaver-dashboard/demo/)** · Interactive sample data.

![Animated sample dashboard demo](docs/images/demo.gif)

[Troubleshooting](TROUBLESHOOTING.md) · Admin is loopback-only with no authentication; never expose port 3001 to a network.

![Dark theme with sample data](docs/images/eink-mono-dark.png)
![Light theme with sample data](docs/images/eink-mono-light.png)
![Color theme with sample data](docs/images/eink-color.png)

## Features

- Clock, solar calendar with optional Vietnamese lunar dates (on by default), recurring notices and tasks.
- Current and hourly weather, AQI and UV from Open-Meteo.
- Optional Uptime Kuma metrics (off by default); when disabled, no Kuma polling runs and weather expands to fill the right column. Credentials stay on the server.
- Three e-ink themes, 16:9 scaling, pixel shift and optional night dimming.
- Full English and Vietnamese UI (`language`: `en` by default in the public build, switchable live to `vi` via **Ngôn ngữ / Language** in Admin).
- Local Admin with revision checking, live SSE updates and independent widget switches.
- Windows Edge/Chrome kiosk launcher and a WebView2 .scr wrapper.

## Requirements

Windows x64, Node.js >=22 recommended (dashboard alone supports >=20), npm, Edge or Chrome. The .scr wrapper needs .NET Framework >=4.6.2 and WebView2 Runtime. Uptime Kuma with a Prometheus API key is optional. Network access is needed for weather, SNTP time, fonts and dependency installation.

## Quick start

### Portable Windows package

The `eink-dashboard-1.2.1-win-x64.zip` package includes the tray app and Node, so no separate Node install is needed. Extract it to a writable folder and open `EinkTray.exe`. See the [portable and build guide](installer/PORTABLE.md). The package is unsigned, so Windows may show a warning.

**Admin is loopback-only with no authentication; never expose port 3001 to your LAN or the Internet.** The tray menu can start/stop the dashboard, open Admin, open Windows screensaver settings, and exit. Exiting stops the tray's dashboard. To uninstall, exit and delete the folder (back up your config first if needed). It does not install the .scr, write to the registry, or change power settings.

**Download:** [eink-dashboard-1.2.1-win-x64.zip](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.1/eink-dashboard-1.2.1-win-x64.zip)

### Run from source



From a fresh checkout, open PowerShell:

```powershell
cd dashboard
npm ci
Copy-Item config.default.json config.json
npm start
```

Open http://localhost:3001/admin to configure the dashboard, then http://localhost:3001/ to view it. If config.json is absent, startup creates it from the defaults. In another PowerShell window from the repository root:

```powershell
cd pc-screensaver
./start.ps1 /s
```

Input exits the kiosk. Keep the server running. The optional dashboard/start-screensaver.ps1 and stop-screensaver.ps1 manage a local background instance with process identity checks. No scheduled task or Windows power settings are installed automatically.

## Configuration

| Setting | Default / purpose |
| --- | --- |
| language | `en` (English default in the public build; `"vi"` supported; switch live via "Ngôn ngữ / Language" in Admin; existing configs without this field load as `"vi"`) |
| weather.city, latitude, longitude | Hanoi capital coordinates, 21.0285 / 105.8542; change in Admin for your location |
| timezone | Asia/Ho_Chi_Minh; any supported IANA timezone for clock/weather; lunar calendar uses Vietnam UTC+7 |
| theme | eink-mono-dark; also eink-mono-light and eink-color |
| notice, tasks, weather, hourlyWeather | Independent widget switches in Admin |
| notice.lunarCalendar | Enabled (`true`); toggle Vietnamese lunar dates and label on/off in Admin ("Lunar calendar") |
| pixelShift | Enabled; small periodic movement |
| screensaver.nightDim | Enabled; dims at 22:00–06:00 |
| uptimeKuma | Optional and disabled by default; when off, no Kuma polling runs and weather expands into the right column; enable in Admin ("Uptime Kuma (optional)") to reveal URL, API key and monitor settings |

Kuma uses the first three monitors in selected order, or automatic selection if none are selected. URL query parameters theme and nightDim override display settings without writing config.json. See screensaver.js for accepted values. PORT overrides the foreground server port; background helpers and default wrapper URL use 3001.

## Windows .scr

Start the dashboard on `http://localhost:3001/` first if you run with `-Test` (or run `./build.ps1` without `-Test` to build only):

```powershell
cd windows-scr
./build.ps1 -Test
```

The build downloads a pinned, checksum-verified WebView2 package and creates dist/DashboardScreensaver.scr. Start the dashboard first. For manual installation, review the binary and use Windows screensaver settings (or the .scr Install context menu). The wrapper accepts /s, /c and /p. Settings are stored under %LOCALAPPDATA%/DashboardScreensaver.

**Unsigned binary:** locally built .scr files are unsigned. Windows may show a security warning. Review the source and build locally; do not bypass organizational security policies. No compiled binaries are included here.

## Security

Admin has no authentication. Never expose 3001 to a LAN or the internet. Keep loopback binding and do not proxy it publicly. Keep config.json, metrics history and logs private. See [SECURITY.md](SECURITY.md).

## Structure

- dashboard/: Express server, public UI, defaults and Node tests.
- pc-screensaver/: Edge/Chrome kiosk launcher.
- windows-scr/: C# WebView2 wrapper, manifest, tests and build script.
- docs/images/: sample-data previews.

## Development

```powershell
cd dashboard
npm ci
npm test
node --check public/admin.js
node --check public/screensaver.js
```

Tests use isolated configuration and mock network responses. The server supports PORT=0 for isolated tests. Never use real credentials as fixtures.

## Limitations and roadmap

The app is Windows-focused and supports English and Vietnamese UI (English by default; switchable live in Admin). The canvas is 16:9 and letterboxes other aspect ratios. When enabled, the optional lunar calendar is fixed to Vietnam UTC+7 (it can be turned off in Admin for a solar-only grid). Weather availability depends on external services. Consider broader accessibility testing, additional locales and signed release builds in later versions. Automatic idle activation depends on Windows configuration and must be checked locally.

## License

MIT. See [LICENSE](LICENSE).


## Optional AI agents quota panel
- Optional Codex, Claude and Antigravity quota panel; OFF by default. It shares the hourly weather cell.

| Config | Default | Meaning |
| --- | --- | --- |
| aiAgents | {"enabled":false,"endpointUrl":"","rotateSeconds":20,"agents":[]} | Own quota service; duration 5–300 seconds, then weather for 10 seconds. Optional agents list overrides labels with {id,label}. |

Set an endpoint such as http://127.0.0.1:PORT/agents in Admin and use Test endpoint before enabling. See [sample server](examples/README.md); it returns SAMPLE data only.

Endpoint response:
~~~json
{"agents":[{"id":"codex","label":"Codex","busy":false,"quota":{"h5":{"remaining":72,"reset":"ISO or text"},"week":{"remaining":54,"reset":"ISO or text"}},"note":"optional"}]}
~~~
Remaining is a percentage (0–100); invalid rows are ignored and values clamped. The proxy permits only id/label/busy/quota/note, adds a timestamp and stale flag, caches for 30 seconds and times out after 5 seconds. Without data the screen stays on hourly weather. Never send credentials or work details in labels/notes/reset text.

Security: use your own trusted local service. The dashboard proxies requests server-side. Keep Admin on loopback and never expose it publicly. URL credentials and redirects are rejected.

Release v1.2.1 packages are linked above.

[Download .scr 1.2.1](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.1/eink-screensaver-dashboard-v1.2.1-windows-x64.zip).

Tray and wrapper follow nearby dashboard/config.json language, defaulting to English. Reopen the tray after changing language. Build diagnostics are English.
