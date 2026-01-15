const mongoose = require('mongoose');

const saleSchema = mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            ref: 'User',
        },
        cartItems: [
            {
                name: { type: String, required: true },
                quantity: { type: Number, required: true },
                price: { type: Number, required: true },
                product: {
                    type: mongoose.Schema.Types.ObjectId,
                    required: true,
                    ref: 'Product',
                },
            },
        ],
        totalAmount: {
            type: Number,
            required: true,
        },
        customerName: {
            type: String,
            default: null,
        },
        paymentMethod: {
            type: String,
            enum: ['Cash', 'Credit'],
            default: 'Cash',
        },
        isPaid: {
            type: Boolean,
            default: true,
        },
        receiptId: {
            type: String,
            required: true,
            unique: true,
        },
        printed: {
            type: Boolean,
            default: false,
        },
        receiptNumber: {
            type: String,
        },
    },
    {
        timestamps: true,
    }
);

const Sale = mongoose.model('Sale', saleSchema);

module.exports = Sale;