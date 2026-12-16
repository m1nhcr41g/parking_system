import axiosClient from './axiosClient';

export const staffApi = {
  getPendingVehicles: () => axiosClient.get('/staff/vehicles/pending'),
  getVehicleForReview: (vehicleId) => axiosClient.get(`/staff/vehicles/${vehicleId}`),
  startVehicleReview: (vehicleId) => axiosClient.patch(`/staff/vehicles/${vehicleId}/review`),
  verifyVehicle: (vehicleId, { decision, reason }) => axiosClient.post(`/staff/vehicles/${vehicleId}/verify`, {
      decision, reason: reason || null,
    }),
  
  getVehicleVerificationLogs: (vehicleId) => axiosClient.get(`/staff/vehicles/${vehicleId}/verification-logs`),
  getVerificationHistoryLogs: () => axiosClient.get('/staff/vehicles/history-logs'),
  getActiveSessions: (parkingLotId = '') => axiosClient.get('/staff/parking-sessions/active', {
      params: parkingLotId ? { parking_lot_id: parkingLotId } : {},
    }),
  getBookings: (params = {}) => axiosClient.get('/staff/bookings', { params }),
  
  manualCheckIn: (payload) => axiosClient.post('/staff/check-in/manual', payload),
  manualCheckOut: (payload) => axiosClient.post('/staff/check-out/manual', payload),

  getAccessLogs: (params = {}) => axiosClient.get('/staff/access-logs', { params }),
  getIncidents: (params) => axiosClient.get('/staff/incidents', { params }),
  getIncidentById: (id) => axiosClient.get(`/staff/incidents/${id}`),

  updateIncidentStatus: (id, data = {}) => axiosClient.put(`/staff/incidents/${id}/verify`, {
      status: data.status,
      resolutionNote:
        data.resolutionNote ?? data.resolution_note ?? data.staff_note ?? '',
    }),

  reissueLostQr: (id, data) => axiosClient.post(`/staff/incidents/${id}/reissue-qr`, data),
};