const bookingRepository = require('../repositories/booking.repository');

function validateDateRange(startTime, endTime) {
  const startDate = new Date(startTime);
  const endDate = new Date(endTime);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    throw new Error('Thời gian đặt chỗ không hợp lệ');
  }
  if (startDate >= endDate) {
    throw new Error('Ngày trả chỗ phải sau ngày nhận chỗ');
  }

  return { startDate, endDate };
}

class BookingService {
  async getAvailableSlots(areaId, startTime, endTime) {
    if (!areaId || !startTime || !endTime) {
      throw new Error('Vui lòng cung cấp đủ khu vực, ngày bắt đầu và ngày kết thúc');
    }
    validateDateRange(startTime, endTime);
    return await bookingRepository.findAvailableSlots(areaId, startTime, endTime);
  }

  async createBooking(userId, bookingData) {
    const { vehicleId, slotId, startTime, endTime } = bookingData;
    if (!vehicleId || !slotId || !startTime || !endTime) {
      throw new Error('Thiếu thông tin đặt chỗ');
    }
    const { startDate, endDate } = validateDateRange(startTime, endTime);
    return await bookingRepository.createBooking({
      userId,
      vehicleId,
      slotId,
      startTime: startDate,
      endTime: endDate,
    });
  }

  async cancelBooking(userId, bookingId) {
    const booking = await bookingRepository.findBookingById(bookingId);
    if (!booking) {
      throw new Error('Không tìm thấy đơn đặt chỗ');
    }
    if (booking.user_id !== userId) {
      throw new Error('Bạn không có quyền hủy đơn đặt chỗ này');
    }
    if (booking.status === 'CANCELLED') {
      throw new Error('Đơn đặt chỗ đã được hủy trước đó');
    }
    if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
      throw new Error('Chỉ có thể hủy đơn đặt chỗ đang ở trạng thái chờ nhận chỗ');
    }
    return await bookingRepository.cancelBooking(bookingId, userId);
  }

  async getMyBookings(userId) {
    return await bookingRepository.getBookingHistory(userId);
  }

  // --- Dịch vụ quản lý cho Staff & Admin ---
  async getAllBookings(filters) {
    return await bookingRepository.findAllBookings(filters);
  }

  async reassignSlot(bookingId, newSlotId) {
    if (!newSlotId) {
      throw new Error('Vui lòng chọn ô đỗ mới');
    }
    return await bookingRepository.reassignBookingSlot(bookingId, newSlotId);
  }

  async checkInBooking(bookingId) {
    return await bookingRepository.checkInBooking(bookingId);
  }

  async checkOutBooking(bookingId, paymentMethod) {
    return await bookingRepository.checkOutBooking(bookingId, paymentMethod);
  }

  async adminCancelBooking(bookingId) {
    const cancelled = await bookingRepository.adminCancelBooking(bookingId);
    if (!cancelled) {
      throw new Error('Không tìm thấy đơn đặt chỗ hợp lệ để hủy');
    }
    return cancelled;
  }
}

module.exports = new BookingService();