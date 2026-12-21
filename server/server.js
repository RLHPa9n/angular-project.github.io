const express = require("express");
const cors = require("cors");
require("dotenv").config();

const corsOptions = require("./src/config/cors.config");
const routes = require("./src/routes");
const notFound = require("./src/middlewares/not-found.middleware");
const errorHandler = require("./src/middlewares/error.middleware");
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
  console.log(`CORS allowed origins: ${corsOptions.allowedOrigins.join(", ") || "(none)"}`);
  console.log(
    `Firebase Admin: ${
      isFirebaseAdminConfigured()
        ? "đã cấu hình (xác thực Firebase ID Token bằng Firebase Admin SDK)"
        : "CHƯA cấu hình — đăng nhập sẽ bị từ chối cho tới khi thêm FIREBASE_SERVICE_ACCOUNT_PATH hoặc FIREBASE_* vào .env"
    }`
  );
});
