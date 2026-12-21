# BookSpace — Hệ thống quản lý thư viện (Angular + Bootstrap + NodeJS + Firebase)

Dự án cuối kỳ môn **Web Front-end**: giao diện **Minimalist**, quản lý sách – độc giả – phiếu mượn trả, xác thực và phân quyền thật ở **NodeJS/Express API** (mật khẩu băm bcrypt, token phiên ký HMAC, phê duyệt tài khoản ở máy chủ), đăng nhập Google qua **Firebase Authentication** (máy chủ xác minh ID token bằng Firebase Admin SDK).

- **Bản xem trực tuyến (GitHub Pages):** https://rlhpa9n.github.io/angular-project.github.io/ — chỉ là tệp tĩnh; muốn đăng nhập trên bản này phải trỏ `apiUrl` tới NodeJS API đã triển khai (xem mục 9). Không còn chế độ đăng nhập giả/demo.
- **Tài khoản mẫu (lưu ở máy chủ, mật khẩu băm bcrypt):**

| Email | Mật khẩu | Vai trò | Trạng thái |
|-------|----------|---------|------------|
| `admin@bookspace.vn` | `Admin@123` | ADMIN | APPROVED |
| `reader@bookspace.vn` | `Reader@123` | READER | APPROVED |
| `pending@bookspace.vn` | `Pending@123` | READER | PENDING |
| `rejected@bookspace.vn` | `Rejected@123` | READER | REJECTED |
| `disabled@bookspace.vn` | `Disabled@123` | READER | DISABLED |
| `minhkhoi.google@gmail.com` | — (Google) | READER | APPROVED |
| `google.pending@gmail.com` | — (Google) | READER | PENDING |
| `google.rejected@gmail.com` | — (Google) | READER | REJECTED |

---

## 1. Đối chiếu tiêu chí đánh giá Final Project

