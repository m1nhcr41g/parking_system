const { poolPromise, sql } = require('../config/db');

class ParkingRepository {
  // ================= BÃI ĐỖ (PARKING LOTS) =================
  async createParkingLot({ name, address, openingHours, status = 'ACTIVE' }) {
    const pool = await poolPromise;
    const query = `
      INSERT INTO parking_lots (name, address, opening_hours, status)
      OUTPUT INSERTED.*
      VALUES (@name, @address, @openingHours, @status);
    `;
    const result = await pool.request()
      .input('name', sql.NVarChar(100), name)
      .input('address', sql.NVarChar(255), address)
      .input('openingHours', sql.VarChar(50), openingHours)
      .input('status', sql.VarChar(20), status)
      .query(query);
    return result.recordset[0];
  }

  async saveParkingAreaLayout(areaId, { columns, rows, slots }) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const areaResult = await new sql.Request(transaction)
        .input('areaId', sql.VarChar(36), areaId)
        .query(`
          SELECT id
          FROM parking_areas WITH (UPDLOCK, HOLDLOCK)
          WHERE id = @areaId;
        `);
      if (!areaResult.recordset[0]) {
        throw new Error('Không tìm thấy khu vực đỗ xe');
      }

      const currentSlotsResult = await new sql.Request(transaction)
        .input('areaId', sql.VarChar(36), areaId)
        .query(`
          SELECT id
          FROM parking_slots WITH (UPDLOCK, HOLDLOCK)
          WHERE parking_area_id = @areaId;
        `);
      const currentIds = new Set(currentSlotsResult.recordset.map((slot) => slot.id));
      if (
        slots.length !== currentIds.size ||
        slots.some((slot) => !currentIds.has(slot.id))
      ) {
        throw new Error('Danh sách ô đỗ đã thay đổi; hãy tải lại sơ đồ trước khi lưu');
      }

      await new sql.Request(transaction)
        .input('areaId', sql.VarChar(36), areaId)
        .input('columns', sql.Int, columns)
        .input('rows', sql.Int, rows)
        .query(`
          UPDATE parking_areas
          SET layout_columns = @columns, layout_rows = @rows
          WHERE id = @areaId;
        `);

      for (const slot of slots) {
        await new sql.Request(transaction)
          .input('areaId', sql.VarChar(36), areaId)
          .input('slotId', sql.VarChar(36), slot.id)
          .input('x', sql.Int, slot.x)
          .input('y', sql.Int, slot.y)
          .query(`
            UPDATE parking_slots
            SET layout_x = @x, layout_y = @y
            WHERE id = @slotId AND parking_area_id = @areaId;
          `);
      }

      await transaction.commit();
      return {
        area_id: areaId,
        layout_columns: columns,
        layout_rows: rows,
      };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async getAllParkingLots() {
    const pool = await poolPromise;
    const query = `SELECT * FROM parking_lots ORDER BY name ASC;`;
    const result = await pool.request().query(query);
    return result.recordset;
  }

  async updateParkingLot(id, { name, address, openingHours, status }) {
    const pool = await poolPromise;
    const query = `
      UPDATE parking_lots
      SET name = ISNULL(@name, name),
          address = ISNULL(@address, address),
          opening_hours = ISNULL(@openingHours, opening_hours),
          status = ISNULL(@status, status)
      OUTPUT INSERTED.*
      WHERE id = @id;
    `;
    const result = await pool.request()
      .input('id', sql.VarChar(36), id)
      .input('name', sql.NVarChar(100), name || null)
      .input('address', sql.NVarChar(255), address || null)
      .input('openingHours', sql.VarChar(50), openingHours || null)
      .input('status', sql.VarChar(20), status || null)
      .query(query);
    return result.recordset[0];
  }

