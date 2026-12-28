# Dashboard screensaver e-ink cho Windows

[![Latest release](https://img.shields.io/github/v/release/hoanmt1310/eink-screensaver-dashboard)](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/hoanmt1310/eink-screensaver-dashboard/total)](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/hoanmt1310/eink-screensaver-dashboard?style=social)](https://github.com/hoanmt1310/eink-screensaver-dashboard/stargazers)

[English](README.md) · [Demo dữ liệu mẫu](https://hoanmt1310.github.io/eink-screensaver-dashboard/demo/)

Màn hình phụ e-ink yên tĩnh dành cho lập trình viên dùng AI. Dùng làm screensaver Windows hoặc bảng thông tin trên màn hình thứ hai: giờ, công việc, thời tiết và quota AI tùy chọn. Tự lưu trữ, giao diện Anh/Việt, không cần tài khoản.

**Tải v1.2.1:** [Portable kèm Node](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.1/eink-dashboard-1.2.1-win-x64.zip) · [Wrapper .scr](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.1/eink-screensaver-dashboard-v1.2.1-windows-x64.zip) · [English](README.md)

1. Tải gói portable và giải nén vào thư mục có quyền ghi.
2. Mở `EinkTray.exe` (chưa ký số: xem nguồn và SHA-256 trước khi chạy).
3. Mở http://localhost:3001/admin để cấu hình; xem http://localhost:3001/ trên màn hình phụ. Gói `.scr` là tùy chọn, cần dashboard chạy và WebView2.

**[Demo trực tiếp](https://hoanmt1310.github.io/eink-screensaver-dashboard/demo/)** · Dữ liệu mẫu tương tác.

![Demo hoạt ảnh dữ liệu mẫu](docs/images/demo.gif)

[Xử lý sự cố](TROUBLESHOOTING.vi.md) · Admin chỉ dùng loopback, không xác thực; không mở cổng 3001 ra mạng.

![Giao diện tối](docs/images/eink-mono-dark.png)
![Giao diện sáng](docs/images/eink-mono-light.png)
![Giao diện màu](docs/images/eink-color.png)

## Tính năng

- Đồng hồ, lịch dương/âm (âm lịch mặc định bật), ghi chú lặp và công việc.
- Thời tiết hiện tại/theo giờ, AQI/UV từ Open-Meteo.
- Kuma mặc định tắt: không polling, thời tiết mở rộng cột phải; khóa giữ ở server. Dùng ba monitor đầu theo thứ tự đã chọn.
- Ba theme, canvas 16:9 co giãn, dịch điểm ảnh, dịu sáng ban đêm.
- Công khai mặc định `language: "en"`; đổi trực tiếp sang `vi` trong mục Ngôn ngữ / Language của Admin.
- Admin có revision, SSE, công tắc widget độc lập; launcher Windows và wrapper `.scr`.

## Yêu cầu

Windows x64, Node.js >=22 khuyến nghị (dashboard hỗ trợ >=20), npm, Edge hoặc Chrome. Wrapper cần .NET Framework >=4.6.2 và WebView2 Runtime. Kuma và khóa Prometheus tùy chọn. Cần mạng cho thời tiết, SNTP, font và cài dependency.

## Chạy nhanh

### Gói portable Windows

[Tải eink-dashboard-1.2.1-win-x64.zip](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.1/eink-dashboard-1.2.1-win-x64.zip).

Gồm tray và Node, không cần cài Node riêng. Giải nén vào thư mục có quyền ghi, mở `EinkTray.exe`. Xem [hướng dẫn portable](installer/PORTABLE.vi.md). **Chưa ký số:** Windows có thể cảnh báo; xem nguồn, hash và tuân thủ chính sách của tổ chức.

**Admin không xác thực, chỉ dùng loopback; tuyệt đối không mở cổng 3001 ra LAN/Internet.** Tray có khởi động/dừng dashboard, mở Admin, cài đặt screensaver Windows và thoát. Thoát dừng dashboard do tray tạo. Gỡ bằng cách thoát rồi xóa thư mục, sao lưu cấu hình trước nếu cần. Không tự cài `.scr`, sửa registry hay nguồn điện.

### Chạy từ mã nguồn

```powershell
cd dashboard
npm ci
Copy-Item config.default.json config.json
npm start
```

Mở http://localhost:3001/admin để cấu hình, http://localhost:3001/ để xem. Thiếu config.json thì server tạo từ mặc định. Trong PowerShell khác từ thư mục gốc:

```powershell
cd pc-screensaver
./start.ps1 /s
```

Chuột/phím thoát kiosk; giữ server chạy. Helper dashboard/start-screensaver.ps1 và stop-screensaver.ps1 quản lý tiến trình nền có kiểm tra danh tính. Không tự đăng ký task hay đổi nguồn Windows.

## Cấu hình

| Trường | Mặc định / ý nghĩa |
| --- | --- |
| language | `en` công khai; `vi` được hỗ trợ; cấu hình cũ thiếu trường tự nạp `vi` |
| weather.city, latitude, longitude | Hà Nội, 21.0285 / 105.8542; đổi theo vị trí trong Admin |
| timezone | Asia/Ho_Chi_Minh; hỗ trợ múi giờ IANA; âm lịch theo UTC+7 Việt Nam |
| theme | eink-mono-dark; hỗ trợ eink-mono-light và eink-color |
| notice, tasks, weather, hourlyWeather | Công tắc widget độc lập |
| notice.lunarCalendar | `true`; bật/tắt lịch âm và nhãn trong Admin |
| pixelShift | Bật; dịch nhỏ định kỳ |
| screensaver.nightDim | Bật; dịu sáng 22:00–06:00 |
| uptimeKuma | Mặc định tắt, không polling và mở rộng thời tiết; bật để hiện URL, khóa API, monitor |

Kuma dùng ba monitor đầu theo thứ tự đã chọn hoặc chọn tự động khi chưa chọn. Query `theme`, `nightDim` ghi đè hiển thị, không ghi config.json. Xem screensaver.js cho giá trị hợp lệ. PORT đổi cổng server foreground; helper nền và wrapper mặc định 3001.

## Windows .scr

Bật dashboard http://localhost:3001/ trước khi chạy kiểm thử:

```powershell
cd windows-scr
./build.ps1 -Test
```

Bỏ `-Test` nếu chỉ build. Build tải WebView2 đã ghim phiên bản và SHA-256, tạo dist/DashboardScreensaver.scr. Xem binary trước khi cài thủ công bằng Windows screensaver settings hoặc menu Install. Hỗ trợ `/s`, `/c`, `/p`, lưu cấu hình tại %LOCALAPPDATA%/DashboardScreensaver. Không tự khởi động server.

**Binary chưa ký số:** Windows có thể cảnh báo. Xem nguồn, tự build và tuân thủ chính sách tổ chức. Kho mã không chứa binary đã biên dịch.

[Tải gói .scr 1.2.1](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.1/eink-screensaver-dashboard-v1.2.1-windows-x64.zip).

## Bảo mật

Admin không xác thực. Giữ loopback, không proxy công khai. Giữ riêng config.json, lịch sử và log. Xem [SECURITY.md](SECURITY.md).

## Cấu trúc

- dashboard/: server Express, UI, cấu hình mẫu và kiểm thử Node.
- pc-screensaver/: launcher Edge/Chrome kiosk.
- windows-scr/: wrapper C#, manifest, kiểm thử và build.
- docs/images/: ảnh dữ liệu mẫu.

## Phát triển

```powershell
cd dashboard
npm ci
npm test
node --check public/admin.js
node --check public/screensaver.js
```

Kiểm thử dùng cấu hình cô lập, mạng giả lập; server hỗ trợ PORT=0. Không dùng khóa thật làm fixture. Thông báo script build bằng tiếng Anh cho người phát triển.

## Giới hạn và hướng phát triển

Tập trung Windows, EN/VI, canvas 16:9 có viền trên tỷ lệ khác. Âm lịch theo UTC+7 và có thể tắt. Thời tiết phụ thuộc dịch vụ ngoài. Cần thêm kiểm thử khả năng tiếp cận, ngôn ngữ và bản ký số. Kích hoạt khi idle phụ thuộc Windows, cần kiểm tra tại máy.

## Giấy phép

MIT; xem [LICENSE](LICENSE).

## Panel quota tác nhân AI tùy chọn

Mặc định TẮT, luân phiên trong ô thời tiết theo giờ.

| Cấu hình | Mặc định | Ý nghĩa |
| --- | --- | --- |
| aiAgents | {"enabled":false,"endpointUrl":"","rotateSeconds":20,"agents":[]} | Nguồn riêng; hiển thị 5–300 giây rồi thời tiết 10 giây; agents ghi đè nhãn bằng {id,label} |

Nhập http://127.0.0.1:PORT/agents trong Admin, kiểm tra nguồn rồi bật. [Server mẫu](examples/README.vi.md) chỉ trả dữ liệu SAMPLE.

~~~json
{"agents":[{"id":"codex","label":"Codex","busy":false,"quota":{"h5":{"remaining":72,"reset":"ISO hoặc văn bản"},"week":{"remaining":54,"reset":"..."}},"note":"tùy chọn"}]}
~~~

remaining là phần trăm 0–100; bỏ dòng sai, giới hạn giá trị. Proxy chỉ giữ id/label/busy/quota/note, thêm timestamp và stale, cache 30 giây, timeout 5 giây. Thiếu dữ liệu giữ thời tiết theo giờ. Không gửi khóa hoặc nội dung công việc trong nhãn/ghi chú/reset.

Dùng dịch vụ cục bộ đáng tin do bạn kiểm soát. Dashboard gọi nguồn từ server. Giữ Admin loopback; từ chối URL chứa thông tin đăng nhập và chuyển hướng.

Tray và wrapper theo language trong dashboard/config.json gần đó; thiếu dùng tiếng Anh. Mở lại tray sau đổi ngôn ngữ.