| # | Tiêu chí | Cách đáp ứng trong dự án |
|---|----------|--------------------------|
| 1 | Giao diện đẹp, chức năng hợp lý, **dùng Bootstrap** | Bootstrap 5 (CSS + JS bundle) được khai báo trong `angular.json`; hệ thống thiết kế Minimalist tùy biến đè lên nền Bootstrap, dùng tiện ích Bootstrap (`visually-hidden`, `d-flex`, `align-items-center`, `flex-grow-1`…). Chức năng chia theo nghiệp vụ thư viện: Tổng quan, Sách, Độc giả, Mượn trả, Tài khoản. |
| 2 | Danh sách + lọc theo thuộc tính; **trạng thái hiển thị bằng màu/icon/viền, không bằng chữ** | Mỗi trang có bảng danh sách, tìm kiếm và bộ lọc (thể loại, trạng thái kho, trạng thái thẻ, trạng thái phiếu). Trạng thái dùng `.state-chip`: sách còn hàng (xanh) / hết hàng (đỏ); thẻ hoạt động (xanh, dấu kiểm) / tạm khóa (đỏ, ổ khóa); phiếu đang mượn (xanh, cuốn sách) / quá hạn (hổ phách, đồng hồ) / đã trả (trung tính, dấu kiểm); tài khoản chờ duyệt / đã duyệt / từ chối / khóa. Có **chú giải màu**, kèm `aria-label`/`title` cho trợ năng. |
| 3 | Thêm/sửa/xóa có kiểm tra nhập liệu, tương tác **Firebase** | Form thêm/sửa sách kiểm tra bắt buộc, độ dài, ISBN (10/13 số), năm xuất bản, số lượng; chặn trùng ISBN. Firebase Web App được cấu hình thật cho project `librarysystem-5b00c`; dữ liệu thư viện đi qua NodeJS API (có thể bật Firestore bằng `useFirestore` nếu muốn). |
| 4 | Tạo tài khoản có kiểm tra dữ liệu, dùng **Firebase** | Trang Đăng ký kiểm tra họ tên, email, mật khẩu ≥ 6 ký tự, nhập lại mật khẩu; gửi lên `POST /api/auth/register`, mật khẩu băm bcrypt, tài khoản mới luôn ở trạng thái **PENDING** (chờ quản trị viên duyệt) và không được cấp phiên ngay. |
| 5 | Đăng nhập bằng tài khoản **Firebase** + **Google** | Email/mật khẩu: máy chủ so khớp bcrypt, sai email hoặc sai mật khẩu đều bị từ chối. Google: `signInWithPopup` → ID token gửi lên `POST /api/auth/google` → máy chủ xác minh bằng Firebase Admin SDK rồi kiểm tra phê duyệt; chỉ `APPROVED` mới vào được. |
| 6 | Tìm kiếm đa tiêu chí, có kết quả | Ô tìm kiếm trên thanh tiêu đề (điều hướng `/admin/books?q=…`) và tìm kiếm trong từng trang: sách theo tên/tác giả/NXB/ISBN + lọc thể loại + lọc trạng thái kho; độc giả theo tên/email/mã thẻ/điện thoại + lọc trạng thái; phiếu mượn theo độc giả/tên sách/mã phiếu + lọc trạng thái; có phân trang và thông báo “không tìm thấy”. |
| 7 | Các trang CRUD khác tương tác **NodeJS**, có kiểm tra dữ liệu | Máy chủ Express trong `server/`: CRUD Sách, Độc giả, Phiếu mượn; mọi API nghiệp vụ yêu cầu token hợp lệ + tài khoản APPROVED; API tài khoản chỉ ADMIN; validator ở cả client và server; trả lỗi 400/401/403/404/409/422 kèm mã lỗi và thông điệp tiếng Việt. |
| 8 | Nghiệp vụ thực tế | Mượn sách trừ tồn kho, trả sách cộng lại kho; tối đa 3 phiếu đang mượn/độc giả; thẻ tạm khóa không được mượn; không mượn trùng cùng một cuốn khi chưa trả; hạn trả sau hôm nay và ≤ 60 ngày; gia hạn +7 ngày tối đa 2 lần, không áp dụng cho phiếu quá hạn; không xóa sách/độc giả còn phiếu chưa trả; không giảm số lượng sách dưới số đang cho mượn. |
| 9 | Thay đổi bố cục, hiển thị trạng thái đăng nhập, đăng xuất | Sidebar + topbar hiển thị tên/email/avatar người dùng, menu tài khoản, nút Đăng xuất (thu hồi token ở máy chủ + xóa phiên cục bộ); route guard kiểm tra phiên với máy chủ trước khi vào trang được bảo vệ; không đủ vai trò bị chuyển về trang tài khoản kèm thông báo. |
| 10 | Thiết kế khác biệt, cải tiến rõ so với mẫu gốc | Thay toàn bộ giao diện cũ bằng bố cục Minimalist mới (xem mục 5), thêm trang Tổng quan động, Độc giả, Mượn trả, Quản lý tài khoản (duyệt/từ chối/khóa) và hồ sơ tài khoản. |
| 11 | Màu hài hòa, thuận tiện, thẩm mỹ | Bảng màu giấy ấm – mực đậm – xanh thông, font `Newsreader` (tiêu đề) + `Be Vietnam Pro` (nội dung), khoảng thống nhất, responsive tới 390px, có `:focus-visible` rõ ràng. |
| 12 | Yêu cầu khác | Responsive di động (sidebar dạng ngăn kéo), phân trang, biểu đồ cột 7 ngày, chú giải trạng thái, thông báo lỗi nghiệp vụ, favicon/SEO, README, script build GitHub Pages (`baseHref` + `404.html`). |

---

## 2. Công nghệ

