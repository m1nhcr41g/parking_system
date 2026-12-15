const { poolPromise, sql } = require('../config/db');

class ReportRepository {
    async getAllPayments(filters = {}) {
        const pool = await poolPromise;
        let query = `
            SELECT p.*, u.full_name, u.email
            FROM payments p
            LEFT JOIN users u ON p.user_id = u.id
            WHERE 1=1
        `;
        const request = pool.request();

        if (filters.type) {
            query += ` AND p.type = @type`;
            request.input('type', sql.VarChar(30), filters.type);
        }

        if (filters.status) {
            query += ` AND p.status = @status`;
            request.input('status', sql.VarChar(20), filters.status);
        }

        if (filters.method) {
            query += ` AND p.method = @method`;
            request.input('method', sql.VarChar(30), filters.method);
        }

        if (filters.from) {
            query += ` AND CAST(p.created_at AS DATE) >= @from`;
            request.input('from', sql.Date, filters.from);
        }

        if (filters.to) {
            query += ` AND CAST(p.created_at AS DATE) <= @to`;
            request.input('to', sql.Date, filters.to);
        }

        if (filters.search) {
            query += ` AND (
                CAST(p.order_code AS VARCHAR(50)) LIKE @search
                OR u.full_name LIKE @search
                OR u.email LIKE @search
            )`;
            request.input('search', sql.NVarChar(100), `%${filters.search}%`);
        }

        query += ` ORDER BY p.created_at DESC;`;
        const result = await request.query(query);
        return result.recordset;
    }

    async getPaymentById(paymentId) {
        const pool = await poolPromise;
        const query = `
            SELECT p.*, u.full_name, u.email
            FROM payments p
            LEFT JOIN users u ON p.user_id = u.id
            WHERE p.id = @paymentId;
        `;
        const result = await pool
            .request()
            .input('paymentId', sql.VarChar(36), paymentId)
            .query(query);
        return result.recordset[0];
    }

