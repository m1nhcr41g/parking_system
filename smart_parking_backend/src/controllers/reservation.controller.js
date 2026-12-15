const reservationRepository = require('../repositories/reservation.repository');

const cancelAdminBooking = async (req, res, next) => {
  try {
    const data = await reservationRepository.cancelBooking(req.params.id);
    if (!data) {
      return res.status(409).json({
        success: false,
        message: 'Không thể hủy đơn đặt chỗ ở trạng thái hiện tại',
      });
    }
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const cancelAdminSubscription = async (req, res, next) => {
  try {
    const data = await reservationRepository.cancelSubscription(req.params.id);
    if (!data) {
      return res.status(409).json({
        success: false,
        message: 'Không thể hủy thuê bao ở trạng thái hiện tại',
      });
    }
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getStaffBookings = async (req, res, next) => {
  try {
    const data = await reservationRepository.getBookings({
      date: req.query.date,
      parkingLotId: req.query.parking_lot_id,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getAdminBookings = async (req, res, next) => {
  try {
    const data = await reservationRepository.getBookings({
      from: req.query.from,
      to: req.query.to,
      status: req.query.status,
      parkingLotId: req.query.parking_lot_id,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getAdminSubscriptions = async (req, res, next) => {
  try {
    const data = await reservationRepository.getSubscriptions({
      from: req.query.from,
      to: req.query.to,
      status: req.query.status,
      parkingLotId: req.query.parking_lot_id,
    });
    return res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getStaffBookings,
  getAdminBookings,
  getAdminSubscriptions,
  cancelAdminBooking,
  cancelAdminSubscription,
};
