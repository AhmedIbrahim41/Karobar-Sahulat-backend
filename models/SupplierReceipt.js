const mongoose = require('mongoose');

const supplierReceiptSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User',
    },
    supplierName: {
        type: String,
        required: [true, 'Please add supplier name'],
        trim: true,
    },
    receiptDate: {
        type: Date,
        required: [true, 'Please add receipt date'],
        default: Date.now,
    },
    receiptNumber: {
        type: String,
        required: [true, 'Please add receipt number'],
        trim: true,
    },
    items: [{
        productId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Product',
            required: true,
        },
        productName: {
            type: String,
            required: true,
            trim: true,
        },
        quantity: {
            type: Number,
            required: true,
            min: 1,
        },
        costPrice: {
            type: Number,
            required: true,
            min: 0,
        },
        sellingPrice: {
            type: Number,
            required: true,
            min: 0,
        },
        total: {
            type: Number,
            required: true,
            min: 0,
        }
    }],
    totalAmount: {
        type: Number,
        required: [true, 'Please add total amount'],
        min: 0,
    },
    description: {
        type: String,
        default: '',
    },
}, {
    timestamps: true,
});

module.exports = mongoose.model('SupplierReceipt', supplierReceiptSchema);