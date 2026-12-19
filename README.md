# buff-tim

Web đặt tim TikTok: Node + Express, dữ liệu trong `data/`, không cần database.

## Chạy máy bạn
```
npm install
ADMIN_KEY=abc123 npm start
```
Mở http://localhost:3000

## Dữ liệu ở đâu
- `data/config.json`: tên, gói và giá, FAQ, ưu điểm, slogan.
- Biến môi trường ghi đè: `BRAND`, `TELEGRAM_URL`, `ZALO_URL`, `BANK_NAME`, `BANK_ACCOUNT`, `BANK_OWNER`, `BANK_NOTE` (xem `.env.example`).
- `data/orders.json`: đơn. Hiện có 2 đơn mẫu TN-1001, TN-1002. Trước khi mở thật, sửa file này thành `[]`.

## Đẩy GitHub rồi lên Render
1. Tạo repo, đẩy cả thư mục này lên.
2. Render: New > Blueprint > chọn repo. Nó đọc `render.yaml`.
3. Điền các biến `TELEGRAM_URL`, `ZALO_URL`, `BANK_*` trong Environment. `ADMIN_KEY` Render tự sinh, xem ở tab Environment.

## Đổi trạng thái đơn
Đơn mới vào là "Chờ xử lý". Trạng thái không tự chạy, bạn tự đổi:
```
curl -X PATCH https://TEN-APP.onrender.com/api/orders/TN-1003 \
  -H "x-admin-key: ADMIN_KEY" -H "Content-Type: application/json" \
  -d '{"status":"Hoàn thành","progress":100}'
```
Trạng thái hợp lệ: Chờ xử lý, Đang chạy, Hoàn thành, Đã hủy.

## Lưu ý
Gói free của Render có ổ đĩa tạm: deploy lại hoặc restart là mất `orders.json` mới ghi. Cần giữ đơn lâu thì gắn Render Disk (đặt `ORDERS_FILE` trỏ vào đường dẫn disk) hoặc thêm database.
