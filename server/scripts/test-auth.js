/* eslint-disable no-console */
/**
 * Kiểm thử tự động luồng xác thực của NodeJS API + Firebase Admin SDK.
 * Chạy: npm run test:auth  (trong thư mục server/)
 *
 * Yêu cầu:
 *  - Tệp service account Firebase thật ở ../../firebase-keys/library-service-account.json
 *  - Firebase Authentication đã bật (project librarysystem-5b00c) và mạng tới Google Identity Toolkit
 *
 * Script khởi động server trên cổng riêng, đăng nhập qua API, đổi Firebase custom token thành
 * Firebase ID Token thật qua Identity Toolkit (khóa Web API công khai), rồi gọi API bằng
 * Authorization: Bearer <ID Token> để kiểm tra toàn bộ luồng xác thực/phân quyền/phê duyệt/đăng xuất.
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const SERVER_DIR = path.join(__dirname, '..');
const SERVICE_ACCOUNT_PATH = path.resolve(SERVER_DIR, '../../firebase-keys/library-service-account.json');
const ENV_FILE = path.resolve(SERVER_DIR, '../src/environments/environment.ts');
const results = [];

function readWebApiKey() {
  const source = fs.readFileSync(ENV_FILE, 'utf8');
  const match = /apiKey:\s*'([^']+)'/.exec(source);
  if (!match) throw new Error('Không đọc được Firebase apiKey từ environment.ts');
  return match[1];
}

const WEB_API_KEY = readWebApiKey();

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
    if (options.headers) Object.assign(headers, options.headers);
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
    return { status: response.status, payload, headers: response.headers };
  };
}

async function exchangeCustomToken(customToken) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${encodeURIComponent(WEB_API_KEY)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: customToken, returnSecureToken: true })
    }
  );
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  return { status: response.status, payload };
}

async function loginAndExchange(api, email, password, extraBody = {}) {
  const login = await api('POST', '/auth/login', { body: { email, password, ...extraBody } });
  const customToken = login.payload && login.payload.data && login.payload.data.customToken;
  if (login.status !== 200 || !customToken) {
    return { login, exchange: null, idToken: null };
  }
  const exchange = await exchangeCustomToken(customToken);
  const idToken = exchange.payload && exchange.payload.idToken ? exchange.payload.idToken : null;
  return { login, exchange, idToken };
}

async function run() {
  if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
    throw new Error(`Không tìm thấy service account: ${SERVICE_ACCOUNT_PATH}`);
  }

  const mainPort = 3199;
  const unconfiguredPort = 3197;
  const main = await startServer(mainPort, { FIREBASE_SERVICE_ACCOUNT_PATH: SERVICE_ACCOUNT_PATH });
  const unconfigured = await startServer(unconfiguredPort);
  const api = createClient(`http://localhost:${mainPort}/api`);
  const unconfiguredApi = createClient(`http://localhost:${unconfiguredPort}/api`);

  try {
    // 1) Email chưa đăng ký + mật khẩu bất kỳ => từ chối
    let res = await api('POST', '/auth/login', { body: { email: 'khong-ton-tai@bookspace.vn', password: 'BatKy@123' } });
    record(1, 'Email chưa đăng ký + mật khẩu bất kỳ', '401 INVALID_CREDENTIALS', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'INVALID_CREDENTIALS' && !(res.payload.data && res.payload.data.customToken));

    // 2) Email đã đăng ký + sai mật khẩu => từ chối
    res = await api('POST', '/auth/login', { body: { email: 'admin@bookspace.vn', password: 'SaiMatKhau@123' } });
    record(2, 'Email đã đăng ký + sai mật khẩu', '401 INVALID_CREDENTIALS', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'INVALID_CREDENTIALS' && !(res.payload.data && res.payload.data.customToken));

    // 3) Email đã đăng ký + đúng mật khẩu => máy chủ cấp Firebase custom token (không lộ mật khẩu)
    res = await api('POST', '/auth/login', { body: { email: 'admin@bookspace.vn', password: 'Admin@123' } });
    const adminCustomToken = res.payload && res.payload.data && res.payload.data.customToken;
    const adminUser = res.payload && res.payload.data && res.payload.data.user;
    const okLogin = res.status === 200 && !!adminCustomToken && adminUser.role === 'ADMIN' && adminUser.status === 'APPROVED' && !('passwordHash' in adminUser) && !('token' in res.payload.data);
    record(3, 'Đăng nhập admin đúng mật khẩu => Firebase custom token', '200 + customToken, role ADMIN, không có passwordHash', `${res.status}, role ${adminUser && adminUser.role}, customToken ${!!adminCustomToken}`, okLogin);

    // 4) Đổi custom token thành Firebase ID Token thật rồi gọi API bằng Authorization header
    const adminExchange = await exchangeCustomToken(adminCustomToken);
    const adminIdToken = adminExchange.payload && adminExchange.payload.idToken;
    res = await api('GET', '/auth/me', { token: adminIdToken });
    const adminMe = res.payload && res.payload.data && res.payload.data.user;
    record(4, 'Firebase ID Token thật gọi /auth/me', '200 admin@bookspace.vn', `${adminExchange.status} -> ${res.status} ${adminMe && adminMe.email}`, adminExchange.status === 200 && !!adminIdToken && res.status === 200 && adminMe.email === 'admin@bookspace.vn');

    // 5) Token giả / bị sửa chữ ký => Admin SDK từ chối
    const tampered = adminIdToken ? `${adminIdToken.slice(0, -4)}AAAA` : 'fake-token';
    res = await api('GET', '/auth/me', { token: tampered });
    record(5, 'Firebase ID Token bị sửa chữ ký', '401 INVALID_TOKEN', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'INVALID_TOKEN');
    res = await api('GET', '/auth/me', { token: 'fake-token' });
    record(5.1, 'Token giả hoàn toàn', '401 INVALID_TOKEN', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'INVALID_TOKEN');

    // 6) Chưa đăng nhập gọi API nghiệp vụ
    res = await api('GET', '/books');
    const noAuthBooks = res.status === 401 && res.payload.code === 'AUTH_REQUIRED';
    res = await api('GET', '/accounts');
    record(6, 'Chưa đăng nhập gọi /books và /accounts', '401 AUTH_REQUIRED', `${res.status} ${res.payload && res.payload.code}`, noAuthBooks && res.status === 401 && res.payload.code === 'AUTH_REQUIRED');

    // 7) Google: thiếu token / token giả trong Authorization header => bị từ chối
    res = await api('POST', '/auth/google', { body: {} });
    const googleNoToken = res.status === 401 && res.payload.code === 'AUTH_REQUIRED';
    res = await api('POST', '/auth/google', { token: 'fake-token', body: {} });
    record(7, 'Google: thiếu/sai Firebase ID Token ở Authorization', '401 AUTH_REQUIRED / 401 INVALID_TOKEN', `${googleNoToken ? '401 AUTH_REQUIRED' : 'sai'} / ${res.status} ${res.payload && res.payload.code}`, googleNoToken && res.status === 401 && res.payload.code === 'INVALID_TOKEN');

    // 8) Server chưa cấu hình Firebase Admin => từ chối an toàn (503), không bỏ qua xác thực
    res = await unconfiguredApi('POST', '/auth/login', { body: { email: 'admin@bookspace.vn', password: 'Admin@123' } });
    const noCfgLogin = res.status === 503 && res.payload.code === 'FIREBASE_NOT_CONFIGURED';
    res = await unconfiguredApi('POST', '/auth/google', { token: 'fake-token', body: {} });
    const noCfgGoogle = res.status === 503 && res.payload.code === 'FIREBASE_NOT_CONFIGURED';
    res = await unconfiguredApi('GET', '/books', { token: 'fake-token' });
    record(8, 'Server thiếu cấu hình Firebase Admin', '503 FIREBASE_NOT_CONFIGURED cho login/google/books', `${noCfgLogin} / ${noCfgGoogle} / ${res.status} ${res.payload && res.payload.code}`, noCfgLogin && noCfgGoogle && res.status === 503 && res.payload.code === 'FIREBASE_NOT_CONFIGURED');

    // 9) Cổng phê duyệt Google (kiểm tra logic trạng thái trong auth.service; danh tính đã được xác minh)
    const authService = require('../src/modules/auth/auth.service');
    let stubError = null;
    try {
      await authService.loginWithGoogle({ uid: 'stub', email: 'google.pending@gmail.com', name: 'Google Pending' });
    } catch (error) {
      stubError = error;
    }
    record(9, 'Google: tài khoản PENDING bị chặn', '403 ACCOUNT_PENDING', stubError ? `${stubError.status} ${stubError.code}` : 'không lỗi', !!stubError && stubError.status === 403 && stubError.code === 'ACCOUNT_PENDING');

    stubError = null;
    try {
      await authService.loginWithGoogle({ uid: 'stub', email: 'google.rejected@gmail.com', name: 'Google Rejected' });
    } catch (error) {
      stubError = error;
    }
    record(10, 'Google: tài khoản REJECTED bị chặn', '403 ACCOUNT_REJECTED', stubError ? `${stubError.status} ${stubError.code}` : 'không lỗi', !!stubError && stubError.status === 403 && stubError.code === 'ACCOUNT_REJECTED');

    stubError = null;
    let googleApproved = null;
    try {
      googleApproved = await authService.loginWithGoogle({ uid: 'stub', email: 'minhkhoi.google@gmail.com', name: 'Minh Khôi' });
    } catch (error) {
      stubError = error;
    }
    record(11, 'Google: tài khoản APPROVED được vào hệ thống', 'có user APPROVED, không có passwordHash', stubError ? `${stubError.status} ${stubError.code}` : (googleApproved && googleApproved.user.status), !stubError && !!googleApproved && googleApproved.user.status === 'APPROVED' && !('passwordHash' in googleApproved.user) && !('token' in googleApproved));

    stubError = null;
    try {
      await authService.loginWithGoogle({ uid: 'stub', email: 'nguoimoi.google@gmail.com', name: 'Người Mới' });
    } catch (error) {
      stubError = error;
    }
    const createdGoogle = authService.findByEmail('nguoimoi.google@gmail.com');
    record(11.1, 'Google: email lạ được tạo ở trạng thái PENDING', '403 ACCOUNT_PENDING + lưu PENDING', stubError ? `${stubError.status} ${stubError.code}, lưu ${createdGoogle && createdGoogle.status}` : 'không lỗi', !!stubError && stubError.code === 'ACCOUNT_PENDING' && !!createdGoogle && createdGoogle.status === 'PENDING');

    // 12) READER đã duyệt: đọc sách được, gọi API quản trị bị chặn kể cả khi gửi kèm role/userId giả
    const reader = await loginAndExchange(api, 'reader@bookspace.vn', 'Reader@123', { role: 'ADMIN', userId: 1 });
    const readerIdToken = reader.idToken;
    const readerLoginUser = reader.login.payload && reader.login.payload.data && reader.login.payload.data.user;
    res = await api('GET', '/accounts', { token: readerIdToken });
    const readerAccounts = res.status === 403 && res.payload.code === 'FORBIDDEN';
    res = await api('PATCH', '/accounts/3/status', { token: readerIdToken, body: { status: 'APPROVED', role: 'ADMIN' } });
    const readerPatch = res.status === 403 && res.payload.code === 'FORBIDDEN';
    res = await api('GET', '/books', { token: readerIdToken });
    record(12, 'READER đã duyệt: role giả bị bỏ qua, không vào API quản trị', 'reader role READER + 403 /accounts + 200 /books', `${readerLoginUser && readerLoginUser.role} / ${readerAccounts ? '403' : 'sai'} / ${res.status} ${res.payload && res.payload.data && res.payload.data.length}`, !!readerIdToken && readerLoginUser && readerLoginUser.role === 'READER' && readerAccounts && readerPatch && res.status === 200 && res.payload.data.length === 8);

    // 13) Tài khoản PENDING / REJECTED / DISABLED (đúng mật khẩu) => 403 đúng mã, không cấp custom token
    const blocked = [
      ['pending@bookspace.vn', 'Pending@123', 'ACCOUNT_PENDING'],
      ['rejected@bookspace.vn', 'Rejected@123', 'ACCOUNT_REJECTED'],
      ['disabled@bookspace.vn', 'Disabled@123', 'ACCOUNT_DISABLED']
    ];
    for (let i = 0; i < blocked.length; i += 1) {
      const [email, password, expectedCode] = blocked[i];
      res = await api('POST', '/auth/login', { body: { email, password } });
      record(`13.${i + 1}`, `Đăng nhập ${expectedCode.replace('ACCOUNT_', '')}`, `403 ${expectedCode}`, `${res.status} ${res.payload && res.payload.code}`, res.status === 403 && res.payload.code === expectedCode && !(res.payload.data && res.payload.data.customToken));
    }

    // 14) Đăng ký mới => PENDING, chưa đăng nhập được; trùng email => 409; admin duyệt => đăng nhập được
    res = await api('POST', '/auth/register', { body: { name: 'Người Dùng Test', email: 'newuser@bookspace.vn', password: 'NewUser@123' } });
    const regOk = res.status === 201 && res.payload.data.requiresApproval === true && res.payload.data.user.status === 'PENDING' && !res.payload.data.customToken && !res.payload.data.token;
    record(14, 'Đăng ký mới => PENDING (không cấp token)', '201 PENDING', `${res.status} ${res.payload && res.payload.data && res.payload.data.user && res.payload.data.user.status}`, regOk);

    res = await api('POST', '/auth/login', { body: { email: 'newuser@bookspace.vn', password: 'NewUser@123' } });
    record(15, 'Tài khoản vừa đăng ký đăng nhập khi chưa duyệt', '403 ACCOUNT_PENDING', `${res.status} ${res.payload && res.payload.code}`, res.status === 403 && res.payload.code === 'ACCOUNT_PENDING');

    res = await api('POST', '/auth/register', { body: { name: 'Trùng Email', email: 'newuser@bookspace.vn', password: 'NewUser@123' } });
    record(16, 'Đăng ký trùng email', '409 EMAIL_IN_USE', `${res.status} ${res.payload && res.payload.code}`, res.status === 409 && res.payload.code === 'EMAIL_IN_USE');

    res = await api('GET', '/accounts', { token: adminIdToken });
    const newUser = res.payload && res.payload.data && res.payload.data.find((u) => u.email === 'newuser@bookspace.vn');
    res = await api('PATCH', `/accounts/${newUser && newUser.userId}/status`, { token: adminIdToken, body: { status: 'APPROVED' } });
    const approvedOk = res.status === 200 && res.payload.data.status === 'APPROVED';
    const newUserLogin = await loginAndExchange(api, 'newuser@bookspace.vn', 'NewUser@123');
    res = await api('GET', '/auth/me', { token: newUserLogin.idToken });
    record(17, 'Admin duyệt tài khoản => đăng nhập + Firebase ID Token hợp lệ', '200 + /auth/me 200', `${approvedOk ? 'duyệt OK' : 'duyệt lỗi'}, login ${newUserLogin.login.status}, me ${res.status}`, approvedOk && newUserLogin.login.status === 200 && !!newUserLogin.idToken && res.status === 200);

    // 18) Admin không thể tự đổi trạng thái của chính mình
    res = await api('PATCH', '/accounts/1/status', { token: adminIdToken, body: { status: 'DISABLED' } });
    record(18, 'Admin tự khóa chính mình', '409 SELF_STATUS_CHANGE', `${res.status} ${res.payload && res.payload.code}`, res.status === 409 && res.payload.code === 'SELF_STATUS_CHANGE');

    // 19) Đăng xuất thu hồi token trên Firebase: dùng lại ID Token cũ bị từ chối
    res = await api('POST', '/auth/logout', { token: readerIdToken, body: {} });
    const logoutOk = res.status === 200;
    res = await api('GET', '/auth/me', { token: readerIdToken });
    record(19, 'Đăng xuất rồi dùng lại Firebase ID Token cũ', '401 TOKEN_REVOKED', `${res.status} ${res.payload && res.payload.code}`, logoutOk && res.status === 401 && res.payload.code === 'TOKEN_REVOKED');

    // 20) Token bị thu hồi cũng không gọi được API nghiệp vụ
    res = await api('GET', '/books', { token: readerIdToken });
    record(20, 'ID Token đã đăng xuất gọi /books', '401 TOKEN_REVOKED', `${res.status} ${res.payload && res.payload.code}`, res.status === 401 && res.payload.code === 'TOKEN_REVOKED');

    // 21) API nghiệp vụ với admin
    res = await api('GET', '/books', { token: adminIdToken });
    const booksOk = res.status === 200 && res.payload.data.length === 8;
    res = await api('GET', '/readers', { token: adminIdToken });
    const readersOk = res.status === 200 && res.payload.data.length === 8;
    res = await api('GET', '/borrowings', { token: adminIdToken });
    record(21, 'API books/readers/borrowings với admin', '200 + 8 sách, 8 độc giả, 13 phiếu mượn', `books ${booksOk}, readers ${readersOk}, borrowings ${res.status} + ${res.payload && res.payload.data && res.payload.data.length}`, booksOk && readersOk && res.status === 200 && res.payload.data.length === 13);

    // 22) Không được lộ mật khẩu trong danh sách tài khoản
    res = await api('GET', '/accounts', { token: adminIdToken });
    const anyHash = res.payload.data.some((u) => 'passwordHash' in u || 'password' in u);
    record(22, 'Danh sách tài khoản không chứa mật khẩu', 'không có passwordHash', anyHash ? 'CÓ LỘ' : 'sạch', res.status === 200 && !anyHash);

    // 23) CORS: origin hợp lệ được phép, origin lạ bị từ chối
    const allowed = await fetch(`http://localhost:${mainPort}/api/test`, { headers: { Origin: 'http://localhost:4200' } });
    const denied = await fetch(`http://localhost:${mainPort}/api/test`, { headers: { Origin: 'http://evil.example' } });
    record(23, 'CORS origin hợp lệ / origin lạ', '200 + ACAO localhost:4200 / 403 không ACAO', `${allowed.status} ${allowed.headers.get('access-control-allow-origin')} / ${denied.status} ${denied.headers.get('access-control-allow-origin')}`, allowed.status === 200 && allowed.headers.get('access-control-allow-origin') === 'http://localhost:4200' && denied.status === 403 && !denied.headers.get('access-control-allow-origin'));
  } finally {
    await stopServer(main);
    await stopServer(unconfigured);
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
