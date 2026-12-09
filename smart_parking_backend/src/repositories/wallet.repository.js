const { poolPromise, sql } = require('../config/db');

class WalletRepository {
  async getBalance(userId) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('userId', sql.VarChar(36), userId)
      .query(`SELECT id, full_name, wallet_balance FROM users WHERE id = @userId`);
    return result.recordset[0];
  }

  async topUp(userId, amount, description = 'Nạp tiền vào ví') {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);

    try {
      await transaction.begin();

      const updateResult = await new sql.Request(transaction)
        .input('userId', sql.VarChar(36), userId)
        .input('amount', sql.Decimal(18, 2), amount)
        .query(`
          UPDATE users 
          SET wallet_balance = wallet_balance + @amount,
              updated_at = GETDATE()
          OUTPUT INSERTED.id, INSERTED.wallet_balance
          WHERE id = @userId;
        `);

      await new sql.Request(transaction)
        .input('userId', sql.VarChar(36), userId)
        .input('amount', sql.Decimal(18, 2), amount)
        .input('type', sql.VarChar(20), 'TOP_UP')
        .input('description', sql.NVarChar(255), description)
        .query(`
          INSERT INTO wallet_transactions (user_id, amount, type, description)
          VALUES (@userId, @amount, @type, @description);
        `);

      await transaction.commit();
      return updateResult.recordset[0];
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async deductBalance(userId, amount, description = 'Thanh toán phí dịch vụ') {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);

    try {
      await transaction.begin();

      // 1. Kiểm tra số dư hiện tại
      const userResult = await new sql.Request(transaction)
        .input('userId', sql.VarChar(36), userId)
        .query(`SELECT wallet_balance FROM users WITH (UPDLOCK, HOLDLOCK) WHERE id = @userId`);

      const currentBalance = userResult.recordset[0]?.wallet_balance || 0;
      if (currentBalance < amount) {
        throw new Error('INSUFFICIENT_WALLET_BALANCE');
      }

      const updateResult = await new sql.Request(transaction)
        .input('userId', sql.VarChar(36), userId)
        .input('amount', sql.Decimal(18, 2), amount)
        .query(`
          UPDATE users 
          SET wallet_balance = wallet_balance - @amount,
              updated_at = GETDATE()
          OUTPUT INSERTED.id, INSERTED.wallet_balance
          WHERE id = @userId;
        `);

      await new sql.Request(transaction)
        .input('userId', sql.VarChar(36), userId)
        .input('amount', sql.Decimal(18, 2), -amount)
        .input('type', sql.VarChar(20), 'PAYMENT')
        .input('description', sql.NVarChar(255), description)
        .query(`
          INSERT INTO wallet_transactions (user_id, amount, type, description)
          VALUES (@userId, @amount, @type, @description);
        `);

      await transaction.commit();
      return updateResult.recordset[0];
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async getTransactionHistory(userId) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('userId', sql.VarChar(36), userId)
      .query(`
        SELECT id, amount, type, description, created_at 
        FROM wallet_transactions 
        WHERE user_id = @userId 
        ORDER BY created_at DESC;
      `);
    return result.recordset;
  }
}

module.exports = new WalletRepository();