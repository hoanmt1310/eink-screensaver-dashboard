# E-ink Dashboard portable 1.2.1

Windows x64, .NET Framework >=4.6.2. Giải nén vào thư mục có quyền ghi, mở EinkTray.exe. Gồm Node 24.24.0 và giấy phép/thông báo bên thứ ba trong runtime/Node-LICENSE.txt; ứng dụng MIT. Không có trình cài hay tự khởi động.

**Admin không xác thực: chỉ loopback, không mở 3001 ra LAN/Internet.** Mặc định http://localhost:3001/admin. Cổng bận thì tray từ chối tạo server và không dừng server có sẵn. Dùng `EinkTray.exe --port 33011` để thử cô lập.

Menu: khởi động, dừng, mở Admin, cài đặt screensaver Windows, thoát. Thoát dừng server do tray tạo; Windows job đóng tiến trình con nếu tray bị kết thúc. Không sửa registry, nguồn điện, task hay cài .scr. Gói chỉ có tray/dashboard; .scr tải riêng.

Ngôn ngữ tray theo dashboard/config.json (`en`/`vi`), thiếu hoặc không đọc được mặc định tiếng Anh. Mở lại tray để cập nhật menu sau đổi ngôn ngữ. Wrapper .scr tìm cấu hình dashboard cạnh nó hoặc thư mục cha; khi không tìm thấy dùng tiếng Anh.

**Chưa ký số:** Windows có thể cảnh báo. Xem nguồn và SHA-256, tuân thủ chính sách tổ chức.

Gỡ: chọn Thoát, xóa thư mục đã giải nén. Sao lưu dashboard/config.json trước nếu muốn giữ cấu hình; xóa thư mục cũng xóa dữ liệu.

Build: `./installer/build.ps1 -OutputDirectory <thu-muc-moi>`. Tải Node ghim checksum, chạy npm ci theo lockfile. node_modules chỉ có dependency runtime, không trong Git nhưng cần trong gói để chạy offline. Thời tiết/font vẫn cần Internet. Thông báo build bằng tiếng Anh.

CLI: `--stop <port>`, `--exit <port>` điều khiển phiên tray cùng cổng.
