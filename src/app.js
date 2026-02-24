const express = require("express");
const cors = require("cors");
const path = require("path");
const session = require("express-session");
const fs = require("fs");
require("dotenv").config();

const db = require("./models/database");

const app = express();
const PORT = process.env.PORT || 3000;
const BASE_PATH = process.env.BASE_PATH || ""; // e.g. "/project-manager"

// Middleware
app.use(
  cors({
    origin: true,
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session middleware
app.use(
  session({
    secret: process.env.SESSION_SECRET || "project-manager-secret-key-2024",
    resave: false,
    saveUninitialized: false,
    cookie: {
      // secure: process.env.COOKIE_SECURE === 'true', // Only true when HTTPS is configured
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      sameSite: "lax",
    },
    proxy: true, // Trust nginx proxy
  }),
);

// Serve static files under BASE_PATH
app.use(BASE_PATH, express.static(path.join(__dirname, "../public")));

// Inject BASE_PATH into HTML files via middleware
app.use(BASE_PATH, (req, res, next) => {
  // Only intercept HTML requests
  if (!req.path.endsWith(".html") && req.path !== "/") {
    return next();
  }

  let filePath;
  if (req.path === "/") {
    filePath = path.join(__dirname, "../public/index.html");
  } else {
    filePath = path.join(__dirname, "../public", req.path);
  }

  if (!fs.existsSync(filePath)) {
    return next();
  }

  let html = fs.readFileSync(filePath, "utf8");

  // Inject <base> tag and BASE_PATH variable right after <head>
  const baseTag = `<base href="${BASE_PATH}/">`;
  const scriptTag = `<script>window.BASE_PATH = "${BASE_PATH}";</script>`;
  html = html.replace("<head>", `<head>\n    ${baseTag}\n    ${scriptTag}`);

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(html);
});

// Routes under BASE_PATH
app.use(`${BASE_PATH}/api/auth`, require("./routes/auth"));
app.use(`${BASE_PATH}/api`, require("./routes/api"));

// Health check
app.get(`${BASE_PATH}/health`, (req, res) => {
  res
    .status(200)
    .json({ status: "healthy", timestamp: new Date().toISOString() });
});

// Root redirect: if BASE_PATH is set, redirect "/" to BASE_PATH
if (BASE_PATH) {
  app.get("/", (req, res) => {
    res.redirect(BASE_PATH + "/");
  });
}

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Something went wrong!" });
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM received. Closing database connection...");
  db.close();
  process.exit(0);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server is running on http://localhost:${PORT}${BASE_PATH}`);
});
