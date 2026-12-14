const express = require('express');
const router = express.Router();
const pricingController = require('../controllers/pricing.controller');
const { authenticateToken } = require('../middlewares/auth.middleware');
const { authorizeRoles } = require('../middlewares/role.middleware');

router.use(authenticateToken, authorizeRoles('STAFF', 'ADMIN'));

router.get('/pricing-rules', pricingController.getAllPricingRules);
router.post('/pricing-rules', pricingController.upsertPricingRule);
router.delete('/pricing-rules/:id',pricingController.deletePricingRule);

router.get('/subscription-plans', pricingController.getAllSubscriptionPlans);
router.post('/subscription-plans', pricingController.createSubscriptionPlan);
router.put('/subscription-plans/:id', pricingController.updateSubscriptionPlan);
router.delete('/subscription-plans/:id', pricingController.deleteSubscriptionPlan);

module.exports = router;
