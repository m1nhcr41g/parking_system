const { poolPromise, sql } = require('../config/db');

class PricingRepository {
  async getAllPricingRules() {
    const pool = await poolPromise;
    const query = `
      SELECT 
        pr.*,
        pl.name AS parking_lot_name
      FROM pricing_rules pr
      LEFT JOIN parking_lots pl ON pr.parking_lot_id = pl.id
      ORDER BY pl.name ASC, pr.vehicle_type ASC;
    `;
    const result = await pool.request().query(query);
    return result.recordset;
  }

  async getPricingRule(parkingLotId, vehicleType) {
    const pool = await poolPromise;
    const result = await pool.request()
      .input('parkingLotId', sql.VarChar(36), parkingLotId)
      .input('vehicleType', sql.VarChar(20), vehicleType)
      .query(`
        SELECT TOP 1
          first_hour_fee,
          next_hour_fee,
          max_daily_fee,
          daily_booking_fee
        FROM pricing_rules
        WHERE parking_lot_id = @parkingLotId
          AND vehicle_type = @vehicleType
      `);
    return result.recordset[0] || null;
  }

  async upsertPricingRule({ parkingLotId, vehicleType, firstHourFee, nextHourFee, maxDailyFee, dailyBookingFee }) {
    const pool = await poolPromise;
    const query = `
      IF EXISTS (SELECT 1 FROM pricing_rules WHERE parking_lot_id = @parkingLotId AND vehicle_type = @vehicleType)
      BEGIN
        UPDATE pricing_rules
        SET first_hour_fee = @firstHourFee,
            next_hour_fee = @nextHourFee,
            max_daily_fee = @maxDailyFee,
            daily_booking_fee = @dailyBookingFee
        OUTPUT INSERTED.*
        WHERE parking_lot_id = @parkingLotId AND vehicle_type = @vehicleType;
      END
      ELSE
      BEGIN
        INSERT INTO pricing_rules (parking_lot_id, vehicle_type, first_hour_fee, next_hour_fee, max_daily_fee, daily_booking_fee)
        OUTPUT INSERTED.*
        VALUES (@parkingLotId, @vehicleType, @firstHourFee, @nextHourFee, @maxDailyFee, @dailyBookingFee);
      END
    `;
    const result = await pool.request()
      .input('parkingLotId', sql.VarChar(36), parkingLotId)
      .input('vehicleType', sql.VarChar(20), vehicleType)
      .input('firstHourFee', sql.Decimal(10, 2), firstHourFee)
      .input('nextHourFee', sql.Decimal(10, 2), nextHourFee)
      .input('maxDailyFee', sql.Decimal(10, 2), maxDailyFee ?? null)
      .input('dailyBookingFee', sql.Decimal(10, 2), dailyBookingFee)
      .query(query);
    return result.recordset[0];
  }

  async getAllSubscriptionPlans() {
    const pool = await poolPromise;
    const query = `SELECT * FROM subscription_plans ORDER BY price ASC;`;
    const result = await pool.request().query(query);
    return result.recordset;
  }

  async createSubscriptionPlan({ name, duration, price, vehicleType }) {
    const pool = await poolPromise;
    const query = `
      INSERT INTO subscription_plans (name, duration, price, vehicle_type, status)
      OUTPUT INSERTED.*
      VALUES (@name, @duration, @price, @vehicleType, 'ACTIVE');
    `;
    const result = await pool.request()
      .input('name', sql.NVarChar(100), name)
      .input('duration', sql.VarChar(20), duration)
      .input('price', sql.Decimal(10, 2), price)
      .input('vehicleType', sql.VarChar(20), vehicleType)
      .query(query);
    return result.recordset[0];
  }

  async updateSubscriptionPlan(id, { name, duration, price, vehicleType, status }) {
    const pool = await poolPromise;
    const query = `
      UPDATE subscription_plans
      SET name = ISNULL(@name, name),
          duration = ISNULL(@duration, duration),
          price = ISNULL(@price, price),
          vehicle_type = ISNULL(@vehicleType, vehicle_type),
          status = ISNULL(@status, status)
      OUTPUT INSERTED.*
      WHERE id = @id;
    `;
    const result = await pool.request()
      .input('id', sql.VarChar(36), id)
      .input('name', sql.NVarChar(100), name || null)
      .input('duration', sql.VarChar(20), duration || null)
      .input('price', sql.Decimal(10, 2), price ?? null)
      .input('vehicleType', sql.VarChar(20), vehicleType || null)
      .input('status', sql.VarChar(20), status || null)
      .query(query);
    return result.recordset[0];
  }

  async deleteSubscriptionPlan(id) {
    const pool = await poolPromise;
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      const planResult = await new sql.Request(transaction)
        .input('id', sql.VarChar(36), id)
        .query(`
          SELECT id
          FROM subscription_plans WITH (UPDLOCK, HOLDLOCK)
          WHERE id = @id;
        `);

      if (!planResult.recordset[0]) {
        await transaction.commit();
        return { found: false, inUse: false };
      }

      const subscriptionResult = await new sql.Request(transaction)
        .input('id', sql.VarChar(36), id)
        .query(`
          SELECT TOP 1 id
          FROM service_subscriptions WITH (HOLDLOCK)
          WHERE plan_id = @id;
        `);

      if (subscriptionResult.recordset[0]) {
        await transaction.commit();
        return { found: true, inUse: true };
      }

      await new sql.Request(transaction)
        .input('id', sql.VarChar(36), id)
        .query('DELETE FROM subscription_plans WHERE id = @id;');

      await transaction.commit();
      return { found: true, inUse: false };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async deletePricingRule(id){
    const pool = await poolPromise;
    const result = await pool.request().input('id',sql.VarChar(36),id)
    .query(` DELETE FROM pricing_rules
      OUTPUT DELETED.id
      WHERE id = @id;`);
      return result.recordset[0]||null
  };
}

module.exports = new PricingRepository();