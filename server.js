require("dotenv").config();
const express = require("express");
const crypto = require("crypto");
const Razorpay = require("razorpay");

const app = express();
const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const orders = {};

function safeEqual(a, b) {
  const x = Buffer.from(a || "", "utf8");
  const y = Buffer.from(b || "", "utf8");
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

app.post("/api/webhook", express.raw({ type: "application/json" }), (req, res) => {
  const signature = req.headers["x-razorpay-signature"];
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(req.body)
    .digest("hex");

  if (!safeEqual(expected, signature)) {
    return res.status(400).json({ success: false, message: "Invalid webhook signature" });
  }

  const event = JSON.parse(req.body.toString());
  if (event.event === "payment.captured") {
    const p = event.payload.payment.entity;
    if (orders[p.order_id]) {
      orders[p.order_id].status = "paid";
      orders[p.order_id].paymentId = p.id;
    }
  }
  res.json({ success: true });
});

app.use(express.json());
app.use(express.static("public"));

app.post("/api/orders", async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, message: "Valid amount required" });
    }
    const order = await razorpay.orders.create({
      amount: Math.round(amount * 100),
      currency: "INR",
      receipt: "rcpt_" + Date.now(),
    });
    orders[order.id] = { amount: order.amount, status: "created", paymentId: null };
    res.json({ success: true, order, key: process.env.RAZORPAY_KEY_ID });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Could not create order" });
  }
});

app.post("/api/payments/verify", (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ success: false, message: "Missing fields" });
  }

  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (!safeEqual(expected, razorpay_signature)) {
    if (orders[razorpay_order_id]) orders[razorpay_order_id].status = "failed";
    return res.status(400).json({ success: false, message: "Invalid signature" });
  }

  if (orders[razorpay_order_id]) {
    orders[razorpay_order_id].status = "paid";
    orders[razorpay_order_id].paymentId = razorpay_payment_id;
  }
  res.json({ success: true, message: "Payment verified" });
});

app.get("/api/orders/:id", (req, res) => {
  const o = orders[req.params.id];
  if (!o) return res.status(404).json({ success: false, message: "Order not found" });
  res.json({ success: true, order: o });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));