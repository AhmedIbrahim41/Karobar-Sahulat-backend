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
    // Map sales to ensure consistent field names for both Web POS and Mobile App
    const mappedSales = sales.map(sale => ({
      ...sale._doc,
      // Ensure both naming conventions are available
      cartItems: sale.cartItems.map(item => ({
        ...item,
        price: item.price,  // Make sure price field is available
      }))
    }));
    res.json(mappedSales);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get sales by customer name
// @route   GET /api/sales/customer/:customerName
// @access  Private
router.get('/customer/:customerName', protect, async (req, res) => {
  try {
    const { customerName } = req.params;
    const sales = await Sale.find({
      user: req.user._id,
      customerName: { $regex: customerName, $options: 'i' } // Case insensitive search
    }).sort({ createdAt: -1 });

    // Map sales to ensure consistent field names for both Web POS and Mobile App
    const mappedSales = sales.map(sale => ({
      ...sale._doc,
      // Ensure both naming conventions are available
      cartItems: sale.cartItems.map(item => ({
        ...item,
        price: item.price,  // Make sure price field is available
      }))
    }));
    res.json(mappedSales);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Create a new sale and update product stock
// @route   POST /api/sales
// @access  Private
router.post('/', protect, async (req, res) => {
  const { cartItems, totalAmount, customerName, paymentMethod = 'Cash', receiptId } = req.body;

  if (cartItems && cartItems.length === 0) {
    return res.status(400).json({ message: 'No items in cart' });
  }

  try {
    // Validate cart items
    if (!Array.isArray(cartItems)) {
      return res.status(400).json({ message: 'Cart items must be an array' });
    }

    // Check if there is enough stock for each item before proceeding
    for (const item of cartItems) {
      // Validate item structure
      if (!item.product || !item.quantity || !item.price || !item.name) {
        return res.status(400).json({ message: 'Each cart item must have product, quantity, price, and name' });
      }

      const product = await Product.findById(item.product);
      if (!product) {
        return res.status(400).json({ message: `Product with ID ${item.product} not found` });
      }

      if (product.quantity < item.quantity) {
        return res.status(400).json({ message: `${product.name} is out of stock. Available: ${product.quantity}, Requested: ${item.quantity}` });
      }
    }

    // Generate a unique receiptId if not provided or if it already exists
    let finalReceiptId = receiptId;
    if (!finalReceiptId) {
      finalReceiptId = `RCP-${Date.now()}`;
    } else {
      // Check if receiptId already exists
      let existingSale = await Sale.findOne({ receiptId: finalReceiptId });
      let counter = 1;
      while (existingSale) {
        finalReceiptId = `${receiptId}-${counter}`;
        existingSale = await Sale.findOne({ receiptId: finalReceiptId });
        counter++;
      }
    }

    // Prepare the sale record
    const sale = new Sale({
      user: req.user._id,
      cartItems,
      totalAmount,
      customerName: customerName || undefined, // Only set if provided
      paymentMethod,
      isPaid: paymentMethod === 'Cash', // Credit sales are not paid initially
      receiptId: finalReceiptId, // Use unique receiptId
      printed: false, // Receipt not printed yet
    });

    const createdSale = await sale.save();

    // Now, loop through each item in the cart and update the product stock
    for (const item of cartItems) {
      const product = await Product.findById(item.product);
      if (product) {
        product.quantity -= item.quantity;
        await product.save();
      }
    }

    res.status(201).json(createdSale);
  } catch (error) {
    console.error('Error creating sale:', error);
    // Check if it's a duplicate key error
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Duplicate receipt ID. Please try again.' });
    }
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Update sale payment status
// @route   PATCH /api/sales/:id/payment-status
// @access  Private
router.patch('/:id/payment-status', protect, async (req, res) => {
  try {
    const { isPaid } = req.body;
    const sale = await Sale.findOne({ _id: req.params.id, user: req.user._id });

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    sale.isPaid = isPaid;
    await sale.save();

    res.json(sale);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Get all unpaid credit sales (dues)
// @route   GET /api/sales/dues
// @access  Private
router.get('/dues', protect, async (req, res) => {
  try {
    const dues = await Sale.find({
      user: req.user._id,
      paymentMethod: 'Credit',
      isPaid: false
    }).sort({ createdAt: -1 });

    // Map sales to ensure consistent field names for both Web POS and Mobile App
    const mappedDues = dues.map(sale => ({
      ...sale._doc,
      // Ensure both naming conventions are available
      cartItems: sale.cartItems.map(item => ({
        ...item,
        price: item.price,  // Make sure price field is available
      }))
    }));
    res.json(mappedDues);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @desc    Update receipt print status
// @route   PATCH /api/sales/:id/print-status
// @access  Private
router.patch('/:id/print-status', protect, async (req, res) => {
  try {
    const { printed } = req.body;
    const sale = await Sale.findOne({ _id: req.params.id, user: req.user._id });

    if (!sale) {
      return res.status(404).json({ message: 'Sale not found' });
    }

    sale.printed = printed;
    await sale.save();

    res.json(sale);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;