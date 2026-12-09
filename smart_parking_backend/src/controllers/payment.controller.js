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

module.exports = {
  createPaymentLink,
  handleWebhook
};