const payOS = require('../config/payos');
const { poolPromise, sql } = require('../config/database');
const walletRepository = require('../repositories/wallet.repository');

const createPaymentLink = async (userId, { amount, description, orderCode }) => {
  const uniqueOrderCode = orderCode || Number(`${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`);

  const paymentData = {
    orderCode: uniqueOrderCode,
    amount: Number(amount),
    description: description || 'Nap tien vi SmartParking',
    cancelUrl: 'http://localhost:3000/payment/cancel',
    returnUrl: 'http://localhost:3000/payment/success'
  };

  const paymentLinkData = await payOS.createPaymentLink(paymentData);

  const pool = await poolPromise;
  await pool.request()
    .input('userId', sql.VarChar(36), userId)
    .input('amount', sql.Decimal(10, 2), amount)
    .input('orderCode', sql.BigInt, uniqueOrderCode)
    .query(`
      INSERT INTO payments (user_id, type, amount, status, method, order_code)
      VALUES (@userId, 'WALLET_TOPUP', @amount, 'PENDING', 'PAYOS', @orderCode);
    `);

  return {
    checkoutUrl: paymentLinkData.checkoutUrl,
    qrCode: paymentLinkData.qrCode,
    orderCode: uniqueOrderCode
  };
};

const handleWebhook = async (webhookBody) => {
  const webhookData = payOS.verifyPaymentWebhookData(webhookBody);

  if (webhookData && webhookData.code === '00') {
    const orderCode = webhookData.orderCode;
    const pool = await poolPromise;

    const updateResult = await pool.request()
      .input('orderCode', sql.BigInt, orderCode)
      .query(`
        UPDATE payments
        SET status = 'PAID'
        OUTPUT INSERTED.user_id, INSERTED.amount, INSERTED.type
        WHERE order_code = @orderCode
          AND status = 'PENDING';
      `);

    const paidRecord = updateResult.recordset[0];

    if (paidRecord && paidRecord.type === 'WALLET_TOPUP' && paidRecord.user_id) {
      await walletRepository.topUp(
        paidRecord.user_id,
        Number(paidRecord.amount),
        `Nạp tiền qua payOS (Mã đơn: ${orderCode})`
      );
    }
  }

  return { success: true };
};

module.exports = {
  createPaymentLink,
  handleWebhook
};