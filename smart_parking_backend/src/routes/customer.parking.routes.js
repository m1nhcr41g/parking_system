const express = require('express');
const router = express.Router();
const parkingController = require('../controllers/parking.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

router.use(authenticateToken, authorizeRoles('CUSTOMER'));

router.get('/lots', parkingController.getAllParkingLots);
router.get('/lots/:lotId/areas', parkingController.getAreasByLotId);
router.get('/lots/:lotId/pricing', parkingController.getPricingRule);

module.exports = router;
