# BookSpace — Hệ thống quản lý thư viện (Angular + Bootstrap + NodeJS + Firebase)

Dự án cuối kỳ môn **Web Front-end**: giao diện **Minimalist**, quản lý sách – độc giả – phiếu mượn trả, kết nối **Firebase** (Auth + Firestore, tùy chọn) và **NodeJS/Express API**, có đầy đủ kiểm tra dữ liệu đầu vào và nghiệp vụ thực tế.

- **Bản xem trực tuyến (GitHub Pages):** https://rlhpa9n.github.io/angular-project.github.io/
- **Tài khoản demo:** `admin@bookspace.vn` / `123456` (hoặc bấm **Đăng nhập với Google**; khi chưa cấu hình Firebase, ứng dụng chạy ở chế độ demo và chấp nhận mọi tài khoản hợp lệ theo kiểm tra của biểu mẫu).

---

## 1. Đối chiếu tiêu chí đánh giá Final Project

| # | Tiêu chí | Cách đáp ứng trong dự án |
|---|----------|--------------------------|
| 1 | Giao diện đẹp, chức năng hợp lý, **dùng Bootstrap** | Bootstrap 5 (CSS + JS bundle) được khai báo trong `angular.json`; hệ thống thiết kế Minimalist tùy biến đè lên nền Bootstrap, dùng tiện ích Bootstrap (`visually-hidden`, `d-flex`, `align-items-center`, `flex-grow-1`…). Chức năng chia theo nghiệp vụ thư viện: Tổng quan, Sách, Độc giả, Mượn trả, Tài khoản. |
| 2 | Danh sách + lọc theo thuộc tính; **trạng thái hiển thị bằng màu/icon/viền, không bằng chữ** | Mỗi trang có bảng danh sách, tìm kiếm và bộ lọc (thể loại, trạng thái kho, trạng thái thẻ, trạng thái phiếu). Trạng thái dùng `.state-chip`: sách còn hàng (xanh) / hết hàng (đỏ); thẻ hoạt động (xanh, dấu kiểm) / tạm khóa (đỏ, ổ khóa); phiếu đang mượn (xanh, cuốn sách) / quá hạn (hổ phách, đồng hồ) / đã trả (trung tính, dấu kiểm). Có **chú giải màu** ở trang Mượn trả, kèm `aria-label`/`title` cho trợ năng. |
| 3 | Thêm/sửa/xóa có kiểm tra nhập liệu, tương tác **Firebase** | Form thêm/sửa sách kiểm tra bắt buộc, độ dài, ISBN (10/13 số), năm xuất bản, số lượng; chặn trùng ISBN; `BookService` ưu tiên **Firestore** khi cấu hình, nếu không sẽ gọi NodeJS API hoặc lưu trình duyệt. |
| 4 | Tạo tài khoản có kiểm tra dữ liệu, dùng **Firebase** | Trang Đăng ký kiểm tra họ tên, email, mật khẩu ≥ 6 ký tự, nhập lại mật khẩu; gọi `createUserWithEmailAndPassword` + `updateProfile` khi Firebase được cấu hình. |
| 5 | Đăng nhập bằng tài khoản **Firebase** + **Google** | `signInWithEmailAndPassword` và `signInWithPopup(GoogleAuthProvider)` trong `AuthService`; khi chưa có khóa Firebase sẽ mô phỏng để chạy thử. |
| 6 | Tìm kiếm đa tiêu chí, có kết quả | Ô tìm kiếm trên thanh tiêu đề (điều hướng `/admin/books?q=…`) và tìm kiếm trong từng trang: sách theo tên/tác giả/NXB/ISBN + lọc thể loại + lọc trạng thái kho; độc giả theo tên/email/mã thẻ/điện thoại + lọc trạng thái; phiếu mượn theo độc giả/tên sách/mã phiếu + lọc trạng thái; có phân trang và thông báo “không tìm thấy”. |
| 7 | Các trang CRUD khác tương tác **NodeJS**, có kiểm tra dữ liệu | Máy chủ Express trong `server/`: CRUD Sách, Độc giả, Phiếu mượn; validator ở cả client và server; trả lỗi 400/404/409/422 kèm thông điệp tiếng Việt. |
| 8 | Nghiệp vụ thực tế | Mượn sách trừ tồn kho, trả sách cộng lại kho; tối đa 3 phiếu đang mượn/độc giả; thẻ tạm khóa không được mượn; không mượn trùng cùng một cuốn khi chưa trả; hạn trả sau hôm nay và ≤ 60 ngày; gia hạn +7 ngày tối đa 2 lần, không áp dụng cho phiếu quá hạn; không xóa sách/độc giả còn phiếu chưa trả; không giảm số lượng sách dưới số đang cho mượn. |
| 9 | Thay đổi bố cục, hiển thị trạng thái đăng nhập, đăng xuất | Sidebar + topbar hiển thị tên/email/avatar người dùng, menu tài khoản, nút Đăng xuất đưa về trang đăng nhập; có route guard chặn truy cập khi chưa đăng nhập. |
| 10 | Thiết kế khác biệt, cải tiến rõ so với mẫu gốc | Thay toàn bộ giao diện cũ bằng bố cục Minimalist mới (xem mục 5), thêm trang Tổng quan động, Độc giả, Mượn trả và hồ sơ tài khoản. |
| 11 | Màu hài hòa, thuận tiện, thẩm mỹ | Bảng màu giấy ấm – mực đậm – xanh thông, font `Newsreader` (tiêu đề) + `Be Vietnam Pro` (nội dung), khoảng thống nhất, responsive tới 390px, có `:focus-visible` rõ ràng. |
| 12 | Yêu cầu khác | Responsive di động (sidebar dạng ngăn kéo), phân trang, biểu đồ cột 7 ngày, chú giải trạng thái, thông báo lỗi nghiệp vụ, favicon/SEO, README, script build GitHub Pages (`baseHref` + `404.html`). |

