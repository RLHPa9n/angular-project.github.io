// Cấu hình môi trường chạy dev (ng serve).
// - apiUrl: NodeJS/Express server (chạy `npm run dev` trong thư mục server). Để trống để tắt.
// - firebase: dán Web app config của Firebase để bật Auth + Firestore thật.
//   Khi để trống, ứng dụng tự chạy ở chế độ demo (dữ liệu lưu trong trình duyệt).
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  }
};
