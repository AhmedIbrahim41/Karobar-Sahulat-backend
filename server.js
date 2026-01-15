// First, let's load our environment variables from a .env file.
// We'll create this .env file next! It holds sensitive data like passwords or special keys.
require('dotenv').config();

const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');

const app = express();

// --- Database Connection (Cached for Serverless) ---
let cachedDb = null;

const connectDB = async () => {
    if (cachedDb) {
        return cachedDb;
    }
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);
        console.log(`MongoDB Connected: ${conn.connection.host}`);
        cachedDb = conn;
        return conn;
    } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exit(1); // Keep this for local dev errors
    }
};

// --- Middleware Section ---
// Middleware are functions that run for every incoming request to our server.
// They can process the request before it reaches our main logic.

// This middleware tells Express to automatically parse incoming JSON data in requests.
// For example, if our mobile app sends data like {"name": "product1", "price": 100},
// this line makes it easy for our server to read that data.
app.use(express.json());


// This middleware enables CORS (Cross-Origin Resource Sharing).
// It's essential because our frontend (mobile/web app) will be running on a different
// address/port than our backend server, and without this, browsers would block the communication.
app.use(cors());

// Ensure DB is connected for every request (Serverless pattern)
app.use(async (req, res, next) => {
    await connectDB();
    next();
});

// Import our route files
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const salesRoutes = require('./routes/salesRoutes');
const supplierReceiptRoutes = require('./routes/supplierReceiptRoutes');

// Use the routes for their respective API paths
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/supplier-receipts', supplierReceiptRoutes);

// --- Server Configuration ---

// Define the port number our server will "listen" on.
// process.env.PORT means it will first try to get the port from environment variables (important for deployment later).
// If it doesn't find it there, it will default to 5000.
const PORT = process.env.PORT || 5000;

// --- Our First "Route" (API Endpoint) ---

// This defines what happens when someone makes a "GET" request to the root URL ('/').
// Think of a "GET" request as asking for information (like visiting a website URL).
// '/' means the very base address, e.g., http://localhost:5000/
// 'req' is the 'request' object (what the client sent to us).
// 'res' is the 'response' object (what we send back to the client).
app.get('/', (req, res) => {
    // We're telling the server to send back a simple text message.
    res.send('Karobar Sahulat Backend API is running!');
});

// --- Start the Server! ---

// Only listen if NOT running in Vercel (Vercel exports the app instead)
if (require.main === module) {
    // Connect to DB immediately for local dev
    connectDB().then(() => {
        app.listen(PORT, () => {
            // Once the server starts, this message will be printed in our terminal.
            console.log(`Server running on port ${PORT}`);
        });
    });
}

// Export for Vercel
module.exports = app;
