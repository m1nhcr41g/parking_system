import axiosClient from './axiosClient';

export const incidentApi = {
  // Lấy danh sách sự cố đã gửi của khách hàng
  getMyIncidents: () => axiosClient.get('/customer/incidents'),

  // Gửi báo cáo sự cố chung (PAYMENT_ERROR, GATE_ERROR, OTHER)
  reportGeneral: (data) => axiosClient.post('/customer/incidents', data),

  // Gửi báo cáo mất / lộ mã QR
  reportLostQr: (data) => axiosClient.post('/customer/incidents/report-lost-qr', data),

  // Lấy danh sách xe & thẻ SmartPass để hiển thị trong dropdown chọn nhanh
  getMyVehicles: () => axiosClient.get('/customer/vehicles'),
  getMySmartPasses: () => axiosClient.get('/customer/smartpass'),
};