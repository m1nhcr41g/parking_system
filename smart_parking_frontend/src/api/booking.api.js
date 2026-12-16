import axiosClient from './axiosClient';

export const bookingApi = {
  // --- GIỮ NGUYÊN TOÀN BỘ API CŨ CỦA CUSTOMER ---
  getAvailableLots: () => axiosClient.get('/customer/parking/lots'),
  getAreasByLot: (lotId) =>
    axiosClient.get(`/customer/parking/lots/${lotId}/areas`),
  getPricingRule: (lotId, vehicleType) =>
    axiosClient.get(`/customer/parking/lots/${lotId}/pricing`, {
      params: { vehicleType },
    }),
  getAvailableSlots: (params) =>
    axiosClient.get('/customer/bookings/available-slots', { params }),

  getMyBookings: () => axiosClient.get('/customer/bookings/my-history'),
  createBooking: (data) =>
    axiosClient.post('/customer/bookings', {
      vehicleId: data.vehicleId ?? data.vehicle_id,
      slotId: data.slotId ?? data.slot_id,
      startTime: data.startTime ?? data.start_time,
      endTime: data.endTime ?? data.end_time,
      paymentMethod: data.paymentMethod ?? data.payment_method ?? 'WALLET',
    }),
  cancelBooking: (id) => axiosClient.put(`/customer/bookings/${id}/cancel`),

  getSubscriptionPlans: (params) =>
    axiosClient.get('/customer/subscriptions/plans', { params }),
  getMySubscriptions: () => axiosClient.get('/customer/subscriptions/my-plans'),
  purchaseSubscription: (data) =>
    axiosClient.post('/customer/subscriptions/subscribe', {
      vehicleId: data.vehicleId ?? data.vehicle_id,
      planId: data.planId ?? data.plan_id,
      slotId: data.slotId ?? data.slot_id,
      autoRenew: data.autoRenew ?? data.auto_renew ?? false,
    }),
  renewSubscription: (id) =>
    axiosClient.post(`/customer/subscriptions/${id}/renew`),

  getAllBookings: (params) =>
    axiosClient.get('/customer/bookings/manage', { params }),
  reassignSlot: (id, newSlotId) =>
    axiosClient.patch(`/customer/bookings/manage/${id}/reassign-slot`, { newSlotId }),
  checkInBooking: (id) =>
    axiosClient.post(`/customer/bookings/manage/${id}/check-in`),
  checkOutBooking: (id, paymentMethod = 'CASH') =>
    axiosClient.post(`/customer/bookings/manage/${id}/check-out`, { paymentMethod }),
  adminCancelBooking: (id) =>
    axiosClient.put(`/customer/bookings/manage/${id}/admin-cancel`),
};