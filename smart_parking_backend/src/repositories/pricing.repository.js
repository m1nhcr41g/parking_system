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

  async upsertPricingRule({ parkingLotId, vehicleType, firstHourFee, nextHourFee, maxDailyFee }) {
    const pool = await poolPromise;
    const query = `
      IF EXISTS (SELECT 1 FROM pricing_rules WHERE parking_lot_id = @parkingLotId AND vehicle_type = @vehicleType)
      BEGIN
        UPDATE pricing_rules
        SET first_hour_fee = @firstHourFee,
            next_hour_fee = @nextHourFee,
            max_daily_fee = @maxDailyFee
        OUTPUT INSERTED.*
        WHERE parking_lot_id = @parkingLotId AND vehicle_type = @vehicleType;
      END
      ELSE
      BEGIN
        INSERT INTO pricing_rules (parking_lot_id, vehicle_type, first_hour_fee, next_hour_fee, max_daily_fee)
        OUTPUT INSERTED.*
        VALUES (@parkingLotId, @vehicleType, @firstHourFee, @nextHourFee, @maxDailyFee);
      END
    `;
    const result = await pool.request()
      .input('parkingLotId', sql.VarChar(36), parkingLotId)
      .input('vehicleType', sql.VarChar(20), vehicleType)
      .input('firstHourFee', sql.Decimal(10, 2), firstHourFee)
      .input('nextHourFee', sql.Decimal(10, 2), nextHourFee)
      .input('maxDailyFee', sql.Decimal(10, 2), maxDailyFee ?? null)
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

  async updateSubscriptionPlan(id, { name, price, status }) {
    const pool = await poolPromise;
    const query = `
      UPDATE subscription_plans
      SET name = ISNULL(@name, name),
          price = ISNULL(@price, price),
          status = ISNULL(@status, status)
      OUTPUT INSERTED.*
      WHERE id = @id;
    `;
    const result = await pool.request()
      .input('id', sql.VarChar(36), id)
      .input('name', sql.NVarChar(100), name || null)
      .input('price', sql.Decimal(10, 2), price ?? null)
      .input('status', sql.VarChar(20), status || null)
      .query(query);
    return result.recordset[0];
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