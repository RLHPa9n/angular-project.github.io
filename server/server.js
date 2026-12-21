const express = require("express");
const cors = require("cors");
require("dotenv").config();

const corsOptions = require("./src/config/cors.config");
const routes = require("./src/routes");
const notFound = require("./src/middlewares/not-found.middleware");
const errorHandler = require("./src/middlewares/error.middleware");

const app = express();

// Middleware
app.use(cors(corsOptions));
app.use(express.json({ limit: "100kb" }));

// API routes: /api/test, /api/books, /api/readers, /api/borrowings
app.use("/api", routes);

// 404 + xử lý lỗi tập trung
app.use(notFound);
app.use(errorHandler);

// Khởi chạy Server
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
  console.log(`API endpoints: http://localhost:${PORT}/api/books | /api/readers | /api/borrowings`);
});
