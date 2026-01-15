const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const asyncHandler = require('express-async-handler');
const { protect } = require('../middleware/authMiddleware');
const Tesseract = require('tesseract.js');
const XLSX = require('xlsx');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

// =========================================================
// AI EXTRACTION - DIRECTLY IN ROUTES (USING TESSERACT OCR)
// =========================================================

// Image/PDF extraction using Tesseract OCR
router.post('/extract', protect, asyncHandler(async (req, res) => {
    console.log('Tesseract OCR extraction endpoint called');
    const { base64Data, mimeType } = req.body;

    console.log('Request body received:', {
        hasBase64Data: !!base64Data,
        mimeType: mimeType,
        base64Length: base64Data ? base64Data.length : 0
    });

    if (!base64Data || !mimeType) {
        console.log('Missing file data or MIME type');
        return res.status(400).json({ message: 'Missing file data or MIME type.' });
    }

    try {
        // Create a temporary file from base64 data
        const buffer = Buffer.from(base64Data, 'base64');
        const tempFileName = `temp_${uuidv4()}.${mimeType.includes('pdf') ? 'pdf' : 'png'}`;
        const tempFilePath = path.join(__dirname, '..', 'temp', tempFileName);

        // Ensure temp directory exists
        const tempDir = path.join(__dirname, '..', 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        // Write the buffer to a temporary file
        fs.writeFileSync(tempFilePath, buffer);

        // Perform OCR using Tesseract
        const result = await Tesseract.recognize(
            tempFilePath,
            'eng',
            {
                logger: m => console.log(m),
            }
        );

        // Clean up the temporary file
        fs.unlinkSync(tempFilePath);

        // Extract product information from OCR text
        const extractedText = result.data.text;
        console.log('OCR extracted text:', extractedText);

        // Parse the extracted text to identify products
        const products = parseProductsFromText(extractedText);

        console.log('Tesseract OCR extraction successful, products found:', products.length);
        return res.status(200).json({
            message: 'Products extracted successfully using OCR.',
            products: products
        });

    } catch (error) {
        console.error('Tesseract OCR Error:', error.message);
        return res.status(500).json({
            message: 'OCR extraction failed. Please try again.',
            error: error.message
        });
    }
}));

// Tesseract OCR extraction method
const extractWithTesseract = asyncHandler(async (req, res) => {
    console.log('Using Tesseract OCR for extraction');
    const { base64Data, mimeType } = req.body;

    if (!base64Data || !mimeType) {
        console.log('Missing file data or MIME type');
        return res.status(400).json({ message: 'Missing file data or MIME type.' });
    }

    try {
        // Create a temporary file from base64 data
        const buffer = Buffer.from(base64Data, 'base64');
        const tempFileName = `temp_${uuidv4()}.${mimeType.includes('pdf') ? 'pdf' : 'png'}`;
        const tempFilePath = path.join(__dirname, '..', 'temp', tempFileName);

        // Ensure temp directory exists
        const tempDir = path.join(__dirname, '..', 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        // Write the buffer to a temporary file
        fs.writeFileSync(tempFilePath, buffer);

        // Perform OCR using Tesseract
        const result = await Tesseract.recognize(
            tempFilePath,
            'eng',
            {
                logger: m => console.log(m),
            }
        );

        // Clean up the temporary file
        fs.unlinkSync(tempFilePath);

        // Extract product information from OCR text
        const extractedText = result.data.text;
        console.log('OCR extracted text:', extractedText);

        // Parse the extracted text to identify products
        const products = parseProductsFromText(extractedText);

        console.log('Tesseract OCR extraction successful, products found:', products.length);
        return res.status(200).json({
            message: 'Products extracted successfully using OCR.',
            products: products
        });

    } catch (error) {
        console.error('Tesseract OCR Error:', error.message);
        return res.status(500).json({
            message: 'OCR extraction failed. Please try again.',
            error: error.message
        });
    }
});

// Function to parse products from OCR text
function parseProductsFromText(text) {
    // This is a simplified parser - in a real implementation, you'd want more sophisticated parsing
    const lines = text.split(/\r?\n/);
    const products = [];

    // Regular expressions to identify product patterns
    const productRegex = /([A-Za-z\s]+?)\s+([\d,]+\.?\d*)\s+([\d,]+\.?\d*)/g;
    const namePriceQtyRegex = /([A-Za-z\s]+?)\s+([\d,]+\.?\d*)\s+(\d+)/;

    lines.forEach(line => {
        line = line.trim();
        if (!line) return;

        // Try to match product patterns
        const matches = namePriceQtyRegex.exec(line);
        if (matches) {
            const name = matches[1].trim();
            const costPrice = parseFloat(matches[2].replace(/,/g, ''));
            const quantity = parseInt(matches[3]);

            if (name && !isNaN(costPrice) && !isNaN(quantity)) {
                products.push({
                    name: name,
                    costPrice: costPrice,
                    quantity: quantity
                });
            }
        }
    });

    // If the simple regex didn't work, try a more general approach
    if (products.length === 0) {
        // Look for common product-related keywords and patterns
        const words = text.split(/\s+/);
        for (let i = 0; i < words.length - 2; i++) {
            const word = words[i];
            const nextWord = words[i + 1];
            const nextNextWord = words[i + 2];

            // Check if nextWord and nextNextWord are numbers (price and quantity)
            const price = parseFloat(nextWord.replace(/,/g, ''));
            const qty = parseInt(nextNextWord);

            if (!isNaN(price) && !isNaN(qty)) {
                products.push({
                    name: word,
                    costPrice: price,
                    quantity: qty
                });
            }
        }
    }

    return products;
}

// File parsing for structured formats (CSV, Excel)
router.post('/parse-file', protect, asyncHandler(async (req, res) => {
    console.log('Parse structured file endpoint called');
    const { base64Data, mimeType, fileName } = req.body;

    if (!base64Data || !mimeType || !fileName) {
        console.log('Missing file data, MIME type, or file name');
        return res.status(400).json({ message: 'Missing required file information.' });
    }

    try {
        // Create a temporary file from base64 data
        const buffer = Buffer.from(base64Data, 'base64');
        const tempFileName = `temp_${uuidv4()}_${fileName}`;
        const tempFilePath = path.join(__dirname, '..', 'temp', tempFileName);

        // Ensure temp directory exists
        const tempDir = path.join(__dirname, '..', 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        // Write the buffer to a temporary file
        fs.writeFileSync(tempFilePath, buffer);

        let products = [];

        if (mimeType.includes('csv') || fileName.toLowerCase().endsWith('.csv')) {
            // Parse CSV file
            products = await parseCSVFile(tempFilePath);
        } else if (mimeType.includes('excel') || mimeType.includes('spreadsheet') ||
                   fileName.toLowerCase().endsWith('.xlsx') || fileName.toLowerCase().endsWith('.xls')) {
            // Parse Excel file
            products = await parseExcelFile(tempFilePath);
        } else {
            // Clean up the temporary file
            fs.unlinkSync(tempFilePath);
            return res.status(400).json({ message: 'Unsupported file format. Please upload CSV or Excel files.' });
        }

        // Clean up the temporary file
        fs.unlinkSync(tempFilePath);

        console.log('File parsing successful, products found:', products.length);
        return res.status(200).json({
            message: 'Products extracted successfully from structured file.',
            products: products
        });

    } catch (error) {
        console.error('File parsing Error:', error.message);
        return res.status(500).json({
            message: 'File parsing failed. Please check the file format and try again.',
            error: error.message
        });
    }
}));

// Function to parse CSV files
async function parseCSVFile(filePath) {
    return new Promise((resolve, reject) => {
        const products = [];
        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (row) => {
                // Look for common column names that might contain product information
                const name = row.name || row.Name || row.product || row.Product || row['Product Name'] || row['product name'] || '';
                const costPriceStr = row.costPrice || row['Cost Price'] || row['cost price'] || row.price || row.Price || row['Price'] || row['Unit Price'] || row['unit price'] || '';
                const quantityStr = row.quantity || row.Quantity || row.qty || row.Qty || row['Quantity'] || row['Stock'] || row['stock'] || '';

                // Convert to numbers
                const costPrice = parseFloat(costPriceStr.toString().replace(/,/g, ''));
                const quantity = parseInt(quantityStr);

                if (name && !isNaN(costPrice) && !isNaN(quantity)) {
                    products.push({
                        name: name,
                        costPrice: costPrice,
                        quantity: quantity
                    });
                }
            })
            .on('end', () => {
                resolve(products);
            })
            .on('error', (error) => {
                reject(error);
            });
    });
}

// Function to parse Excel files
async function parseExcelFile(filePath) {
    try {
        const workbook = XLSX.readFile(filePath);
        const sheetName = workbook.SheetNames[0]; // Use the first sheet
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet);

        const products = [];

        jsonData.forEach(row => {
            // Look for common field names that might contain product information
            const name = row.name || row.Name || row.product || row.Product || row['Product Name'] || row['product name'] || '';
            const costPriceStr = row.costPrice || row['Cost Price'] || row['cost price'] || row.price || row.Price || row['Price'] || row['Unit Price'] || row['unit price'] || '';
            const quantityStr = row.quantity || row.Quantity || row.qty || row.Qty || row['Quantity'] || row['Stock'] || row['stock'] || '';

            // Convert to numbers
            const costPrice = parseFloat(costPriceStr.toString().replace(/,/g, ''));
            const quantity = parseInt(quantityStr);

            if (name && !isNaN(costPrice) && !isNaN(quantity)) {
                products.push({
                    name: name,
                    costPrice: costPrice,
                    quantity: quantity
                });
            }
        });

        return products;
    } catch (error) {
        throw error;
    }
}

// =========================================================
// CRUD OPERATIONS - DIRECTLY IN ROUTES
// =========================================================

// Get all products
router.get('/', protect, asyncHandler(async (req, res) => {
    const products = await Product.find({ user: req.user.id });

    const mappedProducts = products.map(p => ({
        _id: p._id,
        name: p.name,
        sellingPrice: p.sellingPrice,  // Original field name for Web POS
        quantity: p.quantity,          // Original field name for Web POS
        price: p.sellingPrice,         // Mapped field name for mobile app
        stock: p.quantity,             // Mapped field name for mobile app
        category: p.category,
        costPrice: p.costPrice,
        description: p.description
    }));

    res.status(200).json(mappedProducts);
}));

// Create new product
router.post('/', protect, asyncHandler(async (req, res) => {
    const { name, costPrice, sellingPrice, quantity, description, category } = req.body;

    if (!name || !sellingPrice || !quantity) {
        return res.status(400).json({ message: 'Please include name, selling price, and quantity.' });
    }

    const product = await Product.create({
        user: req.user.id,
        name,
        costPrice: costPrice || 0,
        sellingPrice,
        quantity,
        description: description || '',
        category: category || 'General',
    });

    res.status(201).json(product);
}));

// Update product
router.put('/:id', protect, asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);

    if (!product) {
        return res.status(404).json({ message: 'Product not found' });
    }

    if (product.user.toString() !== req.user.id) {
        return res.status(401).json({ message: 'Not authorized to update this product' });
    }

    const updateFields = {
        name: req.body.name || product.name,
        sellingPrice: req.body.sellingPrice !== undefined ? req.body.sellingPrice : (req.body.price !== undefined ? req.body.price : product.sellingPrice),
        quantity: req.body.quantity !== undefined ? req.body.quantity : (req.body.stock !== undefined ? req.body.stock : product.quantity),
        category: req.body.category || product.category,
        costPrice: req.body.costPrice !== undefined ? req.body.costPrice : product.costPrice,
    };

    const updatedProduct = await Product.findByIdAndUpdate(
        req.params.id,
        updateFields,
        { new: true }
    );

    res.status(200).json(updatedProduct);
}));

