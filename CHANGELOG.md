# Changelog

## Unreleased

- Prepared second-screen positioning for AI-using developers, bilingual troubleshooting, Windows CI and release checksum workflows, and portable 1.2.1 manifests. Staging only; GitHub Actions and publication have not run.


- Added a standalone sample-data live demo for GitHub Pages with three themes, lunar toggle and rotating hourly weather / AI quota panel.
- Added an animated demo GIF and demo links to the English and Vietnamese READMEs.
- Verified locally with static fixtures only; publishing and Pages activation remain separate owner steps.


## 1.2.1 — 2026-12-20

- Complete EN/VI tray and screensaver settings/errors following nearby dashboard language, with English fallback.
- Add Vietnamese documentation and draft package metadata; build diagnostics use English.
- Prepare unsigned portable and .scr packages locally, without publication.

## 1.2.0 — 2026-12-20

- Added a Windows x64 tray app and portable package with bundled Node 24.24.0, keeping licenses and the unsigned warning.
- Fixed three HTML routes when extracted under a dotted folder; route tests use a dot-folder fixture.
- Winget/Scoop manifests are drafts, not validated by a real install; nothing is registered with Windows automatically.



## 1.1.0 — 2026-12-20

- Optional AI quota proxy and rotating panel, disabled in public defaults; bilingual Admin endpoint test and sample server. Legacy live rotation remains compatible through in-memory configuration.
- Validation, allowlist, cache/stale/recovery tests; fixture screenshots use sample data only. See the task report for live verification and limits.


## 1.0.0

Initial public release: Windows e-ink dashboard with full English/Vietnamese UI (`language`: `en` default, live switch in Admin), three themes, solar calendar with optional Vietnamese lunar calendar toggle (`notice.lunarCalendar`, default on), tasks and notices, current and hourly weather with AQI/UV, truly optional Uptime Kuma (off by default; idle poller, collapsible Admin setup, and adaptive right-column weather reflow when off), independent widgets, pixel shift and night dimming. Includes kiosk launcher and Windows screensaver wrapper source.