- **Frontend:** Angular 22 (standalone components, signals, lazy/static build), TypeScript, Bootstrap 5.3, Firebase JS SDK 13 (chỉ dùng `firebase/auth` cho đăng nhập Google; `firebase/firestore` là tuỳ chọn tắt mặc định).
- **Backend:** Node.js + Express 5 + CORS + dotenv; `bcryptjs` (băm/so khớp mật khẩu), `firebase-admin` (xác minh Google ID token), token phiên HMAC-SHA256 có hạn dùng và thu hồi khi đăng xuất. Dữ liệu (sách, độc giả, phiếu mượn, tài khoản) lưu trong bộ nhớ với dữ liệu mẫu.
- **Không còn chế độ đăng nhập giả:** mọi đăng nhập đều đi qua NodeJS API. Khóa cũ `library_demo_user` trong `localStorage` bị bỏ qua và tự xóa.

### Nguồn dữ liệu (hiển thị bằng chip “Nguồn dữ liệu: …”)

1. **Firebase Firestore** — chỉ khi bật `environment.useFirestore = true` (mặc định `false` để dữ liệu đi qua NodeJS API và được máy chủ kiểm soát quyền).
2. **NodeJS API** — khi `environment.apiUrl` có giá trị và máy chủ đang chạy (Sách, Độc giả, Mượn trả); request gửi kèm `Authorization: Bearer <token>`.
3. **Bộ nhớ trình duyệt** — phương án dự phòng khi không kết nối được API (khóa `bookspace_books_v2`, `bookspace_readers_v1`, `bookspace_borrowings_v1`); không dùng để xác thực.

---

## 3. Chạy dự án

### Yêu cầu
Node.js ≥ 20 (khuyến nghị 22+), npm.

### Backend (NodeJS/Express) — chạy trước
```bash
cd projectCk/server
npm install
cp .env.example .env   # rồi điền AUTH_TOKEN_SECRET và đường dẫn service account Firebase
npm start              # http://localhost:3000  (hoặc npm run dev để tự nạp lại)
npm run test:auth      # chạy 24 kịch bản kiểm thử xác thực/phân quyền (tự khởi động server riêng)
```
Biến môi trường trong `server/.env` (tệp `.env` đã được gitignore, **không commit khóa bí mật**):

| Biến | Ý nghĩa |
|------|---------|
| `PORT` | Cổng API (mặc định 3000) |
| `CORS_ORIGINS` | Các origin được phép gọi API, ví dụ `http://localhost:4200,https://rlhpa9n.github.io` |
| `AUTH_TOKEN_SECRET` | Khóa ký token phiên; sinh bằng `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. Bỏ trống ⇒ server tự sinh khóa tạm (token mất hiệu lực khi restart) |
| `AUTH_TOKEN_TTL_SECONDS` | Thời hạn token (mặc định 28800 = 8 giờ) |
| `BCRYPT_ROUNDS` | Số vòng băm bcrypt (8–15, mặc định 10) |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Đường dẫn tệp JSON service account Firebase Admin. Local đang trỏ `D:/F7kAngularJs/firebase-keys/library-service-account.json`. Nếu bỏ hẳn biến này, server tự tìm `../firebase-keys/library-service-account.json` cạnh thư mục dự án |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | Cách thay thế: điền trực tiếp service account qua biến môi trường |
| `GOOGLE_APPLICATION_CREDENTIALS` | Cách thay thế: Application Default Credentials trỏ tới tệp service account |

### Frontend
```bash
cd projectCk
npm install
npm start          # http://localhost:4200
```
Khi chạy dev, `src/environments/environment.ts` trỏ `apiUrl` tới `http://localhost:3000/api` và đã điền sẵn Firebase Web config của project `librarysystem-5b00c`.

### Build
```bash
npm run build          # build production
npm run build:pages    # build cho GitHub Pages + tạo 404.html và .nojekyll
```

---

## 4. Xác thực, phân quyền & Firebase

