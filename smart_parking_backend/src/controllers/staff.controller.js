const staffService = require("../services/staff.service");

async function getPendingVehicles(req, res) {
    try {
        const vehicles = await staffService.getPendingVehicles(req.query.status);

        return res.status(200).json({
            success: true,
            message: "Lấy danh sách phương tiện chờ xác minh thành công",
            data: vehicles,
            meta: {
                totalItems: vehicles.length
            }
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                error: {
                    code: error.code,
                    message: error.message
                }
            });
        }

        console.error("getPendingVehicles error:", error);

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Không thể lấy danh sách phương tiện chờ xác minh"
            }
        });
    }
}


async function getVehicleForReview(req, res) {
    try {
        const vehicle = await staffService.getVehicleForReview(
            req.params.id
        );

        if (!vehicle) {
            return res.status(404).json({
                success: false,
                error: {
                    code: "VEHICLE_NOT_FOUND",
                    message: "Không tìm thấy phương tiện"
                }
            });
        }

        return res.status(200).json({
            success: true,
            message: "Lấy hồ sơ phương tiện thành công",
            data: vehicle
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                error: {
                    code: error.code,
                    message: error.message
                }
            });
        }

        console.error("getVehicleForReview error:", error);

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Không thể lấy hồ sơ phương tiện"
            }
        });
    }
}

async function startVehicleReview(req, res) {
    try {
        const reviewerId = req.user.id;

        const data = await staffService.startVehicleReview(
            req.params.id,
            reviewerId
        );

        return res.status(200).json({
            success: true,
            message: "Tiếp nhận hồ sơ xác minh thành công",
            data
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                error: {
                    code: error.code,
                    message: error.message
                }
            });
        }

        console.error(error);

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Không thể tiếp nhận hồ sơ"
            }
        });
    }
}

async function decideVehicleVerification(req, res) {
    try {
        const { decision, reason } = req.body;
        const reviewerId = req.user.id;

        const data = await staffService.decideVehicleVerification(
            req.params.id,
            reviewerId,
            decision,
            reason
        );

        return res.status(200).json({
            success: true,
            message: decision === "VERIFIED"
                ? "Phê duyệt phương tiện thành công"
                : "Từ chối phương tiện thành công",
            data
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                error: {
                    code: error.code,
                    message: error.message
                }
            });
        }

        console.error(error);

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Không thể xử lý xác minh phương tiện"
            }
        });
    }
}


async function getVehicleVerificationLogs(req, res) {
    try {
        const vehicleId = req.params.id;

        const vehicle = await staffService.getVehicleForReview(vehicleId);

        if (!vehicle) {
            return res.status(404).json({
                success: false,
                error: {
                    code: "VEHICLE_NOT_FOUND",
                    message: "Không tìm thấy phương tiện"
                }
            });
        }

        const logs = await staffService.getVehicleVerificationLogs(vehicleId);

        return res.status(200).json({
            success: true,
            message: "Lấy lịch sử xác minh thành công",
            data: logs,
            meta: {
                totalItems: logs.length
            }
        });
    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                success: false,
                error: {
                    code: error.code,
                    message: error.message
                }
            });
        }

        console.error("getVehicleVerificationLogs error:", error);

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Không thể lấy lịch sử xác minh"
            }
        });
    }
}

async function getAllVehicleVerificationLogs(req, res) {
    try {
        const logs = await staffService.getAllVehicleVerificationLogs();

        return res.status(200).json({
            success: true,
            message: "Lấy lịch sử xác minh phương tiện thành công",
            data: logs,
            meta: {
                totalItems: logs.length
            }
        });
    } catch (error) {
        console.error("getAllVehicleVerificationLogs error:", error);

        return res.status(500).json({
            success: false,
            error: {
                code: "INTERNAL_SERVER_ERROR",
                message: "Không thể lấy lịch sử xác minh phương tiện"
            }
        });
    }
}

