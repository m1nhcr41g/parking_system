const payOS = require('../config/payos');
const { poolPromise, sql } = require('../config/database');
const walletRepository = require('../repositories/wallet.repository');

const markPaymentAsPaid = async ({ paymentId, orderCode }) => {
  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);
  let transactionStarted = false;

  try {
    await transaction.begin();
    transactionStarted = true;

    let targetPaymentId = paymentId;
    if (!targetPaymentId) {
      const pendingPayment = await new sql.Request(transaction)
        .input('orderCode', sql.BigInt, orderCode)
        .query(`
          SELECT TOP (1) id
          FROM payments WITH (UPDLOCK, HOLDLOCK)
          WHERE order_code = @orderCode AND status IN ('PENDING', 'CANCELLED')
          ORDER BY created_at ASC, id ASC;
        `);
      targetPaymentId = pendingPayment.recordset[0]?.id;
    }

    let status;
    if (targetPaymentId) {
      const updateResult = await new sql.Request(transaction)
        .input('paymentId', sql.VarChar(36), targetPaymentId)
        .query(`
          UPDATE payments
          SET status = 'PAID'
          OUTPUT INSERTED.id, INSERTED.user_id, INSERTED.amount, INSERTED.type,
                 INSERTED.status, INSERTED.booking_id, INSERTED.subscription_id
          WHERE id = @paymentId AND status IN ('PENDING', 'CANCELLED');
        `);

      const paidPayment = updateResult.recordset[0];
      if (paidPayment) {
        status = paidPayment.status;
        if (paidPayment.type === 'WALLET_TOPUP') {
          if (!paidPayment.user_id) {
            throw new Error('Không tìm thấy người dùng cho giao dịch nạp ví');
          }

          await walletRepository.topUpInTransaction(
            transaction,
            paidPayment.user_id,
            Number(paidPayment.amount),
            `Nạp tiền qua payOS (Mã đơn: ${orderCode || targetPaymentId})`
          );
        } else if (paidPayment.type === 'BOOKING') {
          const bookingResult = await new sql.Request(transaction)
            .input('bookingId', sql.VarChar(36), paidPayment.booking_id)
            .query(`
              UPDATE bookings
              SET status = 'CONFIRMED'
              WHERE id = @bookingId AND status = 'PENDING';
            `);
          if (bookingResult.rowsAffected[0] !== 1) {
            await new sql.Request(transaction)
              .input('paymentId', sql.VarChar(36), paidPayment.id)
              .query(`UPDATE payments SET status = 'REFUNDED' WHERE id = @paymentId`);
            await walletRepository.topUpInTransaction(
              transaction,
              paidPayment.user_id,
              Number(paidPayment.amount),
              `Đơn đặt chỗ hết hiệu lực sau khi thanh toán (${orderCode || paidPayment.id})`
            );
            status = 'REFUNDED';
          }
        } else if (paidPayment.type === 'SUBSCRIPTION') {
          const subscriptionResult = await new sql.Request(transaction)
            .input('subscriptionId', sql.VarChar(36), paidPayment.subscription_id)
            .query(`
              UPDATE service_subscriptions
              SET status = 'ACTIVE'
              WHERE id = @subscriptionId AND status = 'PENDING';
            `);
          if (subscriptionResult.rowsAffected[0] !== 1) {
            await new sql.Request(transaction)
              .input('paymentId', sql.VarChar(36), paidPayment.id)
              .query(`UPDATE payments SET status = 'REFUNDED' WHERE id = @paymentId`);
            await walletRepository.topUpInTransaction(
              transaction,
              paidPayment.user_id,
              Number(paidPayment.amount),
              `Thuê bao hết hiệu lực sau khi thanh toán (${orderCode || paidPayment.id})`
            );
            status = 'REFUNDED';
          }
        }

        if (
          status === 'PAID' &&
          ['BOOKING', 'SUBSCRIPTION'].includes(paidPayment.type)
        ) {
          const invoiceNumber = `INV-${paidPayment.id.replace(/-/g, '').slice(0, 20).toUpperCase()}`;
          await new sql.Request(transaction)
            .input('invoiceNumber', sql.VarChar(50), invoiceNumber)
            .input('userId', sql.VarChar(36), paidPayment.user_id)
            .input('paymentId', sql.VarChar(36), paidPayment.id)
            .input('amount', sql.Decimal(10, 2), paidPayment.amount)
            .query(`
              INSERT INTO invoices (invoice_number, user_id, payment_id, amount)
              VALUES (@invoiceNumber, @userId, @paymentId, @amount)
            `);
        }
      } else {
        const currentPayment = await new sql.Request(transaction)
          .input('paymentId', sql.VarChar(36), targetPaymentId)
          .query('SELECT status FROM payments WHERE id = @paymentId;');
        status = currentPayment.recordset[0]?.status;
      }
    }

    await transaction.commit();
    transactionStarted = false;
    return status;
  } catch (error) {
    if (transactionStarted) {
      await transaction.rollback();
    }
    throw error;
  }
};

const createPaymentLink = async (userId, { amount, description, orderCode }) => {
  const uniqueOrderCode =
    orderCode ||
    Number(`${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`);

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

  const paymentData = {
    orderCode: uniqueOrderCode,
    amount: Number(amount),
    description: description || 'Nap tien vi SmartParking',
    cancelUrl: `${frontendUrl}/payment/cancel`,
    returnUrl: `${frontendUrl}/payment/success`,
  };

  const paymentLinkData =
    typeof payOS.createPaymentLink === 'function'
      ? await payOS.createPaymentLink(paymentData)
      : await payOS.paymentRequests.create(paymentData);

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
    amount: Number(amount),
    description: paymentData.description,
    accountNumber: paymentLinkData.accountNumber,
    accountName: paymentLinkData.accountName,
    bin: paymentLinkData.bin,
  };
};

