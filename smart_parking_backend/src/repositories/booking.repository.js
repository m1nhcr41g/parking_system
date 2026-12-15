//const { pool, pool } = require('mssql');
const {poolPromise, sql} = require('../config/db');

class BookingRepository{
    async findAvailableSlots(parkingAreaId, startTime, endTime){
        const pool = await poolPromise;
        const query =`SELECT ps.id, ps.code, ps.parking_area_id, ps.status
      FROM parking_slots ps
      WHERE ps.parking_area_id = @parkingAreaId 
        AND ps.status = 'AVAILABLE'
        AND NOT EXISTS (
          SELECT b.slot_id 
          FROM bookings b
          WHERE b.slot_id = ps.id
            AND (
              b.status IN ('CONFIRMED', 'CHECKED_IN')
              OR (b.status = 'PENDING' AND b.created_at >= DATEADD(MINUTE, -15, GETDATE()))
            )
            AND b.start_time < @endTime
            AND b.end_time > @startTime
        )
        AND NOT EXISTS (
          SELECT 1
          FROM service_subscriptions ss
          WHERE ss.slot_id = ps.id
            AND (
              ss.status = 'ACTIVE'
              OR (ss.status = 'PENDING' AND ss.created_at >= DATEADD(MINUTE, -15, GETDATE()))
            )
            AND ss.start_date < @endTime
            AND ss.end_date > @startTime
        )
    `;
    const result = await pool.request().input('parkingAreaId',sql.VarChar(36),parkingAreaId).input('startTime', sql.DateTime2, new Date(startTime)).input('endTime', sql.DateTime2, new Date(endTime))
    .query(query);
    return result.recordset;
    }

