/* eslint-disable no-console */
/**
 * Kiểm thử tự động luồng xác thực của NodeJS API.
 * Chạy: npm run test:auth  (trong thư mục server/)
 *
 * Script tự khởi động server trên cổng riêng (không cần server đang chạy sẵn) và kiểm tra:
 *  - đăng nhập sai email / sai mật khẩu / đúng thông tin
 *  - trạng thái tài khoản PENDING / REJECTED / DISABLED
 *  - phân quyền ADMIN / READER, token hết hạn, đăng xuất thu hồi token
 *  - cổng phê duyệt của đăng nhập Google (phần xác minh danh tính Google được thay bằng stub
 *    trong tiến trình test; việc xác minh Firebase thật cần service account — xem README)
 */

const { spawn } = require('child_process');
const path = require('path');

const SERVER_DIR = path.join(__dirname, '..');
const SECRET = 'test-secret-0123456789abcdef0123456789abcdef';
const results = [];

function record(id, name, expected, actual, pass) {
  results.push({ id, name, expected, actual, pass: !!pass });
}

function startServer(port, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['server.js'], {
      cwd: SERVER_DIR,
      env: {
        ...process.env,
        PORT: String(port),
        AUTH_TOKEN_SECRET: SECRET,
        AUTH_TOKEN_TTL_SECONDS: '3600',
        FIREBASE_PROJECT_ID: '',
        FIREBASE_CLIENT_EMAIL: '',
        FIREBASE_PRIVATE_KEY: '',
        FIREBASE_SERVICE_ACCOUNT_PATH: '',
        GOOGLE_APPLICATION_CREDENTIALS: '',
        ...extraEnv
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Server không khởi động kịp. Output: ${output}`));
    }, 15000);

    const onData = (chunk) => {
      output += chunk.toString();
      if (output.includes('Server running at')) {
        clearTimeout(timer);
        resolve(child);
      }
    };

    child.stdout.on('data', onData);
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server thoát sớm (mã ${code}). Output: ${output}`));
    });
  });
}

function stopServer(child) {
  return new Promise((resolve) => {
    if (!child || child.exitCode !== null) return resolve();
    child.removeAllListeners('exit');
    child.once('exit', () => resolve());
    child.kill();
    return undefined;
  });
}