const createPaymentLinkForPendingPayment = async (
  userId,
  { paymentId, amount, description, flow }
) => {
  const orderCode = Number(
    `${Date.now()}${Math.floor(Math.random() * 100).toString().padStart(2, '0')}`
  );
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const resultQuery = flow ? `?flow=${encodeURIComponent(flow)}` : '';
  const paymentData = {
    orderCode,
    amount: Number(amount),
    description: description || 'Thanh toan dich vu SmartParking',
    cancelUrl: `${frontendUrl}/payment/cancel${resultQuery}`,
    returnUrl: `${frontendUrl}/payment/success${resultQuery}`,
  };
  const linkData =
    typeof payOS.createPaymentLink === 'function'
      ? await payOS.createPaymentLink(paymentData)
      : await payOS.paymentRequests.create(paymentData);

  const pool = await poolPromise;
  const updateResult = await pool.request()
    .input('paymentId', sql.VarChar(36), paymentId)
    .input('userId', sql.VarChar(36), userId)
    .input('orderCode', sql.BigInt, orderCode)
    .query(`
      UPDATE payments
      SET order_code = @orderCode, method = 'PAYOS'
      WHERE id = @paymentId AND user_id = @userId AND status = 'PENDING';
      SELECT @@ROWCOUNT AS affected;
    `);
  if (updateResult.recordset[0].affected !== 1) {
    throw new Error('Không thể liên kết giao dịch payOS với đơn dịch vụ');
  }

  return {
    checkoutUrl: linkData.checkoutUrl,
    qrCode: linkData.qrCode,
    orderCode,
    amount: Number(amount),
    description: paymentData.description,
    accountNumber: linkData.accountNumber,
    accountName: linkData.accountName,
    bin: linkData.bin,
  };
};

const getPaymentStatus = async (userId, orderCode) => {
  const numericOrderCode = Number(orderCode);
  if (!Number.isFinite(numericOrderCode)) {
    const err = new Error('Mã đơn hàng không hợp lệ');
    err.statusCode = 400;
    throw err;
  }

  const pool = await poolPromise;
  const result = await pool
    .request()
    .input('orderCode', sql.BigInt, numericOrderCode)
    .input('userId', sql.VarChar(36), userId)
    .query(`
      SELECT id, user_id, type, amount, status, method, order_code, created_at
      FROM payments
      WHERE order_code = @orderCode AND user_id = @userId;
    `);

  const payment = result.recordset[0];
  if (!payment) {
    const err = new Error('Không tìm thấy giao dịch thanh toán');
    err.statusCode = 404;
    throw err;
  }

  if (payment.status === 'PENDING') {
    let linkInfo;
    try {
      linkInfo =
        typeof payOS.getPaymentLinkInformation === 'function'
          ? await payOS.getPaymentLinkInformation(numericOrderCode)
          : await payOS.paymentRequests?.get?.(numericOrderCode);
    } catch (error) {
      console.error('Không thể đồng bộ trạng thái thanh toán từ payOS:', error);
    }

    if (linkInfo?.status === 'PAID') {
      payment.status =
        (await markPaymentAsPaid({ paymentId: payment.id, orderCode: numericOrderCode })) ||
        payment.status;
    } else if (linkInfo?.status === 'CANCELLED') {
      const transaction = new sql.Transaction(pool);
      await transaction.begin();
      try {
        const cancelResult = await new sql.Request(transaction)
          .input('paymentId', sql.VarChar(36), payment.id)
          .query(`
            UPDATE payments
            SET status = 'CANCELLED'
            OUTPUT INSERTED.status, INSERTED.type,
                   INSERTED.booking_id, INSERTED.subscription_id
            WHERE id = @paymentId AND status = 'PENDING';
          `);
        const cancelledPayment = cancelResult.recordset[0];
        if (cancelledPayment?.type === 'BOOKING') {
          await new sql.Request(transaction)
            .input('bookingId', sql.VarChar(36), cancelledPayment.booking_id)
            .query(`
              UPDATE bookings SET status = 'CANCELLED'
              WHERE id = @bookingId AND status = 'PENDING';
            `);
        } else if (cancelledPayment?.type === 'SUBSCRIPTION') {
          await new sql.Request(transaction)
            .input('subscriptionId', sql.VarChar(36), cancelledPayment.subscription_id)
            .query(`
              UPDATE service_subscriptions SET status = 'CANCELLED'
              WHERE id = @subscriptionId AND status = 'PENDING';
            `);
        }
        await transaction.commit();
        payment.status = cancelledPayment?.status || payment.status;
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    }
  }

  return {
    orderCode: Number(payment.order_code),
    status: payment.status,
    amount: Number(payment.amount),
    type: payment.type,
    method: payment.method,
    createdAt: payment.created_at,
  };
};

const handleWebhook = async (webhookBody) => {
  const webhookData =
    typeof payOS.verifyPaymentWebhookData === 'function'
      ? payOS.verifyPaymentWebhookData(webhookBody)
      : await payOS.webhooks.verify(webhookBody);

  if (webhookData && webhookData.code === '00') {
    await markPaymentAsPaid({ orderCode: webhookData.orderCode });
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
  createPaymentLinkForPendingPayment,
  getPaymentStatus,
  handleWebhook,
  getPaymentHistory,
  getInvoices,
  getInvoiceDetail,
};