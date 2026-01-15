const express = require('express')  
const router = express.Router()  
const { protect } = require('../middleware/authMiddleware')  
const Cart = require('../models/Cart')  
const Product = require('../models/Product')  
  
// @desc    Get user's cart  
// @route   GET /api/cart  
// @access  Private  
router.get('/', protect, async (req, res) = 
  try {  
    let cart = await Cart.findOne({ user: req.user._id }).populate('items.product')  
    if (!cart) {  
      // Create an empty cart if it doesn't exist  
      cart = await Cart.create({ user: req.user._id, items: [] })  
    }  
    res.json(cart)  
  } catch (error) {  
    console.error(error)  
    res.status(500).json({ message: 'Server error' })  
  }  
})  
  
module.exports = router 
