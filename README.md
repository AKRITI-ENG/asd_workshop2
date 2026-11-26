# Razorpay Minimal Backend

Node.js + Express backend with Razorpay (test mode) integration.

## Features
- `POST /api/orders` creates a Razorpay order
- `POST /api/payments/verify` verifies the checkout callback signature (HMAC SHA256 of `order_id|payment_id`)
- `POST /api/webhook` verifies the webhook signature (`X-Razorpay-Signature`) against the raw body
- `GET /api/orders/:id` returns order status
- `public/index.html` is a simple checkout page for testing

## Setup
```bash
npm install
cp .env.example .env
npm start
```
Fill in your Razorpay TEST keys in `.env`, then open http://localhost:3000 and pay using Razorpay test card/UPI.

## Webhook testing (optional)
Expose the server with ngrok, then in Razorpay Dashboard > Settings > Webhooks add
`https://<ngrok-url>/api/webhook`, enable `payment.captured`, and set the same secret as `RAZORPAY_WEBHOOK_SECRET`.