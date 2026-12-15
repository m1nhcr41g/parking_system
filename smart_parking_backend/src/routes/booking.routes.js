const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/booking.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

router.use(authenticateToken);

router.get('/available-slots', authorizeRoles('CUSTOMER', 'STAFF', 'ADMIN'), bookingController.getAvailableSlots);
router.post('/', authorizeRoles('CUSTOMER'), bookingController.createBooking);
router.put('/:id/cancel', authorizeRoles('CUSTOMER'), bookingController.cancelBooking);
router.get('/my-history', authorizeRoles('CUSTOMER'), bookingController.getMyBooking);

router.get('/manage', authorizeRoles('STAFF', 'ADMIN'), bookingController.getAllBookings);
router.patch('/manage/:id/reassign-slot', authorizeRoles('STAFF', 'ADMIN'), bookingController.reassignSlot);
router.post('/manage/:id/check-in', authorizeRoles('STAFF', 'ADMIN'), bookingController.checkInBooking);
router.post('/manage/:id/check-out', authorizeRoles('STAFF', 'ADMIN'), bookingController.checkOutBooking);

//Hủy đơn ngoại lệ dành riêng cho Admin
router.put('/manage/:id/admin-cancel', authorizeRoles('ADMIN'), bookingController.adminCancelBooking);

module.exports = router;