---

## 2. Công nghệ

- **Frontend:** Angular 22 (standalone components, signals, lazy/static build), TypeScript, Bootstrap 5.3, Firebase JS SDK 13 (Auth + Firestore, nạp động bằng `import()`).
- **Backend:** Node.js + Express 5 + CORS + dotenv (`server/`), lưu dữ liệu trong bộ nhớ với dữ liệu mẫu giống hệt phía Angular.
- **Không bắt buộc cơ sở dữ liệu ngoài:** khi chưa điền khóa Firebase / chưa bật máy chủ Node, ứng dụng tự chuyển sang chế độ demo lưu bằng `localStorage`.

### Nguồn dữ liệu (hiển thị bằng chip “Nguồn dữ liệu: …”)

1. **Firebase Firestore** — nếu `environment.firebase` được cấu hình (Sách; Auth cho đăng nhập/đăng ký).
2. **NodeJS API** — nếu `environment.apiUrl` có giá trị và máy chủ đang chạy (Sách, Độc giả, Mượn trả).
3. **Bộ nhớ trình duyệt (demo)** — phương án dự phòng, tự nạp dữ liệu mẫu vào `localStorage` (khóa `bookspace_books_v2`, `bookspace_readers_v1`, `bookspace_borrowings_v1`).

---

## 3. Chạy dự án

### Yêu cầu
Node.js ≥ 20 (khuyến nghị 22+), npm.

### Frontend
```bash
cd projectCk
npm install
npm start          # http://localhost:4200
```
Khi chạy dev, `src/environments/environment.ts` trỏ `apiUrl` tới `http://localhost:3000/api`.

### Backend (NodeJS/Express)
```bash
cd projectCk/server
npm install
npm start          # http://localhost:3000  (hoặc npm run dev để tự nạp lại)
```
Biến môi trường (tùy chọn): sao chép `.env.example` thành `.env` để đổi `PORT` hoặc `CORS_ORIGINS`.

### Build
```bash
npm run build          # build production (apiUrl rỗng, dùng bản trình duyệt nếu không có Firebase)
npm run build:pages    # build cho GitHub Pages + tạo 404.html và .nojekyll
```

---

## 4. Cấu hình Firebase (tùy chọn nhưng nên bật khi báo cáo)

