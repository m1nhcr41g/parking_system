const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/payment.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
router.post('/create-link', authenticateToken, paymentController.createPaymentLink);
router.post('/webhook', paymentController.handleWebhook);

module.exports = router;