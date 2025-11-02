const mongoose = require("mongoose");

const purchaseSchema = new mongoose.Schema({
  date: { type: Date, default: Date.now },
  item: String,
  quantity: Number,
  price: Number,
  payment: String,
  category: String, // ✅ أضفنا الحقل الجديد
  note: String,
  branch: { type: String, enum: ["bgr01", "spl01", ""], default: "" },
});

module.exports = mongoose.model("Purchase", purchaseSchema);
