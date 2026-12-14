const parkingRepository = require('../repositories/parking.repository');
const pricingRepository = require('../repositories/pricing.repository');
const reportRepository = require('../repositories/report.repository');

const VEHICLE_TYPES = ['CAR', 'MOTORBIKE', 'BICYCLE'];
const SUBSCRIPTION_DURATIONS = ['WEEKLY', 'MONTHLY', 'HALF_YEAR', 'YEARLY'];

class AdminService {
  // --- BÃI ĐỖ ---
  async createParkingLot(data) {
    if (!data.name || !data.address || !data.openingHours) {
      throw new Error('Vui lòng điền đầy đủ tên, địa chỉ và giờ mở cửa!');
    }
    return await parkingRepository.createParkingLot(data);
  }

  async getAllParkingLots() {
    return await parkingRepository.getAllParkingLots();
  }

  async updateParkingLot(id, data) {
    const updated = await parkingRepository.updateParkingLot(id, data);
    if (!updated) throw new Error('Không tìm thấy bãi đỗ xe!');
    return updated;
  }

  async deleteParkingLot(id) {
    try {
      const deleted = await parkingRepository.deleteParkingLot(id);
      if (!deleted) throw new Error('Không tìm thấy bãi đỗ xe!');
      return deleted;
    } catch (error) {
      if (error.number === 547) {
        throw new Error('Không thể xóa bãi đỗ đã phát sinh lịch sử gửi xe hoặc đặt chỗ!');
      }
      throw error;
    }
  }

  async deletePricingRule(id){
    return await pricingRepository.deletePricingRule(id);
  }

  // --- KHU VỰC ---
  async createParkingArea(data) {
    if (!data.parkingLotId || !data.name || !data.capacity || !data.vehicleType) {
      throw new Error('Thiếu thông tin tạo khu vực đỗ xe!');
    }
    return await parkingRepository.createParkingArea(data);
  }

  async getAreasByLotId(lotId) {
    if (!lotId) throw new Error('Thiếu mã bãi đỗ xe!');
    return await parkingRepository.getAreasByLotId(lotId);
  }

  async updateParkingArea(id, data) {
    const updated = await parkingRepository.updateParkingArea(id, data);
    if (!updated) throw new Error('Không tìm thấy khu vực đỗ xe!');
    return updated;
  }

  async deleteParkingArea(id) {
    try {
      const deleted = await parkingRepository.deleteParkingArea(id);
      if (!deleted) throw new Error('Không tìm thấy khu vực đỗ xe!');
      return deleted;
    } catch (error) {
      if (error.number === 547) {
        throw new Error('Không thể xóa khu vực đang có ô đỗ phát sinh giao dịch!');
      }
      throw error;
    }
  }

  // --- Ô ĐỖ ---
  async getSlots(filter) {
    return await parkingRepository.getSlots(filter);
  }

  async createParkingSlot(data) {
    if (!data.parkingAreaId || !data.code) {
      throw new Error('Vui lòng nhập khu vực và mã ô đỗ!');
    }
    return await parkingRepository.createParkingSlot(data);
  }

  async createBatchSlots(parkingAreaId, prefix, count) {
    if (!parkingAreaId || !prefix || !count || count < 1) {
      throw new Error('Cần cung cấp khu vực, tiền tố mã ô và số lượng hợp lệ');
    }
    const createdSlots = [];
    for (let i = 1; i <= count; i++) {
      const code = `${prefix.trim().toUpperCase()}-${i < 10 ? '0' + i : i}`;
      const slot = await parkingRepository.createParkingSlot({ parkingAreaId, code });
      createdSlots.push(slot);
    }
    return createdSlots;
  }

  async updateParkingSlot(slotId, data) {
    const updated = await parkingRepository.updateParkingSlot(slotId, data);
    if (!updated) throw new Error('Không tìm thấy ô đỗ!');
    return updated;
  }

  async updateSlotStatus(slotId, status) {
    const updated = await parkingRepository.updateSlotStatus(slotId, status);
    if (!updated) throw new Error('Không tìm thấy ô đỗ!');
    return updated;
  }

  async deleteParkingSlot(slotId) {
    try {
      const deleted = await parkingRepository.deleteParkingSlot(slotId);
      if (!deleted) throw new Error('Không tìm thấy ô đỗ!');
      return deleted;
    } catch (error) {
      if (error.number === 547) {
        throw new Error('Không thể xóa ô đỗ đã từng có lượt đặt chỗ hoặc gửi xe!');
      }
      throw error;
    }
  }

