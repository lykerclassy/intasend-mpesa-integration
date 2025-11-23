Master Integration Guide (IntaSend M-Pesa + Real-Time Status)
Architecture Overview This integration uses a Hybrid Status Check system to ensure 100% reliability.

STK Push: Frontend triggers the payment.

Webhook (Passive): IntaSend sends a notification when payment completes.

Smart Polling (Active/Self-Healing): The Frontend asks the Backend status every 2 seconds. If the Backend sees "PENDING", it actively queries IntaSend API to check if the Webhook was missed. This ensures the user never gets stuck.

Step 1: Backend Setup (Node.js/Express)
Library: intasend-node

Mode: Live (Production)

Critical Logic (index.js):

The Challenge: IntaSend verifies your URL by sending a challenge string. You MUST reply with that string immediately.

The Smart Check: Inside the status route, if the DB says PENDING, we force an API check to IntaSend.

JavaScript

// Key Snippet: The Smart Polling Logic
app.get('/api/status/:invoiceId', async (req, res) => {
    let txn = await Transaction.findOne({ invoiceId: req.params.invoiceId });
    
    // SELF-HEALING: If DB is stale, fetch fresh data from IntaSend
    if (txn.status === 'PENDING') {
        const remoteStatus = await intasend.collection().status(req.params.invoiceId);
        if (remoteStatus.invoice.state !== txn.status) {
            txn.status = remoteStatus.invoice.state;
            await txn.save(); // Update DB
        }
    }
    res.json({ status: txn.status });
});
Step 2: Frontend Logic (React)
Flow:

User clicks Pay.

App receives invoiceId.

useEffect starts a setInterval (polling) every 2 seconds.

It hits /api/status/:invoiceId.

Once it receives COMPLETE or FAILED, it stops polling.

Step 3: Webhook Verification (The "Challenge")
When setting up the webhook in the IntaSend Dashboard:

URL: https://your-domain.com/api/webhook

IntaSend sends { challenge: "random_string" }.

Your server replies "random_string".

IntaSend marks the webhook as Active.