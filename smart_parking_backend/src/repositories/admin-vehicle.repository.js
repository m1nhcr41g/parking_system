const { sql, poolPromise } = require("../config/database");

async function updateVehicleStatus(vehicleId, status, statusReason, adminId) {
  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();

    const request = new sql.Request(transaction);

    // Kiểm tra tài khoản Admin
    const adminResult = await request
      .input("adminId", sql.VarChar(36), adminId)
      .query(`
        SELECT id
        FROM users
        WHERE id = @adminId
          AND role = 'ADMIN'
          AND status = 'ACTIVE'
      `);

    if (adminResult.recordset.length === 0) {
      throw new Error("ADMIN_NOT_FOUND");
    }

    // Kiểm tra xe tồn tại
    const vehicleResult = await request
      .input("vehicleId", sql.VarChar(36), vehicleId)
      .query(`
        SELECT id, plate_number, status, verify_status
        FROM vehicles
        WHERE id = @vehicleId
      `);

    if (vehicleResult.recordset.length === 0) {
      throw new Error("VEHICLE_NOT_FOUND");
    }

    // Cập nhật trạng thái xe
    const updateResult = await request
      .input("newStatus", sql.VarChar(20), status)
      .input("statusReason", sql.NVarChar(sql.MAX), statusReason)
      .query(`
        UPDATE vehicles
        SET status = @newStatus,
            status_reason = @statusReason
        WHERE id = @vehicleId;

        SELECT id, plate_number, type, status, status_reason, verify_status
        FROM vehicles
        WHERE id = @vehicleId;
      `);

    await transaction.commit();

    return updateResult.recordset[0];
  } catch (error) {
    if (transaction._aborted !== true) {
      try {
        await transaction.rollback();
      } catch (_) {}
    }
    throw error;
  }
}


async function getVehicles(filters = {}) {
  const pool = await poolPromise;
  const request = pool.request();

  let whereClause = "WHERE 1 = 1";

  if (filters.search) {
    request.input("search", sql.NVarChar(150), `%${filters.search}%`);

    whereClause += `
      AND (
        v.plate_number LIKE @search
        OR u.full_name LIKE @search
        OR u.email LIKE @search
        OR u.phone LIKE @search
        OR rd.document_number LIKE @search
      )
    `;
  }

  if (filters.type) {
    request.input("type", sql.VarChar(20), filters.type);
    whereClause += " AND v.type = @type";
  }

  if (filters.verify_status) {
    request.input(
      "verifyStatus",
      sql.VarChar(20),
      filters.verify_status
    );
    whereClause += " AND v.verify_status = @verifyStatus";
  }

  if (filters.status) {
    request.input("status", sql.VarChar(20), filters.status);
    whereClause += " AND v.status = @status";
  }

  const countResult = await request.query(`
    SELECT COUNT(DISTINCT v.id) AS total
    FROM vehicles v

    OUTER APPLY (
      SELECT TOP 1
        vo.user_id
      FROM vehicle_owners vo
      WHERE vo.vehicle_id = v.id
      ORDER BY
        CASE WHEN vo.driver_role = 'OWNER' THEN 0 ELSE 1 END,
        vo.user_id
    ) owner_info

    LEFT JOIN users u
      ON u.id = owner_info.user_id

    OUTER APPLY (
      SELECT TOP 1
        d.document_number
      FROM registration_documents d
      WHERE d.vehicle_id = v.id
      ORDER BY d.id
    ) rd

    ${whereClause}
  `);

  const total = countResult.recordset[0].total;
  const page = filters.page;
  const limit = filters.limit;
  const offset = (page - 1) * limit;

  request.input("offset", sql.Int, offset);
  request.input("limit", sql.Int, limit);

  const result = await request.query(`
    SELECT
      v.id,
      v.plate_number,
      v.type,
      v.brand,
      v.model,
      v.color,
      v.manufacture_year,
      v.verify_status,
      v.status,
      v.status_reason,
      v.created_at,

      u.id AS owner_id,
      u.full_name AS account_owner_name,
      u.email AS owner_email,
      u.phone AS owner_phone,

      rd.id AS document_id,
      rd.document_type,
      rd.document_number,
      rd.owner_name AS document_owner_name,
      rd.registration_date,
      rd.issuing_authority,
      rd.file_url

    FROM vehicles v

    OUTER APPLY (
      SELECT TOP 1
        vo.user_id
      FROM vehicle_owners vo
      WHERE vo.vehicle_id = v.id
      ORDER BY
        CASE WHEN vo.driver_role = 'OWNER' THEN 0 ELSE 1 END,
        vo.user_id
    ) owner_info

    LEFT JOIN users u
      ON u.id = owner_info.user_id

    OUTER APPLY (
      SELECT TOP 1
        d.id,
        d.document_type,
        d.document_number,
        d.owner_name,
        d.registration_date,
        d.issuing_authority,
        d.file_url
      FROM registration_documents d
      WHERE d.vehicle_id = v.id
      ORDER BY d.id
    ) rd

    ${whereClause}

    ORDER BY v.created_at DESC
    OFFSET @offset ROWS
    FETCH NEXT @limit ROWS ONLY
  `);

  return {
    vehicles: result.recordset,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    }
  };
}


module.exports = { updateVehicleStatus, getVehicles };
