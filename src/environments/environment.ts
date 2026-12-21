// Cấu hình môi trường chạy dev (ng serve).
// - apiUrl: NodeJS/Express server (chạy `npm run dev` trong thư mục server). Đây là nơi xử lý xác thực
//   (đăng nhập, phân quyền, phê duyệt tài khoản). Bắt buộc phải có để đăng nhập.
// - firebase: Web app config công khai của Firebase project "librarysystem-5b00c"
//   (lấy từ Firebase project gắn với service account trong D:\F7kAngularJs\firebase-keys).
//   Dùng để đăng nhập Google ở giao diện; máy chủ xác minh ID token bằng Firebase Admin SDK.
//   Lưu ý: cần bật Authentication > Google trong Firebase Console và thêm localhost, địa chỉ deploy
//   vào Authorized domains thì luồng Google mới chạy được (xem README).
// - useFirestore: để false — dữ liệu thư viện đi qua NodeJS API để máy chủ kiểm soát quyền truy cập.
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  useFirestore: false,
  firebase: {
    apiKey: 'AIzaSyABkkBd3rYcct95NjkvSRuRzLU74qso7ls',
    authDomain: 'librarysystem-5b00c.firebaseapp.com',
    projectId: 'librarysystem-5b00c',
    storageBucket: 'librarysystem-5b00c.firebasestorage.app',
    messagingSenderId: '150842323402',
    appId: '1:150842323402:web:0873f17ddfc2a052985f33',
    measurementId: 'G-MBJY0SDF5J'
  }
};
