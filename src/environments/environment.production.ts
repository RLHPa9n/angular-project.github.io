// Cấu hình môi trường production (dùng cho build GitHub Pages).
// GitHub Pages chỉ phục vụ tệp tĩnh nên apiUrl để trống; ứng dụng chạy với
// dữ liệu lưu cục bộ trong trình duyệt, hoặc Firebase nếu được cấu hình bên dưới.
export const environment = {
  production: true,
  apiUrl: '',
  firebase: {
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
  }
};
