// src/api/access.api.js
import axiosClient from './axiosClient';

export const accessApi = {
  // Kiểm soát ra/vào tự động (LICENSE_PLATE | QR_CODE | BARCODE)
  autoCheckIn: (payload) => axiosClient.post('/access/check-in', payload),

  autoCheckOut: (payload) => axiosClient.post('/access/check-out', payload),

  // Lịch sử ra/vào theo từng vai trò
  getStaffLogs: (params = {}) =>
    axiosClient.get('/staff/access-logs', { params }),

  getAdminLogs: (params = {}) =>
    axiosClient.get('/admin/access-logs', { params }),

  getCustomerLogs: (params = {}) =>
    axiosClient.get('/customer/history/access-logs', { params }),
};