// Update product quantity
router.patch('/:id/quantity', protect, asyncHandler(async (req, res) => {
    const { quantity } = req.body;

    if (typeof quantity !== 'number' || quantity < 0) {
        return res.status(400).json({ message: 'Valid quantity is required' });
    }

    const product = await Product.findById(req.params.id);

    if (!product) {
        return res.status(404).json({ message: 'Product not found' });
    }

    if (product.user.toString() !== req.user.id) {
        return res.status(401).json({ message: 'Not authorized to update this product' });
    }

    const updatedProduct = await Product.findByIdAndUpdate(
        req.params.id,
        { quantity: quantity },
        { new: true }
    );

    res.status(200).json(updatedProduct);
}));

// Search products
router.get('/search', protect, asyncHandler(async (req, res) => {
    const { q } = req.query;

    if (!q) {
        return res.status(400).json({ message: 'Search query is required' });
    }

    const products = await Product.find({
        user: req.user.id,
        $or: [
            { name: { $regex: q, $options: 'i' } },
            { category: { $regex: q, $options: 'i' } }
        ]
    });

    const mappedProducts = products.map(p => ({
        _id: p._id,
        name: p.name,
        sellingPrice: p.sellingPrice,  // Original field name for Web POS
        quantity: p.quantity,          // Original field name for Web POS
        price: p.sellingPrice,         // Mapped field name for mobile app
        stock: p.quantity,             // Mapped field name for mobile app
        category: p.category,
        costPrice: p.costPrice,
        description: p.description
    }));

    res.status(200).json(mappedProducts);
}));

