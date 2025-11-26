const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const Sale = require('../models/Sale');
const Product = require('../models/Product');

// @desc    Get all sales
// @route   GET /api/sales
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    const sales = await Sale.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(sales);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Create a new sale and update product stock
// @route   POST /api/sales
// @access  Private

router.post('/', protect, async (req, res) => {
    const { cartItems, totalAmount } = req.body;

    if (cartItems && cartItems.length === 0) {
        res.status(400).json({ message: 'No items in cart' });
    } else {
        try {
            // Check if there is enough stock for each item before proceeding
            for (const item of cartItems) {
                const product = await Product.findById(item.product);
                if (product.stock < item.quantity) {
                    res.status(400).json({ message: `${product.name} is out of stock.` });
                    return; // Stop the function if any item is out of stock
                }
            }
            
            // First, create the new sale record
            const sale = new Sale({
                user: req.user._id,
                cartItems,
                totalAmount,
            });

            const createdSale = await sale.save();

            // Now, loop through each item in the cart and update the product stock
            for (const item of cartItems) {
                const product = await Product.findById(item.product);
                if (product) {
                    product.stock -= item.quantity;
                    await product.save();
                }
            }

            res.status(201).json(createdSale);
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: 'Server error' });
        }
    }
});

module.exports = router;