// src/api/smartpass.api.js
import axiosClient from './axiosClient';

export const smartpassApi = {
  getAll: () => axiosClient.get('/customer/smartpass'),

  create: (vehicleId) =>
    axiosClient.post('/customer/smartpass', {
      vehicleId,
      vehicle_id: vehicleId,
    }),

  toggleAutoPay: (smartpassId, autoPay) =>
    axiosClient.patch(`/customer/smartpass/${smartpassId}/autopay`, {
      autoPay,
      auto_pay: autoPay,
    }),
};