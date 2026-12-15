const walletRepository = require('../repositories/wallet.repository');

const getWalletInfo = async (userId) => {
  const user = await walletRepository.getBalance(userId);
  if (!user) {
    const error = new Error('Không tìm thấy thông tin người dùng');
    error.statusCode = 404;
    throw error;
  }
  const history = await walletRepository.getTransactionHistory(userId);
  return {
    balance: user.wallet_balance,
    total_deposited: Number(user.total_deposited || 0),
    total_spent: Number(user.total_spent || 0),
    transactions: history
  };
};

const topUp = async (userId, amount) => {
  if (!amount || Number(amount) <= 0) {
    const error = new Error('Số tiền nạp phải lớn hơn 0');
    error.statusCode = 400;
    throw error;
  }

  const result = await walletRepository.topUp(userId, Number(amount), 'Nạp tiền vào ví cá nhân');
  return result;
};

module.exports = {
  getWalletInfo,
  topUp
};