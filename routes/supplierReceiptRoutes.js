const express = require('express');
const router = express.Router();
const SupplierReceipt = require('../models/SupplierReceipt');
const Product = require('../models/Product');
const asyncHandler = require('express-async-handler');
const { protect } = require('../middleware/authMiddleware');

// Create new supplier receipt
router.post('/', protect, asyncHandler(async (req, res) => {
    const { supplierName, receiptDate, receiptNumber, items, totalAmount, description } = req.body;

    if (!supplierName || !receiptNumber || !items || !Array.isArray(items) || items.length === 0 || totalAmount === undefined) {
        return res.status(400).json({ message: 'Please include supplier name, receipt number, items, and total amount.' });
    }

    // Create new products for items if they don't exist, or update existing ones
    const processedItems = [];
    for (const item of items) {
        const { productName, quantity, costPrice, sellingPrice } = item;

        // Check if product already exists
        let existingProduct = await Product.findOne({
            name: productName,
            user: req.user.id
        });

        if (existingProduct) {
            // Update existing product - increase quantity
            await Product.findByIdAndUpdate(existingProduct._id, {
                $inc: { quantity: parseInt(quantity) },
                costPrice: parseFloat(costPrice),
                sellingPrice: parseFloat(sellingPrice)
            });

            processedItems.push({
                productId: existingProduct._id,
                productName: existingProduct.name,
                quantity: parseInt(quantity),
                costPrice: parseFloat(costPrice),
                sellingPrice: parseFloat(sellingPrice),
                total: parseFloat(costPrice) * parseInt(quantity)
            });
        } else {
            // Create new product
            const newProduct = await Product.create({
                user: req.user.id,
                name: productName,
                costPrice: parseFloat(costPrice),
                sellingPrice: parseFloat(sellingPrice),
                quantity: parseInt(quantity),
                category: 'General',
                description: `Added via supplier receipt from ${supplierName}`
            });

            processedItems.push({
                productId: newProduct._id,
                productName: newProduct.name,
                quantity: parseInt(quantity),
                costPrice: parseFloat(costPrice),
                sellingPrice: parseFloat(sellingPrice),
                total: parseFloat(costPrice) * parseInt(quantity)
            });
        }
    }

    // Create supplier receipt record
    const supplierReceipt = await SupplierReceipt.create({
        user: req.user.id,
        supplierName,
        receiptDate: receiptDate ? new Date(receiptDate) : new Date(),
        receiptNumber,
        items: processedItems,
        totalAmount,
        description: description || ''
    });

    res.status(201).json(supplierReceipt);
}));

// Get all supplier receipts for a user
router.get('/', protect, asyncHandler(async (req, res) => {
    const supplierReceipts = await SupplierReceipt.find({ user: req.user.id })
        .sort({ createdAt: -1 }); // Sort by most recent first

    res.status(200).json(supplierReceipts);
}));

// Get a specific supplier receipt by ID
router.get('/:id', protect, asyncHandler(async (req, res) => {
    const supplierReceipt = await SupplierReceipt.findById(req.params.id)
        .populate('items.productId', 'name'); // Populate product name if needed

    if (!supplierReceipt) {
        return res.status(404).json({ message: 'Supplier receipt not found' });
    }

    if (supplierReceipt.user.toString() !== req.user.id) {
        return res.status(401).json({ message: 'Not authorized to view this supplier receipt' });
    }

    res.status(200).json(supplierReceipt);
}));

// Update a supplier receipt
router.put('/:id', protect, asyncHandler(async (req, res) => {
    const supplierReceipt = await SupplierReceipt.findById(req.params.id);

    if (!supplierReceipt) {
        return res.status(404).json({ message: 'Supplier receipt not found' });
    }

    if (supplierReceipt.user.toString() !== req.user.id) {
        return res.status(401).json({ message: 'Not authorized to update this supplier receipt' });
    }

    const updatedSupplierReceipt = await SupplierReceipt.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true }
    );

    res.status(200).json(updatedSupplierReceipt);
}));

// Delete a supplier receipt
router.delete('/:id', protect, asyncHandler(async (req, res) => {
    const supplierReceipt = await SupplierReceipt.findById(req.params.id);

    if (!supplierReceipt) {
        return res.status(404).json({ message: 'Supplier receipt not found' });
    }

    if (supplierReceipt.user.toString() !== req.user.id) {
        return res.status(401).json({ message: 'Not authorized to delete this supplier receipt' });
    }

    await SupplierReceipt.deleteOne({ _id: req.params.id });

    // Optionally, remove the products associated with this receipt
    // This would depend on the business logic - whether to keep products in inventory or remove them

    res.status(200).json({ id: req.params.id, message: 'Supplier receipt removed' });
}));

module.exports = router;