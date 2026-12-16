const { poolPromise, sql } = require('../config/db');

class ReservationRepository {
  async cancelBooking(bookingId) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('bookingId', sql.VarChar(36), bookingId)
      .query(`
        UPDATE bookings
        SET status = 'CANCELLED'
        OUTPUT INSERTED.id, INSERTED.status
        WHERE id = @bookingId AND status IN ('PENDING', 'CONFIRMED');
      `);
    return result.recordset[0] || null;
  }

  async cancelSubscription(subscriptionId) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('subscriptionId', sql.VarChar(36), subscriptionId)
      .query(`
        UPDATE service_subscriptions
        SET status = 'CANCELLED'
        OUTPUT INSERTED.id, INSERTED.status
        WHERE id = @subscriptionId AND status IN ('PENDING', 'ACTIVE', 'SUSPENDED');
      `);
    return result.recordset[0] || null;
  }

  async getBookings(filters = {}) {
    const pool = await poolPromise;
    const request = pool.request();
    const conditions = [];

    if (filters.status) {
      conditions.push('b.status = @status');
      request.input('status', sql.VarChar(20), filters.status);
    }
    if (filters.parkingLotId) {
      conditions.push('pl.id = @parkingLotId');
      request.input('parkingLotId', sql.VarChar(36), filters.parkingLotId);
    }
    if (filters.date) {
      conditions.push('b.start_time < DATEADD(DAY, 1, @date) AND b.end_time > @date');
      request.input('date', sql.Date, filters.date);
    }
    if (filters.from) {
      conditions.push('b.end_time > @from');
      request.input('from', sql.Date, filters.from);
    }
    if (filters.to) {
      conditions.push('b.start_time < DATEADD(DAY, 1, @to)');
      request.input('to', sql.Date, filters.to);
    }

    const result = await request.query(`
      SELECT b.id, b.user_id, u.full_name AS customer_name, u.phone AS customer_phone,
        b.vehicle_id, v.plate_number, v.type AS vehicle_type,
        b.slot_id, sl.code AS slot_code, pa.name AS area_name,
        pl.id AS parking_lot_id, pl.name AS parking_lot_name,
        b.start_time, b.end_time, b.estimated_fee, b.status,
        b.created_at, p.status AS payment_status, p.method AS payment_method
      FROM bookings b
      INNER JOIN users u ON u.id = b.user_id
      INNER JOIN vehicles v ON v.id = b.vehicle_id
      INNER JOIN parking_slots sl ON sl.id = b.slot_id
      INNER JOIN parking_areas pa ON pa.id = sl.parking_area_id
      INNER JOIN parking_lots pl ON pl.id = pa.parking_lot_id
      LEFT JOIN payments p ON p.booking_id = b.id
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY b.start_time DESC, b.created_at DESC;
    `);
    return result.recordset;
  }

  async getSubscriptions(filters = {}) {
    const pool = await poolPromise;
    const request = pool.request();
    const conditions = [];

    if (filters.status) {
      conditions.push('ss.status = @status');
      request.input('status', sql.VarChar(20), filters.status);
    }
    if (filters.parkingLotId) {
      conditions.push('pl.id = @parkingLotId');
      request.input('parkingLotId', sql.VarChar(36), filters.parkingLotId);
    }
    if (filters.from) {
      conditions.push('ss.end_date > @from');
      request.input('from', sql.Date, filters.from);
    }
    if (filters.to) {
      conditions.push('ss.start_date < DATEADD(DAY, 1, @to)');
      request.input('to', sql.Date, filters.to);
    }

    const result = await request.query(`
      SELECT ss.id, ss.user_id, u.full_name AS customer_name,
        v.plate_number, v.type AS vehicle_type,
        sp.name AS plan_name, sp.duration, sp.price,
        ss.slot_id, sl.code AS slot_code, pa.name AS area_name,
        pl.id AS parking_lot_id, pl.name AS parking_lot_name,
        ss.start_date, ss.end_date, ss.status, ss.auto_renew,
        ss.created_at, p.status AS payment_status, p.method AS payment_method
      FROM service_subscriptions ss
      INNER JOIN users u ON u.id = ss.user_id
      INNER JOIN vehicles v ON v.id = ss.vehicle_id
      INNER JOIN subscription_plans sp ON sp.id = ss.plan_id
      LEFT JOIN parking_slots sl ON sl.id = ss.slot_id
      LEFT JOIN parking_areas pa ON pa.id = sl.parking_area_id
      LEFT JOIN parking_lots pl ON pl.id = pa.parking_lot_id
      OUTER APPLY (
        SELECT TOP 1 status, method
        FROM payments
        WHERE subscription_id = ss.id
        ORDER BY created_at DESC, id DESC
      ) p
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY ss.created_at DESC;
    `);
    return result.recordset;
  }
}

module.exports = new ReservationRepository();