1. Tạo project trên [Firebase Console](https://console.firebase.google.com) → thêm Web App → sao chép cấu hình.
2. Điền vào `src/environments/environment.ts` và `src/environments/environment.production.ts`:
   ```ts
   firebase: {
     apiKey: '…',
     authDomain: '…',
     projectId: '…',
     storageBucket: '…',
     messagingSenderId: '…',
     appId: '…'
   }
   ```
3. Bật **Authentication → Sign-in method**: Email/Password và Google.
4. Bật **Firestore Database** và tạo collection `books` (các trường: `title`, `author`, `category`, `isbn`, `publisher`, `publishYear`, `quantity`, `available`, `description`, `cover`, `createdAt`, `updatedAt`). Nếu collection trống, ứng dụng tự thêm dữ liệu mẫu trong lần chạy đầu.
5. Khi đã điền `firebase`, ứng dụng tự dùng Firebase thật; để trống thì chạy chế độ demo như bản GitHub Pages.

> Lưu ý: khóa Firebase Web App là khóa công khai của client; hãy đặt Firestore Security Rules phù hợp trước khi dùng thật.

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
- **Tổng quan:** thống kê trực tiếp từ dữ liệu (đầu sách, bản trong kho, độc giả, đang mượn, quá hạn), biểu đồ 7 ngày gần nhất và 5 giao dịch mới nhất.

---

## 7. API NodeJS (`/api`)

| Phương thức | Đường dẫn | Mô tả |
|-------------|-----------|-------|
| GET | `/api/test` | Kiểm tra kết nối |
| GET | `/api/books` · `/api/books/:id` | Danh sách / chi tiết sách |
| POST · PUT · DELETE | `/api/books` · `/api/books/:id` | Thêm / sửa / xóa sách |
| GET | `/api/readers` · `/api/readers/:id` | Danh sách / chi tiết độc giả |
| POST · PUT · DELETE | `/api/readers` · `/api/readers/:id` | Thêm / sửa / xóa độc giả |
| GET | `/api/borrowings` · `/api/borrowings/:id` | Danh sách / chi tiết phiếu mượn |
| POST · DELETE | `/api/borrowings` · `/api/borrowings/:id` | Tạo / xóa phiếu mượn |
| POST | `/api/borrowings/:id/return` | Ghi nhận trả sách |
| POST | `/api/borrowings/:id/renew` | Gia hạn phiếu mượn |

Phản hồi chuẩn: `{ success, message, data? }`. Lỗi dùng `AppError` với mã HTTP 400/404/409/422 và thông điệp tiếng Việt.

---

## 8. Cấu trúc thư mục

```
projectCk/
├─ angular.json               # cấu hình build dev / production / github-pages
├─ scripts/postbuild-pages.mjs# tạo 404.html + .nojekyll
├─ public/                    # favicon, hình ảnh bìa sách
├─ server/                    # NodeJS/Express API
│  ├─ server.js
│  └─ src/{config,data,middlewares,modules,routes,utils}/
└─ src/
   ├─ environments/           # cấu hình apiUrl + firebase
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
Lệnh trên build với `baseHref: /angular-project.github.io/`, thay `environment` production và tạo `404.html` (để các đường dẫn sâu như `/admin/books` hoạt động khi tải lại) cùng `.nojekyll`. Sau đó đưa nội dung `dist/projectCk/browser/` lên nhánh `gh-pages` và bật Pages cho nhánh đó. Bản trực tuyến chạy ở chế độ **Bộ nhớ trình duyệt (demo)** vì GitHub Pages chỉ phục vụ tệp tĩnh; khi chạy kèm NodeJS API hoặc điền khóa Firebase, ứng dụng tự chuyển sang nguồn dữ liệu thật.

---

## 10. Ghi chú

- `Bootstrap` được giữ trong `angular.json` (`node_modules/bootstrap/dist/css/bootstrap.min.css` và `bootstrap.bundle.min.js`); giao diện tùy biến nằm trong `src/styles.css`.
- Các thành phần cũ (`book-form`, `book-detail`, `account-list`…) không còn dùng trong luồng định tuyến hiện tại; luồng chính nằm ở `book-list`, `reader-list`, `borrowing-list`, `dashboard`, `account-profile`.
- Ứng dụng build ở chế độ **static SPA** (`outputMode: "static"`), không dùng SSR.
