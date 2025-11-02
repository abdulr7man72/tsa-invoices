// ==================== إعدادات السيرفر الأساسية ====================
const express = require("express");
const mongoose = require("mongoose");
const methodOverride = require("method-override");
const path = require("path");

// ✅ يمكنك تعليق هذا السطر مؤقتاً لو ما تستخدم .env
// require("dotenv").config();

const app = express();
const port = process.env.PORT || 3000;

// ==================== الاتصال بقاعدة البيانات ====================
mongoose
  .connect("mongodb+srv://apslun:abdoolfree1@cluster0.vo1kj74.mongodb.net/the-shawarma?retryWrites=true&w=majority")
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ==================== إعداد EJS ====================
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(methodOverride("_method"));
const expressLayouts = require('express-ejs-layouts');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(expressLayouts);     // ✅ فعّل اللّايات
app.set('layout', 'layout'); // ✅ الملف: views/layout.ejs


// ==================== المسارات ====================
const purchaseRoutes = require("./routes/purchases");
app.use("/", purchaseRoutes);

const invoiceRoutes = require('./routes/invoices');
app.use(invoiceRoutes);

// ==================== بدء السيرفر ====================
app.listen(port, () => {
  console.log(`🚀 Server running at: http://localhost:${port}`);
});
