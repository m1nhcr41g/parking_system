const express = require('express');
const router = express.Router();
const parkingController = require('../controllers/parking.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

router.use(authenticateToken, authorizeRoles('STAFF', 'ADMIN'));

// Bãi đỗ (Parking Lots)
router.post('/parking-lots', parkingController.createParkingLot);
router.get('/parking-lots', parkingController.getAllParkingLots);
router.put('/parking-lots/:id', parkingController.updateParkingLot);
router.delete('/parking-lots/:id', parkingController.deleteParkingLot);

// Khu vực (Parking Areas)
router.post('/parking-areas', parkingController.createParkingArea);
router.get('/parking-areas', parkingController.getAreasByLotId);
router.get('/parking-lots/:lotId/areas', parkingController.getAreasByLotId);
router.put('/parking-areas/:id/layout', parkingController.saveParkingAreaLayout);
router.put('/parking-areas/:id', parkingController.updateParkingArea);
router.delete('/parking-areas/:id', parkingController.deleteParkingArea);

// Ô đỗ (Parking Slots)
router.get('/parking-slots', parkingController.getSlots);
router.post('/parking-slots', parkingController.createParkingSlot);
router.post('/parking-slots/batch', parkingController.createBatchSlots);
router.put('/parking-slots/:id', parkingController.updateParkingSlot);
router.put('/parking-slots/:id/status', parkingController.updateSlotStatus);
router.delete('/parking-slots/:id', parkingController.deleteParkingSlot);

module.exports = router;