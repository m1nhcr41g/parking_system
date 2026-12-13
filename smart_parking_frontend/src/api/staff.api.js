// src/api/staff.api.js
import axiosClient from './axiosClient';

export const staffApi = {
  // Duyệt hồ sơ phương tiện
  getPendingVehicles: () => axiosClient.get('/staff/vehicles/pending'),

  getVehicleForReview: (vehicleId) =>
    axiosClient.get(`/staff/vehicles/${vehicleId}`),

  startVehicleReview: (vehicleId) =>
    axiosClient.patch(`/staff/vehicles/${vehicleId}/review`),

  verifyVehicle: (vehicleId, { decision, reason }) =>
    axiosClient.post(`/staff/vehicles/${vehicleId}/verify`, {
      decision, // 'VERIFIED' | 'REJECTED'
      reason: reason || null,
    }),

  getVehicleVerificationLogs: (vehicleId) =>
    axiosClient.get(`/staff/vehicles/${vehicleId}/verification-logs`),

  getVerificationHistoryLogs: () =>
    axiosClient.get('/staff/vehicles/history-logs'),

  // Phiên gửi xe & check-in/out thủ công
  getActiveSessions: (parkingLotId = '') =>
    axiosClient.get('/staff/parking-sessions/active', {
      params: parkingLotId ? { parking_lot_id: parkingLotId } : {},
    }),

  manualCheckIn: (payload) =>
    axiosClient.post('/staff/check-in/manual', payload),

  manualCheckOut: (payload) =>
    axiosClient.post('/staff/check-out/manual', payload),

  // Lịch sử ra/vào của Staff
  getAccessLogs: (params = {}) =>
    axiosClient.get('/staff/access-logs', { params }),

  // Xử lý sự cố (incidents)
  getIncidents: (params) =>
    axiosClient.get('/staff/incidents', { params }),

  getIncidentById: (id) =>
    axiosClient.get(`/staff/incidents/${id}`),

  updateIncidentStatus: (id, data) =>
    axiosClient.put(`/staff/incidents/${id}/verify`, data),

  reissueLostQr: (id, data) =>
    axiosClient.post(`/staff/incidents/${id}/reissue-qr`, data),
};