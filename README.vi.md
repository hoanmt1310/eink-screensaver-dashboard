# Dashboard screensaver e-ink cho Windows

Đồng hồ, lịch dương với lịch âm Việt Nam bật/tắt tùy chọn (mặc định bật), ghi chú, công việc, thời tiết hiện tại/theo giờ, AQI/UV và Uptime Kuma tùy chọn. Ba theme, canvas 16:9, dịch điểm ảnh và dịu sáng ban đêm. Hỗ trợ đầy đủ hai ngôn ngữ tiếng Anh và tiếng Việt (bản công khai mặc định tiếng Anh `language: "en"`, chuyển trực tiếp qua mục `Ngôn ngữ / Language` trong Admin; cấu hình cũ thiếu trường này tự nạp là `"vi"`).

## Chạy nhanh

Cần Windows x64, Node.js >=22 khuyến nghị, npm và Edge/Chrome. Trong dashboard chạy npm ci, sao chép config.default.json thành config.json rồi npm start. Mở http://localhost:3001/admin để đổi thành phố, tọa độ, múi giờ và widget. Từ pc-screensaver chạy ./start.ps1 /s để mở kiosk; nhập chuột/phím để thoát.

Mặc định giao diện tiếng Anh (`language: "en"`), tọa độ thủ đô Hà Nội, múi giờ Asia/Ho_Chi_Minh; lịch âm tính UTC+7 và có thể bật/tắt bằng công tắc lịch âm (`notice.lunarCalendar`, mặc định bật) trong Admin. Uptime Kuma là tùy chọn và mặc định tắt trong Admin: khi tắt, không có polling Kuma, phần cài đặt được thu gọn và khối thời tiết hiện tại/theo giờ tự mở rộng lấp đầy cột phải; bật lên để cấu hình URL, API Key (chỉ lưu ở backend) và danh sách monitor.

## Tích hợp và kiểm tra

Trong windows-scr, chạy ./build.ps1 để biên dịch hoặc bật dashboard trên http://localhost:3001/ trước rồi chạy ./build.ps1 -Test; cần .NET Framework >=4.6.2 và WebView2 Runtime. Binary tự build chưa ký số; xem mã nguồn và chính sách bảo mật trước khi cài bằng Windows. Wrapper không tự khởi chạy dashboard. Không tự đổi nguồn điện hoặc đăng ký Windows.

Trong dashboard chạy npm test và node --check public/admin.js, node --check public/screensaver.js. Admin không có đăng nhập: chỉ dùng loopback, tuyệt đối không mở cổng 3001 ra LAN/Internet. Không chia sẻ config.json, lịch sử hoặc log.

Xem [README tiếng Anh](README.md) cho bảng cấu hình, cấu trúc, giới hạn và hướng phát triển; [SECURITY.md](SECURITY.md) cho bảo mật. Giấy phép MIT và tên chủ sở hữu đang chờ duyệt trước công bố.
