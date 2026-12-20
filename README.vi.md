# Dashboard screensaver e-ink cho Windows

**[Xem demo trực tiếp](https://hoanmt1310.github.io/eink-screensaver-dashboard/demo/)** — dữ liệu mẫu, không cần backend.

Đồng hồ, lịch dương với lịch âm Việt Nam bật/tắt tùy chọn (mặc định bật), ghi chú, công việc, thời tiết hiện tại/theo giờ, AQI/UV và Uptime Kuma tùy chọn. Ba theme, canvas 16:9, dịch điểm ảnh và dịu sáng ban đêm. Hỗ trợ đầy đủ hai ngôn ngữ tiếng Anh và tiếng Việt (bản công khai mặc định tiếng Anh `language: "en"`, chuyển trực tiếp qua mục `Ngôn ngữ / Language` trong Admin; cấu hình cũ thiếu trường này tự nạp là `"vi"`).

## Chạy nhanh

Cần Windows x64, Node.js >=22 khuyến nghị, npm và Edge/Chrome. Trong dashboard chạy npm ci, sao chép config.default.json thành config.json rồi npm start. Mở http://localhost:3001/admin để đổi thành phố, tọa độ, múi giờ và widget. Từ pc-screensaver chạy ./start.ps1 /s để mở kiosk; nhập chuột/phím để thoát.

Mặc định giao diện tiếng Anh (`language: "en"`), tọa độ thủ đô Hà Nội, múi giờ Asia/Ho_Chi_Minh; lịch âm tính UTC+7 và có thể bật/tắt bằng công tắc lịch âm (`notice.lunarCalendar`, mặc định bật) trong Admin. Uptime Kuma là tùy chọn và mặc định tắt trong Admin: khi tắt, không có polling Kuma, phần cài đặt được thu gọn và khối thời tiết hiện tại/theo giờ tự mở rộng lấp đầy cột phải; bật lên để cấu hình URL, API Key (chỉ lưu ở backend) và danh sách monitor.

## Tích hợp và kiểm tra

Trong windows-scr, chạy ./build.ps1 để biên dịch hoặc bật dashboard trên http://localhost:3001/ trước rồi chạy ./build.ps1 -Test; cần .NET Framework >=4.6.2 và WebView2 Runtime. Binary tự build chưa ký số; xem mã nguồn và chính sách bảo mật trước khi cài bằng Windows. Wrapper không tự khởi chạy dashboard. Không tự đổi nguồn điện hoặc đăng ký Windows.

Trong dashboard chạy npm test và node --check public/admin.js, node --check public/screensaver.js. Admin không có đăng nhập: chỉ dùng loopback, tuyệt đối không mở cổng 3001 ra LAN/Internet. Không chia sẻ config.json, lịch sử hoặc log.

Xem [README tiếng Anh](README.md) cho bảng cấu hình, cấu trúc, giới hạn và hướng phát triển; [SECURITY.md](SECURITY.md) cho bảo mật. Giấy phép MIT và tên chủ sở hữu đang chờ duyệt trước công bố.


## Panel quota tác nhân AI tùy chọn
- Hiển thị quota Codex, Claude và Antigravity, mặc định TẮT; luân phiên trong ô dự báo theo giờ.

| Cấu hình | Mặc định | Ý nghĩa |
| --- | --- | --- |
| aiAgents | {"enabled":false,"endpointUrl":"","rotateSeconds":20,"agents":[]} | Nguồn riêng; hiển thị 5–300 giây rồi dự báo 10 giây. Danh sách agents tùy chọn đổi nhãn qua {id,label}. |

Nhập nguồn http://127.0.0.1:PORT/agents tại Admin, kiểm tra rồi bật. [Server ví dụ](examples/README.md) chỉ trả dữ liệu SAMPLE.

Schema nguồn:
~~~json
{"agents":[{"id":"codex","label":"Codex","busy":false,"quota":{"h5":{"remaining":72,"reset":"ISO hoặc văn bản"},"week":{"remaining":54,"reset":"..."}},"note":"tùy chọn"}]}
~~~
remaining là phần trăm 0–100; bỏ mục sai và giới hạn giá trị. Proxy chỉ giữ id/label/busy/quota/note, thêm thời điểm và nhãn stale, cache 30 giây, timeout 5 giây. Chưa có dữ liệu thì giữ dự báo. Không đưa khóa hoặc nội dung công việc vào label/note/reset.

Bảo mật: dùng dịch vụ cục bộ do bạn kiểm soát; dashboard gọi nguồn ở server. Giữ Admin trên loopback, không công khai. Từ chối URL có thông tin đăng nhập và chuyển hướng.

## Gói portable 1.2.0

### Gói portable Windows

Gói `eink-dashboard-1.2.0-win-x64.zip` gồm tray và Node, không cần cài Node riêng. Giải nén vào thư mục có quyền ghi rồi mở `EinkTray.exe`. Xem [hướng dẫn portable và build](installer/PORTABLE.md). Gói chưa ký số nên Windows có thể cảnh báo.

**Admin chỉ dùng loopback, không có xác thực; không mở cổng 3001 ra LAN/Internet.** Menu tray có khởi động/dừng dashboard, mở Admin, cài đặt screensaver và thoát. Thoát dừng dashboard của tray. Để gỡ, thoát rồi xóa thư mục (sao lưu cấu hình nếu cần). Không tự cài .scr, đăng ký Windows hay thay đổi nguồn.

**Tải gói:** [eink-dashboard-1.2.0-win-x64.zip](https://github.com/hoanmt1310/eink-screensaver-dashboard/releases/download/v1.2.0/eink-dashboard-1.2.0-win-x64.zip)

### Chạy từ mã nguồn

