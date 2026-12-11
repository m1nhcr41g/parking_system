const cron = require('node-cron')
const bookingRepository = require('../repositories/booking.repository')
const subscriptionRepository = require('../repositories/subcription.repository')

const initCronJobs=()=>{
    console.log('khoi tao tac vu chay ngam')
    cron.schedule('* * * * *',async()=>{
        try {
            const expiredBookings = await bookingRepository.expireOverdueBookings();
            if(expiredBookings&&expiredBookings.length>0){
                console.log(`chuyen ${expiredBookings.length} sang EXPIRED`)
            }
            const expiredSubs = await subscriptionRepository.expireOverdueSubscriptions();
            if(expiredSubs&&expiredSubs.length>0){
                console.log(`chuyen ${expiredSubs.length} EXPIRED`)
            }
        } catch (error) {
            console.error('Loi: ',error.message);
        }
    });
};

module.exports = initCronJobs;