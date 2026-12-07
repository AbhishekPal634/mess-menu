const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const mongoSanitize = require("express-mongo-sanitize");
const connectDB = require("./db");
const menuRoutes = require("./routes/menuRoutes");
const authRoutes = require("./routes/authRoutes");
const pushRoutes = require("./routes/pushRoutes");
const cronRoutes = require("./routes/cronRoutes");
const errorHandler = require("./middleware/errorHandler");
require("dotenv").config();

const app = express();
app.set("trust proxy", 1); // behind Vercel/proxies – needed for accurate client IPs in rate limiting

connectDB();

app.use(cors({ origin: process.env.CLIENT_URL || "http://localhost:5173", credentials: true }));
app.use(helmet());
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());
app.use(mongoSanitize());
app.use(morgan("dev"));

app.get("/", (req, res) => res.status(200).json({ message: "Mess Menu API is running!" }));
app.use("/api/menu", menuRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/push", pushRoutes);
app.use("/api/cron", cronRoutes);

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} in ${process.env.NODE_ENV || "development"} mode`);
});
