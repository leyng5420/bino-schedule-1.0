# BINO DAY'S 1.1

BINO DAY'S (trước đây là bino schedule): lịch cá nhân của Cún, có Miu làm quân sư thư ký. Giao diện theo logo BINO DAY'S (xanh rêu, xanh lá non, vàng bơ, hạt nhiễu), ưu tiên dùng trên điện thoại.

## Các file

| File | Vai trò |
|---|---|
| `index.html` | Khung trang |
| `style.css` | Giao diện, chế độ sáng tối |
| `brand.js` | Logo chữ B dạng vector, dùng ở đầu trang, màn chào, Có gì mới |
| `core.js` | Dữ liệu và bộ máy lịch |
| `app.js` | Các chế độ xem, bảng chi tiết, thêm sửa xóa |
| `theme.js` | Chủ đề màu, hình nền, viền thẻ |
| `weather.js` | Thời tiết hôm nay (Open-Meteo, không cần API key) |
| `miu.js` | Nhân vật Miu |
| `health.js` | Sức khoẻ: nhật ký hằng ngày, bệnh, lời nhắc, file .ics lời nhắc |
| `remind.js` | Miu nhắc lịch sắp tới, lời nhắc sức khoẻ và ghi chú đến hạn khi app đang mở |
| `changelog.js` | Nội dung "Có gì mới" Miu giới thiệu mỗi bản |
| `schedule.js` | Lịch gốc, chỉ dùng để nạp lần đầu |
| `sw.js`, `manifest.webmanifest`, các file ảnh `icon` | Cài lên màn hình chính, dùng khi mất mạng |

## Dữ liệu

Từ bản 1.0, mọi lịch nằm trong app và lưu trên từng thiết bị. Sửa, thêm, xóa ngay trong app.
`schedule.js` chỉ được nạp ở lần mở đầu tiên. Nếu sửa file này trên GitHub, vào ⋯ → Nạp lại lịch gốc để áp dụng.

Ảnh ghi chú và ảnh nhật ký nằm trong bộ nhớ trình duyệt (IndexedDB) của từng máy, dữ liệu sức khoẻ nằm trong localStorage. Cả hai đều có trong file sao lưu.

Nhớ sao lưu mỗi tuần: ⋯ → Sao lưu dữ liệu.

## Ra bản mới

Thêm một mục vào đầu danh sách trong `changelog.js` (số bản, ngày, lời Miu, các trang tính năng),
đổi `B.VERSION` trong `core.js` và tên `CACHE` trong `sw.js`. Lần mở tiếp theo, Miu sẽ tự giới thiệu.
