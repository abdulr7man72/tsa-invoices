const mongoose = require('mongoose');

const invoiceSchema = new mongoose.Schema({
    invoiceNumber: {
        type: Number,
        required: true,
        unique: true
    },
    customer: {
        name: String,
        phone: String
    },
    items: Object,
    paymentMethod: String,
    priceType: String,
    discount: Number,
    total: Number,
    date: Date,
    cabang: {
        name: String,
        address: String,
        code: String
    }
});

module.exports = mongoose.model('Invoice', invoiceSchema);