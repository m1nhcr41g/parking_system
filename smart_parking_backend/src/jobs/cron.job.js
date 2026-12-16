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

      const unpaidBookings = await bookingRepository.expireUnpaidBookings();
      if (unpaidBookings.length > 0) {
        console.log(`Huy ${unpaidBookings.length} don dat cho qua han thanh toan`);
      }

      const autoRenewals = await subscriptionRepository.processDueAutoRenewals();
      if (autoRenewals.renewed > 0 || autoRenewals.disabled > 0) {
        console.log(
          `Tu dong gia han ${autoRenewals.renewed} goi; tat tu dong gia han ${autoRenewals.disabled} goi`
        );
      }

      const expiredSubs = await subscriptionRepository.expireOverdueSubscriptions();
      if (expiredSubs && expiredSubs.length > 0) {
        console.log(`Chuyen ${expiredSubs.length} ve thang sang EXPIRED`);
      }

      const unpaidSubs = await subscriptionRepository.expireUnpaidSubscriptions();
      if (unpaidSubs.length > 0) {
        console.log(`Huy ${unpaidSubs.length} goi thue bao qua han thanh toan`);
      }
    } catch (error) {
      console.error('Loi cron job:', error.message);
    }
  });
};

module.exports = initCronJobs;