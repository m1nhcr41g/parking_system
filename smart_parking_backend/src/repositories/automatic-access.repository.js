const { sql, poolPromise } = require("../config/database");

async function checkIn({ parking_lot_id, method, plate_number, secure_token }) {
  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    // 1. Kiểm tra bãi xe
    const lotRequest = new sql.Request(transaction);
    const lotResult = await lotRequest
      .input("lotId", sql.VarChar(36), parking_lot_id)
      .query(`
        SELECT id, status
        FROM parking_lots
        WHERE id = @lotId
      `);

    if (!lotResult.recordset.length ||
        lotResult.recordset[0].status !== "ACTIVE") {
      throw new Error("PARKING_LOT_UNAVAILABLE");
    }

    // 2. Nhận diện phương tiện
    const vehicleRequest = new sql.Request(transaction);
    let vehicleResult;

    if (method === "LICENSE_PLATE") {
      vehicleResult = await vehicleRequest
        .input("plate", sql.VarChar(20), plate_number)
        .query(`
          SELECT id, plate_number, type, status, verify_status
          FROM vehicles WITH (UPDLOCK, HOLDLOCK)
          WHERE plate_number = @plate
        `);
    } else {
      vehicleResult = await vehicleRequest
        .input("token", sql.VarChar(255), secure_token)
        .input("credentialType", sql.VarChar(20), method)
        .query(`
          SELECT v.id, v.plate_number, v.type, v.status,
                 v.verify_status, c.status AS credential_status,
                 c.expired_at, c.type AS credential_type
          FROM credentials c
          JOIN vehicles v ON v.id = c.vehicle_id
          WHERE c.secure_token = @token
            AND c.type = @credentialType
        `);
    }

    const vehicle = vehicleResult.recordset[0];

    if (!vehicle) {
      throw new Error("VEHICLE_NOT_FOUND");
    }

    if (vehicle.status !== "ACTIVE") {
      throw new Error("VEHICLE_NOT_ACTIVE");
    }

    if (vehicle.verify_status !== "VERIFIED") {
      throw new Error("VEHICLE_NOT_VERIFIED");
    }

    // QR/Barcode phải còn hiệu lực
    if (method !== "LICENSE_PLATE") {
      if (
        vehicle.credential_status !== "ACTIVE" ||
        (vehicle.expired_at &&
          new Date(vehicle.expired_at) <= new Date())
      ) {
        throw new Error("CREDENTIAL_INVALID");
      }
    }

    // 3. Kiểm tra SmartPass đang hoạt động
    const passRequest = new sql.Request(transaction);
    const passResult = await passRequest
      .input("vehicleId", sql.VarChar(36), vehicle.id)
      .query(`
        SELECT TOP 1 id
        FROM smart_passes
        WHERE vehicle_id = @vehicleId
          AND status = 'ACTIVE'
          AND (
            credential_id IS NULL
            OR credential_id IN (
              SELECT id FROM credentials
              WHERE status = 'ACTIVE'
                AND (expired_at IS NULL OR expired_at > GETDATE())
            )
          )
      `);

    if (!passResult.recordset.length) {
      throw new Error("SMARTPASS_INACTIVE");
    }

    // 4. Không cho xe có nhiều phiên gửi xe đang hoạt động
    const sessionRequest = new sql.Request(transaction);
    const activeResult = await sessionRequest
      .input("vehicleId", sql.VarChar(36), vehicle.id)
      .query(`
        SELECT id
        FROM parking_sessions WITH (UPDLOCK, HOLDLOCK)
        WHERE vehicle_id = @vehicleId
          AND status = 'ACTIVE'
      `);

    if (activeResult.recordset.length) {
      throw new Error("SESSION_ALREADY_ACTIVE");
    }

    // Chỉ phương tiện có đặt chỗ hoặc thuê bao đang hiệu lực mới qua luồng tự động.
    const bookingResult = await new sql.Request(transaction)
      .input("lotId", sql.VarChar(36), parking_lot_id)
      .input("vehicleId", sql.VarChar(36), vehicle.id)
      .query(`
        SELECT TOP 1 b.id AS booking_id, b.slot_id, 'BOOKING' AS entitlement_type
        FROM bookings b WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN payments p ON p.booking_id = b.id AND p.status = 'PAID'
        INNER JOIN parking_slots s ON s.id = b.slot_id
        INNER JOIN parking_areas a ON a.id = s.parking_area_id
        WHERE b.vehicle_id = @vehicleId
          AND a.parking_lot_id = @lotId
          AND b.status = 'CONFIRMED'
          AND b.start_time <= GETDATE()
          AND b.end_time > GETDATE()
        ORDER BY b.start_time
      `);
    let entitlement = bookingResult.recordset[0] || null;

    if (!entitlement) {
      const subscriptionResult = await new sql.Request(transaction)
        .input("lotId", sql.VarChar(36), parking_lot_id)
        .input("vehicleId", sql.VarChar(36), vehicle.id)
        .query(`
          SELECT TOP 1 ss.id AS subscription_id, ss.slot_id,
                 'SUBSCRIPTION' AS entitlement_type
          FROM service_subscriptions ss WITH (UPDLOCK, HOLDLOCK)
          INNER JOIN parking_slots s ON s.id = ss.slot_id
          INNER JOIN parking_areas a ON a.id = s.parking_area_id
          WHERE ss.vehicle_id = @vehicleId
            AND a.parking_lot_id = @lotId
            AND ss.status = 'ACTIVE'
            AND ss.start_date <= GETDATE()
            AND ss.end_date > GETDATE()
          ORDER BY ss.end_date DESC
        `);
      entitlement = subscriptionResult.recordset[0] || null;
    }

    if (!entitlement) {
      throw new Error("RESERVATION_REQUIRED");
    }

    // 5. Nhận ô cố định đã thanh toán; nếu bị chiếm thì chuyển sang Staff xử lý.
    const slotResult = await new sql.Request(transaction)
      .input("slotId", sql.VarChar(36), entitlement.slot_id)
      .input("vehicleType", sql.VarChar(20), vehicle.type)
      .query(`
        SELECT TOP 1 s.id
        FROM parking_slots s WITH (UPDLOCK, ROWLOCK)
        JOIN parking_areas a ON a.id = s.parking_area_id
        WHERE s.id = @slotId
          AND a.vehicle_type = @vehicleType
          AND s.status IN ('AVAILABLE', 'RESERVED')
      `);

    if (!slotResult.recordset.length) {
      throw new Error("RESERVED_SLOT_OCCUPIED");
    }

    const slotId = entitlement.slot_id;

    // 6. Tạo phiên gửi xe
    const insertRequest = new sql.Request(transaction);
    const insertResult = await insertRequest
      .input("lotId", sql.VarChar(36), parking_lot_id)
      .input("slotId", sql.VarChar(36), slotId)
      .input("vehicleId", sql.VarChar(36), vehicle.id)
      .input("method", sql.VarChar(20), method)
      .input("bookingId", sql.VarChar(36), entitlement.booking_id || null)
      .input("subscriptionId", sql.VarChar(36), entitlement.subscription_id || null)
      .query(`
        INSERT INTO parking_sessions (
          parking_lot_id, slot_id, vehicle_id,
          access_method, status, booking_id, subscription_id
        )
        OUTPUT INSERTED.id, INSERTED.vehicle_id,
               INSERTED.slot_id, INSERTED.entry_time,
               INSERTED.status, INSERTED.access_method
        VALUES (
          @lotId, @slotId, @vehicleId,
          @method, 'ACTIVE', @bookingId, @subscriptionId
        )
      `);

    const session = insertResult.recordset[0];

    // 7. Chiếm chỗ 
    const updateSlotRequest = new sql.Request(transaction);

    const updateSlotResult = await updateSlotRequest
    .input("slotId", sql.VarChar(36), slotId)
    .query(`
        UPDATE parking_slots
        SET status = 'OCCUPIED'
        WHERE id = @slotId
        AND status IN ('AVAILABLE', 'RESERVED')
    `);

    if (updateSlotResult.rowsAffected[0] !== 1) {
    throw new Error("RESERVED_SLOT_OCCUPIED");
    }

    if (entitlement.booking_id) {
      await new sql.Request(transaction)
        .input("bookingId", sql.VarChar(36), entitlement.booking_id)
        .query(`
          UPDATE bookings SET status = 'CHECKED_IN'
          WHERE id = @bookingId AND status = 'CONFIRMED'
        `);
    }

    // 8. Ghi log cho lượt vào
    const logRequest = new sql.Request(transaction);
    const ownerResult = await logRequest
      .input("vehicleId", sql.VarChar(36), vehicle.id)
      .query(`
        SELECT TOP 1 user_id
        FROM vehicle_owners
        WHERE vehicle_id = @vehicleId
        ORDER BY CASE WHEN driver_role = 'OWNER' THEN 0 ELSE 1 END
      `);

    const userId = ownerResult.recordset[0]?.user_id || null;

    const accessLogRequest = new sql.Request(transaction);
    await accessLogRequest
      .input("userId", sql.VarChar(36), userId)
      .input("plate", sql.VarChar(20), vehicle.plate_number || "BICYCLE")
      .input("method", sql.VarChar(20), method)
      .query(`
        INSERT INTO access_logs (
          user_id, plate_number, direction, method, result, reason
        )
        VALUES (
          @userId, @plate, 'CHECK_IN', @method, 'ALLOW', NULL
        )
      `);

    await transaction.commit();

    return {
      session,
      vehicle: {
        id: vehicle.id,
        plate_number: vehicle.plate_number,
        type: vehicle.type
      }
    };
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (_) {}

    throw error;
  }
}


