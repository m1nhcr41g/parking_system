const express = require('express');
const router = express.Router();
const reportController = require('../controllers/report.controller');
const reservationController = require('../controllers/reservation.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

router.use(authenticateToken, authorizeRoles('ADMIN'));

router.get('/dashboard', reportController.getDashboardMetrics);
router.get('/reports/dashboard', reportController.getDashboardMetrics);
router.get('/revenue', reportController.getRevenueReport);
router.get('/payments', reportController.getAllPayments);
router.get('/payments/:id', reportController.getPaymentById);
router.put('/payments/:id/refund', reportController.refundPayment);
router.get('/bookings', reservationController.getAdminBookings);
router.get('/subscriptions', reservationController.getAdminSubscriptions);
router.put('/bookings/:id/cancel', reservationController.cancelAdminBooking);
router.put('/subscriptions/:id/cancel', reservationController.cancelAdminSubscription);

module.exports = router;
