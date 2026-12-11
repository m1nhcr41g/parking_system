import axiosClient from './axiosClient';

export const historyApi = {
  // 1. Lịch sử đặt chỗ (Booking)
  getMyBookings: () => axiosClient.get('/customer/bookings/my-history'),
  cancelBooking: (id) => axiosClient.put(`/customer/bookings/${id}/cancel`),

  // 2. Lịch sử xe ra/vào bãi (Access logs) - hỗ trợ filter direction & plate_number
  getAccessLogs: (params) =>
    axiosClient.get('/customer/history/access-logs', { params }),

  // 3. Lịch sử thanh toán (ưu tiên endpoint chuẩn, fallback sang wallet nếu chưa mount)
  getPaymentHistory: () => axiosClient.get('/payment/history/payments'),
  getWalletInfo: () => axiosClient.get('/customer/wallet'),

  // 4. Danh sách & chi tiết hóa đơn
  getInvoices: () => axiosClient.get('/payment/history/invoices'),
  getInvoiceDetail: (id) => axiosClient.get(`/payment/history/invoices/${id}`),
};