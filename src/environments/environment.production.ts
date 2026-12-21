// Cấu hình môi trường production (dùng cho build GitHub Pages).
// GitHub Pages chỉ phục vụ tệp tĩnh nên không có máy chủ xác thực đi kèm:
// - Để đăng nhập được trên bản deploy, điền apiUrl bằng địa chỉ HTTPS công khai của NodeJS API
//   (ví dụ https://bookspace-api.example.com/api) và thêm origin của trang vào CORS_ORIGINS ở server.
// - Nếu apiUrl để trống, trang vẫn hiển thị nhưng không thể đăng nhập (không có cơ chế đăng nhập giả).
// - firebase: cùng Web app config công khai của project "librarysystem-5b00c" với môi trường dev.
//   Khi deploy lên GitHub Pages cần thêm rlhpa9n.github.io vào Authorized domains của Firebase Auth.
// - useFirestore: để false — dữ liệu thư viện đi qua NodeJS API.
export const environment = {
  production: true,
  apiUrl: '',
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
