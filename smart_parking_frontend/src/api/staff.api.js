import axiosClient from './axiosClient';

export const staffApi = {
    getIncidents: (params) => axiosClient.get('/staff/incidents', { params }),
    getIncidentById: (id) => axiosClient.get(`/staff/incidents/${id}`),
    updateIncidentStatus: (id, data) =>
    axiosClient.put(`/staff/incidents/${id}/verify`, {
      status: data.status,
      resolutionNote: data.resolutionNote ?? data.resolution_note ?? data.staff_note ?? '',
    }),
    reissueLostQr: (id, data) =>
    axiosClient.post(`/staff/incidents/${id}/reissue-qr`, data),
};