    async createBooking({userId, vehicleId, slotId, startTime, endTime, paymentMethod}){
        const pool = await poolPromise;
        const transaction = new sql.Transaction(pool);
        let transactionStarted = false;

        try {
            await transaction.begin();
            transactionStarted = true;

            const vehicleResult = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('vehicleId', sql.VarChar(36), vehicleId)
                .query(`
                    SELECT v.id, v.type, v.status, v.verify_status
                    FROM vehicles v WITH (UPDLOCK, HOLDLOCK)
                    INNER JOIN vehicle_owners vo WITH (UPDLOCK, HOLDLOCK)
                        ON vo.vehicle_id = v.id
                    WHERE v.id = @vehicleId
                      AND vo.user_id = @userId
                `);
            const vehicle = vehicleResult.recordset[0];

            if (!vehicle) {
                const error = new Error('Phương tiện không thuộc tài khoản của bạn');
                error.statusCode = 403;
                throw error;
            }
            if (vehicle.status !== 'ACTIVE' || vehicle.verify_status !== 'VERIFIED') {
                const error = new Error('Phương tiện chưa được xác minh hoặc không hoạt động');
                error.statusCode = 403;
                throw error;
            }

            const vehicleConflict = await new sql.Request(transaction)
                .input('vehicleId', sql.VarChar(36), vehicleId)
                .input('startTime', sql.DateTime2, startTime)
                .input('endTime', sql.DateTime2, endTime)
                .query(`
                    SELECT TOP 1 id
                    FROM bookings WITH (UPDLOCK, HOLDLOCK)
                    WHERE vehicle_id = @vehicleId
                      AND (
                        status IN ('CONFIRMED', 'CHECKED_IN')
                        OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
                      )
                      AND start_time < @endTime AND end_time > @startTime
                    UNION ALL
                    SELECT TOP 1 id
                    FROM service_subscriptions WITH (UPDLOCK, HOLDLOCK)
                    WHERE vehicle_id = @vehicleId
                      AND (
                        status = 'ACTIVE'
                        OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
                      )
                      AND start_date < @endTime AND end_date > @startTime
                `);
            if (vehicleConflict.recordset.length > 0) {
                throw new Error('Phương tiện đã có lịch đặt hoặc thuê bao trùng thời gian');
            }

            const slotResult = await new sql.Request(transaction)
                .input('slotId', sql.VarChar(36), slotId)
                .input('vehicleType', sql.VarChar(20), vehicle.type)
                .query(`
                    SELECT ps.id
                    FROM parking_slots ps WITH (UPDLOCK, HOLDLOCK)
                    INNER JOIN parking_areas pa ON pa.id = ps.parking_area_id
                    INNER JOIN parking_lots pl ON pl.id = pa.parking_lot_id
                    WHERE ps.id = @slotId
                      AND ps.status = 'AVAILABLE'
                      AND pa.vehicle_type = @vehicleType
                      AND pl.status = 'ACTIVE'
                `);

            if (slotResult.recordset.length === 0) {
                const error = new Error('Ô đỗ không còn khả dụng');
                error.statusCode = 409;
                throw error;
            }

            const conflictResult = await new sql.Request(transaction)
                .input('slotId', sql.VarChar(36), slotId)
                .input('startTime', sql.DateTime2, startTime)
                .input('endTime', sql.DateTime2, endTime)
                .query(`
                    SELECT TOP 1 id
                    FROM bookings WITH (UPDLOCK, HOLDLOCK)
                    WHERE slot_id = @slotId
                      AND (
                        status IN ('CONFIRMED', 'CHECKED_IN')
                        OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
                      )
                      AND start_time < @endTime
                      AND end_time > @startTime
                `);

            if (conflictResult.recordset.length > 0) {
                const error = new Error('Ô đỗ đã có lịch đặt trùng ngày');
                error.statusCode = 409;
                throw error;
            }

            const subscriptionConflict = await new sql.Request(transaction)
                .input('slotId', sql.VarChar(36), slotId)
                .input('startTime', sql.DateTime2, startTime)
                .input('endTime', sql.DateTime2, endTime)
                .query(`
                    SELECT TOP 1 id
                    FROM service_subscriptions WITH (UPDLOCK, HOLDLOCK)
                    WHERE slot_id = @slotId
                      AND (
                        status = 'ACTIVE'
                        OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
                      )
                      AND start_date < @endTime
                      AND end_date > @startTime
                `);
            if (subscriptionConflict.recordset.length > 0) {
                const error = new Error('Ô đỗ đã được giữ cho gói thuê bao');
                error.statusCode = 409;
                throw error;
            }

            const pricingResult = await new sql.Request(transaction)
                .input('slotId', sql.VarChar(36), slotId)
                .input('vehicleType', sql.VarChar(20), vehicle.type)
                .query(`
                    SELECT TOP 1
                        pr.daily_booking_fee
                    FROM pricing_rules pr
                    INNER JOIN parking_areas pa
                        ON pa.parking_lot_id = pr.parking_lot_id
                    INNER JOIN parking_slots ps
                        ON ps.parking_area_id = pa.id
                    WHERE ps.id = @slotId
                      AND pr.vehicle_type = @vehicleType
                `);
            const pricing = pricingResult.recordset[0];
            if (!pricing || pricing.daily_booking_fee == null) {
                throw new Error('Bãi chưa cấu hình giá đặt trước theo ngày');
            }
            const dayCount = Math.max(
                1,
                Math.round((endTime.getTime() - startTime.getTime()) / 86400000)
            );
            const estimatedFee = Number(pricing.daily_booking_fee) * dayCount;
            if (!Number.isFinite(estimatedFee) || estimatedFee < 0) {
                throw new Error('Giá đặt trước theo ngày không hợp lệ');
            }

            if (!['WALLET', 'PAYOS'].includes(paymentMethod)) {
                throw new Error('Phương thức thanh toán đặt chỗ không hợp lệ');
            }
            if (paymentMethod === 'PAYOS' && estimatedFee <= 0) {
                throw new Error('Giá trị đặt chỗ phải lớn hơn 0 để thanh toán qua payOS');
            }

            const bookingStatus = paymentMethod === 'WALLET' ? 'CONFIRMED' : 'PENDING';

            const result = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('vehicleId', sql.VarChar(36), vehicleId)
                .input('slotId', sql.VarChar(36), slotId)
                .input('startTime', sql.DateTime2, startTime)
                .input('endTime', sql.DateTime2, endTime)
                .input('estimatedFee', sql.Decimal(10, 2), estimatedFee)
                .input('bookingStatus', sql.VarChar(20), bookingStatus)
                .query(`
                    INSERT INTO bookings (
                        user_id,
                        vehicle_id,
                        slot_id,
                        start_time,
                        end_time,
                        status,
                        estimated_fee
                    )
                    OUTPUT INSERTED.*
                    VALUES (
                        @userId,
                        @vehicleId,
                        @slotId,
                        @startTime,
                        @endTime,
                        @bookingStatus,
                        @estimatedFee
                    )
                `);

            const booking = result.recordset[0];
            const walletRepository = require('./wallet.repository');
            if (paymentMethod === 'WALLET' && estimatedFee > 0) {
                await walletRepository.deductBalanceInTransaction(
                    transaction,
                    userId,
                    estimatedFee,
                    `Thanh toán đặt chỗ ${booking.id}`
                );
            }

            const paymentResult = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('amount', sql.Decimal(10, 2), estimatedFee)
                .input('method', sql.VarChar(30), paymentMethod)
                .input('bookingId', sql.VarChar(36), booking.id)
                .input('paymentStatus', sql.VarChar(20), paymentMethod === 'WALLET' ? 'PAID' : 'PENDING')
                .query(`
                    INSERT INTO payments (
                        user_id, type, amount, status, method, booking_id
                    )
                    OUTPUT INSERTED.id
                    VALUES (
                        @userId, 'BOOKING', @amount, @paymentStatus, @method, @bookingId
                    )
                `);

            if (paymentMethod === 'WALLET') {
                const invoiceNumber = `INV-${booking.id.replace(/-/g, '').slice(0, 20).toUpperCase()}`;
                await new sql.Request(transaction)
                    .input('invoiceNumber', sql.VarChar(50), invoiceNumber)
                    .input('userId', sql.VarChar(36), userId)
                    .input('paymentId', sql.VarChar(36), paymentResult.recordset[0].id)
                    .input('amount', sql.Decimal(10, 2), estimatedFee)
                    .query(`
                        INSERT INTO invoices (invoice_number, user_id, payment_id, amount)
                        VALUES (@invoiceNumber, @userId, @paymentId, @amount)
                    `);
            }

            await transaction.commit();
            transactionStarted = false;
            return {
                ...booking,
                payment_id: paymentResult.recordset[0].id,
                payment_method: paymentMethod,
                payment_status: paymentMethod === 'WALLET' ? 'PAID' : 'PENDING',
            };
        } catch (error) {
            if (transactionStarted) {
                try {
                    await transaction.rollback();
                } catch (rollbackError) {
                    console.error('Booking transaction rollback error:', rollbackError);
                }
            }
            throw error;
        }
    }