### 4.1 Luồng đăng nhập
- **Email + mật khẩu:** Angular `POST /api/auth/login` → máy chủ tìm tài khoản, so khớp `bcrypt.compare`, kiểm tra trạng thái (`PENDING` → 403 `ACCOUNT_PENDING`, `REJECTED` → 403 `ACCOUNT_REJECTED`, `DISABLED` → 403 `ACCOUNT_DISABLED`) → chỉ `APPROVED` mới nhận `{ token, expiresAt, user }`. Email không tồn tại và sai mật khẩu trả cùng lỗi 401 `INVALID_CREDENTIALS` (“Email hoặc mật khẩu không đúng.”) kèm so sánh bcrypt giả để không lộ tài khoản qua thời gian phản hồi.
- **Google:** `signInWithPopup(GoogleAuthProvider)` → lấy ID token → `POST /api/auth/google` → máy chủ gọi `firebase-admin` `verifyIdToken` → tra cứu tài khoản theo email đã xác minh; email lạ được tạo ở trạng thái `PENDING` (không bao giờ tự duyệt) → chỉ `APPROVED` nhận token phiên. Giao diện không tự quyết định quyền truy cập.
- **Phiên:** token ký HMAC đặt trong `localStorage` (`bookspace_session_v1`) và gửi qua `Authorization: Bearer`. Mỗi lần vào route được bảo vệ, guard gọi `GET /api/auth/me`; 401 ⇒ xóa phiên, về trang đăng nhập kèm thông báo “Phiên đăng nhập đã hết hạn…”. Đăng xuất gọi `POST /api/auth/logout` để thu hồi token (`jti`) ở máy chủ. Không tin `role`/`status` do client gửi — middleware đọc lại người dùng thực từ kho dữ liệu mỗi request.
- **Đăng ký:** `POST /api/auth/register` (trùng email → 409) tạo tài khoản READER `PENDING`, không cấp token. Quản trị viên duyệt tại **Quản lý tài khoản** (`GET /api/accounts`, `PATCH /api/accounts/:id/status` — chỉ ADMIN, không tự đổi trạng thái chính mình).

