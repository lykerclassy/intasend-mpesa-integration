# intasend-mpesa-integration
This is the "Gold Standard" documentation for your project. Save this locally as `INTEGRATION_GUIDE.md` or keep it in your notes. It covers the exact "Self-Healing" architecture that just worked for you.

-----

### 1\. Master Integration Guide (IntaSend M-Pesa + Real-Time Status)

**Architecture Overview**
This integration uses a **Hybrid Status Check** system to ensure 100% reliability.

1.  **STK Push:** Frontend triggers the payment.
2.  **Webhook (Passive):** IntaSend sends a notification when payment completes.
3.  **Smart Polling (Active/Self-Healing):** The Frontend asks the Backend status every 2 seconds. If the Backend sees "PENDING", it actively queries IntaSend API to check if the Webhook was missed. **This ensures the user never gets stuck.**

#### **Step 1: Backend Setup (Node.js/Express)**

  * **Library:** `intasend-node`
  * **Mode:** Live (Production)

**Critical Logic (index.js):**

  * **The Challenge:** IntaSend verifies your URL by sending a `challenge` string. You MUST reply with that string immediately.
  * **The Smart Check:** Inside the status route, if the DB says `PENDING`, we force an API check to IntaSend.

<!-- end list -->

```javascript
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
```

#### **Step 2: Frontend Logic (React)**

  * **Flow:**
    1.  User clicks Pay.
    2.  App receives `invoiceId`.
    3.  `useEffect` starts a `setInterval` (polling) every 2 seconds.
    4.  It hits `/api/status/:invoiceId`.
    5.  Once it receives `COMPLETE` or `FAILED`, it stops polling.

#### **Step 3: Webhook Verification (The "Challenge")**

When setting up the webhook in the IntaSend Dashboard:

1.  URL: `https://your-domain.com/api/webhook`
2.  IntaSend sends `{ challenge: "random_string" }`.
3.  Your server replies `"random_string"`.
4.  IntaSend marks the webhook as **Active**.

-----

### 2\. README.md

Create a file named `README.md` in your root folder and paste this content.

````markdown
# IntaSend M-Pesa Integration (MERN Stack)

A production-ready payment integration using the IntaSend API. This project features a **Self-Healing Architecture** that guarantees real-time payment status updates, even if webhooks are delayed or lost.

## 🚀 Features

-   **M-Pesa STK Push:** Seamless mobile payments.
-   **Smart Polling (Self-Healing):** The system actively queries the Payment Gateway if status updates are missing, ensuring 100% reliability.
-   **Webhook Challenge Handler:** Automatically handles IntaSend's URL verification challenge.
-   **Live/Production Ready:** Configured for the IntaSend Live environment.

## 🛠 Tech Stack

-   **Frontend:** React, Vite, Axios
-   **Backend:** Node.js, Express
-   **Database:** MongoDB (Mongoose)
-   **Payment:** IntaSend Node SDK

## ⚙️ Configuration

### 1. Environment Variables
Create a `.env` file in the `server` directory:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/intasend_db

# INTASEND LIVE KEYS
INTASEND_PUB_KEY=ISPubKey_live_YOUR_KEY_HERE
INTASEND_SECRET_KEY=ISSecretKey_live_YOUR_KEY_HERE
````

### 2\. Installation

**Backend:**

```bash
cd server
npm install
node index.js
```

**Frontend:**

```bash
cd client
npm install
npm run dev
```

## 🧪 Testing with Ngrok (For Webhooks)

To receive webhooks on localhost:

1.  Start the backend: `node index.js`
2.  Expose port 5000: `ngrok http 5000`
3.  Copy the HTTPS URL (e.g., `https://xyz.ngrok-free.app`).
4.  Go to **IntaSend Dashboard \> Settings \> Webhooks**.
5.  Add Endpoint: `https://xyz.ngrok-free.app/api/webhook`.

## 📝 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/pay` | Initiates M-Pesa STK Push. Returns `invoiceId`. |
| `POST` | `/api/webhook` | Handles IntaSend Verification Challenge & Status Updates. |
| `GET` | `/api/status/:id` | Checks status. **Triggers Self-Healing** if status is PENDING. |

## 🛡️ License

This project is open source.

````

---

### 3. .gitignore

Create a file named `.gitignore` in your **ROOT** folder. This is critical to ensure you don't upload your API keys to GitHub.

```text
# Dependencies
node_modules/
package-lock.json
yarn.lock

# Environment Variables (CRITICAL)
.env
.env.local
.env.*.local
*.env

# Build Output
dist/
build/
out/

# Logs
logs
*.log
npm-debug.log*
yarn-debug.log*

# System Files
.DS_Store
Thumbs.db

# IDE Settings
.vscode/
.idea/

# IntaSend specific logs (if any)
intasend.log
````

-----

### Next Step for You

Now that this is working perfectly:

1.  Initialize Git: `git init`
2.  Add files: `git add .`
3.  Commit: `git commit -m "Complete IntaSend Integration with Self-Healing Polling"`
4.  Push to your GitHub repository.

You now have a professional-grade payment system\!