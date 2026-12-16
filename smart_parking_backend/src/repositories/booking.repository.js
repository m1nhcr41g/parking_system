const { poolPromise, sql } = require('../config/db');

function toSqlLocalDateTime(dateInput, forceTime = null) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const pad = (n) => String(n).padStart(2, '0');
  const datePart = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (forceTime) {
    return `${datePart} ${forceTime}`;
  }
  return `${datePart} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

class BookingRepository {
  async findAvailableSlots(parkingAreaId, startTime, endTime) {
    const pool = await poolPromise;
    const startStr = toSqlLocalDateTime(startTime);
    const endStr = toSqlLocalDateTime(endTime);

    const query = `
      SELECT
        ps.id,
        ps.code,
        ps.parking_area_id,
        ps.layout_x,
        ps.layout_y,
        ps.status,
        pa.name AS area_name,
        pa.layout_columns,
        pa.layout_rows,
        CAST(
          CASE
            WHEN ps.status = 'AVAILABLE'
              AND NOT EXISTS (
                SELECT 1
                FROM bookings b
                WHERE b.slot_id = ps.id
                  AND (
                    b.status IN ('CONFIRMED', 'CHECKED_IN')
                    OR (b.status = 'PENDING' AND b.created_at >= DATEADD(MINUTE, -15, GETDATE()))
                  )
                  AND b.start_time < CAST(@endTime AS DATETIME2)
                  AND b.end_time > CAST(@startTime AS DATETIME2)
              )
              AND NOT EXISTS (
                SELECT 1
                FROM service_subscriptions ss
                WHERE ss.slot_id = ps.id
                  AND (
                    ss.status = 'ACTIVE'
                    OR (ss.status = 'PENDING' AND ss.created_at >= DATEADD(MINUTE, -15, GETDATE()))
                  )
                  AND ss.start_date < CAST(@endTime AS DATETIME2)
                  AND ss.end_date > CAST(@startTime AS DATETIME2)
              )
            THEN 1
            ELSE 0
          END AS BIT
        ) AS is_available
      FROM parking_slots ps
      INNER JOIN parking_areas pa ON pa.id = ps.parking_area_id
      WHERE ps.parking_area_id = @parkingAreaId
      ORDER BY ps.code ASC;
    `;

    const result = await pool.request()
      .input('parkingAreaId', sql.VarChar(36), parkingAreaId)
      .input('startTime', sql.VarChar(25), startStr)
      .input('endTime', sql.VarChar(25), endStr)
      .query(query);

    return result.recordset;
  }

  async createBooking({
    userId,
    vehicleId,
    slotId,
    startTime,
    endTime,
    durationDays,
    paymentMethod,
  }) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    let transactionStarted = false;

  const startStr = toSqlLocalDateTime(startTime, '06:00:00');
  const endStr = toSqlLocalDateTime(endTime, '23:00:00');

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
        .input('startTime', sql.VarChar(25), startStr)
        .input('endTime', sql.VarChar(25), endStr)
        .query(`
          SELECT TOP 1 id
          FROM bookings WITH (UPDLOCK, HOLDLOCK)
          WHERE vehicle_id = @vehicleId
            AND (
              status IN ('CONFIRMED', 'CHECKED_IN')
              OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
            )
            AND start_time < CAST(@endTime AS DATETIME2)
            AND end_time > CAST(@startTime AS DATETIME2)
          UNION ALL
          SELECT TOP 1 id
          FROM service_subscriptions WITH (UPDLOCK, HOLDLOCK)
          WHERE vehicle_id = @vehicleId
            AND (
              status = 'ACTIVE'
              OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
            )
            AND start_date < CAST(@endTime AS DATETIME2)
            AND end_date > CAST(@startTime AS DATETIME2)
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
        .input('startTime', sql.VarChar(25), startStr)
        .input('endTime', sql.VarChar(25), endStr)
        .query(`
          SELECT TOP 1 id
          FROM bookings WITH (UPDLOCK, HOLDLOCK)
          WHERE slot_id = @slotId
            AND (
              status IN ('CONFIRMED', 'CHECKED_IN')
              OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
            )
            AND start_time < CAST(@endTime AS DATETIME2)
            AND end_time > CAST(@startTime AS DATETIME2)
        `);

      if (conflictResult.recordset.length > 0) {
        const error = new Error('Ô đỗ đã có lịch đặt trùng ngày');
        error.statusCode = 409;
        throw error;
      }

      const subscriptionConflict = await new sql.Request(transaction)
        .input('slotId', sql.VarChar(36), slotId)
        .input('startTime', sql.VarChar(25), startStr)
        .input('endTime', sql.VarChar(25), endStr)
        .query(`
          SELECT TOP 1 id
          FROM service_subscriptions WITH (UPDLOCK, HOLDLOCK)
          WHERE slot_id = @slotId
            AND (
              status = 'ACTIVE'
              OR (status = 'PENDING' AND created_at >= DATEADD(MINUTE, -15, GETDATE()))
            )
            AND start_date < CAST(@endTime AS DATETIME2)
            AND end_date > CAST(@startTime AS DATETIME2)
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
      if (!Number.isInteger(durationDays) || durationDays < 1) {
        throw new Error('Số ngày đặt chỗ không hợp lệ');
      }
      const estimatedFee = Number(pricing.daily_booking_fee) * durationDays;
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
        .input('startTime', sql.VarChar(25), startStr)
        .input('endTime', sql.VarChar(25), endStr)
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
            CAST(@startTime AS DATETIME2),
            CAST(@endTime AS DATETIME2),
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

  async findBookingById(bookingId) {
    const pool = await poolPromise;
    const query = `SELECT * FROM bookings WHERE id = @bookingId`;
    const result = await pool.request()
      .input('bookingId', sql.VarChar(36), bookingId)
      .query(query);

    return result.recordset[0];
  }

  async cancelBooking(bookingId, userId) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    await transaction.begin();
    try {
      const result = await new sql.Request(transaction)
        .input('bookingId', sql.VarChar(36), bookingId)
        .input('userId', sql.VarChar(36), userId)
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

  async getBookingHistory(userId) {
    const pool = await poolPromise;
    const query = `
      SELECT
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
      ORDER BY b.created_at DESC;
    `;
    const result = await pool.request()
      .input('userId', sql.VarChar(36), userId)
      .query(query);
    return result.recordset;
  }

  // 1. Lấy danh sách đặt chỗ toàn hệ thống (Staff lọc theo date, Admin lọc tất cả)
  async findAllBookings({ date, status, search, lotId }) {
    const pool = await poolPromise;
    const request = pool.request();
    const conditions = ['1=1'];

    if (date) {
      request.input('selectedDate', sql.VarChar(15), date);
      conditions.push(`CAST(b.start_time AS DATE) <= CAST(@selectedDate AS DATE) AND CAST(b.end_time AS DATE) >= CAST(@selectedDate AS DATE)`);
    }
    if (status && status !== 'ALL') {
      request.input('status', sql.VarChar(20), status);
      conditions.push(`b.status = @status`);
    }
    if (lotId) {
      request.input('lotId', sql.VarChar(36), lotId);
      conditions.push(`pl.id = @lotId`);
    }
    if (search && search.trim()) {
      request.input('search', sql.NVarChar(100), `%${search.trim()}%`);
      conditions.push(`(v.plate_number LIKE @search OR ps.code LIKE @search OR u.full_name LIKE @search OR u.phone LIKE @search)`);
    }

    const query = `
      SELECT
        b.id,
        b.user_id,
        b.vehicle_id,
        b.slot_id,
        b.start_time,
        b.end_time,
        b.status,
        b.created_at,
        b.estimated_fee,
        CASE 
          WHEN b.status = 'CHECKED_IN' AND b.end_time < GETDATE() THEN 1 
          ELSE 0 
        END AS is_overstay,
        u.full_name AS customer_name,
        u.phone AS customer_phone,
        u.email AS customer_email,
        ISNULL(v.plate_number, N'BICYCLE') AS plate_number,
        v.type AS vehicle_type,
        ps.code AS slot_code,
        ps.status AS slot_status,
        p.status AS payment_status,
        pa.id AS area_id,
        pa.name AS area_name,
        pl.id AS lot_id,
        pl.name AS lot_name
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN vehicles v ON b.vehicle_id = v.id
      JOIN parking_slots ps ON b.slot_id = ps.id
      JOIN parking_areas pa ON ps.parking_area_id = pa.id
      JOIN parking_lots pl ON pa.parking_lot_id = pl.id
      LEFT JOIN payments p ON p.booking_id = b.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY b.start_time ASC, b.created_at DESC;
    `;
    const result = await request.query(query);
    return result.recordset;
  }

  // 2. Staff đổi ô đỗ tương đương khi ô cũ bị xe hôm trước đỗ lố chiếm mất
  async reassignBookingSlot(bookingId, newSlotId) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const bookingRes = await new sql.Request(transaction)
        .input('bookingId', sql.VarChar(36), bookingId)
        .query(`
          SELECT b.id, b.start_time, b.end_time, b.status, p.status AS payment_status
          FROM bookings b WITH (UPDLOCK, HOLDLOCK)
          LEFT JOIN payments p ON p.booking_id = b.id
          WHERE b.id = @bookingId AND b.status IN ('PENDING', 'CONFIRMED')
        `);

      const booking = bookingRes.recordset[0];
      if (!booking) {
        const err = new Error('Không tìm thấy đơn đặt chỗ hợp lệ để đổi ô');
        err.statusCode = 404;
        throw err;
      }
      if (booking.payment_status !== 'PAID') {
        const err = new Error('Chỉ được đổi ô cho đơn đặt chỗ đã thanh toán');
        err.statusCode = 409;
        throw err;
      }

      const slotRes = await new sql.Request(transaction)
        .input('newSlotId', sql.VarChar(36), newSlotId)
        .query(`
          SELECT id, status
          FROM parking_slots WITH (UPDLOCK, HOLDLOCK)
          WHERE id = @newSlotId AND status = 'AVAILABLE'
        `);

      if (slotRes.recordset.length === 0) {
        const err = new Error('Ô đỗ mới không trống hoặc không khả dụng');
        err.statusCode = 409;
        throw err;
      }

      // Kiểm tra ô mới không bị trùng lịch đặt trong khoảng thời gian của đơn này
      const startStr = toSqlLocalDateTime(booking.start_time);
      const endStr = toSqlLocalDateTime(booking.end_time);

      const conflictRes = await new sql.Request(transaction)
        .input('newSlotId', sql.VarChar(36), newSlotId)
        .input('bookingId', sql.VarChar(36), bookingId)
        .input('startTime', sql.VarChar(25), startStr)
        .input('endTime', sql.VarChar(25), endStr)
        .query(`
          SELECT TOP 1 id
          FROM bookings
          WHERE slot_id = @newSlotId
            AND id <> @bookingId
            AND status IN ('PENDING', 'CONFIRMED', 'CHECKED_IN')
            AND start_time < CAST(@endTime AS DATETIME2)
            AND end_time > CAST(@startTime AS DATETIME2)
        `);

      if (conflictRes.recordset.length > 0) {
        const err = new Error('Ô đỗ mới đã có khách khác đặt trùng thời gian');
        err.statusCode = 409;
        throw err;
      }

      const updateRes = await new sql.Request(transaction)
        .input('bookingId', sql.VarChar(36), bookingId)
        .input('newSlotId', sql.VarChar(36), newSlotId)
        .query(`
          UPDATE bookings
          SET slot_id = @newSlotId
          OUTPUT INSERTED.*
          WHERE id = @bookingId;
        `);

      await transaction.commit();
      return updateRes.recordset[0];
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  // 3. Staff xác nhận Check-in cho khách đặt chỗ trước (kèm ghi access_logs)
  async checkInBooking(bookingId) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const bookingRes = await new sql.Request(transaction)
        .input('bookingId', sql.VarChar(36), bookingId)
        .query(`
          SELECT
            b.id,
            b.user_id,
            b.vehicle_id,
            b.slot_id,
            b.status,
            v.plate_number,
            p.status AS payment_status,
            ps.status AS slot_status,
            pa.parking_lot_id
          FROM bookings b WITH (UPDLOCK, HOLDLOCK)
          JOIN vehicles v ON b.vehicle_id = v.id
          JOIN parking_slots ps WITH (UPDLOCK, HOLDLOCK) ON b.slot_id = ps.id
          JOIN parking_areas pa ON pa.id = ps.parking_area_id
          LEFT JOIN payments p ON p.booking_id = b.id
          WHERE b.id = @bookingId
        `);

      const booking = bookingRes.recordset[0];
      if (!booking) {
        const err = new Error('Không tìm thấy đơn đặt chỗ');
        err.statusCode = 404;
        throw err;
      }
      if (!['PENDING', 'CONFIRMED'].includes(booking.status)) {
        const err = new Error('Đơn đặt chỗ không ở trạng thái chờ nhận chỗ');
        err.statusCode = 400;
        throw err;
      }
      if (booking.payment_status !== 'PAID') {
        const err = new Error('Đơn đặt chỗ chưa được thanh toán');
        err.statusCode = 409;
        throw err;
      }
      if (booking.slot_status === 'OCCUPIED') {
        const err = new Error('Ô đỗ hiện vẫn đang có xe khác đỗ, vui lòng đổi ô trước khi Check-in');
        err.statusCode = 409;
        throw err;
      }

      // Cập nhật đơn sang CHECKED_IN
      const updatedBooking = await new sql.Request(transaction)
        .input('bookingId', sql.VarChar(36), bookingId)
        .query(`
          UPDATE bookings
          SET status = 'CHECKED_IN'
          OUTPUT INSERTED.*
          WHERE id = @bookingId
        `);

      // Cập nhật ô đỗ sang OCCUPIED
      await new sql.Request(transaction)
        .input('slotId', sql.VarChar(36), booking.slot_id)
        .query(`UPDATE parking_slots SET status = 'OCCUPIED' WHERE id = @slotId`);

      // Tạo phiên gửi xe thực tế gắn với booking_id
      await new sql.Request(transaction)
        .input('parkingLotId', sql.VarChar(36), booking.parking_lot_id)
        .input('vehicleId', sql.VarChar(36), booking.vehicle_id)
        .input('slotId', sql.VarChar(36), booking.slot_id)
        .input('bookingId', sql.VarChar(36), booking.id)
        .query(`
          INSERT INTO parking_sessions (parking_lot_id, vehicle_id, slot_id, booking_id, entry_time, status)
          VALUES (@parkingLotId, @vehicleId, @slotId, @bookingId, GETDATE(), 'ACTIVE')
        `);

      // Ghi nhận lịch sử vào bãi vào bảng access_logs
      await new sql.Request(transaction)
        .input('userId', sql.VarChar(36), booking.user_id)
        .input('plateNumber', sql.VarChar(20), booking.plate_number || 'BICYCLE')
        .input('reason', sql.NVarChar(255), 'Nhân viên xác nhận nhận chỗ đặt trước')
        .query(`
          INSERT INTO access_logs (user_id, plate_number, direction, method, result, reason, timestamp)
          VALUES (@userId, @plateNumber, 'CHECK_IN', 'MANUAL_ENTRY', 'ALLOW', @reason, GETDATE())
        `);

      await transaction.commit();
      return updatedBooking.recordset[0];
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  // 4. Staff Check-out đơn đặt chỗ (Hỗ trợ ra/vào nhiều lần + ghi access_logs)
  async checkOutBooking(bookingId, paymentMethod = 'CASH') {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const bookingRes = await new sql.Request(transaction)
        .input('bookingId', sql.VarChar(36), bookingId)
        .query(`
          SELECT 
            b.id, b.user_id, b.vehicle_id, b.slot_id, b.end_time, b.status,
            v.type AS vehicle_type,
            v.plate_number,
            pa.parking_lot_id,
            DATEDIFF(MINUTE, b.end_time, GETDATE()) AS overstay_minutes,
            CASE WHEN GETDATE() < b.end_time THEN 1 ELSE 0 END AS is_still_valid
          FROM bookings b WITH (UPDLOCK, HOLDLOCK)
          JOIN vehicles v ON b.vehicle_id = v.id
          JOIN parking_slots ps ON b.slot_id = ps.id
          JOIN parking_areas pa ON ps.parking_area_id = pa.id
          WHERE b.id = @bookingId
        `);

      const booking = bookingRes.recordset[0];
      if (!booking || booking.status !== 'CHECKED_IN') {
        const err = new Error('Đơn đặt chỗ không ở trạng thái đang đỗ để Check-out');
        err.statusCode = 400;
        throw err;
      }

      // Tính phí đỗ lố (ân hạn 15 phút)
      let overstayHours = 0;
      let overstayFee = 0;

      if (booking.overstay_minutes > 15) {
        overstayHours = Math.ceil(booking.overstay_minutes / 60);
        const priceRes = await new sql.Request(transaction)
          .input('lotId', sql.VarChar(36), booking.parking_lot_id)
          .input('vehicleType', sql.VarChar(20), booking.vehicle_type)
          .query(`
            SELECT TOP 1 next_hour_fee, first_hour_fee
            FROM pricing_rules
            WHERE parking_lot_id = @lotId AND vehicle_type = @vehicleType
          `);
        const rule = priceRes.recordset[0];
        const hourlyPenaltyRate = Number(rule?.next_hour_fee || rule?.first_hour_fee || 0);
        overstayFee = overstayHours * hourlyPenaltyRate;
      }

      const nextBookingStatus = booking.is_still_valid === 1 ? 'CONFIRMED' : 'COMPLETED';

      const updatedBooking = await new sql.Request(transaction)
        .input('bookingId', sql.VarChar(36), bookingId)
        .input('nextStatus', sql.VarChar(20), nextBookingStatus)
        .query(`
          UPDATE bookings
          SET status = @nextStatus
          OUTPUT INSERTED.*
          WHERE id = @bookingId
        `);

      await new sql.Request(transaction)
        .input('slotId', sql.VarChar(36), booking.slot_id)
        .query(`UPDATE parking_slots SET status = 'AVAILABLE' WHERE id = @slotId`);

      // Cập nhật phiên parking_sessions
      const sessionRes = await new sql.Request(transaction)
        .input('bookingId', sql.VarChar(36), bookingId)
        .input('overstayFee', sql.Decimal(10, 2), overstayFee)
        .query(`
          UPDATE parking_sessions
          SET exit_time = GETDATE(),
              total_fee = @overstayFee,
              status = 'COMPLETED'
          OUTPUT INSERTED.id
          WHERE booking_id = @bookingId AND status = 'ACTIVE'
        `);

      // Nếu có phát sinh tiền đỗ lố -> lưu vào bảng payments
      const sessionId = sessionRes.recordset[0]?.id;
      if (overstayFee > 0 && sessionId) {
        await new sql.Request(transaction)
          .input('userId', sql.VarChar(36), booking.user_id)
          .input('amount', sql.Decimal(10, 2), overstayFee)
          .input('method', sql.VarChar(20), paymentMethod)
          .input('sessionId', sql.VarChar(36), sessionId)
          .query(`
            INSERT INTO payments (user_id, type, amount, method, session_id, status)
            VALUES (@userId, 'GUEST_PARKING', @amount, @method, @sessionId, 'PAID')
          `);
      }

      // Ghi nhận lịch sử ra bãi vào bảng access_logs
      const exitReason = overstayFee > 0
        ? `Check-out đặt chỗ trước (Phụ thu quá giờ: ${overstayFee.toLocaleString('vi-VN')}đ)`
        : 'Nhân viên xác nhận trả chỗ đặt trước';

      await new sql.Request(transaction)
        .input('userId', sql.VarChar(36), booking.user_id)
        .input('plateNumber', sql.VarChar(20), booking.plate_number || 'BICYCLE')
        .input('reason', sql.NVarChar(255), exitReason)
        .query(`
          INSERT INTO access_logs (user_id, plate_number, direction, method, result, reason, timestamp)
          VALUES (@userId, @plateNumber, 'CHECK_OUT', 'MANUAL_ENTRY', 'ALLOW', @reason, GETDATE())
        `);

      await transaction.commit();
      return {
        booking: updatedBooking.recordset[0],
        overstayHours,
        overstayFee,
        canReEnter: booking.is_still_valid === 1
      };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  // 5. Admin hủy đơn ngoại lệ (không giới hạn userId)
  async adminCancelBooking(bookingId) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('bookingId', sql.VarChar(36), bookingId)
      .query(`
        UPDATE bookings
        SET status = 'CANCELLED'
        OUTPUT INSERTED.*
        WHERE id = @bookingId AND status IN ('PENDING', 'CONFIRMED');
      `);
    return result.recordset[0];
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