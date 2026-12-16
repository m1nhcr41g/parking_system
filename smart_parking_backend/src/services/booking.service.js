const bookingRepository = require('../repositories/booking.repository');
const paymentService = require('./payment.service');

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

function countInclusiveCalendarDays(startDate, endDate) {
  const startDay = Date.UTC(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate()
  );
  const endDay = Date.UTC(
    endDate.getFullYear(),
    endDate.getMonth(),
    endDate.getDate()
  );
  return Math.floor((endDay - startDay) / 86400000) + 1;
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
    const durationDays = countInclusiveCalendarDays(startDate, endDate);
    if (durationDays < 1) {
      throw new Error('Ngày trả chỗ phải cùng ngày hoặc sau ngày nhận chỗ');
    }

    const paymentMethod = String(bookingData.paymentMethod || 'WALLET').toUpperCase();
    if (!['WALLET', 'PAYOS'].includes(paymentMethod)) {
      throw new Error('Phương thức thanh toán đặt chỗ không hợp lệ');
    }

    const booking = await bookingRepository.createBooking({
      userId,
      vehicleId,
      slotId,
      startTime: startDate,
      endTime: endDate,
      durationDays,
      paymentMethod,
    });

    if (paymentMethod !== 'PAYOS') return booking;

    try {
      const paymentLink = await paymentService.createPaymentLinkForPendingPayment(
        userId,
        {
          paymentId: booking.payment_id,
          amount: booking.estimated_fee,
          description: `Dat cho ${booking.id.slice(0, 10)}`,
          flow: 'booking',
        }
      );
      return { ...booking, payment_link: paymentLink };
    } catch (error) {
      await bookingRepository.cancelUnlinkedPendingBooking(booking.id, userId);
      throw error;
    }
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
    const cancelled = await bookingRepository.cancelBooking(bookingId, userId);
    if (!cancelled) {
      throw new Error('Không thể hủy đơn đặt chỗ; trạng thái đã thay đổi');
    }
    return cancelled;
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