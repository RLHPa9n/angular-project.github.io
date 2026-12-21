const express = require("express");
const cors = require("cors");
require("dotenv").config();

const corsOptions = require("./src/config/cors.config");
const routes = require("./src/routes");
const notFound = require("./src/middlewares/not-found.middleware");
const errorHandler = require("./src/middlewares/error.middleware");
const { usesEphemeralSecret, tokenTtlSeconds } = require("./src/config/auth.config");
const { isFirebaseAdminConfigured } = require("./src/config/firebase-admin");

const app = express();

// Middleware
app.use(cors(corsOptions));
app.use(express.json({ limit: "100kb" }));

// API routes: /api/auth, /api/accounts, /api/books, /api/readers, /api/borrowings, /api/test
app.use("/api", routes);

// 404 + xử lý lỗi tập trung
app.use(notFound);
app.use(errorHandler);

// Khởi chạy Server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`API endpoints: http://localhost:${PORT}/api/auth | /api/accounts | /api/books | /api/readers | /api/borrowings`);
  console.log(
    `Auth: token TTL ${tokenTtlSeconds}s, secret ${
      usesEphemeralSecret ? "TẠM THỜI (đặt AUTH_TOKEN_SECRET trong .env để phiên không mất khi restart)" : "lấy từ AUTH_TOKEN_SECRET"
    }`
  );
  console.log(
    `Google login: ${
      isFirebaseAdminConfigured()
        ? "Firebase Admin đã cấu hình (xác thực ID token ở máy chủ)"
        : "CHƯA cấu hình Firebase Admin — đăng nhập Google sẽ bị từ chối cho tới khi thêm FIREBASE_* vào .env"
    }`
  );
});
