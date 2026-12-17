TOON CINEMA - THANH TOAN QR TECHCOMBANK (XAC NHAN THU CONG)

1. CAC THAY DOI
- Bo luong tao giao dich MoMo va endpoint MoMo IPN.
- Phuong thuc dat ve moi la bank_qr.
- QR VietQR tao theo so tien va noi dung chuyen khoan rieng cua tung ve.
- Admin co muc Xac nhan thanh toan de xem don cho, xac nhan hoac tu choi.
- Khi tu choi, he thong giai phong ghe va hoan lai ton kho san pham.

2. THONG TIN QR DANG CAU HINH
- Ngan hang: Techcombank (TCB)
- So tai khoan: 50512792005
- Chu tai khoan: NGO QUANG LONG
Neu thay doi tai khoan, cap nhat cac gia tri trong backend/controllers/ticketController.js.

3. DATABASE
- Khong can them cot moi cho thanh toan QR neu database hien tai da co payment_method, payment_status, payment_order_id, payment_trans_id va bang ticket_products.
- Bang booked_seats can co cot ticket_id de gan ghe voi ve; schema tao moi trong goi nay da bo sung cot nay.
- Schema database/toon_cinema.sql trong goi nay co cac cot can thiet cho database tao moi.
- Neu database chua co cac cot thanh toan, chay migration database/toon_cinema_payment_migration.sql (chi chay neu cac cot chua ton tai).

Kiem tra schema hien tai trong TiDB bang cac lenh:
SHOW COLUMNS FROM tickets;
SHOW COLUMNS FROM booked_seats;
Neu booked_seats chua co ticket_id, can bo sung truoc khi dat ve:
ALTER TABLE booked_seats ADD COLUMN ticket_id INT NULL;
CREATE INDEX idx_booked_seats_ticket ON booked_seats(ticket_id);
Chi chay lenh ALTER/CREATE INDEX neu cot/index chua ton tai.

4. DEPLOY
- Khong can MOMO_PARTNER_CODE, MOMO_ACCESS_KEY, MOMO_SECRET_KEY, MOMO_REDIRECT_URL, MOMO_IPN_URL hoac MOMO_API_URL tren Render nua.
- Push source len GitHub de Render va Vercel deploy lai.
- Khong dua .env that len GitHub.

5. QUY TRINH XAC NHAN
- Khach quet QR, chuyen dung so tien va noi dung TOON + ma ve.
- Admin mo /admin, chon Xac nhan thanh toan.
- Doi chieu giao dich tren ung dung/ngan hang Techcombank.
- Chi bam Xac nhan da nhan tien khi tien da vao tai khoan.
- Neu giao dich khong hop le, bam Tu choi giao dich; ghe va san pham duoc giai phong/hoan kho.

Luu y: QR la ma yeu cau chuyen khoan, khong tu dong chung minh giao dich da thanh cong. He thong chi cap nhat ve hop le khi admin xac nhan.
