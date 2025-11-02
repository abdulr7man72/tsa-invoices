const express = require("express");
const router = express.Router();
const Purchase = require("../models/Purchase");

// صفحة جديدة بدون فرع
router.get("/purchases/new", (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  res.render("purchase-form", { title: "Purchase Baru", today, branch: "", item: req.query.item || "" });
});
router.get("/tes", (req, res) => {
  res.render("tes", { title: "Purchase Baru", branch: "", item: req.query.item || "" });
});
// صفحة جديدة مع فرع محدّد
router.get("/purchases/new/:branch(bgr01|spl01)", (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  res.render("purchase-form", {
    title: "Purchase Baru",
    today,
    branch: req.params.branch.toLowerCase(),
    item: req.query.item || ""
  });
});
// صفحة عرض العناصر
router.get("/items", async (req, res) => {
  const stats = await Purchase.aggregate([
    { $match: { item: { $nin: [null, ""] } } },
    { $sort: { date: -1 } },
    {
      $group: {
        _id: "$item",
        count: { $sum: 1 },
        lastDate: { $first: "$date" },
        lastPrice: { $first: "$price" }
      }
    },
    { $project: { item: "$_id", _id: 0, count: 1, lastDate: 1, lastPrice: 1 } },
    { $sort: { item: 1 } }
  ]);

  res.render("items", { title: "Items", products: stats });
});

// === Dashboard Purchases ===
// 📦 عرض صفحة Purchases (يدعم ALL + BGR01 + SPL01)
router.get(["/purchases", "/purchases/:branch"], async (req, res) => {
  // 🏢 تحديد الفرع (إن وُجد)
  const branchParam = (req.params.branch || "").toLowerCase();
  const branch = (branchParam === "bgr01" || branchParam === "spl01") ? branchParam : "";

  const { from, to, range, payment, item, clear } = req.query;
  if (clear) return res.redirect(`/purchases${branch ? '/' + branch : ''}`);

  // 🕒 حساب المدة
  const now = new Date();
  let start = null, end = null;
  const activeRange = range || "month"; // 👈 افتراضي الشهر الحالي

  if (from && to) {
    start = new Date(from);
    end = new Date(to + "T23:59:59");
  } else if (activeRange === "today") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    end   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23,59,59,999);
  } else if (activeRange === "yesterday") {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    start = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    end   = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23,59,59,999);
  } else if (activeRange === "week") {
    const day = now.getDay();
    const diffToMonday = (day + 6) % 7;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday);
    start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate());
    const sunday = new Date(start); sunday.setDate(start.getDate() + 6);
    end = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate(), 23,59,59,999);
  } else if (activeRange === "month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23,59,59,999); // 👈 فقط إلى اليوم
  }

  // 🎯 تجهيز الاستعلام الأساسي
  const matchBase = {};
  if (branch) matchBase.branch = branch;
  if (start && end) matchBase.date = { $gte: start, $lte: end };

  // 💳 بطاقات الفلترة لطرق الدفع
  const cardsAgg = await Purchase.aggregate([
    { $match: matchBase },
    { $group: { _id: "$payment", total: { $sum: "$price" }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);

  const paymentCards = cardsAgg
    .filter(c => c._id)
    .map(c => ({
      key: c._id.toLowerCase(),
      label: c._id,
      total: c.total || 0,
      count: c.count || 0
    }));

  // 💰 إجماليات
  const totalsAgg = await Purchase.aggregate([
    { $match: matchBase },
    { $group: { _id: null, totalSales: { $sum: "$price" }, purchases: { $sum: 1 } } }
  ]);
  const totalSales     = totalsAgg[0]?.totalSales || 0;
  const purchasesCount = totalsAgg[0]?.purchases || 0;

  // 📦 قائمة العناصر (للفلترة)
  const [purchases, allItems] = await Promise.all([
    Purchase.find(matchBase).sort({ date: -1 }),
    Purchase.distinct("item", { item: { $nin: [null, ""] } })
  ]);

  const itemsList = (allItems || []).filter(Boolean).sort((a,b)=>a.localeCompare(b));

  // 🖥️ عرض الصفحة
  res.render("purchase-list", {
    title: `Purchases${branch ? ' - ' + branch.toUpperCase() : ''}`,
    purchases,
    from: from || (start ? start.toISOString().slice(0,10) : ""),
    to:   to   || (end   ? end.toISOString().slice(0,10)   : ""),
    range: activeRange,
    branch,
    payment: payment || "",
    item: item || "",
    itemsList,
    paymentCards,
    totalSales,
    purchasesCount
  });
});


// حفظ شراء جديد
router.post(["/purchases", "/purchases/:branch"], async (req, res) => {
  try {
    let { date, item, quantity, price, payment, note, category } = req.body;
    const branchParam = (req.params.branch || "").toLowerCase();

    if (!date || isNaN(new Date(date))) date = new Date();

    await Purchase.create({
      date: new Date(date),
      item,
      quantity: Number(quantity) || 0,
      price: Number(price) || 0,
      payment,
      category,
      note,
      branch: branchParam, // ✅ الآن يُسجل من الـURL
    });

return res.redirect("/purchases" + (branchParam ? "/" + branchParam : ""));
  } catch (err) {
    console.error("❌ Error saving purchase:", err.message);
    res.status(400).send("Gagal menyimpan data.");
  }
});


// حذف سجل
router.post("/purchases/:id/delete", async (req, res) => {
  await Purchase.findByIdAndDelete(req.params.id);
  res.redirect("back");
});
// API - get one
router.get('/api/purchases/:id', async (req, res) => {
  try {
    const p = await Purchase.findById(req.params.id);
    if (!p) return res.status(404).json({ error: 'Not found' });
    res.json(p);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// API - update one
router.put('/api/purchases/:id', async (req, res) => {
  try {
    const updated = await Purchase.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!updated) return res.status(404).json({ error: 'Not found' });
    res.json(updated);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
