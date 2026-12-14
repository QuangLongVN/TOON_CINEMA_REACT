TOON CINEMA - PATCH TAI KHOAN / VE / THANH TOAN MOMO SANDBOX

CAC FILE TRONG GOI PATCH
- frontend/src/pages/UserHome.jsx
- backend/controllers/accountController.js (moi)
- backend/controllers/ticketController.js
- backend/routes/authRoutes.js
- backend/routes/ticketRoutes.js
- backend/.env.example (mau, khong chua secret)
- database/toon_cinema.sql (schema moi cho database tao moi)
- database/toon_cinema_payment_migration.sql (cap nhat database dang co)
- Bang ticket_products lien ket tickets voi products; chi tiet combo co khoa ngoai, du lieu JSON cu van duoc giu de frontend hien tai doc duoc.

1) CAP NHAT SOURCE
Sao chep cac file trong goi patch vao dung duong dan trong project va ghi de khi duoc hoi.
Khong ghi de file .env that cua ban. Khong commit .env len GitHub.

2) DATABASE
Neu database da co du lieu: chay database/toon_cinema_payment_migration.sql mot lan.
Neu tao database moi: dung database/toon_cinema.sql.
Migration them payment_method, payment_status, payment_order_id, payment_trans_id vao tickets.

3) MOMO
Tich hop trong goi nay chi nham SANDBOX/DO AN. Backend mac dinh goi endpoint test-payment.momo.vn.
Can khai bao tren backend (local .env va Render Environment):
MOMO_PARTNER_CODE= (gia tri sandbox do MoMo cap)
MOMO_ACCESS_KEY= (gia tri sandbox do MoMo cap)
MOMO_SECRET_KEY= (gia tri sandbox do MoMo cap)
MOMO_API_URL=https://test-payment.momo.vn/v2/gateway/api/create
MOMO_REDIRECT_URL=https://toon-cinema.vercel.app/
MOMO_IPN_URL=https://toon-cinema-react.onrender.com/api/tickets/momo/ipn

Khong gui Partner Secret / Access Key qua chat va khong dua vao frontend. Chi dat trong bien moi truong backend.
Redirect URL va IPN URL phai la URL cong khai dung cua ban. Neu deploy domain khac, sua lai cho dung.
Thanh toan MoMo chi duoc danh dau da thanh toan sau khi backend nhan va xac minh IPN. Redirect tu trinh duyet khong duoc coi la bang chung thanh toan.

4) TIEN MAT
Ve dat bang tien mat co payment_status=pending, status=pending_payment. Khach den quay le tan de thanh toan.
Sau khi nhan tien, tai khoan admin co the goi PATCH /api/tickets/admin/:id/confirm-cash (Bearer token admin) de danh dau paid/valid.
Patch hien tai co API xac nhan tien mat cho admin, chua them man hinh thu ngan rieng trong dashboard.

5) GOOGLE / FACEBOOK LOGIN
Chua bat OAuth trong patch nay. De lam dang nhap Google/Facebook that can OAuth Client ID / App ID va server-side verification/callback URLs tu cac developer console. Khong the kich hoat that chi bang nut giao dien; khong nhap secret vao frontend. Can thong nhat domain local, Vercel va callback truoc khi them.

6) KIEM THU
- npm install trong backend va frontend neu can.
- npm run dev (backend) va npm run dev (frontend).
- Test truoc voi MoMo sandbox, khong dung tai khoan/credentials thanh toan that.
- Build frontend can cai dung optional dependency theo OS; node_modules tu ZIP cu co the khong build duoc tren Linux do Rollup optional package.
