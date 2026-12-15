const bookingRepository = require('../repositories/booking.repository');
const paymentService = require('./payment.service');

function validateDateRange(startTime, endTime) {
    const startDate = new Date(startTime);
    const endDate = new Date(endTime);

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
        throw new Error('Thời gian đặt chỗ không hợp lệ');
    }
    if (startDate >= endDate) {
        throw new Error('Thời gian kết thúc phải sau thời gian bắt đầu');
    }

    return { startDate, endDate };
}

class BookingService{
    async getAvailableSlots(areaId, startTime, endTime){
        if(!areaId||!startTime||!endTime){
            throw new Error('vui long cung cap du id khu vuc, thoi gian bat dau va thoi gian ket thuc');
        }
        validateDateRange(startTime, endTime);
        return await bookingRepository.findAvailableSlots(areaId,startTime,endTime);
    }

    async createBooking(userId, bookingData){
        const { vehicleId, slotId, startTime, endTime } = bookingData;
        if(!vehicleId||!slotId||!startTime||!endTime){
            throw new Error('thieu thong tin dat cho');
        }
        const { startDate, endDate } = validateDateRange(startTime, endTime);
        const paymentMethod = String(bookingData.paymentMethod || 'WALLET').toUpperCase();
        if (!['WALLET', 'PAYOS'].includes(paymentMethod)) {
            throw new Error('Phương thức thanh toán đặt chỗ không hợp lệ');
        }
        const durationDays = (endDate.getTime() - startDate.getTime()) / 86400000;
        if (!Number.isInteger(durationDays)) {
            throw new Error('Đặt chỗ chỉ được tính theo ngày trọn vẹn');
        }
        const booking = await bookingRepository.createBooking({
            userId,
            vehicleId,
            slotId,
            startTime: startDate,
            endTime: endDate,
            paymentMethod,
        });
        if (paymentMethod === 'PAYOS') {
            try {
                const paymentLink = await paymentService.createPaymentLinkForPendingPayment(
                    userId,
                    {
                        paymentId: booking.payment_id,
                        amount: booking.estimated_fee,
                        description: `Dat cho ${booking.id.slice(0, 10)}`,
                    }
                );
                return { ...booking, payment_link: paymentLink };
            } catch (error) {
                await bookingRepository.cancelUnlinkedPendingBooking(booking.id, userId);
                throw error;
            }
        }
        return booking;
    }

    async cancelBooking(userId, bookingId){
        const booking = await bookingRepository.findBookingById(bookingId);
        if(!booking){
            throw new Error('ko tim thay don dat cho');
        }
        if(booking.user_id!==userId){
            throw new Error('ban ko co quyen huy don dat cho nay');
        }
        if(!['PENDING', 'CONFIRMED'].includes(booking.status)){
            throw new Error('Đơn đặt chỗ không còn ở trạng thái có thể hủy');
        }
        const cancelled = await bookingRepository.cancelBooking(bookingId,userId);
        if (!cancelled) {
            throw new Error('Không thể hủy đơn đặt chỗ; trạng thái đã thay đổi');
        }
        return cancelled;
    }
    async getMyBookings(userId){
        return await bookingRepository.getBookingHistory(userId);
    }
}
module.exports = new BookingService();