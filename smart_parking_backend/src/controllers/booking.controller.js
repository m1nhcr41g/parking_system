const bookingService = require('../services/booking.service');

class BookingController {
  async getAvailableSlots(req, res) {
    try {
      const { areaId, startTime, endTime } = req.query;
      const slots = await bookingService.getAvailableSlots(areaId, startTime, endTime);
      return res.status(200).json({ success: true, data: slots });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async createBooking(req, res) {
    try {
      const userId = req.user.id;
      const booking = await bookingService.createBooking(userId, req.body);
      return res.status(200).json({ success: true, message: 'Đặt chỗ thành công', data: booking });
    } catch (error) {
      return res.status(error.statusCode || 400).json({ success: false, message: error.message });
    }
  }

  async cancelBooking(req, res) {
    try {
      const userId = req.user ? req.user.id : req.body.userId;
      const { id } = req.params;
      const cancelledBooking = await bookingService.cancelBooking(userId, id);
      return res.status(200).json({ success: true, message: 'Hủy chỗ thành công', data: cancelledBooking });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async getMyBooking(req, res) {
    try {
      const userId = req.user ? req.user.id : req.body.userId;
      const history = await bookingService.getMyBookings(userId);
      return res.status(200).json({ success: true, data: history });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  //quản lý đặt chỗ cho Staff & Admin ---
  async getAllBookings(req, res) {
    try {
      const { date, status, search, lotId } = req.query;
      const bookings = await bookingService.getAllBookings({ date, status, search, lotId });
      return res.status(200).json({ success: true, data: bookings });
    } catch (error) {
      return res.status(400).json({ success: false, message: error.message });
    }
  }

  async reassignSlot(req, res) {
    try {
      const { id } = req.params;
      const { newSlotId } = req.body;
      const updated = await bookingService.reassignSlot(id, newSlotId);
      return res.status(200).json({ success: true, message: 'Đổi ô đỗ thành công', data: updated });
    } catch (error) {
      return res.status(error.statusCode || 400).json({ success: false, message: error.message });
    }
  }

  async checkInBooking(req, res) {
    try {
      const { id } = req.params;
      const updated = await bookingService.checkInBooking(id);
      return res.status(200).json({ success: true, message: 'Xác nhận nhận chỗ thành công', data: updated });
    } catch (error) {
      return res.status(error.statusCode || 400).json({ success: false, message: error.message });
    }
  }

  async checkOutBooking(req, res) {
    try {
      const { id } = req.params;
      const { paymentMethod } = req.body || {};
      const result = await bookingService.checkOutBooking(id, paymentMethod);
      const msg = result.overstayFee > 0
        ? `Check-out thành công. Thu thêm phụ phí đỗ quá giờ (${result.overstayHours} giờ): ${result.overstayFee.toLocaleString('vi-VN')}đ`
        : 'Check-out trả chỗ đúng hạn thành công';
      return res.status(200).json({ success: true, message: msg, data: result });
    } catch (error) {
      return res.status(error.statusCode || 400).json({ success: false, message: error.message });
    }
  }

  async adminCancelBooking(req, res) {
    try {
      const { id } = req.params;
      const cancelled = await bookingService.adminCancelBooking(id);
      return res.status(200).json({ success: true, message: 'Admin đã hủy đơn đặt chỗ', data: cancelled });
    } catch (error) {
      return res.status(error.statusCode || 400).json({ success: false, message: error.message });
    }
  }
}

module.exports = new BookingController();