// Delete product
router.delete('/:id', protect, asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);

    if (!product) {
        return res.status(404).json({ message: 'Product not found' });
    }

    if (product.user.toString() !== req.user.id) {
        return res.status(401).json({ message: 'Not authorized to delete this product' });
    }

    await Product.deleteOne({ _id: req.params.id });
    res.status(200).json({ id: req.params.id, message: 'Product removed' });
}));

// =========================================================
// PRE-BUILT & EXTRACTION SAVE LOGIC - DIRECTLY IN ROUTES
// =========================================================

// Get pre-built products
router.get('/pre-built', protect, asyncHandler(async (req, res) => {
    const categoriesQuery = req.query.categories;
    if (!categoriesQuery) {
        return res.status(400).json({ message: "No categories provided." });
    }

    const categories = categoriesQuery.split(',');

    const dummyProducts = {
        'General Store': [
            { name: 'Surf Excel Detergent (1kg)', price: 450, costPrice: 380, category: 'General Store', quantity: 15 },
            { name: 'Dalda Cooking Oil (1L)', price: 620, costPrice: 550, category: 'General Store', quantity: 10 },
            { name: 'Lux Soap (4-pack)', price: 300, costPrice: 250, category: 'General Store', quantity: 20 },
            { name: 'Tea Whitener (Small)', price: 180, costPrice: 150, category: 'General Store', quantity: 35 },
        ],
        'Groceries': [
            { name: 'Basmati Rice (5kg)', price: 1500, costPrice: 1350, category: 'Groceries', quantity: 8 },
            { name: 'Chana Daal (1kg)', price: 350, costPrice: 300, category: 'Groceries', quantity: 12 },
            { name: 'Sugar (1kg)', price: 140, costPrice: 130, category: 'Groceries', quantity: 50 },
            { name: 'Flour (Atta) 10kg', price: 1200, costPrice: 1100, category: 'Groceries', quantity: 15 },
        ]
        // Add more categories as needed
    };

    let selectedProducts = [];
    categories.forEach(cat => {
        const productList = dummyProducts[cat.trim()];
        if (productList) {
            selectedProducts.push(...productList.map(p => ({
                name: p.name,
                price: p.price,
                costPrice: p.costPrice,
                category: p.category,
                quantity: p.quantity
            })));
        }
    });

    res.status(200).json(selectedProducts);
}));

