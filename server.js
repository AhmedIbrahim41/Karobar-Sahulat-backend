// First, let's load our environment variables from a .env file.
// We'll create this .env file next! It holds sensitive data like passwords or special keys.
require('dotenv').config();

const mongoose = require('mongoose');

// Function to connect to the database
const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGO_URI);
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    }
};

// Call the function to connect
connectDB();


// Now, we bring in the Express library. Think of 'require' like 'importing' a tool.
const express = require('express');

// We create an 'app' instance of Express. This 'app' is our entire web application.
const app = express();
app.use(express.json());
// We also bring in the 'cors' library.
const cors = require('cors');

// --- Middleware Section ---
// Middleware are functions that run for every incoming request to our server.
// They can process the request before it reaches our main logic.

// This middleware tells Express to automatically parse incoming JSON data in requests.
// For example, if our mobile app sends data like {"name": "product1", "price": 100},
// this line makes it easy for our server to read that data.


// This middleware enables CORS (Cross-Origin Resource Sharing).
// It's essential because our frontend (mobile/web app) will be running on a different
// address/port than our backend server, and without this, browsers would block the communication.
app.use(cors());
// Import our route files
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
// ... after other imports
const salesRoutes = require('./routes/salesRoutes');

// Use the routes for their respective API paths
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
// ... after other app.use() statements
app.use('/api/sales', salesRoutes);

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

// This is the command that makes our Express 'app' start listening for incoming requests
// on the specified PORT.
app.listen(PORT, () => {
    // Once the server starts, this message will be printed in our terminal.
    console.log(`Server running on port ${PORT}`);
});
