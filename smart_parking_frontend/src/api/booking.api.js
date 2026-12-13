import axiosClient from './axiosClient';

export const bookingApi = {
  getAvailableLots: () => axiosClient.get('/parking/lots'),
  getAvailableSlots: (lotId, params) =>
    axiosClient.get(`/parking/lots/${lotId}/slots`, { params }),

  getMyBookings: () => axiosClient.get('/customer/bookings/my-history'),
  createBooking: (data) =>
    axiosClient.post('/customer/bookings', {
      vehicleId: data.vehicleId ?? data.vehicle_id,
      slotId: data.slotId ?? data.slot_id,
      startTime: data.startTime ?? data.start_time,
      endTime: data.endTime ?? data.end_time,
    }),
  cancelBooking: (id) => axiosClient.put(`/customer/bookings/${id}/cancel`),

  getSubscriptionPlans: (params) =>
    axiosClient.get('/customer/subscriptions/plans', { params }),
  getMySubscriptions: () => axiosClient.get('/customer/subscriptions/my-plans'),
  purchaseSubscription: (data) =>
    axiosClient.post('/customer/subscriptions/subscribe', {
      vehicleId: data.vehicleId ?? data.vehicle_id,
      planId: data.planId ?? data.plan_id,
    }),
  renewSubscription: (id, data) =>
    axiosClient.post(`/customer/subscriptions/${id}/renew`, data),
};