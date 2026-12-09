const walletService = require('../services/wallet.service');

const getWalletInfo = async (req, res) => {
  try {
    const userId = req.user.id;
    const data = await walletService.getWalletInfo(userId);
    return res.status(200).json({
      success: true,
      message: 'Lấy thông tin ví thành công',
      data
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Lỗi khi lấy thông tin ví'
    });
  }
};

const topUp = async (req, res) => {
  try {
    const userId = req.user.id;
    const { amount } = req.body;
    const result = await walletService.topUp(userId, amount);

    return res.status(200).json({
      success: true,
      message: 'Nạp tiền vào ví thành công',
      data: {
        newBalance: result.wallet_balance
      }
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      success: false,
      message: error.message || 'Lỗi khi nạp tiền'
    });
  }
};

module.exports = {
  getWalletInfo,
  topUp
};