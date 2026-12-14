//const { pool, pool } = require('mssql');
const {poolPromise, sql} = require('../config/db');

class BookingRepository{
    async findAvailableSlots(parkingAreaId, startTime, endTime){
        const pool = await poolPromise;
        const query =`SELECT ps.id, ps.code, ps.parking_area_id, ps.status
      FROM parking_slots ps
      WHERE ps.parking_area_id = @parkingAreaId 
        AND ps.status = 'AVAILABLE'
        AND ps.id NOT IN (
          SELECT b.slot_id 
          FROM bookings b
          WHERE b.slot_id = ps.id
            AND b.status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN')
            AND (
              (@startTime >= b.start_time AND @startTime < b.end_time)
              OR (@endTime > b.start_time AND @endTime <= b.end_time)
              OR (b.start_time >= @startTime AND b.start_time < @endTime)
            )
        )
    `;
    const result = await pool.request().input('parkingAreaId',sql.VarChar(36),parkingAreaId).input('startTime', sql.DateTime2, new Date(startTime)).input('endTime', sql.DateTime2, new Date(endTime))
    .query(query);
    return result.recordset;
    }

    async createBooking({userId, vehicleId, slotId, startTime, endTime}){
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
                    SELECT v.id, v.status, v.verify_status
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

            const slotResult = await new sql.Request(transaction)
                .input('slotId', sql.VarChar(36), slotId)
                .query(`
                    SELECT id
                    FROM parking_slots WITH (UPDLOCK, HOLDLOCK)
                    WHERE id = @slotId
                      AND status = 'AVAILABLE'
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
                    FROM bookings
                    WHERE slot_id = @slotId
                      AND status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN')
                      AND start_time < @endTime
                      AND end_time > @startTime
                `);

            if (conflictResult.recordset.length > 0) {
                const error = new Error('Ô đỗ đã có lịch đặt trùng khung giờ');
                error.statusCode = 409;
                throw error;
            }

            const pricingResult = await new sql.Request(transaction)
                .input('slotId', sql.VarChar(36), slotId)
                .input('vehicleType', sql.VarChar(20), vehicle.type)
                .query(`
                    SELECT TOP 1
                        pr.first_hour_fee,
                        pr.next_hour_fee,
                        pr.max_daily_fee
                    FROM pricing_rules pr
                    INNER JOIN parking_areas pa
                        ON pa.parking_lot_id = pr.parking_lot_id
                    INNER JOIN parking_slots ps
                        ON ps.parking_area_id = pa.id
                    WHERE ps.id = @slotId
                      AND pr.vehicle_type = @vehicleType
                `);
            const pricing = pricingResult.recordset[0];
            let estimatedFee = null;

            if (pricing) {
                const firstHourFee = Number(pricing.first_hour_fee);
                const nextHourFee = Number(pricing.next_hour_fee);
                const maxDailyFee = Number(pricing.max_daily_fee);
                if (
                    !Number.isFinite(firstHourFee) ||
                    !Number.isFinite(nextHourFee) ||
                    !Number.isFinite(maxDailyFee) ||
                    firstHourFee < 0 ||
                    nextHourFee < 0 ||
                    maxDailyFee < 0
                ) {
                    throw new Error('Bảng giá của bãi không hợp lệ');
                }

                const hours = Math.max(
                    1,
                    Math.ceil((endTime.getTime() - startTime.getTime()) / 3600000)
                );
                const days = Math.max(1, Math.ceil(hours / 24));
                const hourlyFee =
                    firstHourFee + Math.max(0, hours - 1) * nextHourFee;
                estimatedFee = Math.min(hourlyFee, days * maxDailyFee);
            }

            const result = await new sql.Request(transaction)
                .input('userId', sql.VarChar(36), userId)
                .input('vehicleId', sql.VarChar(36), vehicleId)
                .input('slotId', sql.VarChar(36), slotId)
                .input('startTime', sql.DateTime2, startTime)
                .input('endTime', sql.DateTime2, endTime)
                .input('estimatedFee', sql.Decimal(10, 2), estimatedFee)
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
                        'PENDING',
                        @estimatedFee
                    )
                `);

            await transaction.commit();
            transactionStarted = false;
            return result.recordset[0];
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
      const query = `UPDATE bookings 
      SET status = 'CANCELLED'
      OUTPUT INSERTED.*
      WHERE id = @bookingId AND user_id = @userId;`;
      const result = await pool.request().input('bookingId',sql.VarChar(36),bookingId).input('userId',sql.VarChar(36),userId).query(query);
      return result.recordset[0];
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
          COALESCE(b.estimated_fee, current_estimate.estimated_fee) AS estimated_fee,
          ps.code AS slot_code,
          pa.name AS area_name,
          pl.name AS lot_name,
          ISNULL(v.plate_number, N'BICYCLE') AS plate_number,
          v.type AS vehicle_type
      FROM bookings b
      JOIN parking_slots ps ON b.slot_id = ps.id
      JOIN parking_areas pa ON ps.parking_area_id = pa.id
      JOIN parking_lots pl ON pa.parking_lot_id = pl.id
      JOIN vehicles v ON b.vehicle_id = v.id
      OUTER APPLY (
          SELECT TOP 1
              pr.first_hour_fee,
              pr.next_hour_fee,
              pr.max_daily_fee
          FROM pricing_rules pr
          WHERE pr.parking_lot_id = pl.id
            AND pr.vehicle_type = v.type
      ) pr
      CROSS APPLY (
          SELECT CASE
              WHEN b.end_time <= b.start_time THEN 1
              ELSE CEILING(DATEDIFF(SECOND, b.start_time, b.end_time) / 3600.0)
          END AS billed_hours
      ) duration
      CROSS APPLY (
          SELECT CASE
              WHEN pr.first_hour_fee IS NULL THEN NULL
              WHEN pr.first_hour_fee +
                  (duration.billed_hours - 1) * pr.next_hour_fee
                  <= CEILING(duration.billed_hours / 24.0) * pr.max_daily_fee
              THEN pr.first_hour_fee +
                  (duration.billed_hours - 1) * pr.next_hour_fee
              ELSE CEILING(duration.billed_hours / 24.0) * pr.max_daily_fee
          END AS estimated_fee
      ) current_estimate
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
}
 module.exports = new BookingRepository();