async function checkOut({method, plate_number, secure_token, payment_method}) {
  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    // 1. Tìm phiên gửi xe đang hoạt động
    const request = new sql.Request(transaction);

    let sessionResult;

    if (method === "LICENSE_PLATE") {
      sessionResult = await request
        .input("plate", sql.VarChar(20), plate_number)
        .query(`
          SELECT TOP 1
            ps.id AS session_id,
            ps.parking_lot_id,
            ps.slot_id,
            ps.vehicle_id,
            ps.guest_plate,
            ps.entry_time,
            ps.access_method,
            ps.booking_id,
            ps.subscription_id,
            b.end_time AS booking_end_time,
            ss.end_date AS subscription_end_date,
            v.plate_number,
            COALESCE(v.type, pa.vehicle_type) AS vehicle_type,
            v.status AS vehicle_status,
            v.verify_status,
            (
              SELECT TOP 1 sp.status
              FROM smart_passes sp
              WHERE sp.vehicle_id = v.id
              ORDER BY sp.created_at DESC
            ) AS smartpass_status,
            (
              SELECT TOP 1 vo.user_id
              FROM vehicle_owners vo
              WHERE vo.vehicle_id = v.id
              ORDER BY CASE WHEN vo.driver_role = 'OWNER'
                            THEN 0 ELSE 1 END
            ) AS user_id
          FROM parking_sessions ps WITH (UPDLOCK, HOLDLOCK)
          LEFT JOIN vehicles v ON v.id = ps.vehicle_id
          LEFT JOIN parking_slots sl ON sl.id = ps.slot_id
          LEFT JOIN parking_areas pa ON pa.id = sl.parking_area_id
          LEFT JOIN bookings b ON b.id = ps.booking_id
          LEFT JOIN service_subscriptions ss ON ss.id = ps.subscription_id
          WHERE ps.status = 'ACTIVE'
            AND (
              v.plate_number = @plate
              OR ps.guest_plate = @plate
            )
          ORDER BY ps.entry_time DESC
        `);
    } else {
      sessionResult = await request
        .input("token", sql.VarChar(255), secure_token)
        .input("credentialType", sql.VarChar(20), method)
        .query(`
          SELECT TOP 1
            ps.id AS session_id,
            ps.parking_lot_id,
            ps.slot_id,
            ps.vehicle_id,
            ps.guest_plate,
            ps.entry_time,
            ps.access_method,
            ps.booking_id,
            ps.subscription_id,
            b.end_time AS booking_end_time,
            ss.end_date AS subscription_end_date,
            v.plate_number,
            COALESCE(v.type, pa.vehicle_type) AS vehicle_type,
            v.status AS vehicle_status,
            v.verify_status,
            c.status AS credential_status,
            c.expired_at,
            (
              SELECT TOP 1 sp.status
              FROM smart_passes sp
              WHERE sp.vehicle_id = v.id
              ORDER BY sp.created_at DESC
            ) AS smartpass_status,
            (
              SELECT TOP 1 vo.user_id
              FROM vehicle_owners vo
              WHERE vo.vehicle_id = v.id
              ORDER BY CASE WHEN vo.driver_role = 'OWNER'
                            THEN 0 ELSE 1 END
            ) AS user_id
          FROM credentials c
          JOIN vehicles v ON v.id = c.vehicle_id
          JOIN parking_sessions ps ON ps.vehicle_id = v.id
          LEFT JOIN parking_slots sl ON sl.id = ps.slot_id
          LEFT JOIN parking_areas pa ON pa.id = sl.parking_area_id
          LEFT JOIN bookings b ON b.id = ps.booking_id
          LEFT JOIN service_subscriptions ss ON ss.id = ps.subscription_id
          WHERE c.secure_token = @token
            AND c.type = @credentialType
            AND ps.status = 'ACTIVE'
          ORDER BY ps.entry_time DESC
        `);
    }

    const session = sessionResult.recordset[0];

    if (!session) {
      throw new Error("ACTIVE_SESSION_NOT_FOUND");
    }

    // 2. Với xe đăng ký, kiểm tra trạng thái hiện tại.
    // Xe bị tạm ngưng vẫn cần được phép checkout để rời bãi.
    // 2. Kiểm tra credential nếu checkout bằng QR/Barcode.
// Không chặn checkout chỉ vì xe không ACTIVE hoặc chưa VERIFIED.
// Trường hợp xe không đủ điều kiện checkout tự động,
// Staff sẽ xử lý checkout thủ công.
    if (
    session.vehicle_id &&
    method !== "LICENSE_PLATE" &&
    (
        session.credential_status !== "ACTIVE" ||
        (
        session.expired_at &&
        new Date(session.expired_at) <= new Date()
        )
    )
    ) {
    throw new Error("CREDENTIAL_INVALID");
    }

    // 3. Tính thời gian gửi và lấy bảng giá
    const pricingRequest = new sql.Request(transaction);

    const pricingResult = await pricingRequest
      .input("lotId", sql.VarChar(36), session.parking_lot_id)
      .input("vehicleType", sql.VarChar(20), session.vehicle_type)
      .query(`
        SELECT TOP 1 first_hour_fee, next_hour_fee, max_daily_fee
        FROM pricing_rules
        WHERE parking_lot_id = @lotId
          AND vehicle_type = @vehicleType
      `);

    if (!pricingResult.recordset.length) {
      throw new Error("PRICING_RULE_NOT_FOUND");
    }

    const pricing = pricingResult.recordset[0];

    const timeResult = await new sql.Request(transaction)
      .input("sessionId", sql.VarChar(36), session.session_id)
      .query(`
        SELECT
          DATEDIFF(MINUTE, ps.entry_time, GETDATE()) AS duration_minutes,
          CASE
            WHEN b.id IS NOT NULL THEN DATEDIFF(MINUTE, b.end_time, GETDATE())
            WHEN ss.id IS NOT NULL THEN DATEDIFF(MINUTE, ss.end_date, GETDATE())
            ELSE NULL
          END AS overtime_minutes
        FROM parking_sessions ps
        LEFT JOIN bookings b ON b.id = ps.booking_id
        LEFT JOIN service_subscriptions ss ON ss.id = ps.subscription_id
        WHERE ps.id = @sessionId
      `);

    const durationMinutes = Math.max(
      0,
      timeResult.recordset[0].duration_minutes
    );
    const rawOvertimeMinutes = Number(timeResult.recordset[0].overtime_minutes || 0);
    // Ân hạn 15 phút cho khách đặt chỗ / vé tháng
    const overtimeMinutes = rawOvertimeMinutes > 15 ? rawOvertimeMinutes : 0;

    const hours = Math.max(1, Math.ceil(durationMinutes / 60));
    const days = Math.max(1, Math.ceil(hours / 24));

    const isReservedSession = Boolean(session.booking_id || session.subscription_id);
    const overtimeHours = Math.ceil(overtimeMinutes / 60);
    const rawFee = isReservedSession
      ? overtimeHours * Number(pricing.next_hour_fee)
      : Number(pricing.first_hour_fee) +
        Math.max(0, hours - 1) * Number(pricing.next_hour_fee);
    const totalFee = isReservedSession
      ? rawFee
      : Math.min(rawFee, days * Number(pricing.max_daily_fee));

    // 4. Kết thúc phiên gửi xe
    const finishResult = await new sql.Request(transaction)
      .input("sessionId", sql.VarChar(36), session.session_id)
      .input("totalFee", sql.Decimal(10, 2), totalFee)
      .query(`
        UPDATE parking_sessions
        SET exit_time = GETDATE(),
            total_fee = @totalFee,
            status = 'COMPLETED'
        WHERE id = @sessionId
          AND status = 'ACTIVE';

        SELECT @@ROWCOUNT AS affected;
      `);

    if (finishResult.recordset[0].affected !== 1) {
      throw new Error("SESSION_ALREADY_COMPLETED");
    }

    // Nếu đơn đặt chỗ vẫn còn trong hạn -> đưa về CONFIRMED để khách ra/vào nhiều lần
    if (session.booking_id) {
      const nextBookingStatus =
        session.booking_end_time && new Date() < new Date(session.booking_end_time)
          ? "CONFIRMED"
          : "COMPLETED";

      await new sql.Request(transaction)
        .input("bookingId", sql.VarChar(36), session.booking_id)
        .input("nextStatus", sql.VarChar(20), nextBookingStatus)
        .query(`
          UPDATE bookings SET status = @nextStatus
          WHERE id = @bookingId AND status = 'CHECKED_IN'
        `);
    }

    // 5. Giải phóng chỗ đỗ
    if (session.slot_id) {
    const releaseResult = await new sql.Request(transaction)
        .input("slotId", sql.VarChar(36), session.slot_id)
        .query(`
        UPDATE parking_slots
        SET status = 'AVAILABLE'
        WHERE id = @slotId
            AND status = 'OCCUPIED'
        `);
    if (releaseResult.rowsAffected[0] !== 1) {throw new Error("SLOT_RELEASE_FAILED");}
    }

    // 6. Kiểm tra payment của session
    const existingPaymentResult = await new sql.Request(transaction)
    .input("sessionId", sql.VarChar(36), session.session_id)
    .query(`
        SELECT TOP 1
        id, amount, status, method
        FROM payments WITH (UPDLOCK, HOLDLOCK)
        WHERE session_id = @sessionId
    `);

    let payment;

if (existingPaymentResult.recordset.length > 0) {
      // Session đã có payment từ checkout thủ công hoặc lần xử lý trước
      payment = existingPaymentResult.recordset[0];
    } else {
      // Xử lý trừ tiền nếu thanh toán bằng Ví nội bộ
      if (payment_method === "WALLET" && totalFee > 0) {
        if (!session.user_id) {
          throw new Error("WALLET_NOT_AVAILABLE_FOR_GUEST");
        }

        const walletRepository = require("./wallet.repository");
        await walletRepository.deductBalanceInTransaction(
          transaction,
          session.user_id,
          totalFee,
          `Thanh toán phí gửi xe cho phiên ${session.session_id}`
        );
      }

      // Tạo payment mới, không truyền NULL vào các cột UNIQUE khác
      const paymentResult = await new sql.Request(transaction)
        .input("userId", sql.VarChar(36), session.user_id || null)
        .input(
          "paymentType",
          sql.VarChar(20),
          session.vehicle_id ? "SMART_PASS" : "GUEST_PARKING"
        )
        .input("amount", sql.Decimal(10, 2), totalFee)
        .input("paymentMethod", sql.VarChar(50), payment_method)
        .input("sessionId", sql.VarChar(36), session.session_id)
        .query(`
          INSERT INTO payments (
            user_id,
            type,
            amount,
            status,
            method,
            booking_id,
            subscription_id,
            session_id
          )
          OUTPUT
            INSERTED.id,
            INSERTED.amount,
            INSERTED.status,
            INSERTED.method
          VALUES (
            @userId,
            @paymentType,
            @amount,
            'PAID',
            @paymentMethod,
            NULL,
            NULL,
            @sessionId
          )
        `);

      payment = paymentResult.recordset[0];
    }

    // 7. Ghi access log
    const logMethod = [
      "LICENSE_PLATE", "QR_CODE", "BARCODE"
    ].includes(method) ? method : "LICENSE_PLATE";
    const resolvedPlate =
      session.plate_number || session.guest_plate || "BICYCLE";

    await new sql.Request(transaction)
      .input("userId", sql.VarChar(36), session.user_id || null)
      .input("plate", sql.VarChar(20), resolvedPlate)
      .input("method", sql.VarChar(20), logMethod)
      .query(`
        INSERT INTO access_logs (
          user_id, plate_number, direction, method, result, reason
        )
        VALUES (
          @userId, @plate, 'CHECK_OUT', @method, 'ALLOW', NULL
        )
      `);

    await transaction.commit();

    return {
      session_id: session.session_id,
      plate_number: resolvedPlate,
      duration_minutes: durationMinutes,
      total_fee: totalFee,
      payment,
      status: "COMPLETED"
    };
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (_) {}

    throw error;
  }
}

module.exports = { checkIn, checkOut };