function createClient(baseUrl) {
  return async function api(method, urlPath, options = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    const response = await fetch(baseUrl + urlPath, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    return { status: response.status, payload };
  };
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function run() {
  const mainPort = 3199;
  const shortPort = 3198;
  const main = await startServer(mainPort);
  const shortLived = await startServer(shortPort, { AUTH_TOKEN_TTL_SECONDS: '1' });
  const api = createClient(`http://localhost:${mainPort}/api`);

  try {
    // 1) Email chưa đăng ký + mật khẩu bất kỳ => từ chối
    let res = await api('POST', '/auth/login', { body: { email: 'khong-ton-tai@bookspace.vn', password: 'BatKy@123' } });
    record(1, 'Email chưa đăng ký + mật khẩu bất kỳ', '401 INVALID_CREDENTIALS', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'INVALID_CREDENTIALS');

    // 2) Email đã đăng ký + sai mật khẩu => từ chối
    res = await api('POST', '/auth/login', { body: { email: 'admin@bookspace.vn', password: 'SaiMatKhau@123' } });
    record(2, 'Email đã đăng ký + sai mật khẩu', '401 INVALID_CREDENTIALS', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'INVALID_CREDENTIALS');

    // 3) Email đã đăng ký + đúng mật khẩu => cấp phiên, không lộ mật khẩu
    res = await api('POST', '/auth/login', { body: { email: 'admin@bookspace.vn', password: 'Admin@123' } });
    const adminToken = res.payload && res.payload.data && res.payload.data.token;
    const adminUser = res.payload && res.payload.data && res.payload.data.user;
    const okLogin = res.status === 200 && !!adminToken && adminUser.role === 'ADMIN' && adminUser.status === 'APPROVED' && !('passwordHash' in adminUser);
    record(3, 'Email đã đăng ký + đúng mật khẩu', '200 + token, role ADMIN, không có passwordHash', `${res.status}, role ${adminUser && adminUser.role}, passwordHash ${adminUser && 'passwordHash' in adminUser}`, okLogin);

    // 4) Đăng nhập Google: không có Firebase Admin => từ chối (không mô phỏng đăng nhập)
    res = await api('POST', '/auth/google', { body: { idToken: 'fake-token' } });
    record(4, 'Google: máy chủ chưa cấu hình Firebase Admin', '503 FIREBASE_NOT_CONFIGURED', `${res.status} ${res.payload && res.payload.code}`, res.status === 503 && res.payload.code === 'FIREBASE_NOT_CONFIGURED');

    // 4b) Cổng phê duyệt Google (stub xác minh danh tính Google để kiểm tra logic trạng thái)
    const firebaseAdmin = require('../src/config/firebase-admin');
    const authService = require('../src/modules/auth/auth.service');
    const originalVerify = firebaseAdmin.verifyFirebaseIdToken;
    firebaseAdmin.verifyFirebaseIdToken = async () => ({ uid: 'stub', email: 'google.pending@gmail.com', name: 'Google Pending' });
    let stubError = null;
    try {
      await authService.loginWithGoogle({ idToken: 'stub' });
    } catch (error) {
      stubError = error;
    }
    record(5, 'Google: tài khoản PENDING bị chặn', '403 ACCOUNT_PENDING', stubError ? `${stubError.status} ${stubError.code}` : 'không lỗi', !!stubError && stubError.status === 403 && stubError.code === 'ACCOUNT_PENDING');

    firebaseAdmin.verifyFirebaseIdToken = async () => ({ uid: 'stub', email: 'google.rejected@gmail.com', name: 'Google Rejected' });
    stubError = null;
    try {
      await authService.loginWithGoogle({ idToken: 'stub' });
    } catch (error) {
      stubError = error;
    }
    record(6, 'Google: tài khoản REJECTED bị chặn', '403 ACCOUNT_REJECTED', stubError ? `${stubError.status} ${stubError.code}` : 'không lỗi', !!stubError && stubError.status === 403 && stubError.code === 'ACCOUNT_REJECTED');

    firebaseAdmin.verifyFirebaseIdToken = async () => ({ uid: 'stub', email: 'minhkhoi.google@gmail.com', name: 'Minh Khôi' });
    stubError = null;
    let googleApproved = null;
    try {
      googleApproved = await authService.loginWithGoogle({ idToken: 'stub' });
    } catch (error) {
      stubError = error;
    }
    record(7, 'Google: tài khoản APPROVED được cấp phiên', 'có token, không có passwordHash', stubError ? `${stubError.status} ${stubError.code}` : (googleApproved && googleApproved.user.status), !stubError && !!googleApproved && !!googleApproved.token && !('passwordHash' in googleApproved.user));

    // 7b) Email Google lạ => tự tạo PENDING, không bao giờ tự duyệt
    firebaseAdmin.verifyFirebaseIdToken = async () => ({ uid: 'stub', email: 'nguoimoi.google@gmail.com', name: 'Người Mới' });
    stubError = null;
    try {
      await authService.loginWithGoogle({ idToken: 'stub' });
    } catch (error) {
      stubError = error;
    }
    const createdGoogle = authService.findByEmail('nguoimoi.google@gmail.com');
    record(7.1, 'Google: email lạ được tạo ở trạng thái PENDING', '403 ACCOUNT_PENDING + lưu PENDING', stubError ? `${stubError.status} ${stubError.code}, lưu ${createdGoogle && createdGoogle.status}` : 'không lỗi', !!stubError && stubError.code === 'ACCOUNT_PENDING' && !!createdGoogle && createdGoogle.status === 'PENDING');
    firebaseAdmin.verifyFirebaseIdToken = originalVerify;

    // 8) Truy cập API nghiệp vụ khi chưa đăng nhập
    res = await api('GET', '/books');
    const noAuthBooks = res.status === 401 && res.payload.code === 'AUTH_REQUIRED';
    res = await api('GET', '/accounts');
    record(8, 'Chưa đăng nhập gọi /books và /accounts', '401 AUTH_REQUIRED', `${res.status} ${res.payload && res.payload.code}`, noAuthBooks && res.status === 401 && res.payload.code === 'AUTH_REQUIRED');

    // 9) Token giả mạo / bị sửa
    res = await api('GET', '/auth/me', { token: `${adminToken}x` });
    record(9, 'Token bị sửa chữ ký', '401 INVALID_TOKEN', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'INVALID_TOKEN');

    // 10) READER đã duyệt gọi API quản trị => 403 FORBIDDEN
    res = await api('POST', '/auth/login', { body: { email: 'reader@bookspace.vn', password: 'Reader@123' } });
    const readerToken = res.payload && res.payload.data && res.payload.data.token;
    res = await api('GET', '/accounts', { token: readerToken });
    const readerAccounts = res.status === 403 && res.payload.code === 'FORBIDDEN';
    res = await api('PATCH', '/accounts/3/status', { token: readerToken, body: { status: 'APPROVED' } });
    record(10, 'READER đã duyệt gọi API quản trị tài khoản', '403 FORBIDDEN', `${res.status} ${res.payload && res.payload.code}`, readerAccounts && res.status === 403 && res.payload.code === 'FORBIDDEN');

    // 11) READER đã duyệt vẫn dùng được API nghiệp vụ
    res = await api('GET', '/books', { token: readerToken });
    record(11, 'READER đã duyệt đọc danh sách sách', '200 + 8 sách', `${res.status} + ${res.payload && res.payload.data && res.payload.data.length}`, res.status === 200 && res.payload.data.length === 8);

    // 12) Tài khoản PENDING / REJECTED / DISABLED (đúng mật khẩu) => 403 đúng mã
    const blocked = [
      ['pending@bookspace.vn', 'Pending@123', 'ACCOUNT_PENDING'],
      ['rejected@bookspace.vn', 'Rejected@123', 'ACCOUNT_REJECTED'],
      ['disabled@bookspace.vn', 'Disabled@123', 'ACCOUNT_DISABLED']
    ];
    for (let i = 0; i < blocked.length; i += 1) {
      const [email, password, expectedCode] = blocked[i];
      res = await api('POST', '/auth/login', { body: { email, password } });
      record(`12.${i + 1}`, `Đăng nhập ${expectedCode.replace('ACCOUNT_', '')}`, `403 ${expectedCode}`, `${res.status} ${res.payload && res.payload.code}`, res.status === 403 && res.payload.code === expectedCode && !(res.payload.data && res.payload.data.token));
    }

    // 13) Đăng ký mới => PENDING, chưa đăng nhập được; trùng email => 409; admin duyệt => đăng nhập được
    res = await api('POST', '/auth/register', { body: { name: 'Người Dùng Test', email: 'newuser@bookspace.vn', password: 'NewUser@123' } });
    const regOk = res.status === 201 && res.payload.data.requiresApproval === true && res.payload.data.user.status === 'PENDING' && !res.payload.data.token;
    record(13, 'Đăng ký mới => PENDING (không cấp token)', '201 PENDING', `${res.status} ${res.payload && res.payload.data && res.payload.data.user && res.payload.data.user.status}`, regOk);

    res = await api('POST', '/auth/login', { body: { email: 'newuser@bookspace.vn', password: 'NewUser@123' } });
    record(14, 'Tài khoản vừa đăng ký đăng nhập khi chưa duyệt', '403 ACCOUNT_PENDING', `${res.status} ${res.payload && res.payload.code}`, res.status === 403 && res.payload.code === 'ACCOUNT_PENDING');

    res = await api('POST', '/auth/register', { body: { name: 'Trùng Email', email: 'newuser@bookspace.vn', password: 'NewUser@123' } });
    record(15, 'Đăng ký trùng email', '409 EMAIL_IN_USE', `${res.status} ${res.payload && res.payload.code}`, res.status === 409 && res.payload.code === 'EMAIL_IN_USE');

    res = await api('GET', '/accounts', { token: adminToken });
    const newUser = res.payload && res.payload.data && res.payload.data.find((u) => u.email === 'newuser@bookspace.vn');
    res = await api('PATCH', `/accounts/${newUser && newUser.userId}/status`, { token: adminToken, body: { status: 'APPROVED' } });
    const approvedOk = res.status === 200 && res.payload.data.status === 'APPROVED';
    res = await api('POST', '/auth/login', { body: { email: 'newuser@bookspace.vn', password: 'NewUser@123' } });
    record(16, 'Admin duyệt tài khoản => đăng nhập được', '200 + token', `${res.status}`, approvedOk && res.status === 200 && !!res.payload.data.token);

    // 17) Admin không thể tự đổi trạng thái của chính mình
    res = await api('PATCH', '/accounts/1/status', { token: adminToken, body: { status: 'DISABLED' } });
    record(17, 'Admin tự khóa chính mình', '409 SELF_STATUS_CHANGE', `${res.status} ${res.payload && res.payload.code}`, res.status === 409 && res.payload.code === 'SELF_STATUS_CHANGE');

    // 18) Đăng xuất thu hồi token
    res = await api('POST', '/auth/logout', { token: readerToken, body: {} });
    const logoutOk = res.status === 200;
    res = await api('GET', '/auth/me', { token: readerToken });
    record(18, 'Đăng xuất rồi dùng lại token cũ', '401 TOKEN_REVOKED', `${res.status} ${res.payload && res.payload.code}`, logoutOk && res.status === 401 && res.payload.code === 'TOKEN_REVOKED');

    // 19) Token hết hạn
    const shortApi = createClient(`http://localhost:${shortPort}/api`);
    res = await shortApi('POST', '/auth/login', { body: { email: 'admin@bookspace.vn', password: 'Admin@123' } });
    const shortToken = res.payload && res.payload.data && res.payload.data.token;
    await sleep(1600);
    res = await shortApi('GET', '/auth/me', { token: shortToken });
    record(19, 'Token hết hạn (TTL 1 giây)', '401 TOKEN_EXPIRED', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'TOKEN_EXPIRED');

    // 20) Ghi dữ liệu nghiệp vụ vẫn hoạt động với admin (không bị hỏng chức năng cũ)
    res = await api('GET', '/readers', { token: adminToken });
    const readersOk = res.status === 200 && res.payload.data.length === 8;
    res = await api('GET', '/borrowings', { token: adminToken });
    record(20, 'API readers/borrowings với admin', '200 + readers 8, borrowings 13', `readers ${readersOk}, borrowings ${res.status} + ${res.payload && res.payload.data && res.payload.data.length}`, readersOk && res.status === 200 && res.payload.data.length === 13);

    // 21) Không được lộ mật khẩu trong danh sách tài khoản
    res = await api('GET', '/accounts', { token: adminToken });
    const anyHash = res.payload.data.some((u) => 'passwordHash' in u || 'password' in u);
    record(21, 'Danh sách tài khoản không chứa mật khẩu', 'không có passwordHash', anyHash ? 'CÓ LỘ' : 'sạch', res.status === 200 && !anyHash);
  } finally {
    await stopServer(main);
    await stopServer(shortLived);
  }

  const passed = results.filter((item) => item.pass).length;
  console.log('');
  console.log('| # | Kịch bản | Kỳ vọng | Thực tế | Kết quả |');
  console.log('|---|----------|---------|---------|---------|');
  for (const item of results) {
    console.log(`| ${item.id} | ${item.name} | ${item.expected} | ${String(item.actual).replace(/\|/g, '/')} | ${item.pass ? 'PASS' : 'FAIL'} |`);
  }
  console.log('');
  console.log(`Tổng: ${passed}/${results.length} kịch bản đạt.`);

  if (passed !== results.length) process.exitCode = 1;
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
