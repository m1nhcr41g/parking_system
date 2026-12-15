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
        slotId,
        startDate,
        endDate,
        autoRenew = false,
        paymentMethod = 'WALLET',
    }) {
        const pool = await poolPromise;
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const planResult = await new sql.Request(transaction)
                .input('planId', sql.VarChar(36), planId)
                .query(`
                    SELECT price, vehicle_type, duration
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

            const vehicleConflict = await new sql.Request(transaction)
                .input('vehicleId', sql.VarChar(36), vehicleId)
                .input('startDate', sql.DateTime2, new Date(startDate))
                .input('endDate', sql.DateTime2, new Date(endDate))
                .query(`
                    SELECT TOP 1 id
                    FROM bookings WITH (UPDLOCK, HOLDLOCK)
                    WHERE vehicle_id = @vehicleId
                      AND (
                        status IN ('CONFIRMED', 'CHECKED_IN')
                        OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
                      )
                      AND start_time < @endDate AND end_time > @startDate
                    UNION ALL
                    SELECT TOP 1 id
                    FROM service_subscriptions WITH (UPDLOCK, HOLDLOCK)
                    WHERE vehicle_id = @vehicleId
                      AND (
                        status = 'ACTIVE'
                        OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
                      )
                      AND start_date < @endDate AND end_date > @startDate
                `);
            if (vehicleConflict.recordset.length > 0) {
                throw new Error('Phương tiện đã có lịch đặt hoặc thuê bao trùng thời gian');
            }

            if (!slotId) {
                throw new Error('Vui lòng chọn ô đỗ cố định cho gói thuê bao');
            }
            if (!['WALLET', 'PAYOS'].includes(paymentMethod)) {
                throw new Error('Phương thức thanh toán thuê bao không hợp lệ');
            }
            if (paymentMethod === 'PAYOS' && Number(plan.price) <= 0) {
                throw new Error('Giá gói phải lớn hơn 0 để thanh toán qua payOS');
            }

            const slotResult = await new sql.Request(transaction)
                .input('slotId', sql.VarChar(36), slotId)
                .input('vehicleType', sql.VarChar(20), vehicle.type)
                .input('startDate', sql.DateTime2, new Date(startDate))
                .input('endDate', sql.DateTime2, new Date(endDate))
                .query(`
                    SELECT ps.id
                    FROM parking_slots ps WITH (UPDLOCK, HOLDLOCK)
                    INNER JOIN parking_areas pa ON pa.id = ps.parking_area_id
                    INNER JOIN parking_lots pl ON pl.id = pa.parking_lot_id
                    WHERE ps.id = @slotId
                      AND pa.vehicle_type = @vehicleType
                      AND ps.status = 'AVAILABLE'
                      AND pl.status = 'ACTIVE'
                      AND NOT EXISTS (
                        SELECT 1 FROM bookings b
                        WHERE b.slot_id = ps.id
                          AND (
                            b.status IN ('CONFIRMED', 'CHECKED_IN')
                            OR (b.status = 'PENDING' AND b.created_at >= DATEADD(MINUTE, -15, GETDATE()))
                          )
                          AND b.start_time < @endDate AND b.end_time > @startDate
                      )
                      AND NOT EXISTS (
                        SELECT 1 FROM service_subscriptions ss WITH (UPDLOCK, HOLDLOCK)
                        WHERE ss.slot_id = ps.id
                          AND (
                            ss.status = 'ACTIVE'
                            OR (ss.status = 'PENDING' AND ss.created_at >= DATEADD(MINUTE, -15, GETDATE()))
                          )
                          AND ss.start_date < @endDate AND ss.end_date > @startDate
                      )
                `);
            if (!slotResult.recordset[0]) {
                throw new Error('Ô đỗ đã có lịch giữ chỗ hoặc không phù hợp với phương tiện');
            }

            const subscriptionStatus = paymentMethod === 'WALLET' ? 'ACTIVE' : 'PENDING';

            const result = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('vehicleId', sql.VarChar(36), vehicleId)
                .input('planId', sql.VarChar(36), planId)
                .input('slotId', sql.VarChar(36), slotId)
                .input('startDate', sql.DateTime2, new Date(startDate))
                .input('endDate', sql.DateTime2, new Date(endDate))
                .input('autoRenew', sql.Bit, autoRenew === true)
                .input('subscriptionStatus', sql.VarChar(20), subscriptionStatus)
                .query(`
                    INSERT INTO service_subscriptions (
                        user_id, vehicle_id, plan_id, start_date, end_date,
                        status, auto_renew, slot_id
                    )
                    OUTPUT INSERTED.*
                    VALUES (
                        @userId, @vehicleId, @planId, @startDate, @endDate,
                        @subscriptionStatus, @autoRenew, @slotId
                    );
                `);

            const subscription = result.recordset[0];
            if (paymentMethod === 'WALLET' && Number(plan.price) > 0) {
                await walletRepository.deductBalanceInTransaction(
                    transaction,
                    userId,
                    Number(plan.price),
                    `Thanh toán gói thuê bao ${subscription.id}`
                );
            }

            const paymentResult = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('amount', sql.Decimal(10, 2), Number(plan.price))
                .input('method', sql.VarChar(30), paymentMethod)
                .input('subscriptionId', sql.VarChar(36), subscription.id)
                .input('paymentStatus', sql.VarChar(20), paymentMethod === 'WALLET' ? 'PAID' : 'PENDING')
                .query(`
                    INSERT INTO payments (
                        user_id, type, amount, status, method, subscription_id
                    )
                    OUTPUT INSERTED.id
                    VALUES (
                        @userId, 'SUBSCRIPTION', @amount, @paymentStatus,
                        @method, @subscriptionId
                    )
                `);

            if (paymentMethod === 'WALLET') {
                const invoiceNumber = `INV-${subscription.id.replace(/-/g, '').slice(0, 20).toUpperCase()}`;
                await new sql.Request(transaction)
                    .input('invoiceNumber', sql.VarChar(50), invoiceNumber)
                    .input('userId', sql.VarChar(36), userId)
                    .input('paymentId', sql.VarChar(36), paymentResult.recordset[0].id)
                    .input('amount', sql.Decimal(10, 2), Number(plan.price))
                    .query(`
                        INSERT INTO invoices (invoice_number, user_id, payment_id, amount)
                        VALUES (@invoiceNumber, @userId, @paymentId, @amount)
                    `);
            }

            await transaction.commit();
            return {
                ...subscription,
                payment_id: paymentResult.recordset[0].id,
                payment_method: paymentMethod,
                payment_status: paymentMethod === 'WALLET' ? 'PAID' : 'PENDING',
            };
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async cancelUnlinkedPendingSubscription(subscriptionId, userId) {
        const pool = await poolPromise;
        await pool.request()
            .input('subscriptionId', sql.VarChar(36), subscriptionId)
            .input('userId', sql.VarChar(36), userId)
            .query(`
                UPDATE service_subscriptions SET status = 'CANCELLED'
                WHERE id = @subscriptionId AND user_id = @userId AND status = 'PENDING';
                UPDATE payments SET status = 'CANCELLED'
                WHERE subscription_id = @subscriptionId AND status = 'PENDING';
            `);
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

            if (Number(subscription.price) > 0) {
                await walletRepository.deductBalanceInTransaction(
                    transaction,
                    userId,
                    Number(subscription.price),
                    `Gia hạn gói thuê bao ${subscription.id}`
                );
            }

            const result = await new sql.Request(transaction)
                .input('subscriptionId', sql.VarChar(36), subscriptionId)
                .input('endDate', sql.DateTime2, endDate)
                .query(`
                    UPDATE service_subscriptions
                    SET end_date = @endDate, status = 'ACTIVE'
                    OUTPUT INSERTED.*
                    WHERE id = @subscriptionId;
                `);

            const paymentResult = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('amount', sql.Decimal(10, 2), Number(subscription.price))
                .input('subscriptionId', sql.VarChar(36), subscriptionId)
                .query(`
                    INSERT INTO payments (user_id, type, amount, status, method, subscription_id)
                    OUTPUT INSERTED.id
                    VALUES (@userId, 'SUBSCRIPTION', @amount, 'PAID', 'WALLET', @subscriptionId);
                `);
            const invoiceNumber = `INV-${paymentResult.recordset[0].id.replace(/-/g, '').slice(0, 20).toUpperCase()}`;
            await new sql.Request(transaction)
                .input('invoiceNumber', sql.VarChar(50), invoiceNumber)
                .input('userId', sql.VarChar(36), userId)
                .input('paymentId', sql.VarChar(36), paymentResult.recordset[0].id)
                .input('amount', sql.Decimal(10, 2), Number(subscription.price))
                .query(`
                    INSERT INTO invoices (invoice_number, user_id, payment_id, amount)
                    VALUES (@invoiceNumber, @userId, @paymentId, @amount)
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
                    if (Number(subscription.price) > 0) {
                        await walletRepository.deductBalanceInTransaction(
                            transaction,
                            subscription.user_id,
                            Number(subscription.price),
                            `Tự động gia hạn gói thuê bao ${subscription.id}`
                        );
                    }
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

                const paymentResult = await new sql.Request(transaction)
                    .input('userId', sql.VarChar(36), subscription.user_id)
                    .input('amount', sql.Decimal(10, 2), Number(subscription.price))
                    .input('subscriptionId', sql.VarChar(36), subscription.id)
                    .query(`
                        INSERT INTO payments (user_id, type, amount, status, method, subscription_id)
                        OUTPUT INSERTED.id
                        VALUES (@userId, 'SUBSCRIPTION', @amount, 'PAID', 'WALLET', @subscriptionId);
                    `);
                const invoiceNumber = `INV-${paymentResult.recordset[0].id.replace(/-/g, '').slice(0, 20).toUpperCase()}`;
                await new sql.Request(transaction)
                    .input('invoiceNumber', sql.VarChar(50), invoiceNumber)
                    .input('userId', sql.VarChar(36), subscription.user_id)
                    .input('paymentId', sql.VarChar(36), paymentResult.recordset[0].id)
                    .input('amount', sql.Decimal(10, 2), Number(subscription.price))
                    .query(`
                        INSERT INTO invoices (invoice_number, user_id, payment_id, amount)
                        VALUES (@invoiceNumber, @userId, @paymentId, @amount)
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
      SELECT ss.*, sp.name AS plan_name, sp.duration, sp.price,
        ISNULL(v.plate_number, N'BICYCLE') AS plate_number, v.type AS vehicle_type,
        sl.code AS slot_code, pa.name AS area_name, pl.name AS lot_name
      FROM service_subscriptions ss
      JOIN subscription_plans sp ON ss.plan_id = sp.id
      JOIN vehicles v ON ss.vehicle_id = v.id
      LEFT JOIN parking_slots sl ON sl.id = ss.slot_id
      LEFT JOIN parking_areas pa ON pa.id = sl.parking_area_id
      LEFT JOIN parking_lots pl ON pl.id = pa.parking_lot_id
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

    async expireUnpaidSubscriptions() {
        const pool = await poolPromise;
        const result = await pool.request().query(`
            UPDATE ss
            SET status = 'CANCELLED'
            OUTPUT INSERTED.id
            FROM service_subscriptions ss
            WHERE ss.status = 'PENDING'
              AND ss.created_at < DATEADD(MINUTE, -15, GETDATE())
              AND NOT EXISTS (
                SELECT 1 FROM payments p
                WHERE p.subscription_id = ss.id AND p.status = 'PAID'
              );
        `);
        return result.recordsets[0] || [];
    }
}
module.exports = new SubscriptionRepository();