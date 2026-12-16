const adminService = require('../services/admin.service');

class ParkingController {
  // --- BÃI ĐỖ ---
  async createParkingLot(req, res) {
    try {
      const lot = await adminService.createParkingLot(req.body);
      return res.status(201).json({ success: true, message: 'Tạo bãi xe thành công!', data: lot });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async getAllParkingLots(req, res) {
    try {
      const lots = await adminService.getAllParkingLots();
      return res.status(200).json({ success: true, data: lots });
    } catch (error) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateParkingLot(req, res) {
    try {
      const updatedLot = await adminService.updateParkingLot(req.params.id, req.body);
      return res.status(200).json({ success: true, message: 'Cập nhật bãi xe thành công!', data: updatedLot });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteParkingLot(req, res) {
    try {
      await adminService.deleteParkingLot(req.params.id);
      return res.status(200).json({ success: true, message: 'Đã xóa bãi đỗ xe!' });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  // --- KHU VỰC ---
  async createParkingArea(req, res) {
    try {
      const area = await adminService.createParkingArea(req.body);
      return res.status(201).json({ success: true, message: 'Tạo khu vực đỗ thành công!', data: area });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async getAreasByLotId(req, res) {
    try {
      const lotId = req.params.lotId || req.query.lotId;
      const areas = await adminService.getAreasByLotId(lotId);
      return res.status(200).json({ success: true, data: areas });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async getPricingRule(req, res) {
    try {
      const rule = await adminService.getPricingRule(
        req.params.lotId,
        String(req.query.vehicleType || '').toUpperCase()
      );
      if (!rule) {
        return res.status(404).json({
          success: false,
          message: 'Bãi đỗ chưa cấu hình giá cho loại phương tiện này',
        });
      }
      return res.status(200).json({ success: true, data: rule });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async updateParkingArea(req, res) {
    try {
      const updatedArea = await adminService.updateParkingArea(req.params.id, req.body);
      return res.status(200).json({ success: true, message: 'Cập nhật khu vực thành công!', data: updatedArea });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteParkingArea(req, res) {
    try {
      await adminService.deleteParkingArea(req.params.id);
      return res.status(200).json({ success: true, message: 'Đã xóa khu vực!' });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async saveParkingAreaLayout(req, res) {
    try {
      const layout = await adminService.saveParkingAreaLayout(req.params.id, req.body);
      return res.status(200).json({
        success: true,
        message: 'Đã lưu sơ đồ khu vực',
        data: layout,
      });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  // --- Ô ĐỖ ---
  async getSlots(req, res) {
    try {
      const { areaId, lotId } = req.query;
      const slots = await adminService.getSlots({ areaId, lotId });
      return res.status(200).json({ success: true, data: slots });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async createParkingSlot(req, res) {
    try {
      const slot = await adminService.createParkingSlot(req.body);
      return res.status(201).json({ success: true, message: 'Tạo ô đỗ thành công!', data: slot });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async createBatchSlots(req, res) {
    try {
      const { parkingAreaId, prefix, count, startNumber } = req.body;
      const slots = await adminService.createBatchSlots(
        parkingAreaId,
        prefix,
        count,
        startNumber
      );
      return res.status(201).json({ success: true, message: `Tạo ${count} ô đỗ thành công!`, data: slots });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async updateParkingSlot(req, res) {
    try {
      const slot = await adminService.updateParkingSlot(req.params.id, req.body);
      return res.status(200).json({ success: true, message: 'Cập nhật ô đỗ thành công!', data: slot });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async updateSlotStatus(req, res) {
    try {
      const slot = await adminService.updateSlotStatus(req.params.id, req.body.status);
      return res.status(200).json({ success: true, message: 'Đổi trạng thái ô đỗ thành công!', data: slot });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async deleteParkingSlot(req, res) {
    try {
      await adminService.deleteParkingSlot(req.params.id);
      return res.status(200).json({ success: true, message: 'Đã xóa ô đỗ!' });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }
}

module.exports = new ParkingController();