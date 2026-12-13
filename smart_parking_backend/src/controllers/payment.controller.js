const paymentService = require('../services/payment.service');

const createPaymentLink = async (req, res) => {
  try {
    const userId = req.user.id;
    const { amount, description } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Số tiền thanh toán không hợp lệ'
      });
    }

    const result = await paymentService.createPaymentLink(userId, { amount, description });

    return res.status(200).json({
      success: true,
      message: 'Tạo link thanh toán QR thành công',
      data: result
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Lỗi khi tạo link thanh toán'
    });
  }
};

const handleWebhook = async (req, res) => {
  try {
    await paymentService.handleWebhook(req.body);
    return res.status(200).json({ success: true, message: 'Webhook processed' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getPaymentStatus = async (req, res, next) => {
  try {
    const data = await paymentService.getPaymentStatus(req.user.id, req.params.orderCode);
    return res.status(200).json({
      success: true,
      message: 'Lấy trạng thái thanh toán thành công',
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getPaymentHistory = async (req, res, next) => {
  try {
    const data = await paymentService.getPaymentHistory(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Lấy lịch sử thanh toán thành công',
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getInvoices = async (req, res, next) => {
  try {
    const data = await paymentService.getInvoices(req.user.id);
    return res.status(200).json({
      success: true,
      message: 'Lấy danh sách hóa đơn thành công',
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getInvoiceDetail = async (req, res, next) => {
  try {
    const data = await paymentService.getInvoiceDetail(req.user.id, req.params.id);
    return res.status(200).json({
      success: true,
      message: 'Lấy chi tiết hóa đơn thành công',
      data,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createPaymentLink,
  getPaymentStatus,
  handleWebhook,
  getPaymentHistory,
  getInvoices,
  getInvoiceDetail
};