### 4.2 Firebase project & cấu hình phía máy chủ
- Project Firebase: **`librarysystem-5b00c`** (Web App: `1:150842323402:web:0873f17ddfc2a052985f33`); Web config công khai đã điền trong `src/environments/environment.ts` và `environment.production.ts`, trùng với service account trong `D:\F7kAngularJs\firebase-keys\library-service-account.json`.
- Service account **không nằm trong mã nguồn/git**; `server/.env` (đã gitignore) trỏ tới tệp này qua `FIREBASE_SERVICE_ACCOUNT_PATH`. Khi deploy API lên máy chủ khác, hãy đặt biến môi trường tương ứng hoặc dùng `FIREBASE_*`/`GOOGLE_APPLICATION_CREDENTIALS`.
- **Cần bật thủ công một lần trong Firebase Console** (tài khoản service account hiện không có quyền bật API): [Firebase Console → project `librarysystem-5b00c`](https://console.firebase.google.com/project/librarysystem-5b00c/authentication) → **Authentication → Get started** → **Sign-in method → Google → Enable** → thêm `localhost` và `rlhpa9n.github.io` vào **Authorized domains**. Kiểm tra thực tế ngày 21/12/2026: Identity Toolkit của project trả `CONFIGURATION_NOT_FOUND` (Authentication chưa được thiết lập), nên đăng nhập Google hiện báo lỗi cấu hình ở giao diện và không tạo phiên.
- Khi chưa cấu hình Firebase Admin, `POST /api/auth/google` trả 503 `FIREBASE_NOT_CONFIGURED`; token Google giả/sai trả 401 `INVALID_TOKEN`.

> Lưu ý: Firebase Web config (apiKey, authDomain, appId…) là thông tin công khai của client. Tuyệt đối không đưa `private_key` của service account vào mã nguồn, `.env.example`, README hay log.

---

## 5. Thiết kế Minimalist

- **Nền & bề mặt:** `#f6f5f1` (giấy ấm), thẻ `#ffffff`, viền `#e4e1d8`.
- **Mực & chữ:** `#191b18`, phụ `#6b6a61`; font `Newsreader` cho tiêu đề lớn (có chất biên tập), `Be Vietnam Pro` cho nội dung.
- **Nhấn:** xanh thông `#2c5a4c` (đậm `#21463b`, nhạt `#e8f0ec`); cảnh báo `#8a5a12`; nguy hiểm `#9c3b2d`.
- **Bố cục:** sidebar 240px cố định (thu thành ngăn kéo dưới 860px), topbar 68px có tìm kiếm nhanh + menu người dùng, nội dung dạng “sổ cái” (ledger) kẻ hàng mảnh, nút hành động dạng icon.
- **Thành phần dùng chung:** `.ledger` (dải thống kê), `.panel` (khung danh sách), `.filters` + `.search-box`, `.state-chip` (icon/màu, không chữ), `.legend`, `.dialog`, `.pager`, `.notice`, `.source-chip`.

---

## 6. Nghiệp vụ chính

- **Sách:** thêm/sửa/xóa, ISBN duy nhất (10–13 chữ số), số lượng ≥ 1, không giảm dưới số đang cho mượn, không xóa khi còn phiếu chưa trả.
- **Độc giả:** mã thẻ tự sinh (`DG-0001`…), email duy nhất, SĐT 10 số, trạng thái `ACTIVE`/`LOCKED`, không xóa khi còn phiếu chưa trả.
- **Mượn trả:** tạo phiếu (chọn độc giả đang hoạt động, sách còn trong kho, hạn trả trong khoảng 1–60 ngày), trả sách, gia hạn (+7 ngày, tối đa 2 lần, chỉ khi chưa quá hạn), xóa phiếu (nếu chưa trả thì hoàn lại kho).
- **Tài khoản:** đăng ký mới chờ duyệt; quản trị viên duyệt / từ chối / khóa / mở lại; độc giả chỉ xem được trang tài khoản của mình.
- **Tổng quan:** thống kê trực tiếp từ dữ liệu (đầu sách, bản trong kho, độc giả, đang mượn, quá hạn), biểu đồ 7 ngày gần nhất và 5 giao dịch mới nhất.

---

## 7. API NodeJS (`/api`)

Phản hồi chuẩn: `{ success, message, data? }`; lỗi có thêm `code` (ví dụ `INVALID_CREDENTIALS`, `ACCOUNT_PENDING`, `TOKEN_EXPIRED`, `TOKEN_REVOKED`, `INVALID_TOKEN`, `AUTH_REQUIRED`, `FORBIDDEN`, `EMAIL_IN_USE`).

| Phương thức | Đường dẫn | Quyền | Mô tả |
|-------------|-----------|-------|-------|
| GET | `/api/test` | Công khai | Kiểm tra kết nối |
| POST | `/api/auth/login` | Công khai | Đăng nhập email + mật khẩu |
| POST | `/api/auth/register` | Công khai | Đăng ký tài khoản (PENDING, không cấp token) |
| POST | `/api/auth/google` | Công khai | Đăng nhập Google bằng ID token đã xác minh |
| GET | `/api/auth/me` | Đã đăng nhập + APPROVED | Kiểm tra phiên, lấy hồ sơ mới nhất |
| POST | `/api/auth/logout` | Đã đăng nhập | Thu hồi token phiên hiện tại |
| GET | `/api/accounts` | ADMIN + APPROVED | Danh sách tài khoản |
| PATCH | `/api/accounts/:id/status` | ADMIN + APPROVED | Duyệt / từ chối / khóa tài khoản |
| GET | `/api/books` · `/api/books/:id` | Đã đăng nhập + APPROVED | Danh sách / chi tiết sách |
| POST · PUT · DELETE | `/api/books` · `/api/books/:id` | Đã đăng nhập + APPROVED | Thêm / sửa / xóa sách |
| GET | `/api/readers` · `/api/readers/:id` | Đã đăng nhập + APPROVED | Danh sách / chi tiết độc giả |
| POST · PUT · DELETE | `/api/readers` · `/api/readers/:id` | Đã đăng nhập + APPROVED | Thêm / sửa / xóa độc giả |
| GET | `/api/borrowings` · `/api/borrowings/:id` | Đã đăng nhập + APPROVED | Danh sách / chi tiết phiếu mượn |
| POST · DELETE | `/api/borrowings` · `/api/borrowings/:id` | Đã đăng nhập + APPROVED | Tạo / xóa phiếu mượn |
| POST | `/api/borrowings/:id/return` | Đã đăng nhập + APPROVED | Ghi nhận trả sách |
| POST | `/api/borrowings/:id/renew` | Đã đăng nhập + APPROVED | Gia hạn phiếu mượn |

Các API nghiệp vụ cần header `Authorization: Bearer <token>`; thiếu/sai/hết hạn/bị thu hồi → 401 (`AUTH_REQUIRED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, `TOKEN_REVOKED`); tài khoản không ở trạng thái `APPROVED` → 403 (`ACCOUNT_PENDING`/`ACCOUNT_REJECTED`/`ACCOUNT_DISABLED`); không đủ vai trò → 403 `FORBIDDEN`.

---

## 8. Cấu trúc thư mục

```
projectCk/
├─ angular.json               # cấu hình build dev / production / github-pages
├─ scripts/postbuild-pages.mjs# tạo 404.html + .nojekyll
├─ public/                    # favicon, hình ảnh bìa sách
├─ server/                    # NodeJS/Express API
│  ├─ server.js
│  ├─ scripts/test-auth.js    # kiểm thử xác thực/phân quyền (npm run test:auth)
│  └─ src/{config,data,middlewares,modules,routes,utils}/
└─ src/
   ├─ environments/           # cấu hình apiUrl + firebase (project librarysystem-5b00c)
   ├─ styles.css              # design system Minimalist dùng chung
   └─ app/
      ├─ core/                # auth, guards, api.service, firebase.client
      ├─ layouts/             # admin-layout, auth-layout, header, sidebar
      ├─ features/            # dashboard, books, readers, borrowings, accounts, auth
      └─ shared/              # models, utils, pipes, components dùng chung
```

---

## 9. Triển khai GitHub Pages

```bash
npm run build:pages
```
Lệnh trên build với `baseHref: /angular-project.github.io/`, thay `environment.production.ts` và tạo `404.html` (để các đường dẫn sâu như `/admin/books` hoạt động khi tải lại) cùng `.nojekyll`. Sau đó đưa nội dung `dist/projectCk/browser/` lên nhánh `gh-pages`.

GitHub Pages chỉ phục vụ tệp tĩnh nên **không thể tự xác thực** trên bản preview: `environment.production.ts` đang để `apiUrl: ''`, vì vậy trang đăng nhập hiển thị thông báo “Máy chủ API chưa được cấu hình…” và không cho vào hệ thống (không còn đăng nhập giả). Muốn bản deploy đăng nhập được:
1. Triển khai thư mục `server/` lên một host HTTPS công khai (Render, Railway, VPS…) kèm các biến môi trường ở mục 3 (và service account Firebase Admin).
2. Thêm origin `https://rlhpa9n.github.io` vào `CORS_ORIGINS` của server.
3. Điền `apiUrl: 'https://<api-host>/api'` trong `src/environments/environment.production.ts` rồi build & deploy lại.
4. Thêm `rlhpa9n.github.io` vào Authorized domains trong Firebase Console (mục 4.2).

---

## 10. Ghi chú

- `Bootstrap` được giữ trong `angular.json` (`node_modules/bootstrap/dist/css/bootstrap.min.css` và `bootstrap.bundle.min.js`); giao diện tùy biến nằm trong `src/styles.css`.
- `AccountListComponent` (`/admin/accounts`) là trang quản trị tài khoản dành cho ADMIN; hồ sơ cá nhân của mọi người dùng nằm ở `/admin/accounts/profile`.
- Ứng dụng build ở chế độ **static SPA** (`outputMode: "static"`), không dùng SSR.