  async deleteParkingLot(id) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id', sql.VarChar(36), id)
      .query(`DELETE FROM parking_lots OUTPUT DELETED.* WHERE id = @id;`);
    return result.recordset[0];
  }

  // ================= KHU VỰC (PARKING AREAS) =================
  async createParkingArea({ parkingLotId, name, capacity, vehicleType }) {
    const pool = await poolPromise;
    const query = `
      INSERT INTO parking_areas (parking_lot_id, name, capacity, vehicle_type)
      OUTPUT INSERTED.*
      VALUES (@parkingLotId, @name, @capacity, @vehicleType);
    `;
    const result = await pool.request()
      .input('parkingLotId', sql.VarChar(36), parkingLotId)
      .input('name', sql.NVarChar(100), name)
      .input('capacity', sql.Int, capacity)
      .input('vehicleType', sql.VarChar(20), vehicleType)
      .query(query);
    return result.recordset[0];
  }

  async getAreasByLotId(lotId) {
    const pool = await poolPromise;
    const query = `
      SELECT * FROM parking_areas 
      WHERE parking_lot_id = @lotId 
      ORDER BY name ASC;
    `;
    const result = await pool.request()
      .input('lotId', sql.VarChar(36), lotId)
      .query(query);
    return result.recordset;
  }

  async updateParkingArea(id, { name, capacity, vehicleType }) {
    const pool = await poolPromise;
    const query = `
      UPDATE parking_areas
      SET name = ISNULL(@name, name),
          capacity = ISNULL(@capacity, capacity),
          vehicle_type = ISNULL(@vehicleType, vehicle_type)
      OUTPUT INSERTED.*
      WHERE id = @id;
    `;
    const result = await pool.request()
      .input('id', sql.VarChar(36), id)
      .input('name', sql.NVarChar(100), name || null)
      .input('capacity', sql.Int, capacity ?? null)
      .input('vehicleType', sql.VarChar(20), vehicleType || null)
      .query(query);
    return result.recordset[0];
  }

  async deleteParkingArea(id) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('id', sql.VarChar(36), id)
      .query(`DELETE FROM parking_areas OUTPUT DELETED.* WHERE id = @id;`);
    return result.recordset[0];
  }

  // ================= Ô ĐỖ (PARKING SLOTS) =================
  async getSlots({ areaId, lotId }) {
    const pool = await poolPromise;
    const request = pool.request();
    let query = `
      SELECT 
        s.id,
        s.parking_area_id,
        s.code,
        s.layout_x,
        s.layout_y,
        a.layout_columns,
        a.layout_rows,
        CASE
          WHEN s.status = 'AVAILABLE' AND (
            EXISTS (
              SELECT 1
              FROM bookings b
              WHERE b.slot_id = s.id
                AND (
                  b.status IN ('CONFIRMED', 'CHECKED_IN')
                  OR (b.status = 'PENDING' AND b.created_at >= DATEADD(MINUTE, -15, GETDATE()))
                )
                AND b.end_time > GETDATE()
            )
            OR EXISTS (
              SELECT 1
              FROM service_subscriptions ss
              WHERE ss.slot_id = s.id
                AND (
                  ss.status = 'ACTIVE'
                  OR (ss.status = 'PENDING' AND ss.created_at >= DATEADD(MINUTE, -15, GETDATE()))
                )
                AND ss.end_date > GETDATE()
            )
          ) THEN 'RESERVED'
          ELSE s.status
        END AS status,
        a.name AS area_name,
        a.vehicle_type,
        a.parking_lot_id
      FROM parking_slots s
      INNER JOIN parking_areas a ON s.parking_area_id = a.id
      WHERE 1 = 1
    `;

    if (areaId) {
      request.input('areaId', sql.VarChar(36), areaId);
      query += ` AND s.parking_area_id = @areaId`;
    }
    if (lotId) {
      request.input('lotId', sql.VarChar(36), lotId);
      query += ` AND a.parking_lot_id = @lotId`;
    }

    query += ` ORDER BY s.code ASC;`;
    const result = await request.query(query);
    return result.recordset;
  }

  async createParkingSlot({ parkingAreaId, code, status = 'AVAILABLE' }) {
    const pool = await poolPromise;
    const query = `
      INSERT INTO parking_slots (parking_area_id, code, status)
      OUTPUT INSERTED.*
      VALUES (@parkingAreaId, @code, @status);
    `;
    const result = await pool.request()
      .input('parkingAreaId', sql.VarChar(36), parkingAreaId)
      .input('code', sql.VarChar(20), code)
      .input('status', sql.VarChar(20), status)
      .query(query);
    return result.recordset[0];
  }

  async updateParkingSlot(slotId, { code, status }) {
    const pool = await poolPromise;
    const query = `
      UPDATE parking_slots
      SET code = ISNULL(@code, code),
          status = ISNULL(@status, status)
      OUTPUT INSERTED.*
      WHERE id = @slotId;
    `;
    const result = await pool.request()
      .input('slotId', sql.VarChar(36), slotId)
      .input('code', sql.VarChar(20), code || null)
      .input('status', sql.VarChar(20), status || null)
      .query(query);
    return result.recordset[0];
  }

  async updateSlotStatus(slotId, status) {
    return this.updateParkingSlot(slotId, { status });
  }

  async deleteParkingSlot(slotId) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('slotId', sql.VarChar(36), slotId)
      .query(`DELETE FROM parking_slots OUTPUT DELETED.* WHERE id = @slotId;`);
    return result.recordset[0];
  }
}

module.exports = new ParkingRepository();