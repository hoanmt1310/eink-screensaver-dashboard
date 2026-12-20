# E-ink Dashboard portable 1.2.0

Windows x64, .NET Framework 4.6.2 trở lên. Giải nén vào thư mục có quyền ghi, mở EinkTray.exe. Không cần cài Node. Node 24.24.0 được đóng gói kèm giấy phép và thông báo bên thứ ba trong runtime/Node-LICENSE.txt; ứng dụng MIT. Đây là gói portable, không có trình cài đặt hay tự khởi động.

**Admin không có xác thực: chỉ dùng loopback, không mở cổng 3001 ra mạng LAN/Internet.** Mặc định http://localhost:3001/admin. Nếu cổng đã được dùng, tray từ chối khởi động dashboard riêng và không dừng server có sẵn. Có thể chạy `EinkTray.exe --port 33011` để kiểm thử độc lập.

Menu tray: khởi động, dừng, mở Admin, mở cài đặt screensaver Windows, thoát. Thoát dừng dashboard do tray tạo; Windows job đóng tiến trình con khi tray bị kết thúc. Không thay đổi registry, nguồn, scheduled task hay cài .scr. Gói này chỉ cung cấp tray/dashboard; .scr là bản tải riêng.

Chưa ký số: Windows có thể cảnh báo. Kiểm tra nguồn và hash, tuân thủ chính sách bảo mật của tổ chức.

Gỡ: chọn Thoát rồi xóa thư mục giải nén. Sao lưu dashboard/config.json nếu muốn giữ cấu hình; xóa thư mục sẽ xóa cả dữ liệu người dùng.

Build: `./installer/build.ps1 -OutputDirectory <thư-mục-chưa-tồn-tại>`. Build tải Node có checksum ghim, npm ci từ lockfile. node_modules chỉ gồm phụ thuộc runtime, không có trong Git; bắt buộc có trong gói để chạy offline. Kết nối Internet vẫn cần cho dịch vụ thời tiết/font.

CLI hỗ trợ --stop <cổng> và --exit <cổng> để điều khiển phiên tray cùng cổng.
