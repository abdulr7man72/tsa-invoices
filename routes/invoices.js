const express = require("express");
const router = express.Router();
const Invoice = require("../models/Invoice");

const norm = (s) => (s || "").toString().trim().toLowerCase();
const isMarketplace = (k) => ["gofood", "grabfood", "shopeefood"].includes(norm(k));


// /invoices و /invoices/:branch
router.get(["/invoices", "/invoices/:branch"], async (req, res) => {
  try {
    const branchParam = norm(req.params.branch || "");
    const branch = (branchParam === "bgr01" || branchParam === "spl01") ? branchParam : "";

    let { from, to, range, paymentMethod, priceType, q, clear } = req.query;
    if (clear) return res.redirect(`/invoices${branch ? '/' + branch : ''}`);

    // نطاق التاريخ
    const now = new Date();
    let start = null, end = null;
    const activeRange = range || "month";
    const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0,0,0,0);
    const endOfDay   = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23,59,59,999);

    if (from && to) {
      start = startOfDay(new Date(from));
      end   = endOfDay(new Date(to));
    } else {
      switch (activeRange) {
        case "today":     start = startOfDay(now); end = endOfDay(now); break;
        case "yesterday": { const y = new Date(now); y.setDate(y.getDate()-1); start = startOfDay(y); end = endOfDay(y); } break;
        case "week": {
          const d = now.getDay(); const mon = new Date(now); mon.setDate(now.getDate() - ((d+6)%7));
          start = startOfDay(mon); const sun = new Date(mon); sun.setDate(mon.getDate()+6); end = endOfDay(sun);
        } break;
        case "month":
        default: {
          const first = new Date(now.getFullYear(), now.getMonth(), 1);
          const last  = new Date(now.getFullYear(), now.getMonth()+1, 0);
          start = startOfDay(first); end = endOfDay(last);
        }
      }
    }

    // بناء الاستعلام
    const query = {};
    if (start && end) query.date = { $gte: start, $lte: end };
    if (branch) query["cabang.code"] = { $regex: `^${branch}$`, $options: "i" };

    // بحث عام
    if (q && q.trim()) {
      const ors = [];
      const num = parseInt(q, 10);
      if (!isNaN(num)) ors.push({ invoiceNumber: num });
      ors.push({ "customer.name": new RegExp(q, "i") }, { "customer.phone": new RegExp(q, "i") });
      query.$or = (query.$or || []).concat(ors);
    }

    // فلاتر المنصات vs in-store (منع التعارض AND صفر نتائج)
    const pmNorm = norm(paymentMethod);
    const ptNorm = norm(priceType);

    if (ptNorm && isMarketplace(ptNorm)) {
      // عند اختيار منصة: نعمل OR بين priceType و paymentMethod (كلاهما قد يحتوي المنصة)
      const re = new RegExp(`^${ptNorm}$`, "i");
      query.$or = (query.$or || []).concat([{ priceType: re }, { paymentMethod: re }]);
    } else if (ptNorm) {
      // priceType عادي (instore/onlineStore/...)
      query.priceType = new RegExp(`^${ptNorm}$`, "i");
    }

if (pmNorm) {
  if (pmNorm === "transfer") {
    // يدعم: transfer / tf / trf / bank transfer / bank-transfer / banktransfer / transfer bank
    query.paymentMethod = /^(transfer|tf|trf|bank[\s\-_]?transfer|banktransfer|transfer[\s\-_]?bank)$/i;
  } else {
    query.paymentMethod = new RegExp(`^${pmNorm}$`, "i");
  }
}

    // جلب الفواتير
    const invoices = await Invoice.find(query).sort({ date: -1 }).lean();

    // بطاقات المنصّات (من priceType أو paymentMethod)
    const mkKeys  = ["gofood", "grabfood", "shopeefood"];
    const labels  = { gofood: "GoFood", grabfood: "GrabFood", shopeefood: "ShopeeFood" };
    const marketplaceCards = mkKeys.map(k => {
      const set = invoices.filter(i => {
        const pm = norm(i.paymentMethod);
        const pt = norm(i.priceType);
        return pm === k || pt === k;
      });
      const total = set.reduce((s, i) => s + (i.total || 0), 0);
      return { key: k, label: labels[k], total, count: set.length, type: "marketplace" };
    });

    // بطاقات in-store (paymentMethod فقط)
    const inStoreKeys = ["qris", "cash", "transfer"];
    const inStoreLabels = { qris: "QRIS", cash: "Cash", transfer: "Transfer" };
const inStoreCards = inStoreKeys.map(k => {
  const isTransfer = k === "transfer";
  const reTransfer = /^(transfer|tf|trf|bank[\s\-_]?transfer|banktransfer|transfer[\s\-_]?bank)$/i;

  const set = invoices.filter(i => {
    const pm = (i.paymentMethod || "");
    const pt = norm(i.priceType);
    // احسب فقط الفواتير inStore
    if (pt !== "instore") return false;
    // تحقق من نوع الدفع
    return isTransfer ? reTransfer.test(pm) : norm(pm) === k;
  });

  const total = set.reduce((s, i) => s + (i.total || 0), 0);
  return { key: k, label: inStoreLabels[k], total, count: set.length, type: "instore" };
});



    // بطاقات priceType (كل الأنواع الموجودة)
    const pts = Array.from(new Set(invoices.map(i => i.priceType).filter(Boolean)));
    const priceTypeCards = pts.map(pt => {
      const set = invoices.filter(i => (i.priceType || "") === pt);
      const total = set.reduce((s,i)=> s + (i.total || 0), 0);
      return { key: pt, label: pt, total, count: set.length };
    });

    // المجمّعات
    const manualDiscount = invoices.reduce((s,i)=> s + (i.discount || 0), 0);
    const totalAfter     = invoices.reduce((s,i)=> s + (i.total || 0), 0);
    const totalBefore    = totalAfter + manualDiscount;

    res.render("invoice-list", {
      title: "Invoices",
      invoices,
      paymentCards: marketplaceCards.concat(inStoreCards), // نعرض الاثنين
      priceTypeCards,
      branch,
      from: from || (start ? start.toISOString().slice(0,10) : ""),
      to:   to   || (end   ? end.toISOString().slice(0,10)   : ""),
      range: activeRange,
      paymentMethod, priceType, q,
      totalBefore,
      appDiscount: 0,
      manualDiscount,
      totalAfter
    });
  } catch (err) {
    console.error("Error in /invoices:", err);
    res.status(500).send("Internal Server Error");
  }
});
// حذف فاتورة
router.delete("/delete/:id", async (req, res) => {
  try {
    const id = req.params.id;
    await Invoice.findByIdAndDelete(id);
    res.json({ success: true });
  } catch (err) {
    console.error("❌ Error deleting invoice:", err);
    res.status(500).json({ success: false, message: "Failed to delete invoice" });
  }
});


module.exports = router;
