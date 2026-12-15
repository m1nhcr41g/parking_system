import axiosClient from './axiosClient';

export const adminApi = {
  getDashboardStats: (params) => axiosClient.get('/admin/reports/dashboard', { params }),
  getOverviewReport: (params) => axiosClient.get('/admin/reports/overview', { params }),
  getRevenueReport: (params) => axiosClient.get('/admin/reports/revenue', { params }),
  getAllPayments: (params) => axiosClient.get('/admin/reports/payments', { params }),
  getPaymentDetail: (id) => axiosClient.get(`/admin/reports/payments/${id}`),
  refundPayment: (id) => axiosClient.put(`/admin/reports/payments/${id}/refund`),
  getBookings: (params = {}) => axiosClient.get('/admin/reports/bookings', { params }),
  getSubscriptions: (params = {}) => axiosClient.get('/admin/reports/subscriptions', { params }),
  cancelBooking: (id) => axiosClient.put(`/admin/reports/bookings/${id}/cancel`),
  cancelSubscription: (id) => axiosClient.put(`/admin/reports/subscriptions/${id}/cancel`),

  getParkingLots: () => axiosClient.get('/admin/parking-lots'),
  createParkingLot: (data) => axiosClient.post('/admin/parking-lots', data),
  updateParkingLot: (id, data) => axiosClient.put(`/admin/parking-lots/${id}`, data),
  deleteParkingLot: (id) => axiosClient.delete(`/admin/parking-lots/${id}`),

  getParkingAreas: (lotId) => axiosClient.get(`/admin/parking-lots/${lotId}/areas`),
  createParkingArea: (data) => axiosClient.post('/admin/parking-areas', data),
  updateParkingArea: (id, data) => axiosClient.put(`/admin/parking-areas/${id}`, data),
  deleteParkingArea: (id) => axiosClient.delete(`/admin/parking-areas/${id}`),
  saveParkingAreaLayout: (id, data) =>
    axiosClient.put(`/admin/parking-areas/${id}/layout`, data),

  getSlotsByLot: (lotId, params) =>
    axiosClient.get(`/admin/parking-lots/${lotId}/slots`, { params }),
  getParkingSlots: (lotId, params = {}) =>
    axiosClient.get('/admin/parking-slots', {
      params: { ...params, ...(lotId ? { lotId } : {}) },
    }),
  getSlotsByLot: (lotId, params) =>
    axiosClient.get('/admin/parking-slots', {
      params: { ...params, lotId },
    }),
  createParkingSlot: (data) => axiosClient.post('/admin/parking-slots', data),
  createBatchSlots: (data) => axiosClient.post('/admin/parking-slots/batch', data),
  updateParkingSlot: (id, data) => axiosClient.put(`/admin/parking-slots/${id}`, data),
  updateSlotStatus: (slotId, data) =>
    axiosClient.put(
      `/admin/parking-slots/${slotId}/status`,
      typeof data === 'string' ? { status: data } : data
    ),
  deleteParkingSlot: (id) => axiosClient.delete(`/admin/parking-slots/${id}`),

  getPricingRules: (params) => axiosClient.get('/admin/pricing-rules', { params }),
  createPricingRule: (data) => axiosClient.post('/admin/pricing-rules', data),
  updatePricingRule: (id, data) => axiosClient.post('/admin/pricing-rules', data ),
  deletePricingRule: (id) => axiosClient.delete(`/admin/pricing-rules/${id}`),
  getSubscriptionPlans: () => axiosClient.get('/admin/subscription-plans'),
  createSubscriptionPlan: (data) =>
    axiosClient.post('/admin/subscription-plans', data),
  updateSubscriptionPlan: (id, data) =>
    axiosClient.put(`/admin/subscription-plans/${id}`, data),
  deleteSubscriptionPlan: (id) =>
    axiosClient.delete(`/admin/subscription-plans/${id}`),

  getVehicles: (params = {}) => axiosClient.get('/admin/vehicles', { params }),
  updateVehicleStatus: (id, payload) =>
    axiosClient.patch(`/admin/vehicles/${id}/status`, payload),
  getCredentials: (params = {}) => axiosClient.get('/admin/credentials', { params }),
  reissueCredential: (vehicleId) =>
    axiosClient.post('/admin/credentials/reissue', { vehicle_id: vehicleId }),

  getUsers: (params) => axiosClient.get('/admin/users', { params }),
  getUserById: (id) => axiosClient.get(`/admin/users/${id}`),
  updateUserStatus: (id, status) => axiosClient.patch(`/admin/users/${id}/status`, { status }),
  createStaff: (data) => axiosClient.post('/admin/staff', data),
};