    async findBookingById(bookingId){
      const pool = await poolPromise;
      const query = `SELECT * FROM bookings WHERE id = @bookingId`;
      const result =  await pool.request().input('bookingId',sql.VarChar(36),bookingId).query(query);

      return result.recordset[0];

    }

    async cancelBooking(bookingId, userId){
      const pool = await poolPromise;
      const transaction = new sql.Transaction(pool);
      await transaction.begin();
      try {
        const result = await new sql.Request(transaction)
          .input('bookingId',sql.VarChar(36),bookingId)
          .input('userId',sql.VarChar(36),userId)
          .query(`
            UPDATE bookings
            SET status = 'CANCELLED'
            OUTPUT INSERTED.*
            WHERE id = @bookingId AND user_id = @userId
              AND status IN ('PENDING', 'CONFIRMED');
          `);
        const cancelled = result.recordset[0];
        await transaction.commit();
        return cancelled;
      } catch (error) {
        await transaction.rollback();
        throw error;
      }
    }

    async cancelUnlinkedPendingBooking(bookingId, userId) {
      const pool = await poolPromise;
      await pool.request()
        .input('bookingId', sql.VarChar(36), bookingId)
        .input('userId', sql.VarChar(36), userId)
        .query(`
          UPDATE bookings SET status = 'CANCELLED'
          WHERE id = @bookingId AND user_id = @userId AND status = 'PENDING';
          UPDATE payments SET status = 'CANCELLED'
          WHERE booking_id = @bookingId AND status = 'PENDING';
        `);
    }

    async getBookingHistory(userId){
      const pool = await poolPromise;
      const query = `SELECT
          b.id,
          b.user_id,
          b.vehicle_id,
          b.slot_id,
          b.start_time,
          b.end_time,
          b.status,
          b.created_at,
          b.estimated_fee,
          ps.code AS slot_code,
          pa.name AS area_name,
          pl.name AS lot_name,
          ISNULL(v.plate_number, N'BICYCLE') AS plate_number,
          v.type AS vehicle_type,
          p.status AS payment_status,
          p.method AS payment_method
      FROM bookings b
      JOIN parking_slots ps ON b.slot_id = ps.id
      JOIN parking_areas pa ON ps.parking_area_id = pa.id
      JOIN parking_lots pl ON pa.parking_lot_id = pl.id
      JOIN vehicles v ON b.vehicle_id = v.id
      LEFT JOIN payments p ON p.booking_id = b.id
      WHERE b.user_id = @userId
      ORDER BY b.created_at DESC;`;
      const result = await pool.request().input('userId',sql.VarChar(36),userId).query(query);
      return result.recordset;
    }

    async expireOverdueBookings() {
      const pool = await poolPromise;
      const query = `
        UPDATE bookings
        SET status = 'EXPIRED'
        OUTPUT INSERTED.id, INSERTED.user_id, INSERTED.status
        WHERE status IN ('PENDING', 'CONFIRMED')
          AND end_time < GETDATE();
      `;
      const result = await pool.request().query(query);
      return result.recordset;
    }

    async expireUnpaidBookings() {
      const pool = await poolPromise;
      const result = await pool.request().query(`
        UPDATE b
        SET status = 'CANCELLED'
        OUTPUT INSERTED.id
        FROM bookings b
        WHERE b.status = 'PENDING'
          AND b.created_at < DATEADD(MINUTE, -15, GETDATE())
          AND NOT EXISTS (
            SELECT 1 FROM payments p
            WHERE p.booking_id = b.id AND p.status = 'PAID'
          );
      `);
      return result.recordsets[0] || [];
    }

}
 module.exports = new BookingRepository();
