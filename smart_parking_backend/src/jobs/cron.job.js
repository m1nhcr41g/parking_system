const cron = require('node-cron');
const bookingRepository = require('../repositories/booking.repository');
const subscriptionRepository = require('../repositories/subcription.repository');

const initCronJobs = () => {
  console.log('Khoi tao tac vu chay ngam');

  cron.schedule('* * * * *', async () => {
    try {
      const expiredBookings = await bookingRepository.expireOverdueBookings();
      if (expiredBookings && expiredBookings.length > 0) {
        console.log(`Chuyen ${expiredBookings.length} don dat cho sang EXPIRED`);
      }

      const expiredSubs = await subscriptionRepository.expireOverdueSubscriptions();
      if (expiredSubs && expiredSubs.length > 0) {
        console.log(`Chuyen ${expiredSubs.length} ve thang sang EXPIRED`);
      }
    } catch (error) {
      console.error('Loi cron job:', error.message);
    }
  });
};

module.exports = initCronJobs;