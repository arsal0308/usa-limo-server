require('dotenv').config();
const express = require('express');
const cors = require('cors');
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3001;

// ── MIDDLEWARE ──
app.use(express.json());
app.use(cors({
  origin: process.env.ALLOWED_ORIGIN || '*', // Set to your website domain in production
  methods: ['GET', 'POST'],
}));

// Serve your website's HTML file statically (optional if self-hosting)
app.use(express.static('../'));

// ── EMAIL TRANSPORTER (Gmail SMTP) ──
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,      // your gmail address
    pass: process.env.EMAIL_APP_PASS,  // gmail app password (not regular password)
  },
});

// ── HELPER: Generate booking reference ──
function generateRef() {
  return 'USA-' + Math.floor(100000 + Math.random() * 900000);
}

// ── HELPER: Format currency ──
function formatMoney(cents) {
  return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 0 });
}

// ── HELPER: Send confirmation emails ──
async function sendConfirmationEmails(booking, ref, total) {
  const tripDate = new Date(booking.date + 'T' + booking.time).toLocaleString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    hour: 'numeric', minute: '2-digit'
  });

  // Email to CUSTOMER
  const customerEmail = {
    from: `"USA Limousine Corporation" <${process.env.EMAIL_USER}>`,
    to: booking.email,
    subject: `Booking Confirmed — ${ref} | USA Limousine Corporation`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;">
        <div style="background:#080808;padding:32px;text-align:center;">
          <h1 style="color:#d4af37;margin:0;font-size:22px;letter-spacing:1px;">USA LIMOUSINE CORPORATION</h1>
          <p style="color:rgba(255,255,255,0.4);margin:8px 0 0;font-size:12px;letter-spacing:2px;text-transform:uppercase;">Premium Black Car Service</p>
        </div>
        <div style="padding:36px 32px;background:#f9f9f9;">
          <h2 style="color:#111;margin:0 0 6px;font-size:22px;">Your Ride is Confirmed ✓</h2>
          <p style="color:#555;margin:0 0 24px;">Hi ${booking.firstName}, thank you for booking with us. Here are your trip details:</p>

          <div style="background:#fff;border:1px solid #eee;border-radius:8px;padding:24px;margin-bottom:20px;">
            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tr><td style="padding:8px 0;color:#888;width:140px;">Booking Ref</td><td style="padding:8px 0;font-weight:700;color:#d4af37;letter-spacing:1px;">${ref}</td></tr>
              <tr><td style="padding:8px 0;color:#888;">Service</td><td style="padding:8px 0;font-weight:600;color:#111;">${booking.service}</td></tr>
              <tr><td style="padding:8px 0;color:#888;">Date & Time</td><td style="padding:8px 0;font-weight:600;color:#111;">${tripDate}</td></tr>
              <tr><td style="padding:8px 0;color:#888;">Pickup</td><td style="padding:8px 0;color:#111;">${booking.pickup}</td></tr>
              <tr><td style="padding:8px 0;color:#888;">Drop-off</td><td style="padding:8px 0;color:#111;">${booking.dropoff}</td></tr>
              <tr><td style="padding:8px 0;color:#888;">Passengers</td><td style="padding:8px 0;color:#111;">${booking.passengers}</td></tr>
              ${booking.notes ? `<tr><td style="padding:8px 0;color:#888;">Notes</td><td style="padding:8px 0;color:#111;">${booking.notes}</td></tr>` : ''}
              <tr style="border-top:2px solid #d4af37;"><td style="padding:14px 0 0;color:#888;font-weight:700;">Total Charged</td><td style="padding:14px 0 0;font-weight:700;color:#d4af37;font-size:18px;">${formatMoney(total)}</td></tr>
            </table>
          </div>

          <div style="background:#fff8e6;border:1px solid #f0d070;border-radius:8px;padding:16px 20px;margin-bottom:24px;">
            <p style="margin:0;font-size:13px;color:#7a5c00;"><strong>What happens next?</strong><br>Your chauffeur will contact you 24 hours before your trip with their name and vehicle details. For changes or questions, call us at <strong>732-857-6061</strong>.</p>
          </div>

          <p style="font-size:12px;color:#aaa;text-align:center;margin:0;">USA Limousine Corporation &bull; 8 Tiger Lilly Court, Sayreville, NJ 08872<br>732-857-6061 &bull; info@usalimousine.com</p>
        </div>
      </div>
    `,
  };

  // Email to BUSINESS OWNER
  const ownerEmail = {
    from: `"USA Limo Booking System" <${process.env.EMAIL_USER}>`,
    to: process.env.OWNER_EMAIL || process.env.EMAIL_USER,
    subject: `🚗 New Booking ${ref} — ${booking.firstName} ${booking.lastName} — ${formatMoney(total)}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;">
        <div style="background:#080808;padding:24px;text-align:center;">
          <h2 style="color:#d4af37;margin:0;font-size:18px;">NEW BOOKING RECEIVED</h2>
        </div>
        <div style="padding:28px;background:#f9f9f9;">
          <table style="width:100%;border-collapse:collapse;font-size:14px;background:#fff;padding:20px;border-radius:8px;">
            <tr style="background:#d4af37;"><td colspan="2" style="padding:12px 16px;font-weight:700;font-size:15px;color:#111;">Booking Reference: ${ref}</td></tr>
            <tr><td style="padding:10px 16px;color:#888;width:140px;border-bottom:1px solid #eee;">Customer</td><td style="padding:10px 16px;font-weight:600;border-bottom:1px solid #eee;">${booking.firstName} ${booking.lastName}</td></tr>
            <tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Email</td><td style="padding:10px 16px;border-bottom:1px solid #eee;"><a href="mailto:${booking.email}">${booking.email}</a></td></tr>
            <tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Phone</td><td style="padding:10px 16px;border-bottom:1px solid #eee;"><a href="tel:${booking.phone}">${booking.phone}</a></td></tr>
            ${booking.company ? `<tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Company</td><td style="padding:10px 16px;border-bottom:1px solid #eee;">${booking.company}</td></tr>` : ''}
            <tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Service</td><td style="padding:10px 16px;border-bottom:1px solid #eee;font-weight:600;">${booking.service}</td></tr>
            <tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Date & Time</td><td style="padding:10px 16px;border-bottom:1px solid #eee;font-weight:600;">${tripDate}</td></tr>
            <tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Pickup</td><td style="padding:10px 16px;border-bottom:1px solid #eee;">${booking.pickup}</td></tr>
            <tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Drop-off</td><td style="padding:10px 16px;border-bottom:1px solid #eee;">${booking.dropoff}</td></tr>
            <tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Passengers</td><td style="padding:10px 16px;border-bottom:1px solid #eee;">${booking.passengers}</td></tr>
            ${booking.notes ? `<tr><td style="padding:10px 16px;color:#888;border-bottom:1px solid #eee;">Notes</td><td style="padding:10px 16px;border-bottom:1px solid #eee;">${booking.notes}</td></tr>` : ''}
            <tr style="background:#fff8e6;"><td style="padding:14px 16px;font-weight:700;color:#7a5c00;">TOTAL CHARGED</td><td style="padding:14px 16px;font-weight:700;color:#d4af37;font-size:18px;">${formatMoney(total)}</td></tr>
          </table>
        </div>
      </div>
    `,
  };

  await Promise.all([
    transporter.sendMail(customerEmail),
    transporter.sendMail(ownerEmail),
  ]);
}

// ══════════════════════════════════════════════
// ROUTE 1: Create PaymentIntent
// Called when customer reaches Step 3 (Payment)
// ══════════════════════════════════════════════
app.post('/create-payment-intent', async (req, res) => {
  try {
    const { amount, currency = 'usd', bookingDetails } = req.body;

    if (!amount || amount < 50) {
      return res.status(400).json({ error: 'Invalid amount' });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount), // amount in cents
      currency,
      automatic_payment_methods: { enabled: true },
      metadata: {
        service: bookingDetails?.service || '',
        pickup: bookingDetails?.pickup || '',
        dropoff: bookingDetails?.dropoff || '',
        date: bookingDetails?.date || '',
        time: bookingDetails?.time || '',
        passengers: bookingDetails?.passengers || '',
        customerName: `${bookingDetails?.firstName || ''} ${bookingDetails?.lastName || ''}`.trim(),
        customerEmail: bookingDetails?.email || '',
        customerPhone: bookingDetails?.phone || '',
        company: bookingDetails?.company || '',
        notes: bookingDetails?.notes || '',
      },
    });

    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (err) {
    console.error('PaymentIntent error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════
// ROUTE 2: Confirm booking after payment success
// Called after stripe.confirmCardPayment succeeds
// ══════════════════════════════════════════════
app.post('/confirm-booking', async (req, res) => {
  try {
    const { paymentIntentId, booking, totalCents } = req.body;

    // Verify the payment actually succeeded with Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.status !== 'succeeded') {
      return res.status(400).json({ error: 'Payment not completed' });
    }

    // Generate booking reference
    const ref = generateRef();

    // Send confirmation emails
    try {
      await sendConfirmationEmails(booking, ref, totalCents);
    } catch (emailErr) {
      // Don't fail the booking if email fails — log it
      console.error('Email error (booking still confirmed):', emailErr.message);
    }

    res.json({ success: true, ref });
  } catch (err) {
    console.error('Confirm booking error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ══════════════════════════════════════════════
// ROUTE 3: Stripe Webhook (optional but recommended)
// Catches payments completed outside the browser flow
// ══════════════════════════════════════════════
app.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    console.error('Webhook signature error:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object;
    console.log(`Payment succeeded: ${pi.id} — $${(pi.amount / 100).toFixed(2)}`);
    // Additional business logic here if needed
  }

  res.json({ received: true });
});

// ── HEALTH CHECK ──
app.get('/health', (req, res) => res.json({ status: 'ok', service: 'USA Limo Server' }));

// ── START ──
app.listen(PORT, () => {
  console.log(`\n🚗 USA Limousine Corporation — Payment Server`);
  console.log(`   Running on port ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}\n`);
});
