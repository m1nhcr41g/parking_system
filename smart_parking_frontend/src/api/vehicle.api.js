// src/api/vehicle.api.js
import axiosClient from './axiosClient';

export const vehicleApi = {
  getAll: () => axiosClient.get('/customer/vehicles'),

  getById: (id) => axiosClient.get(`/customer/vehicles/${id}`),

  create: (payload) => {
    if (payload instanceof FormData) {
      return axiosClient.post('/customer/vehicles', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
    }
    return axiosClient.post('/customer/vehicles', payload);
  },

  update: (id, data) => axiosClient.put(`/customer/vehicles/${id}`, data),

  remove: (id) => axiosClient.delete(`/customer/vehicles/${id}`),
};