// Save pre-built products
router.post('/quick-save', protect, asyncHandler(async (req, res) => {
    const { products } = req.body;
    if (!products || !Array.isArray(products) || products.length === 0) {
        return res.status(400).json({ message: 'No products provided for saving.' });
    }

    const productsToInsert = products.map(p => ({
        user: req.user.id,
        name: p.name,
        sellingPrice: p.price,
        costPrice: p.costPrice || 0,
        quantity: p.quantity || 10,
        category: p.category || 'General',
        description: `Pre-built product from ${p.category} category.`,
    }));

    const result = await Product.insertMany(productsToInsert);
    res.status(201).json({
        message: `${result.length} products added successfully!`,
        count: result.length
    });
}));

// Save extracted products
router.post('/save-extracted', protect, asyncHandler(async (req, res) => {
    const { products } = req.body;

    if (!products || !Array.isArray(products) || products.length === 0) {
        return res.status(400).json({ message: 'No products provided for saving.' });
    }

    const productsToInsert = products.map(p => ({
        user: req.user.id,
        name: p.name,
        costPrice: p.costPrice || 0,
        sellingPrice: p.sellingPrice,
        quantity: p.quantity,
        category: p.category || 'Extracted',
        description: 'Product added via AI extraction.',
    }));

    const result = await Product.insertMany(productsToInsert);
    res.status(201).json({
        message: `${result.length} extracted products added to inventory!`,
        count: result.length
    });
}));

module.exports = router;