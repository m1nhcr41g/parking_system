import axiosClient from './axiosClient';

export const bookingApi = {
  getAvailableLots: () => axiosClient.get('/parking/lots'),
  getAvailableSlots: (lotId, params) =>
    axiosClient.get(`/parking/lots/${lotId}/slots`, { params }),

  getMyBookings: () => axiosClient.get('/customer/bookings/my-history'),
  createBooking: (data) => axiosClient.post('/customer/bookings', data),
  cancelBooking: (id) => axiosClient.put(`/customer/bookings/${id}/cancel`),

  getSubscriptionPlans: (params) =>
    axiosClient.get('/customer/subscriptions/plans', { params }),
  getMySubscriptions: () => axiosClient.get('/customer/subscriptions/my'),
  purchaseSubscription: (data) => axiosClient.post('/customer/subscriptions', data),
  renewSubscription: (id, data) =>
    axiosClient.post(`/customer/subscriptions/${id}/renew`, data),
};