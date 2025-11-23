require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const IntaSend = require('intasend-node');

const app = express();
app.use(cors());
app.use(express.json());

// ============================================================
// 1. CONFIGURATION
// ============================================================

// Initialize IntaSend in LIVE MODE (false = Production)
// Make sure your .env has keys starting with ISPubKey_live_...
const intasend = new IntaSend(
    process.env.INTASEND_PUB_KEY,
    process.env.INTASEND_SECRET_KEY,
    false // 🚨 FALSE = LIVE/PRODUCTION MODE
);

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('✅ MongoDB Connected'))
    .catch(err => console.error('❌ MongoDB Error:', err));

// Database Schema
const TransactionSchema = new mongoose.Schema({
    phone: String,
    amount: Number,
    invoiceId: String,
    status: { type: String, default: 'PENDING' }, // PENDING, PROCESSING, COMPLETE, FAILED
    apiRef: String,
    timestamp: { type: Date, default: Date.now }
});
const Transaction = mongoose.model('Transaction', TransactionSchema);


// ============================================================
// 2. ROUTE: WEBHOOK (HANDLE CHALLENGE + UPDATES)
// ============================================================
app.post('/api/webhook', async (req, res) => {
    const payload = req.body;
    
    // A. Handle Verification Challenge (Required by IntaSend)
    if (payload.challenge) {
        console.log(`🔐 Webhook Challenge Received: ${payload.challenge}`);
        return res.send(payload.challenge);
    }

    // B. Handle Payment Status Updates
    if (payload.invoice_id && payload.state) {
        const { invoice_id, state } = payload;
        
        await Transaction.findOneAndUpdate(
            { invoiceId: invoice_id },
            { status: state }
        );
        console.log(`📩 Webhook Update: ${invoice_id} is now ${state}`);
    }

    res.send('OK');
});


// ============================================================
// 3. ROUTE: INITIATE PAYMENT (STK PUSH)
// ============================================================
app.post('/api/pay', async (req, res) => {
    const { phone, amount } = req.body;
    console.log(`👉 Initiating LIVE Payment: ${phone} for KES ${amount}`);

    try {
        const collection = intasend.collection();
        const apiRef = `ORDER-${Date.now()}`;

        // Trigger M-Pesa Prompt
        const response = await collection.mpesaStkPush({
            first_name: "Customer",
            last_name: "User",
            email: "user@example.com",
            phone_number: phone,
            amount: amount,
            api_ref: apiRef
        });

        // Capture Invoice ID
        const invoiceId = response.invoice.invoice_id;

        // Save PENDING transaction to DB
        const newTxn = new Transaction({
            phone,
            amount,
            invoiceId: invoiceId,
            apiRef: apiRef,
            status: 'PENDING'
        });
        await newTxn.save();

        res.json({ success: true, invoiceId: invoiceId });

    } catch (error) {
        // --- BUFFER ERROR DECODER ---
        let errorMessage = "Payment Failed";
        
        if (error.body) {
            errorMessage = error.body.toString('utf8');
        } else if (error.response && error.response.body) {
            errorMessage = error.response.body.toString('utf8');
        } else {
            errorMessage = error.message || error.toString();
        }

        console.error("❌ API Error:", errorMessage);
        res.status(500).json({ success: false, error: errorMessage });
    }
});


// ============================================================
// 4. ROUTE: SMART STATUS CHECK (SELF-HEALING)
// ============================================================
app.get('/api/status/:invoiceId', async (req, res) => {
    const { invoiceId } = req.params;

    try {
        // A. Check Local DB
        let txn = await Transaction.findOne({ invoiceId });
        if (!txn) return res.status(404).json({ status: 'UNKNOWN' });

        // B. If DB says PENDING, actively ask IntaSend 
        // (This fixes the issue where Webhooks are lost/delayed)
        if (txn.status === 'PENDING' || txn.status === 'PROCESSING') {
            try {
                console.log(`🔍 Verifying status with IntaSend API for: ${invoiceId}`);
                
                const collection = intasend.collection();
                const response = await collection.status(invoiceId);
                const actualState = response.invoice.state; // e.g., 'COMPLETE'

                // If IntaSend says it's done, update our DB immediately
                if (actualState !== txn.status) {
                    txn.status = actualState;
                    await txn.save();
                    console.log(`✅ Self-Healed: Database manually updated to ${actualState}`);
                }
            } catch (apiError) {
                console.error("⚠️ Failed to reach IntaSend API, returning local DB status.");
            }
        }

        // C. Return Final Status
        res.json({ status: txn.status });

    } catch (err) {
        console.error("Server Error:", err);
        res.status(500).json({ error: 'Server Error' });
    }
});

const PORT = 5000;
app.listen(PORT, () => console.log(`🚀 IntaSend LIVE Server running on port ${PORT}`));