    async refundPayment(paymentId) {
        const pool = await poolPromise;
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const currentResult = await new sql.Request(transaction)
                .input('paymentId', sql.VarChar(36), paymentId)
                .query(`
                    SELECT id, type, booking_id, subscription_id
                    FROM payments WITH (UPDLOCK, HOLDLOCK)
                    WHERE id = @paymentId AND status = 'PAID';
                `);
            const currentPayment = currentResult.recordset[0];
            if (!currentPayment) {
                await transaction.rollback();
                return null;
            }

            if (currentPayment.booking_id) {
                const bookingResult = await new sql.Request(transaction)
                    .input('bookingId', sql.VarChar(36), currentPayment.booking_id)
                    .query(`
                        SELECT status FROM bookings WITH (UPDLOCK, HOLDLOCK)
                        WHERE id = @bookingId;
                    `);
                if (['CHECKED_IN', 'COMPLETED'].includes(bookingResult.recordset[0]?.status)) {
                    throw new Error('Không thể hoàn giao dịch đặt chỗ đã được sử dụng');
                }
            }
            if (currentPayment.subscription_id) {
                const subscriptionResult = await new sql.Request(transaction)
                    .input('subscriptionId', sql.VarChar(36), currentPayment.subscription_id)
                    .query(`
                        SELECT status FROM service_subscriptions WITH (UPDLOCK, HOLDLOCK)
                        WHERE id = @subscriptionId;
                    `);
                if (subscriptionResult.recordset[0]?.status === 'EXPIRED') {
                    throw new Error('Không thể hoàn giao dịch thuê bao đã hết hạn');
                }
            }

            const updatePaymentReq = new sql.Request(transaction);
            const paymentResult = await updatePaymentReq
                .input('paymentId', sql.VarChar(36), paymentId)
                .query(`
                    UPDATE payments
                    SET status = 'REFUNDED'
                    OUTPUT INSERTED.*
                    WHERE id = @paymentId AND status = 'PAID';
                `);

            const refunded = paymentResult.recordset[0];
            if (!refunded) {
                await transaction.rollback();
                return null;
            }

            if (refunded.booking_id) {
                await new sql.Request(transaction)
                    .input('bookingId', sql.VarChar(36), refunded.booking_id)
                    .query(`
                        UPDATE bookings SET status = 'CANCELLED'
                        WHERE id = @bookingId AND status IN ('PENDING', 'CONFIRMED');
                    `);
            }
            if (refunded.subscription_id) {
                await new sql.Request(transaction)
                    .input('subscriptionId', sql.VarChar(36), refunded.subscription_id)
                    .query(`
                        UPDATE service_subscriptions SET status = 'CANCELLED'
                        WHERE id = @subscriptionId AND status IN ('PENDING', 'ACTIVE');
                    `);
            }

            if (refunded.user_id && Number(refunded.amount) > 0) {
                await new sql.Request(transaction)
                    .input('userId', sql.VarChar(36), refunded.user_id)
                    .input('amount', sql.Decimal(18, 2), refunded.amount)
                    .query(`
                        UPDATE users
                        SET wallet_balance = ISNULL(wallet_balance, 0) + @amount,
                            updated_at = GETDATE()
                        WHERE id = @userId;
                    `);

                const refundDescription = `Hoàn tiền giao dịch #${refunded.order_code || refunded.id}`;
                await new sql.Request(transaction)
                    .input('userId', sql.VarChar(36), refunded.user_id)
                    .input('amount', sql.Decimal(18, 2), refunded.amount)
                    .input('type', sql.VarChar(20), 'REFUND')
                    .input('description', sql.NVarChar(255), refundDescription)
                    .query(`
                        INSERT INTO wallet_transactions (user_id, amount, type, description)
                        VALUES (@userId, @amount, @type, @description);
                    `);
            }

            await transaction.commit();
            return refunded;
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    async getRevenueReport(filters = {}) {
        const pool = await poolPromise;
        let dateCondition = `WHERE status = 'PAID'`;
        const request = pool.request();

        if (filters.from) {
            dateCondition += ` AND CAST(created_at AS DATE) >= @from`;
            request.input('from', sql.Date, filters.from);
        }

        if (filters.to) {
            dateCondition += ` AND CAST(created_at AS DATE) <= @to`;
            request.input('to', sql.Date, filters.to);
        }

        const query = `
            SELECT
                ISNULL(SUM(CASE WHEN type NOT IN ('WALLET_TOPUP', 'TOPUP') THEN amount ELSE 0 END), 0) AS total_revenue,
                ISNULL(SUM(CASE WHEN type IN ('PARKING_FEE', 'GUEST_PARKING', 'BOOKING', 'SMART_PASS') THEN amount ELSE 0 END), 0) AS parking_revenue,
                ISNULL(SUM(CASE WHEN type = 'SUBSCRIPTION' THEN amount ELSE 0 END), 0) AS subscription_revenue,
                ISNULL(SUM(CASE WHEN type IN ('WALLET_TOPUP', 'TOPUP') THEN amount ELSE 0 END), 0) AS total_topup,
                COUNT(*) AS total_transactions
            FROM payments
            ${dateCondition};

            SELECT
                ISNULL(type, 'OTHER') AS type,
                COUNT(*) AS count,
                ISNULL(SUM(amount), 0) AS revenue
            FROM payments
            ${dateCondition}
            GROUP BY type
            ORDER BY revenue DESC;

            SELECT
                ISNULL(method, 'UNKNOWN') AS method,
                COUNT(*) AS count,
                ISNULL(SUM(amount), 0) AS revenue
            FROM payments
            ${dateCondition}
            GROUP BY method
            ORDER BY revenue DESC;

            SELECT
                CONVERT(VARCHAR(10), created_at, 23) AS date,
                COUNT(*) AS count,
                ISNULL(SUM(amount), 0) AS revenue
            FROM payments
            ${dateCondition}
            GROUP BY CONVERT(VARCHAR(10), created_at, 23)
            ORDER BY date ASC;
        `;

        const result = await request.query(query);
        return {
            summary: result.recordsets[0][0],
            by_type: result.recordsets[1],
            by_method: result.recordsets[2],
            daily: result.recordsets[3],
        };
    }

    async getDashboardMetrics() {
        const pool = await poolPromise;
        const query = `
            SELECT
                (SELECT ISNULL(SUM(amount), 0) FROM payments WHERE status = 'PAID') AS total_revenue,
                (SELECT ISNULL(SUM(amount), 0) FROM payments WHERE status = 'PAID' AND CAST(created_at AS DATE) = CAST(GETDATE() AS DATE)) AS today_revenue,
                (SELECT COUNT(*) FROM parking_sessions WHERE CAST(entry_time AS DATE) = CAST(GETDATE() AS DATE)) AS total_entries_today,
                (SELECT COUNT(*) FROM parking_slots WHERE status = 'OCCUPIED') AS occupied_slots,
                (
                    SELECT COUNT(*)
                    FROM parking_slots ps
                    WHERE ps.status = 'AVAILABLE'
                      AND NOT EXISTS (
                          SELECT 1
                          FROM bookings b
                          WHERE b.slot_id = ps.id
                            AND b.status IN ('PENDING', 'CONFIRMED')
                            AND b.end_time > GETDATE()
                      )
                ) AS available_slots,
                (
                    SELECT COUNT(*)
                    FROM parking_slots ps
                    WHERE ps.status = 'AVAILABLE'
                      AND EXISTS (
                          SELECT 1
                          FROM bookings b
                          WHERE b.slot_id = ps.id
                            AND b.status IN ('PENDING', 'CONFIRMED')
                            AND b.end_time > GETDATE()
                      )
                ) AS reserved_slots,
                (SELECT COUNT(*) FROM users WHERE role = 'CUSTOMER') AS total_customers;
        `;
        const result = await pool.request().query(query);
        return result.recordset[0];
    }
}

module.exports = new ReportRepository();