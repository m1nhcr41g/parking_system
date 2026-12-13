import axiosClient from './axiosClient';

export const adminApi = {
  // --- BÁO CÁO & TỔNG QUAN ---
  getOverviewReport: (params) => axiosClient.get('/admin/reports/overview', { params }),
  getRevenueReport: (params) => axiosClient.get('/admin/reports/revenue', { params }),

  // --- QUẢN LÝ BÃI ĐỖ (PARKING LOTS) ---
  getParkingLots: () => axiosClient.get('/admin/parking-lots'),
  createParkingLot: (data) => axiosClient.post('/admin/parking-lots', data),
  updateParkingLot: (id, data) => axiosClient.put(`/admin/parking-lots/${id}`, data),
  deleteParkingLot: (id) => axiosClient.delete(`/admin/parking-lots/${id}`),

  // --- QUẢN LÝ KHU VỰC (PARKING AREAS) ---
  getParkingAreas: (lotId) => axiosClient.get(`/admin/parking-lots/${lotId}/areas`),
  createParkingArea: (data) => axiosClient.post('/admin/parking-areas', data),
  updateParkingArea: (id, data) => axiosClient.put(`/admin/parking-areas/${id}`, data),
  deleteParkingArea: (id) => axiosClient.delete(`/admin/parking-areas/${id}`),

  // --- QUẢN LÝ Ô ĐỖ (PARKING SLOTS) ---
  getParkingSlots: (lotId, params) => axiosClient.get('/admin/parking-slots', { params: { lotId, ...params } }),
  getSlotsByArea: (areaId) =>axiosClient.get('/admin/parking-slots', { params: { areaId } }),
  createParkingSlot: (data) => axiosClient.post('/admin/parking-slots', data),
  createBatchSlots: (data) => axiosClient.post('/admin/parking-slots/batch', data),
  updateParkingSlot: (id, data) => axiosClient.put(`/admin/parking-slots/${id}`, data),
  updateSlotStatus: (slotId, status) =>axiosClient.put(`/admin/parking-slots/${slotId}/status`, { status }),
  deleteParkingSlot: (id) => axiosClient.delete(`/admin/parking-slots/${id}`),

  // --- QUẢN LÝ BẢNG GIÁ & GÓI VÉ ---
  getPricingRules: () => axiosClient.get('/admin/pricing-rules'),
  createPricingRule: (data) => axiosClient.post('/admin/pricing-rules', data),
  updatePricingRule: (id, data) => axiosClient.post('/admin/pricing-rules', { id, ...data }),
  deletePricingRule: (id) => axiosClient.delete(`/admin/pricing-rules/${id}`),

  // --- QUẢN LÝ PHƯƠNG TIỆN ---
  getVehicles: (params = {}) => axiosClient.get('/admin/vehicles', { params }),
  updateVehicleStatus: (id, payload) => axiosClient.patch(`/admin/vehicles/${id}/status`, payload),
  getCredentials: (params = {}) => axiosClient.get('/admin/credentials', { params }),
  reissueCredential: (vehicleId) => axiosClient.post('/admin/credentials/reissue', { vehicle_id: vehicleId }),
    
  // --- QUẢN LÝ NGƯỜI DÙNG & NHÂN VIÊN ---
  getUsers: (params) => axiosClient.get('/admin/users', { params }),
  getUserById: (id) => axiosClient.get(`/admin/users/${id}`),
  updateUserStatus: (id, status) => axiosClient.patch(`/admin/users/${id}/status`, { status }),
  createStaff: (data) => axiosClient.post('/admin/staff', data),
};