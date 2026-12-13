import axiosClient from './axiosClient';
export const adminApi={
    getOverviewReport: (params) => axiosClient.get('/admin/reports/overview', { params }),
    getRevenueReport: (params) => axiosClient.get('/admin/reports/revenue', { params }),

    getParkingLots: () => axiosClient.get('/admin/parking/lots'),
    createParkingLot: (data) => axiosClient.post('/admin/parking/lots', data),
    updateParkingLot: (id, data) => axiosClient.put(`/admin/parking/lots/${id}`, data),

    getParkingSlots: (lotId, params) =>
    axiosClient.get(`/admin/parking/lots/${lotId}/slots`, { params }),
    updateSlotStatus: (slotId, status) =>
    axiosClient.patch(`/admin/parking/slots/${slotId}/status`, { status }),

    getPricingRules: () => axiosClient.get('/admin/pricing'),
    createPricingRule: (data) => axiosClient.post('/admin/pricing', data),
    updatePricingRule: (id, data) => axiosClient.put(`/admin/pricing/${id}`, data),
    deletePricingRule: (id) => axiosClient.delete(`/admin/pricing/${id}`),

    getVehicles: (params = {}) =>
    axiosClient.get('/admin/vehicles', { params }),
    updateVehicleStatus: (id, payload) =>
    axiosClient.patch(`/admin/vehicles/${id}/status`, payload),
}