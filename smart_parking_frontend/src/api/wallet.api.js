import axiosClient from './axiosClient';

export const walletApi = {
  getWalletInfo: () => axiosClient.get('/customer/wallet'),
  getTransactions: async () => {
    const res = await axiosClient.get('/customer/wallet');
    return res.data?.data?.transactions || [];
  },
  createPayosTopup: (data) => axiosClient.post('/payment/payos/create-payment-link', data),
  checkPaymentStatus: (orderCode) => axiosClient.get(`/payment/payos/status/${orderCode}`),
  cancelPaymentLink: (orderCode) => axiosClient.post(`/payment/payos/cancel/${orderCode}`),
};