async function manualCheckIn(req, res) {
  try {

    const data = await staffService.manualCheckIn({
    ...req.body,
    staff_id: req.user.id});

    return res.status(201).json({
      success: true,
      message: "Check-in thủ công thành công",
      data,
    });
  } catch (error) {
    const errors = {
      STAFF_AND_PARKING_LOT_REQUIRED: [400, "Thiếu mã nhân viên hoặc mã bãi xe"],
      STAFF_NOT_FOUND: [403, "Nhân viên không tồn tại hoặc không hoạt động"],
      PARKING_LOT_NOT_ACTIVE: [400, "Bãi xe không hoạt động"],
      VEHICLE_ID_OR_GUEST_PLATE_REQUIRED: [400, "Cần mã phương tiện hoặc biển số khách vãng lai"],
      USE_VEHICLE_ID_OR_GUEST_PLATE: [400, "Chỉ truyền vehicle_id hoặc guest_plate"],
      VEHICLE_TYPE_REQUIRED: [400, "Thiếu loại phương tiện khách vãng lai"],
      INVALID_VEHICLE_TYPE: [400, "Loại phương tiện không hợp lệ"],
      INVALID_GUEST_PLATE: [400, "Biển số không hợp lệ"],
      VEHICLE_NOT_FOUND: [404, "Không tìm thấy phương tiện"],
      VEHICLE_NOT_ELIGIBLE: [403, "Phương tiện chưa được xác minh hoặc không hoạt động"],
      PLATE_NUMBER_REQUIRED: [400, "Phương tiện chưa có biển số"],
      VEHICLE_ALREADY_PARKED: [409, "Phương tiện đã có phiên gửi xe đang hoạt động"],
      NO_AVAILABLE_SLOT: [409, "Không còn chỗ đỗ phù hợp"],
      SLOT_NO_LONGER_AVAILABLE: [409, "Chỗ đỗ vừa được sử dụng, vui lòng thử lại"],
      RESERVED_SLOT_OCCUPIED: [409, "Ô đã đặt đang bị chiếm và không còn ô tương đương phù hợp"],
      RESERVATION_CHANGED: [409, "Đơn đặt chỗ vừa thay đổi, vui lòng tải lại"],
    };

    const [status, message] = errors[error.message] || [
      500,
      "Lỗi khi check-in thủ công",
    ];

    return res.status(status).json({
      success: false,
      error: {
        code: error.message || "INTERNAL_SERVER_ERROR",
        message,
      },
    });
  }
}

async function manualCheckOut(req, res) {
  try {

    const data = await staffService.manualCheckOut({
    ...req.body,
    staff_id: req.user.id});

    return res.status(200).json({
      success: true,
      message: "Check-out thủ công thành công",
      data,
    });
  } catch (error) {
    const errors = {
      CHECKOUT_FIELDS_REQUIRED: [400, "Vui lòng nhập staff_id, session_id và payment_method"],
      INVALID_PAYMENT_METHOD: [400, "Phương thức thanh toán không hợp lệ"],
      STAFF_NOT_FOUND: [403, "Nhân viên không tồn tại hoặc không hoạt động"],
      SESSION_NOT_FOUND: [404, "Không tìm thấy phiên gửi xe"],
      SESSION_NOT_ACTIVE: [409, "Phiên gửi xe không còn hoạt động"],
      PLATE_NUMBER_NOT_FOUND: [400, "Không xác định được biển số xe"],
      VEHICLE_TYPE_UNKNOWN: [400, "Không xác định được loại phương tiện để tính phí"],
      PRICING_RULE_NOT_FOUND: [400, "Bãi xe chưa cấu hình giá cho loại phương tiện này"],
      INVALID_PRICING_RULE: [400, "Cấu hình giá gửi xe không hợp lệ"],
    };

    const [status, message] = errors[error.message] || [
      500,
      "Lỗi khi check-out thủ công",
    ];

    return res.status(status).json({
      success: false,
      error: {
        code: error.message || "INTERNAL_SERVER_ERROR",
        message,
      },
    });
  }
}

const getActiveParkingSessions = async (req, res, next) => {
  try {
    const data = await staffService.getActiveParkingSessions(
      req.query.parking_lot_id
    );

    return res.status(200).json({
      success: true,
      message: "Lấy danh sách phiên gửi xe đang hoạt động thành công",
      data,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code || "VALIDATION_ERROR",
          message: error.message,
        },
      });
    }

    next(error);
  }
};

module.exports = {
    getPendingVehicles,
    getVehicleForReview,
    startVehicleReview,
    decideVehicleVerification,
    getVehicleVerificationLogs,
    getAllVehicleVerificationLogs,
    manualCheckIn,
    manualCheckOut,
    getActiveParkingSessions
};
