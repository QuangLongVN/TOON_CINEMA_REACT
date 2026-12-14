TOON CINEMA - DOI MAT KHAU VA DANG NHAP GOOGLE

1. TI DB
   - Neu dung database moi tao tu database/toon_cinema.sql: users da co google_id va password cho phep NULL.
   - Neu database toon_cinema da ton tai: chay database/google_login_migration.sql mot lan.

2. GOOGLE OAUTH
   - Mo Google Cloud Console: https://console.cloud.google.com/
   - Tao/chon project, vao Google Auth Platform va cau hinh OAuth consent screen.
   - Tao OAuth Client ID loai Web application.
   - Authorized JavaScript origins can them:
       http://localhost:5173
       https://toon-cinema.vercel.app
     Neu frontend deploy o domain khac, them domain do.
   - Copy Client ID (khong phai Client Secret).

3. LOCAL ENV
   frontend/.env:
       VITE_API_URL=http://localhost:3000/api
       VITE_GOOGLE_CLIENT_ID=YOUR_CLIENT_ID

   backend/.env:
       GOOGLE_CLIENT_ID=YOUR_CLIENT_ID

   Hai gia tri Client ID phai giong nhau. Khong dua Client Secret vao frontend.

4. DEPLOY
   - Render backend: them GOOGLE_CLIENT_ID trong Environment.
   - Vercel frontend: them VITE_GOOGLE_CLIENT_ID va VITE_API_URL.
   - Redeploy ca frontend va backend sau khi them bien moi.

5. CHAY LOCAL
   Terminal backend:
       cd backend
       npm install
       npm run dev

   Terminal frontend:
       cd frontend
       npm install
       npm run dev

Doi mat khau:
- Tai khoan mat khau thuong: nhap mat khau hien tai va mat khau moi.
- Tai khoan moi dang nhap Google: co the thiet lap mat khau lan dau ma khong can mat khau hien tai.

Bao mat:
- Khong commit backend/.env hoac frontend/.env len GitHub.
- Neu file ZIP truoc day da chia se cac khoa bi mat, hay thay/rotate cac khoa do tren nha cung cap.
