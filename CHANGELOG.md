# Changelog

## 1.2.0 — 2026-12-20

- Thêm tray Windows x64 và gói portable kèm Node 24.24.0; giữ giấy phép và cảnh báo chưa ký số.
- Sửa ba route HTML khi giải nén trong thư mục có dấu chấm; test route dùng fixture dot-folder.
- Manifest winget/Scoop là bản nháp chưa xác minh cài đặt; không tự đăng ký Windows.



## Unreleased

- Added a standalone sample-data live demo for GitHub Pages with three themes, lunar toggle and rotating hourly weather / AI quota panel.
- Added an animated demo GIF and demo links to the English and Vietnamese READMEs.
- Verified locally with static fixtures only; publishing and Pages activation remain separate owner steps.

## 1.1.0 — 2026-12-20

- Optional AI quota proxy and rotating panel, disabled in public defaults; bilingual Admin endpoint test and sample server. Legacy live rotation remains compatible through in-memory configuration.
- Validation, allowlist, cache/stale/recovery tests; fixture screenshots use sample data only. See the task report for live verification and limits.


## 1.0.0

Initial public staging release: Windows e-ink dashboard with full English/Vietnamese UI (`language`: `en` default, live switch in Admin), three themes, solar calendar with optional Vietnamese lunar calendar toggle (`notice.lunarCalendar`, default on), tasks and notices, current and hourly weather with AQI/UV, truly optional Uptime Kuma (off by default; idle poller, collapsible Admin setup, and adaptive right-column weather reflow when off), independent widgets, pixel shift and night dimming. Includes kiosk launcher and Windows screensaver wrapper source.
