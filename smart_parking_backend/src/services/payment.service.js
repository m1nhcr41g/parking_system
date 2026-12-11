const payOS = require('../config/payos');
const { poolPromise, sql } = require('../config/database');
const walletRepository = require('../repositories/wallet.repository');

const createPaymentLink = async (userId, { amount, description, orderCode }) => {
  const uniqueOrderCode =
    orderCode ||
    Number(`${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`);

  const paymentData = {
    orderCode: uniqueOrderCode,
    amount: Number(amount),
    description: description || 'Nap tien vi SmartParking',
    cancelUrl: 'http://localhost:3000/payment/cancel',
    returnUrl: 'http://localhost:3000/payment/success',
  };

  const paymentLinkData = await payOS.createPaymentLink(paymentData);

  const pool = await poolPromise;
  await pool
    .request()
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
    orderCode: uniqueOrderCode,
  };
};

const handleWebhook = async (webhookBody) => {
  const webhookData = payOS.verifyPaymentWebhookData(webhookBody);

  if (webhookData && webhookData.code === '00') {
    const orderCode = webhookData.orderCode;
    const pool = await poolPromise;

    const updateResult = await pool
      .request()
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

// 1. Lấy lịch sử thanh toán của Customer
const getPaymentHistory = async (userId) => {
  const pool = await poolPromise;
  const result = await pool
    .request()
    .input('userId', sql.VarChar(36), userId)
    .query(`
      SELECT 
        id,
        user_id,
        type,
        amount,
        status,
        method,
        booking_id,
        subscription_id,
        session_id,
        order_code,
        created_at
      FROM payments
      WHERE user_id = @userId
      ORDER BY created_at DESC
    `);

  return result.recordset;
};

// 2. Lấy danh sách hóa đơn của Customer
const getInvoices = async (userId) => {
  const pool = await poolPromise;
  const result = await pool
    .request()
    .input('userId', sql.VarChar(36), userId)
    .query(`
      SELECT 
        i.id,
        i.invoice_number,
        i.user_id,
        i.payment_id,
        i.amount,
        i.created_at,
        p.type AS service_type,
        p.method AS payment_method,
        p.status AS payment_status
      FROM invoices i
      LEFT JOIN payments p ON i.payment_id = p.id
      WHERE i.user_id = @userId
      ORDER BY i.created_at DESC
    `);

  return result.recordset;
};

// 3. Lấy chi tiết 1 hóa đơn theo ID
const getInvoiceDetail = async (userId, invoiceId) => {
  const pool = await poolPromise;
  const result = await pool
    .request()
    .input('userId', sql.VarChar(36), userId)
    .input('invoiceId', sql.VarChar(36), invoiceId)
    .query(`
      SELECT 
        i.id,
        i.invoice_number,
        i.user_id,
        i.payment_id,
        i.amount,
        i.created_at,
        p.type AS service_type,
        p.method AS payment_method,
        p.status AS payment_status,
        p.order_code,
        u.full_name AS customer_name,
        u.email AS customer_email,
        u.phone AS customer_phone
      FROM invoices i
      LEFT JOIN payments p ON i.payment_id = p.id
      LEFT JOIN users u ON i.user_id = u.id
      WHERE i.id = @invoiceId AND i.user_id = @userId
    `);

  if (result.recordset.length === 0) {
    const err = new Error('Không tìm thấy hóa đơn');
    err.statusCode = 404;
    throw err;
  }

  return result.recordset[0];
};

module.exports = {
  createPaymentLink,
  handleWebhook,
  getPaymentHistory,
  getInvoices,
  getInvoiceDetail,
};