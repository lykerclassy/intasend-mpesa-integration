import { useState, useEffect, useRef } from 'react';
import axios from 'axios';

function App() {
  const [phone, setPhone] = useState('254');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('idle'); // idle, processing, waiting_pin, success, failed
  const [invoiceId, setInvoiceId] = useState(null);
  
  const pollInterval = useRef(null);

  const handlePayment = async (e) => {
    e.preventDefault();
    setStatus('processing');

    try {
      const res = await axios.post('http://localhost:5000/api/pay', {
        phone,
        amount: Number(amount)
      });

      if (res.data.success) {
        setInvoiceId(res.data.invoiceId);
        setStatus('waiting_pin');
      }
    } catch (err) {
      console.error(err);
      setStatus('failed');
    }
  };

  // Poll for status updates
  useEffect(() => {
    if (status === 'waiting_pin' && invoiceId) {
      pollInterval.current = setInterval(async () => {
        try {
          const res = await axios.get(`http://localhost:5000/api/status/${invoiceId}`);
          const currentStatus = res.data.status;

          console.log("Current Status:", currentStatus);

          if (currentStatus === 'COMPLETE') {
            setStatus('success');
            clearInterval(pollInterval.current);
          } else if (currentStatus === 'FAILED') {
            setStatus('failed');
            clearInterval(pollInterval.current);
          }
        } catch (error) {
          console.error("Polling error", error);
        }
      }, 2000);
    }
    return () => clearInterval(pollInterval.current);
  }, [status, invoiceId]);

  return (
    <div style={{ padding: '50px', fontFamily: 'sans-serif', maxWidth: '400px', margin: '0 auto' }}>
      <h2>IntaSend Checkout</h2>
      
      {status === 'success' ? (
        <div style={{ color: 'green', border: '1px solid green', padding: '20px', borderRadius: '8px' }}>
          <h3>✅ Payment Successful!</h3>
          <p>Thank you.</p>
          <button onClick={() => window.location.reload()}>Pay Again</button>
        </div>
      ) : (
        <form onSubmit={handlePayment} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <input 
            type="text" 
            value={phone} 
            onChange={e => setPhone(e.target.value)} 
            placeholder="2547..." 
            style={{ padding: '10px' }}
          />
          <input 
            type="number" 
            value={amount} 
            onChange={e => setAmount(e.target.value)} 
            placeholder="Amount" 
            style={{ padding: '10px' }}
          />
          <button 
            disabled={status === 'processing' || status === 'waiting_pin'}
            style={{ padding: '10px', background: '#000', color: '#fff', cursor: 'pointer' }}
          >
            {status === 'waiting_pin' ? 'Check your phone...' : 'Pay Now'}
          </button>
          {status === 'failed' && <p style={{color:'red'}}>Payment Failed</p>}
        </form>
      )}
    </div>
  );
}

export default App;