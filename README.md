# Pink Order — Website đặt hàng

Website responsive cho điện thoại và laptop, gồm trang khách đặt hàng (`index.html`) và trang quản trị (`admin.html`).

## Chức năng
- Khách nhập tên Facebook, text chính/phụ, màu mực, mix màu, tỉa, màu giấy, ngày hoàn và ghi chú.
- Text phụ miễn phí.
- Tính giá text chính: 1 chữ 9.000đ; 2 chữ 25.000đ; 3 chữ 30.000đ; từ chữ thứ 4 cộng 4.000đ/chữ.
- Tỉa: +5.000đ.
- Tự tính phụ phí theo ngày hoàn.
- Shop đăng nhập, xem đơn, tìm kiếm, xem chi tiết, tick hoàn thành, xuất CSV.
- Trang đặt hàng hiển thị thông tin chuyển khoản và có nút sao chép số tài khoản.
- Mix màu dùng cùng danh sách với màu mực. Phí là 3.000đ mỗi màu được chọn, hoặc 0đ nếu không mix.
- Giá được tính lại ở database khi khách gửi đơn.

## Quy tắc phụ phí được cài đặt
- Trên 7 ngày: 0đ.
- 7 ngày: 0đ.
- 6 ngày: 2.000đ; 5 ngày: 3.000đ; 4 ngày: 5.000đ; 3 ngày: 8.000đ; 2 ngày: 10.000đ; 1 ngày: 15.000đ.
- Cùng ngày: còn từ 18 giờ trở lên 20.000đ; từ 12 đến dưới 18 giờ 22.000đ; từ 6 đến dưới 12 giờ 25.000đ; từ 4 đến dưới 6 giờ 27.000đ; dưới 4 giờ 30.000đ.
- Mốc giờ cùng ngày là khoảng thời gian từ lúc gửi đơn đến 24:00 theo giờ Việt Nam. Các khoảng giờ được nội suy thành các dải để mọi thời điểm đều có mức phí.

## Cách đưa website lên GitHub Pages + Supabase

### Bước 1 — Tạo Supabase project
1. Tạo project tại https://supabase.com/
2. Mở **SQL Editor** → New query.
3. Mở file `supabase.sql`, copy toàn bộ nội dung, chạy (Run).
4. Vào **Project Settings → API** (hoặc Connect), sao chép Project URL và anon/public key.
5. Mở `config.js`, thay:
   - `https://YOUR-PROJECT.supabase.co` bằng Project URL.
   - `YOUR_SUPABASE_ANON_PUBLIC_KEY` bằng anon/public key.
6. Không bao giờ đưa `service_role` key vào `config.js` hoặc GitHub.

### Bước 2 — Tạo tài khoản quản trị
1. Trong Supabase, vào **Authentication → Users**.
2. Chọn **Add user**, tạo email và mật khẩu riêng cho chủ shop.
3. Tắt public signups trong phần Authentication settings nếu không cần người khác tự đăng ký.
4. Chỉ chia sẻ đường dẫn `admin.html` và thông tin đăng nhập với người quản lý.

### Bước 3 — Đưa mã nguồn lên GitHub
1. Tạo repository mới, ví dụ `pink-order`.
2. Upload các file trong thư mục này lên repository (để `index.html` nằm ở thư mục gốc).
3. Vào **Settings → Pages**.
4. Chọn **Deploy from a branch** → Branch `main` → Folder `/ (root)` → Save.
5. Chờ GitHub Pages triển khai và mở đường dẫn website. Trang quản trị là đường dẫn đó cộng `/admin.html`.

## Cập nhật website đã triển khai

Chạy lại toàn bộ `supabase.sql` trong Supabase SQL Editor trước khi cập nhật mã nguồn trên GitHub Pages. Script cập nhật cách tính phí cho đơn mới và giữ nguyên dữ liệu đơn cũ. Giữ cấu hình Project URL và anon/public key đang dùng trong `config.js`.

## Chạy thử trên máy
Vì website gọi Supabase và dùng JavaScript module CDN, hãy chạy bằng local server thay vì mở file trực tiếp. Có thể dùng VS Code extension Live Server hoặc:
```bash
python -m http.server 8000
```
Sau đó mở `http://localhost:8000`.

## Lưu ý quan trọng
- Cần hoàn thành cấu hình Supabase trước khi khách gửi đơn.
- GitHub Pages là nơi host giao diện; dữ liệu được lưu ở Supabase.
- Khách chỉ có quyền gửi đơn, không có quyền đọc danh sách đơn nhờ Row Level Security.
- Doanh thu hoàn thành = tổng giá các đơn đã được chủ shop tick “Đã xong”. Tổng tiền dự kiến = tổng tất cả đơn.
- Hiện tại không có tích hợp xác nhận giao dịch ngân hàng tự động; shop đối chiếu chuyển khoản thủ công.
- Mức phí cùng ngày dưới 4 tiếng đã được đặt là 30.000đ theo xác nhận của chủ shop.
