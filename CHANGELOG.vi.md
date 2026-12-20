# Lịch sử thay đổi

## 1.2.1 — 2026-12-20

- Hoàn thiện EN/VI tray và cấu hình/lỗi screensaver theo dashboard gần đó, mặc định tiếng Anh.
- Bổ sung tài liệu tiếng Việt, metadata dự thảo; thông báo build tiếng Anh.
- Chuẩn bị gói portable/.scr chưa ký số tại máy, không công bố.

## 1.2.0 — 2026-12-20

- Thêm tray Windows x64 và portable kèm Node 24.24.0, giấy phép, cảnh báo chưa ký số.
- Sửa ba route HTML khi giải nén dưới thư mục dấu chấm, fixture kiểm thử tương ứng.
- Manifest winget/Scoop dự thảo, chưa cài thật; không tự đăng ký Windows.

## Chưa phát hành

- Demo dữ liệu mẫu độc lập cho GitHub Pages, ba theme, bật/tắt âm lịch, luân phiên thời tiết theo giờ/quota AI.
- Thêm GIF và liên kết demo trong README EN/VI.
- Chỉ xác minh fixture tĩnh cục bộ; publish/kích hoạt Pages là bước riêng của chủ sở hữu.

## 1.1.0 — 2026-12-20

- Proxy quota AI và panel luân phiên tùy chọn, mặc định tắt công khai; Admin kiểm tra nguồn EN/VI, server mẫu. Tương thích luân phiên live cũ qua cấu hình trong bộ nhớ.
- Kiểm thử validation, allowlist, cache/stale/khôi phục; ảnh fixture chỉ dữ liệu mẫu. Xem báo cáo tác vụ cho xác minh live/giới hạn.

## 1.0.0

Dashboard e-ink Windows đầu tiên, đầy đủ EN/VI (`language` mặc định `en`, đổi trực tiếp trong Admin), ba theme, lịch dương/âm Việt Nam tùy chọn (`notice.lunarCalendar` mặc định bật), ghi chú/công việc, thời tiết hiện tại/theo giờ AQI/UV. Kuma tùy chọn mặc định tắt, không polling, Admin thu gọn, thời tiết mở rộng khi tắt. Widget độc lập, dịch điểm ảnh/dịu sáng đêm. Gồm nguồn launcher kiosk và wrapper screensaver Windows.
