# Hướng dẫn cài đặt và sử dụng

## Chi phí

| Dịch vụ | Gói dùng | Giá |
|---|---|---|
| Vercel | Hobby (1 triệu lượt gọi hàm, 100 GB băng thông mỗi tháng) | 0 đồng |
| Upstash Redis | Free (500.000 lệnh mỗi tháng) | 0 đồng |
| Claude | Tài khoản bạn đang có (Pro hoặc Free) | Không phát sinh tiền API |

Để luôn miễn phí: **không nâng cấp gói, không thêm thẻ vào Upstash** (thêm thẻ là tài nguyên miễn phí chuyển sang gói trả phí). Gói Hobby của Vercel dành cho dùng cá nhân. 3–4 người dùng thấp hơn các hạn mức này rất nhiều.

## A. Chạy thử trên máy tính (không cần tài khoản nào)

```bash
npm install
npm run dev
```

Mở địa chỉ hiện ra (thường là http://localhost:5173), bấm "Dùng thử với dữ liệu mẫu". Hộp thư ở chế độ này nằm trong bộ nhớ, tắt là mất.

## B. Đưa lên Vercel

1. Tạo tài khoản tại https://vercel.com (chọn Hobby).
2. Trong thư mục dự án:
   ```bash
   npx vercel login
   npx vercel
   ```
   Trả lời các câu hỏi bằng lựa chọn mặc định.
3. Trên trang Vercel, mở dự án, vào **Storage**, chọn **Upstash → Redis** trong Marketplace, chọn gói **Free**, rồi kết nối với dự án (chọn cả Production).
4. Trong **Settings → Environment Variables**, kiểm tra có một trong hai cặp:
   - `KV_REST_API_URL` và `KV_REST_API_TOKEN`
   - `UPSTASH_REDIS_REST_URL` và `UPSTASH_REDIS_REST_TOKEN`

   Nếu tên khác (ví dụ có thêm tiền tố), hãy thêm biến theo một trong hai cặp trên với cùng giá trị.
5. Triển khai bản chính:
   ```bash
   npx vercel --prod
   ```
6. Dùng **tên miền chính** (dạng `ten-du-an.vercel.app`). Không dùng link preview: dữ liệu khác, và thường bị Vercel chặn truy cập từ bên ngoài.

## C. Cài trên điện thoại (làm trước khi nhập dữ liệu)

- **iPhone:** mở bằng Safari → nút Chia sẻ → **Thêm vào MH chính**.
- **Android:** mở bằng Chrome → menu ⋮ → **Thêm vào màn hình chính**.

Sau đó luôn mở từ biểu tượng ngoài màn hình. Trên iPhone, app ở màn hình chính và Safari lưu dữ liệu riêng nhau.

## D. Kết nối với Claude (mỗi điện thoại một lần)

1. Trong app: **Cài đặt → Kết nối với Claude → Sao chép địa chỉ**.
2. Trên https://claude.ai: **Settings → Connectors → Add custom connector**. Đặt tên "Dinh dưỡng", dán địa chỉ, không cần đăng nhập.
3. Khi chat, kiểm tra connector đang bật. Lần đầu Claude hỏi quyền dùng `save_analysis`, hãy cho phép.

Tên menu trên claude.ai có thể đổi theo thời gian.

## E. Dùng hằng ngày

1. **Hôm nay:** bấm nút camera tròn ở giữa thanh dưới để chụp ảnh (ảnh có sẵn thì dùng nút Thư viện), ghi nước, giấc ngủ, vận động. Ghi đủ thì tích ô "đã ghi đủ".
2. Bấm **Phân tích** (còn ăn tiếp: ảnh được giữ lại) hoặc bật "Hôm nay đã ăn xong" rồi bấm **Chốt ngày và phân tích** → **Sao chép lời nhắc** → dán vào một cuộc trò chuyện mới trong Claude.
3. **Chia sẻ ảnh** (hoặc tải về) rồi đính kèm vào cùng tin nhắn đó, và gửi.
4. Quay lại app → **kết quả mới** → **Xem trước** → **Lưu**.

Nếu Claude không gọi được connector, sao chép câu trả lời JSON và dán vào ô "Hoặc dán kết quả bằng tay".

## F. Hai mẹ con

- **Mỗi người một điện thoại (nên dùng):** mỗi máy tự tạo hồ sơ và địa chỉ connector riêng. Mỗi người thêm địa chỉ của mình vào tài khoản Claude của mình.
- **Chung một điện thoại:** **Cài đặt → Thêm người dùng** (tối đa 4), đổi người ở ô "Đang xem". Chỉ cần một connector. Lời nhắc của ai chỉ chứa dữ liệu người đó.

## G. Sao lưu

Dữ liệu chỉ nằm trên điện thoại. Mỗi tuần vào **Cài đặt → Xuất file sao lưu** (gồm mọi người trên máy đó). File không mã hóa, hãy cất chỗ riêng tư.

## Khi gặp lỗi

| Hiện tượng | Cách xử lý |
|---|---|
| "Máy chủ hộp thư đang lỗi (mã 500)" | Thiếu biến Redis (bước B4), sửa xong chạy lại `npx vercel --prod` |
| Claude không thấy công cụ | Kiểm tra connector đã bật; địa chỉ phải là tên miền chính |
| "Kết quả này không khớp lần xuất nào" | Kết quả xuất từ máy khác, hoặc đã lưu rồi |
| Không thấy kết quả mới | Vào lại app hoặc bấm "Kiểm tra lại". Hộp thư giữ tối đa 7 ngày |
