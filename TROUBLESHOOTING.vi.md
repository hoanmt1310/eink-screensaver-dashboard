# Xử lý sự cố

[English](TROUBLESHOOTING.md) · [README](README.vi.md)

## SmartScreen và gói chưa ký số

Ứng dụng portable và .scr chưa ký số. Xem mã nguồn, nguồn phát hành; so sánh `Get-FileHash <download.zip> -Algorithm SHA256` với checksum phát hành hoặc tự build. Hash kiểm tra tính toàn vẹn, không xác minh danh tính nhà phát hành. Nếu chính sách chặn chạy, liên hệ quản trị viên; giữ các bảo vệ Windows.

## Thiếu WebView2

.scr cần Microsoft Edge WebView2 Evergreen Runtime x64 và .NET Framework từ 4.6.2. Cài runtime từ Microsoft theo quy trình tổ chức cho phép. Có thể dùng kiosk Edge/Chrome trong khi kiểm tra wrapper.

## Cài hoặc gỡ .scr

Giải nén wrapper vào thư mục ổn định, bật dashboard rồi chọn Install trong menu .scr hoặc chọn trong cài đặt screensaver Windows. Wrapper không tự chạy Node. Để gỡ, chọn screensaver khác hoặc None trong Windows, đóng wrapper rồi xóa các tệp đã giải nén. Sao lưu `%LOCALAPPDATA%/DashboardScreensaver` nếu cần. Không xóa tệp hệ thống. Tray portable không tự đăng ký wrapper.

## Xung đột cổng 3001

Nếu báo EADDRINUSE, xem `Get-NetTCPConnection -LocalPort 3001`, xác định tiến trình sở hữu và command line trước khi xử lý. Không dừng mọi Node. Chỉ đóng phiên đã nhận diện bằng tray hoặc helper có kiểm tra danh tính. Chạy nguồn foreground hỗ trợ PORT; URL wrapper và helper mặc định 3001 phải khớp.

## Admin và xác thực

Admin không xác thực, phải giữ loopback `127.0.0.1:3001`. Không mở firewall, bind mọi interface hoặc proxy công khai. Truy cập http://localhost:3001/admin trên máy này. Giữ riêng cấu hình và khóa Kuma.

## Tray không khởi động

Giải nén toàn bộ ZIP, gồm Node và dashboard, vào thư mục có quyền ghi; không chạy trong ZIP. Kiểm tra vùng biểu tượng khay ẩn. Xem log cục bộ, tránh chia sẻ khóa; kiểm tra xung đột cổng và chính sách bảo mật. Thoát qua tray trước khi thử lại. Tray không tự cài khởi động cùng máy. Sao lưu config trước khi thay tệp.

## Thời tiết mất mạng

Thời tiết cần kết nối Open-Meteo; SNTP và font cũng phụ thuộc dịch vụ ngoài. Kiểm tra kết nối, vị trí/múi giờ và công tắc widget trong Admin. Khi offline có thể hiện dữ liệu cache hoặc thiếu; thời tiết cache mười phút. Thử lại khi có mạng. Không reset cấu hình hoặc mở Admin ra mạng để sửa thời tiết.
