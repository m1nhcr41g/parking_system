const {poolPromise,sql} = require('../config/db');
const walletRepository = require('./wallet.repository');
const { addSubscriptionDuration } = require('../utils/subscription-date');

class SubscriptionRepository{
    async getAllPlans(){
        const pool = await poolPromise;
        const query = `SELECT * FROM subscription_plans WHERE status = 'ACTIVE';`
        const result = await pool.request().query(query);
        return result.recordset;
    }

    async findPlanById(planId) {
        const pool = await poolPromise;
        const query = `SELECT * FROM subscription_plans WHERE id = @planId AND status = 'ACTIVE';`;
        const result = await pool.request()
            .input('planId', sql.VarChar(36), planId)
            .query(query);
        return result.recordset[0];
    }
    async createSubscription({
        userId,
        vehicleId,
        planId,
        startDate,
        endDate,
        autoRenew = false,
    }) {
        const pool = await poolPromise;
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const planResult = await new sql.Request(transaction)
                .input('planId', sql.VarChar(36), planId)
                .query(`
                    SELECT price, vehicle_type
                    FROM subscription_plans WITH (UPDLOCK, HOLDLOCK)
                    WHERE id = @planId AND status = 'ACTIVE';
                `);
            const plan = planResult.recordset[0];
            if (!plan) {
                throw new Error('Gói thuê bao không tồn tại hoặc đã ngừng cung cấp');
            }

            const vehicleResult = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('vehicleId', sql.VarChar(36), vehicleId)
                .query(`
                    SELECT TOP 1
                        v.id,
                        v.type,
                        v.status,
                        v.verify_status
                    FROM vehicles v
                    INNER JOIN vehicle_owners vo ON vo.vehicle_id = v.id
                    WHERE vo.user_id = @userId AND v.id = @vehicleId;
                `);
            const vehicle = vehicleResult.recordset[0];
            if (!vehicle) {
                throw new Error('Phương tiện không thuộc tài khoản của bạn');
            }
            if (vehicle.status !== 'ACTIVE' || vehicle.verify_status !== 'VERIFIED') {
                throw new Error('Phương tiện chưa được xác minh hoặc không hoạt động');
            }
            if (vehicle.type !== plan.vehicle_type) {
                throw new Error('Gói thuê bao không áp dụng cho loại phương tiện đã chọn');
            }

            await walletRepository.deductBalanceInTransaction(
                transaction,
                userId,
                Number(plan.price),
                `Thanh toán gói thuê bao ${planId}`
            );

            const result = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('vehicleId', sql.VarChar(36), vehicleId)
                .input('planId', sql.VarChar(36), planId)
                .input('startDate', sql.DateTime2, new Date(startDate))
                .input('endDate', sql.DateTime2, new Date(endDate))
                .input('autoRenew', sql.Bit, autoRenew === true)
                .query(`
                    INSERT INTO service_subscriptions (
                        user_id, vehicle_id, plan_id, start_date, end_date, status, auto_renew
                    )
                    OUTPUT INSERTED.*
                    VALUES (
                        @userId, @vehicleId, @planId, @startDate, @endDate, 'ACTIVE', @autoRenew
                    );
                `);

            await transaction.commit();
            return result.recordset[0];
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async renewSubscription(userId, subscriptionId) {
        const pool = await poolPromise;
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const subscriptionResult = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('subscriptionId', sql.VarChar(36), subscriptionId)
                .query(`
                    SELECT
                        ss.id,
                        ss.status,
                        ss.end_date,
                        ss.plan_id,
                        p.duration,
                        p.price,
                        p.status AS plan_status
                    FROM service_subscriptions ss WITH (UPDLOCK, HOLDLOCK)
                    INNER JOIN subscription_plans p ON p.id = ss.plan_id
                    WHERE ss.id = @subscriptionId AND ss.user_id = @userId;
                `);
            const subscription = subscriptionResult.recordset[0];
            if (!subscription) {
                const error = new Error('Không tìm thấy gói thuê bao');
                error.statusCode = 404;
                throw error;
            }
            if (!['ACTIVE', 'EXPIRED', 'PENDING'].includes(subscription.status)) {
                throw new Error('Trạng thái gói hiện tại không cho phép gia hạn');
            }
            if (subscription.plan_status !== 'ACTIVE') {
                throw new Error('Gói này đã ngừng cung cấp, không thể gia hạn');
            }

            const now = new Date();
            const currentEndDate = new Date(subscription.end_date);
            const startDate =
                subscription.status !== 'PENDING' && currentEndDate > now
                    ? currentEndDate
                    : now;
            const endDate = addSubscriptionDuration(startDate, subscription.duration);

            await walletRepository.deductBalanceInTransaction(
                transaction,
                userId,
                Number(subscription.price),
                `Gia hạn gói thuê bao ${subscription.id}`
            );

            const result = await new sql.Request(transaction)
                .input('subscriptionId', sql.VarChar(36), subscriptionId)
                .input('endDate', sql.DateTime2, endDate)
                .query(`
                    UPDATE service_subscriptions
                    SET end_date = @endDate, status = 'ACTIVE'
                    OUTPUT INSERTED.*
                    WHERE id = @subscriptionId;
                `);

            await transaction.commit();
            return result.recordset[0];
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async processDueAutoRenewals() {
        const pool = await poolPromise;
        const candidates = await pool.request().query(`
            SELECT TOP (50) id
            FROM service_subscriptions
            WHERE auto_renew = 1
              AND status = 'ACTIVE'
              AND end_date <= DATEADD(HOUR, 24, GETDATE())
            ORDER BY end_date ASC;
        `);

        const summary = { renewed: 0, disabled: 0 };
        for (const candidate of candidates.recordset) {
            const transaction = new sql.Transaction(pool);
            await transaction.begin();

            try {
                const result = await new sql.Request(transaction)
                    .input('subscriptionId', sql.VarChar(36), candidate.id)
                    .query(`
                        SELECT
                            ss.id,
                            ss.user_id,
                            ss.end_date,
                            p.duration,
                            p.price,
                            p.status AS plan_status
                        FROM service_subscriptions ss WITH (UPDLOCK, HOLDLOCK)
                        LEFT JOIN subscription_plans p ON p.id = ss.plan_id
                        WHERE ss.id = @subscriptionId
                          AND ss.auto_renew = 1
                          AND ss.status = 'ACTIVE'
                          AND ss.end_date <= DATEADD(HOUR, 24, GETDATE());
                    `);
                const subscription = result.recordset[0];
                if (!subscription) {
                    await transaction.rollback();
                    continue;
                }

                if (subscription.plan_status !== 'ACTIVE') {
                    await new sql.Request(transaction)
                        .input('subscriptionId', sql.VarChar(36), subscription.id)
                        .query(`
                            UPDATE service_subscriptions
                            SET auto_renew = 0
                            WHERE id = @subscriptionId;
                        `);
                    await transaction.commit();
                    summary.disabled += 1;
                    continue;
                }

                try {
                    await walletRepository.deductBalanceInTransaction(
                        transaction,
                        subscription.user_id,
                        Number(subscription.price),
                        `Tự động gia hạn gói thuê bao ${subscription.id}`
                    );
                } catch (error) {
                    if (error.code !== 'INSUFFICIENT_WALLET_BALANCE') {
                        throw error;
                    }
                    await new sql.Request(transaction)
                        .input('subscriptionId', sql.VarChar(36), subscription.id)
                        .query(`
                            UPDATE service_subscriptions
                            SET auto_renew = 0
                            WHERE id = @subscriptionId;
                        `);
                    await transaction.commit();
                    summary.disabled += 1;
                    continue;
                }

                const currentEndDate = new Date(subscription.end_date);
                const startDate = currentEndDate > new Date() ? currentEndDate : new Date();
                const endDate = addSubscriptionDuration(startDate, subscription.duration);
                await new sql.Request(transaction)
                    .input('subscriptionId', sql.VarChar(36), subscription.id)
                    .input('endDate', sql.DateTime2, endDate)
                    .query(`
                        UPDATE service_subscriptions
                        SET end_date = @endDate
                        WHERE id = @subscriptionId;
                    `);

                await transaction.commit();
                summary.renewed += 1;
            } catch (error) {
                await transaction.rollback();
                throw error;
            }
        }
        return summary;
    }

    async getUserSubscriptions(userId) {
    const pool = await poolPromise;
    const query = `
      SELECT ss.*, sp.name AS plan_name, sp.duration, sp.price, ISNULL(v.plate_number, N'BICYCLE') AS plate_number, v.type AS  vehicle_type
      FROM service_subscriptions ss
      JOIN subscription_plans sp ON ss.plan_id = sp.id
      JOIN vehicles v ON ss.vehicle_id = v.id
      WHERE ss.user_id = @userId
      ORDER BY ss.created_at DESC;
    `;

    const result = await pool.request()
      .input('userId', sql.VarChar(36), userId)
      .query(query);

    return result.recordset;
  }
  
    async expireOverdueSubscriptions() {
    const pool = await poolPromise;
    const query = `
        UPDATE service_subscriptions
        SET status = 'EXPIRED'
        OUTPUT INSERTED.id, INSERTED.user_id, INSERTED.status
        WHERE status = 'ACTIVE'
        AND end_date < GETDATE();
    `;
    const result = await pool.request().query(query);
    return result.recordset;
    }
}
module.exports = new SubscriptionRepository();