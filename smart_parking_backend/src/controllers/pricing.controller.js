const adminService = require('../services/admin.service');

class PricingController {
  async getAllPricingRules(req, res) {
    try {
      const rules = await adminService.getAllPricingRules();
      return res.status(200).json({ success: true, data: rules });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async upsertPricingRule(req, res) {
    try {
      const rule = await adminService.upsertPricingRule(req.body);
      return res.status(200).json({ success: true, message: 'Cấu hình giá vé vãng lai thành công', data: rule });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deletePricingRule(req,res){
    try {
      const deleted = await adminService.deletePricingRule(req.params.id);
      if(!deleted){
        return res.status(404).json({success: false, message: 'Khong tim thay bieu phi'});
      }
      return res.status(200).json({success: true, message: 'Da xoa bieu phi'})
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getAllSubscriptionPlans(req, res) {
    try {
      const plans = await adminService.getAllSubscriptionPlans();
      return res.status(200).json({ success: true, data: plans });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async createSubscriptionPlan(req, res) {
    try {
      const plan = await adminService.createSubscriptionPlan(req.body);
      return res.status(201).json({ success: true, message: 'Tạo gói thuê bao mới thành công', data: plan });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async updateSubscriptionPlan(req, res) {
    try {
      const plan = await adminService.updateSubscriptionPlan(req.params.id, req.body);
      return res.status(200).json({ success: true, message: 'Cập nhật gói thuê bao thành công', data: plan });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteSubscriptionPlan(req, res) {
    try {
      await adminService.deleteSubscriptionPlan(req.params.id);
      return res.status(200).json({
        success: true,
        message: 'Xóa gói thuê bao thành công',
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }

}

module.exports = new PricingController();