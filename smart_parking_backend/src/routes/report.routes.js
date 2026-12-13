const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

router.use(authenticateToken, authorizeRoles('ADMIN'));

router.get('/dashboard', reportController.getDashboardMetrics);
router.get('/reports/dashboard', reportController.getDashboardMetrics);
router.get('/revenue', reportController.getRevenueReport);
router.get('/payments', reportController.getAllPayments);
router.get('/payments/:id', reportController.getPaymentById);
router.put('/payments/:id/refund', reportController.refundPayment);

module.exports = router;