  async getAllPricingRules() {
    return await pricingRepository.getAllPricingRules();
  }

  async getPricingRule(parkingLotId, vehicleType) {
    const vehicleTypes = ['CAR', 'MOTORBIKE', 'BICYCLE'];
    if (!parkingLotId || !vehicleTypes.includes(vehicleType)) {
      throw new Error('Thiếu thông tin bãi đỗ hoặc loại phương tiện hợp lệ');
    }
    return await pricingRepository.getPricingRule(parkingLotId, vehicleType);
  }

  async upsertPricingRule(data) {
    const firstHourFee = Number(data.firstHourFee);
    const nextHourFee = Number(data.nextHourFee);
    const maxDailyFee = Number(data.maxDailyFee);
    if (
      !data.parkingLotId ||
      !VEHICLE_TYPES.includes(data.vehicleType) ||
      !Number.isFinite(firstHourFee) ||
      !Number.isFinite(nextHourFee) ||
      !Number.isFinite(maxDailyFee) ||
      firstHourFee < 0 ||
      nextHourFee < 0 ||
      maxDailyFee < 0
    ) {
      throw new Error('Vui lòng nhập bãi, loại xe và biểu phí hợp lệ');
    }
    return await pricingRepository.upsertPricingRule(data);
  }

  async getAllSubscriptionPlans() {
    return await pricingRepository.getAllSubscriptionPlans();
  }
  
  async createSubscriptionPlan(data) {
    if (
      typeof data.name !== 'string' ||
      !data.name.trim() ||
      !SUBSCRIPTION_DURATIONS.includes(data.duration) ||
      !VEHICLE_TYPES.includes(data.vehicleType) ||
      data.price === '' ||
      data.price === null ||
      !Number.isFinite(Number(data.price)) ||
      Number(data.price) < 0
    ) {
      throw new Error('Vui lòng nhập thông tin gói thuê bao hợp lệ');
    }
    return await pricingRepository.createSubscriptionPlan(data);
  }

  async updateSubscriptionPlan(id, data) {
    if (
      ('name' in data &&
        (typeof data.name !== 'string' || !data.name.trim())) ||
      ('duration' in data && !SUBSCRIPTION_DURATIONS.includes(data.duration)) ||
      ('vehicleType' in data && !VEHICLE_TYPES.includes(data.vehicleType)) ||
      ('price' in data &&
        (data.price === '' ||
          data.price === null ||
          !Number.isFinite(Number(data.price)) ||
          Number(data.price) < 0)) ||
      ('status' in data && !['ACTIVE', 'INACTIVE'].includes(data.status))
    ) {
      throw new Error('Thông tin cập nhật gói thuê bao không hợp lệ');
    }
    const updated = await pricingRepository.updateSubscriptionPlan(id, data);
    if (!updated) throw new Error('Không tìm thấy gói thuê bao');
    return updated;
  }

  async deleteSubscriptionPlan(id) {
    const result = await pricingRepository.deleteSubscriptionPlan(id);
    if (!result.found) {
      const error = new Error('Không tìm thấy gói thuê bao');
      error.statusCode = 404;
      throw error;
    }
    if (result.inUse) {
      const error = new Error(
        'Gói đã có lịch sử đăng ký nên không thể xóa; hãy chuyển sang trạng thái ngừng bán'
      );
      error.statusCode = 409;
      throw error;
    }
    return true;
  }

  async getAllPayments(filters) {
    return await reportRepository.getAllPayments(filters);
  }

  async getPaymentById(paymentId) {
    const payment = await reportRepository.getPaymentById(paymentId);
    if (!payment) {
      throw new Error('Không tìm thấy giao dịch thanh toán!');
    }
    return payment;
  }

  async refundPayment(paymentId) {
    const refunded = await reportRepository.refundPayment(paymentId);
    if (!refunded) {
      throw new Error('Giao dịch không tồn tại hoặc chưa thanh toán thành công để hoàn tiền!');
    }
    return refunded;
  }

  async getRevenueReport(filters) {
    return await reportRepository.getRevenueReport(filters);
  }

  async getDashboardMetrics() {
    return await reportRepository.getDashboardMetrics();
  }
}

module.exports = new AdminService();