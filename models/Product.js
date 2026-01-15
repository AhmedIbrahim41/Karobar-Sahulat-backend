const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: 'User', // Reference to the User model (assuming you have one)
    },
    name: {
        type: String,
        required: [true, 'Please add a product name'],
        trim: true,
        unique: true, // <--- ADDED: Enforces uniqueness across the collection
    },
    costPrice: {
        type: Number,
        required: [true, 'Please add a cost price (for accounting)'],
        min: 0,
        default: 0,
    },
    sellingPrice: { // NOTE: This field is now named 'sellingPrice' to be more descriptive
        type: Number,
        required: [true, 'Please add a selling price'],
        min: 0.01,
    },
    quantity: {
        type: Number,
        required: [true, 'Please add initial stock quantity'],
        min: 0,
        default: 0,
    },
    category: {
        type: String,
        trim: true,
        default: 'General',
    },
    description: {
        type: String,
        default: '',
    },
    salesCount: {
        type: Number,
        default: 0,
    },
}, {
    timestamps: true,
});

// IMPORTANT: Define a compound index to ensure the product name is unique
// ONLY within the scope of a single user.
productSchema.index({ name: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('Product', productSchema);