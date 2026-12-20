# Security

Admin has no authentication. Keep the server bound to loopback only. Never expose port 3001 to a LAN or the internet, including through a proxy or tunnel.

The optional Uptime Kuma key stays on the server in gitignored dashboard/config.json. HTTP and SSE responses redact it. Do not share that file, runtime history, browser profiles or logs. Use a dedicated metrics key and rotate it if disclosed.

Report security issues privately through the repository security reporting channel when available. Until a private channel is configured, do not post credentials or exploit details in public issues. External weather, time and font services require network access.

## Tóm tắt tiếng Việt

Admin không xác thực: chỉ loopback, không mở 3001 qua LAN/Internet/proxy/tunnel. Giữ riêng config.json, khóa Kuma, lịch sử, profile, log. HTTP/SSE che khóa. Dùng khóa metrics riêng, đổi nếu lộ. Báo lỗi qua kênh riêng khi có; không đăng khóa hoặc chi tiết khai thác công khai. Thời tiết/thời gian/font cần mạng.
