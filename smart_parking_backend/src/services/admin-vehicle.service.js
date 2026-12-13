const adminVehicleRepository = require("../repositories/admin-vehicle.repository");

const VEHICLE_TYPES = ["CAR", "MOTORBIKE", "BICYCLE"];

const VERIFY_STATUSES = [
  "PENDING",
  "UNDER_REVIEW",
  "VERIFIED",
  "REJECTED",
  "EXPIRED"
];

const ALLOWED_STATUSES = ["ACTIVE", "INACTIVE", "SUSPENDED"];

async function getVehicles(filters = {}) {
  const page = Number(filters.page ?? 1);
  const limit = Number(filters.limit ?? 10);

  if (!Number.isInteger(page) || page < 1) {
    const error = new Error("Số trang không hợp lệ");
    error.code = "INVALID_PAGE";
    throw error;
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    const error = new Error("Limit phải từ 1 đến 100");
    error.code = "INVALID_LIMIT";
    throw error;
  }

  if (filters.type && !VEHICLE_TYPES.includes(filters.type)) {
    const error = new Error("Loại phương tiện không hợp lệ");
    error.code = "INVALID_VEHICLE_TYPE";
    throw error;
  }

  if (
    filters.verify_status &&
    !VERIFY_STATUSES.includes(filters.verify_status)
  ) {
    const error = new Error("Trạng thái xác minh không hợp lệ");
    error.code = "INVALID_VERIFY_STATUS";
    throw error;
  }

  if (filters.status && !ALLOWED_STATUSES.includes(filters.status)) {
    const error = new Error("Trạng thái phương tiện không hợp lệ");
    error.code = "INVALID_VEHICLE_STATUS";
    throw error;
  }

  return await adminVehicleRepository.getVehicles({
    search: filters.search?.trim(),
    type: filters.type,
    verify_status: filters.verify_status,
    status: filters.status,
    page,
    limit
  });
}

async function updateVehicleStatus(vehicleId, status, statusReason, adminId) {
  if (typeof vehicleId !== "string" || !vehicleId.trim()) {
    const error = new Error("Thiếu hoặc sai ID phương tiện");
    error.code = "VEHICLE_ID_REQUIRED";
    throw error;
  }

  if (typeof adminId !== "string" || !adminId.trim()) {
    const error = new Error("Thiếu ID Admin");
    error.code = "ADMIN_ID_REQUIRED";
    throw error;
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    const error = new Error(
      "Trạng thái phải là ACTIVE, INACTIVE hoặc SUSPENDED"
    );
    error.code = "INVALID_VEHICLE_STATUS";
    throw error;
  }

  if (
    statusReason !== undefined &&
    statusReason !== null &&
    typeof statusReason !== "string"
  ) {
    const error = new Error("Lý do trạng thái phải là chuỗi");
    error.code = "STATUS_REASON_REQUIRED";
    throw error;
  }

  if (
    ["INACTIVE", "SUSPENDED"].includes(status) &&
    !statusReason?.trim()
  ) {
    const error = new Error(
      "Vui lòng cung cấp lý do khi khóa hoặc ngừng kích hoạt xe"
    );
    error.code = "STATUS_REASON_REQUIRED";
    throw error;
  }

  try {
    return await adminVehicleRepository.updateVehicleStatus(
      vehicleId,
      status,
      statusReason,
      adminId
    );
  } catch (error) {
    if (error.message === "ADMIN_NOT_FOUND") {
      error.code = "ADMIN_NOT_FOUND";
      error.message = "Admin không tồn tại hoặc không hoạt động";
    } else if (error.message === "VEHICLE_NOT_FOUND") {
      error.code = "VEHICLE_NOT_FOUND";
      error.message = "Không tìm thấy phương tiện";
    }
    throw error;
  }
}

module.exports = { getVehicles, updateVehicleStatus };