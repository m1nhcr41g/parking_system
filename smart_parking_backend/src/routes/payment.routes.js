const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

router.post('/create-link', authenticateToken, paymentController.createPaymentLink);
router.post('/payos/create-payment-link', authenticateToken, paymentController.createPaymentLink);
router.get('/payos/status/:orderCode', authenticateToken, paymentController.getPaymentStatus);
router.post('/webhook', paymentController.handleWebhook);

// Lịch sử thanh toán & Hóa đơn của Customer
router.get('/history/payments',authenticateToken,authorizeRoles('CUSTOMER'),paymentController.getPaymentHistory);
router.get('/history/invoices',authenticateToken,authorizeRoles('CUSTOMER'),paymentController.getInvoices);
router.get('/history/invoices/:id',authenticateToken,authorizeRoles('CUSTOMER'),paymentController.getInvoiceDetail);


module.exports = router;