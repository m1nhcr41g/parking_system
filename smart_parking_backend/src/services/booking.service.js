const bookingRepository = require('../repositories/booking.repository');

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
        return await bookingRepository.createBooking({
            userId,
            vehicleId,
            slotId,
            startTime: startDate,
            endTime: endDate,
        });
    }

    async cancelBooking(userId, bookingId){
        const booking = await bookingRepository.findBookingById(bookingId);
        if(!booking){
            throw new Error('ko tim thay don dat cho');
        }
        if(booking.user_id!==userId){
            throw new Error('ban ko co quyen huy don dat cho nay');
        }
        if(booking.status=='CANCELLED'){
            throw new Error('don da huy trc do');
        }
        return await bookingRepository.cancelBooking(bookingId,userId);
    }
    async getMyBookings(userId){
        return await bookingRepository.getBookingHistory(userId);
    }
}
module.exports = new BookingService();