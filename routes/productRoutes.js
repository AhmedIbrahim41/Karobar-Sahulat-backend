const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const Product = require('../models/Product'); // Import our Product model

// @desc    Fetch all products
// @route   GET /api/products
router.get('/', async (req, res) => {
    try {
        const products = await Product.find({});
        res.json(products);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// Add this new route below your existing router.get('/')
// @desc    Get low stock products
// @route   GET /api/products/low-stock
// @access  Private

router.get('/low-stock', protect, async (req, res) => {
  const lowStockThreshold = 5; // You can change this value
  try {
    const lowStockProducts = await Product.find({ stock: { $lt: lowStockThreshold } });
    console.log('Low Stock Products:', lowStockProducts); // Add this line
    res.json(lowStockProducts);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error' });
  }

});

// Add this new route below your other router.get('/') routes
// @desc    Get pre-built product lists by category
// @route   GET /api/products/pre-built
// @access  Private
router.get('/pre-built', protect, async (req, res) => {
    console.log('Backend received query:', req.query); // Add this line
    const { categories } = req.query; // Expects a comma-separated string of categories

    if (!categories) {
        return res.status(400).json({ message: 'No categories provided.' });
    }

    const categoryList = categories.split(',');
    let products = [];

    // This is where you would call an external API or a local data source
    // For now, we will use a dummy data set
    const dummyData = [
        { name: 'Dalda Cooking Oil', price: 650, category: 'General Store' },
        { name: 'National Red Chilli Powder', price: 280, category: 'General Store' },
        { name: 'Surf Excel Detergent', price: 550, category: 'General Store' },
        { name: 'Ketchup Bottle', price: 150, category: 'General Store' },
        { name: 'Vinegar Bottle', price: 80, category: 'General Store' },
        { name: 'Haier Inverter AC', price: 145000, category: 'Electronics' },
        { name: 'itel Mobile Phone', price: 25000, category: 'Electronics' },
    ];

    // Filter dummy data based on the requested categories
    for (const category of categoryList) {
        products = products.concat(dummyData.filter(p => p.category === category.trim()));
    }

    res.json(products);
});

// POST /api/products/quick-save
// Route to receive and save the list of pre-built products
// =========================================================
// POST /api/products/quick-save (Batch Save Inventory with Duplicate Check)
// =========================================================
router.post('/quick-save', protect, async (req, res) => {
    try {
        const productsToSave = req.body;
        const savedProducts = [];
        let skippedCount = 0; // Counter for products already in the inventory

        for (const productData of productsToSave) {
            if (!productData.name || !productData.price || !productData.category) {
                continue; 
            }
            
            // CRITICAL FIX: Check if a product with the same name already exists for this user
            // This relies on the compound index (name + user) in your Product model
            const existingProduct = await Product.findOne({
                name: productData.name,
                user: req.user.id, // Ensure uniqueness is checked per user
            });

            if (existingProduct) {
                skippedCount++;
                continue; // Skip creation if the product already exists
            }

            // Create a new product instance only if it doesn't exist
            const newProduct = new Product({
                name: productData.name,
                price: productData.price,
                stock: productData.stock || 0, // Default stock to 0 if not provided
                category: productData.category,
                user: req.user.id, // Assign the product to the logged-in user
            });

            const savedProduct = await newProduct.save();
            savedProducts.push(savedProduct);
        }

        let message = '';
        if (savedProducts.length > 0) {
             message += `${savedProducts.length} new products saved successfully.`;
        }
        if (skippedCount > 0) {
             message += ` ${skippedCount} items were already in your inventory and were skipped.`;
        }

        if (!message) {
            return res.status(400).json({ message: 'No valid products were provided or all already exist.' });
        }

        res.status(201).json({ 
            message: message,
            products: savedProducts 
        });

    } catch (error) {
        console.error('Error saving quick-add products:', error);
        res.status(500).json({ message: 'Server error during batch product save.' });
    }
});
// @desc    Create a new product
// @route   POST /api/products
router.post('/', async (req, res) => {
    // Here you would add logic to get the user ID from the token
    // For simplicity, we'll assume a user ID for now
    const { name, price, countInStock } = req.body;
    const userId = '66d02b5f1a5f6brr2164478d10b'; // A dummy user ID for now, replace with a real one later

    try {
        const product = new Product({
            user: userId,
            name,
            price,
            countInStock
        });

        const createdProduct = await product.save();
        res.status(201).json(createdProduct);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});
// 4. PUT /api/products/:id (Update a specific product)
// =========================================================
router.put('/:id', protect, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({ message: 'Product not found.' });
        }

        // Check if the logged-in user owns the product
        if (product.user.toString() !== req.user.id) {
            return res.status(401).json({ message: 'User not authorized to update this product.' });
        }

        const updatedProduct = await Product.findByIdAndUpdate(
            req.params.id,
            req.body, // The new data sent from the frontend
            { new: true, runValidators: true } // Return the new document and run schema validation
        );

        res.status(200).json(updatedProduct);
    } catch (error) {
        console.error('Error updating product:', error);
        res.status(500).json({ message: 'Server error during product update.' });
    }
});


// =========================================================
// 5. DELETE /api/products/:id (Delete a specific product)
// =========================================================
router.delete('/:id', protect, async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({ message: 'Product not found.' });
        }

        // Check if the logged-in user owns the product
        if (product.user.toString() !== req.user.id) {
            return res.status(401).json({ message: 'User not authorized to delete this product.' });
        }

        await Product.findByIdAndDelete(req.params.id);

        res.status(200).json({ id: req.params.id, message: 'Product successfully removed from inventory.' });
    } catch (error) {
        console.error('Error deleting product:', error);
        res.status(500).json({ message: 'Server error during product deletion.' });
    }
});


module.exports = router;


