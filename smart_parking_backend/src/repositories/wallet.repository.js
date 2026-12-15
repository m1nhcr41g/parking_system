const { poolPromise, sql } = require('../config/db');

class WalletRepository {
  async getBalance(userId) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('userId', sql.VarChar(36), userId)
      .query(`
        SELECT
          u.id,
          u.full_name,
          u.wallet_balance,
          ISNULL((
            SELECT SUM(CASE WHEN wt.type = 'TOP_UP' AND wt.amount > 0 THEN wt.amount ELSE 0 END)
            FROM wallet_transactions wt
            WHERE wt.user_id = u.id
          ), 0) AS total_deposited,
          ISNULL((
            SELECT SUM(CASE WHEN wt.type = 'PAYMENT' THEN ABS(wt.amount) ELSE 0 END)
            FROM wallet_transactions wt
            WHERE wt.user_id = u.id
          ), 0) AS total_spent
        FROM users u
        WHERE u.id = @userId
      `);
    return result.recordset[0];
  }

  async topUpInTransaction(
    transaction,
    userId,
    amount,
    description = 'Nạp tiền vào ví'
  ) {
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

    const updatedUser = updateResult.recordset[0];
    if (!updatedUser) {
      throw new Error('Không tìm thấy người dùng để cộng tiền vào ví');
    }

    await new sql.Request(transaction)
      .input('userId', sql.VarChar(36), userId)
      .input('amount', sql.Decimal(18, 2), amount)
      .input('type', sql.VarChar(20), 'TOP_UP')
      .input('description', sql.NVarChar(255), description)
      .query(`
        INSERT INTO wallet_transactions (user_id, amount, type, description)
        VALUES (@userId, @amount, @type, @description);
      `);

    return updatedUser;
  }

  async topUp(userId, amount, description = 'Nạp tiền vào ví') {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    let transactionStarted = false;

    try {
      await transaction.begin();
      transactionStarted = true;
      const result = await this.topUpInTransaction(
        transaction,
        userId,
        amount,
        description
      );
      await transaction.commit();
      transactionStarted = false;
      return result;
    } catch (error) {
      if (transactionStarted) {
        await transaction.rollback();
      }
      throw error;
    }
  }

  async deductBalanceInTransaction(
    transaction,
    userId,
    amount,
    description = 'Thanh toán phí dịch vụ'
  ) {
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      throw new Error('Số tiền thanh toán không hợp lệ');
    }

    const userResult = await new sql.Request(transaction)
      .input('userId', sql.VarChar(36), userId)
      .query(`
        SELECT wallet_balance
        FROM users WITH (UPDLOCK, HOLDLOCK)
        WHERE id = @userId
      `);

    const user = userResult.recordset[0];
    if (!user) {
      throw new Error('Không tìm thấy người dùng');
    }

    if (Number(user.wallet_balance) < Number(amount)) {
      const error = new Error('Số dư ví không đủ để thanh toán gói');
      error.code = 'INSUFFICIENT_WALLET_BALANCE';
      throw error;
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
      .input('amount', sql.Decimal(18, 2), -Number(amount))
      .input('type', sql.VarChar(20), 'PAYMENT')
      .input('description', sql.NVarChar(255), description)
      .query(`
        INSERT INTO wallet_transactions (user_id, amount, type, description)
        VALUES (@userId, @amount, @type, @description);
      `);

    return updateResult.recordset[0];
  }

  async deductBalance(userId, amount, description = 'Thanh toán phí dịch vụ') {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);

    await transaction.begin();
    try {
      const result = await this.deductBalanceInTransaction(
        transaction,
        userId,
        amount,
        description
      );
      await transaction.commit();
      return result;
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