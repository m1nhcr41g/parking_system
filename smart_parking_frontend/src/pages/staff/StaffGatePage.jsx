
import { useState } from 'react';
import {
  ScanLine,
  Wrench,
  ArrowDownToLine,
  QrCode,
  Barcode,
  CarFront,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { accessApi } from '../../api/access.api';
import { staffApi } from '../../api/staff.api';

export default function StaffGatePage() {
  const [mode, setMode] = useState('AUTO');
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  // Check-in tự động
  const [autoForm, setAutoForm] = useState({
    parking_lot_id: '',
    method: 'LICENSE_PLATE',
    plate_number: '',
    secure_token: '',
  });

  // Check-in thủ công
  const [manualInMode, setManualInMode] = useState('GUEST');

  const [manualInForm, setManualInForm] = useState({
    parking_lot_id: '',
    guest_plate: '',
    vehicle_id: '',
    vehicle_type: 'MOTORBIKE',
  });

  // Xử lý lỗi API
  const getErrorMessage = (err, fallback) => {
    return (
      err.response?.data?.error?.message ||
      err.response?.data?.message ||
      err.message ||
      fallback
    );
  };

  // ============================
  // CHECK-IN TỰ ĐỘNG
  // ============================
  const handleAutoCheckIn = async (e) => {
    e.preventDefault();

    const parkingLotId = autoForm.parking_lot_id.trim();
    const isPlate = autoForm.method === 'LICENSE_PLATE';

    const plateNumber = autoForm.plate_number.trim().toUpperCase();
    const secureToken = autoForm.secure_token.trim();

    if (!parkingLotId) {
      return toast.error('Vui lòng nhập Parking Lot ID');
    }

    if (isPlate && !plateNumber) {
      return toast.error('Vui lòng nhập biển số xe');
    }

    if (!isPlate && !secureToken) {
      return toast.error('Vui lòng nhập secure_token');
    }

    const payload = {
      parking_lot_id: parkingLotId,
      method: autoForm.method,
      ...(isPlate
        ? { plate_number: plateNumber }
        : { secure_token: secureToken }),
    };

    setSubmitting(true);
    setLastResult(null);

    try {
      const res = await accessApi.autoCheckIn(payload);
      const data = res.data?.data || res.data;

      setLastResult({
        success: true,
        title: 'Check-in tự động thành công',
        data,
      });

      toast.success('Xe đã được ghi nhận vào bãi');

      setAutoForm((prev) => ({
        ...prev,
        plate_number: '',
        secure_token: '',
      }));
    } catch (err) {
      const message = getErrorMessage(
        err,
        'Check-in tự động thất bại'
      );

      setLastResult({
        success: false,
        title: 'Không thể cho xe vào bãi',
        code: err.response?.data?.error?.code,
        message,
      });

      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  // ============================
  // CHECK-IN THỦ CÔNG
  // ============================
  const handleManualCheckIn = async (e) => {
    e.preventDefault();

    const parkingLotId = manualInForm.parking_lot_id.trim();

    if (!parkingLotId) {
      return toast.error('Vui lòng nhập Parking Lot ID');
    }

    let payload;

    if (manualInMode === 'REGISTERED') {
      const vehicleId = manualInForm.vehicle_id.trim();

      if (!vehicleId) {
        return toast.error('Vui lòng nhập Vehicle ID');
      }

      payload = {
        parking_lot_id: parkingLotId,
        vehicle_id: vehicleId,
      };
    } else {
      const guestPlate = manualInForm.guest_plate
        .trim()
        .toUpperCase();

      if (!guestPlate) {
        return toast.error('Vui lòng nhập biển số hoặc mã xe');
      }

      payload = {
        parking_lot_id: parkingLotId,
        guest_plate: guestPlate,
        vehicle_type: manualInForm.vehicle_type,
      };
    }

    setSubmitting(true);
    setLastResult(null);

    try {
      const res = await staffApi.manualCheckIn(payload);
      const data = res.data?.data || res.data;

      setLastResult({
        success: true,
        title: 'Check-in thủ công thành công',
        data,
      });

      toast.success('Đã ghi nhận xe vào bãi');

      setManualInForm((prev) => ({
        ...prev,
        guest_plate: '',
        vehicle_id: '',
      }));
    } catch (err) {
      const message = getErrorMessage(
        err,
        'Check-in thủ công thất bại'
      );

      setLastResult({
        success: false,
        title: 'Không thể cho xe vào bãi',
        code: err.response?.data?.error?.code,
        message,
      });

      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  // ============================
  // GIAO DIỆN
  // ============================
  return (
    <div className="space-y-5">

      {/* Chọn chế độ check-in */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2">

          <button
            type="button"
            onClick={() => {
              setMode('AUTO');
              setLastResult(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold ${
              mode === 'AUTO'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ScanLine className="w-4 h-4" />
            Check-in tự động
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('MANUAL');
              setLastResult(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold ${
              mode === 'MANUAL'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Wrench className="w-4 h-4" />
            Check-in thủ công
          </button>

          <div className="ml-auto flex items-center gap-2 text-sm font-semibold text-emerald-700">
            <ArrowDownToLine className="w-4 h-4" />
            LÀN XE VÀO
          </div>

        </div>
      </div>

      {/* Nội dung chính */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* Form */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">

          {mode === 'AUTO' ? (

            /* ============================
               FORM CHECK-IN TỰ ĐỘNG
            ============================ */
            <form
              onSubmit={handleAutoCheckIn}
              className="space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Check-in tự động
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  API: /api/v1/access/check-in
                </p>
              </div>

              {/* Parking Lot ID */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Parking Lot ID *
                </label>

                <input
                  type="text"
                  required
                  placeholder="UUID bãi đỗ xe"
                  value={autoForm.parking_lot_id}
                  onChange={(e) =>
                    setAutoForm({
                      ...autoForm,
                      parking_lot_id: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>

              {/* Phương thức nhận diện */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Phương thức nhận diện
                </label>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      value: 'LICENSE_PLATE',
                      label: 'Biển số',
                      icon: CarFront,
                    },
                    {
                      value: 'QR_CODE',
                      label: 'QR Code',
                      icon: QrCode,
                    },
                    {
                      value: 'BARCODE',
                      label: 'Barcode',
                      icon: Barcode,
                    },
                  ].map((item) => {
                    const Icon = item.icon;

                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() =>
                          setAutoForm({
                            ...autoForm,
                            method: item.value,
                          })
                        }
                        className={`flex items-center justify-center gap-2 py-2.5 px-2 rounded-lg border text-xs font-semibold ${
                          autoForm.method === item.value
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Biển số hoặc secure_token */}
              {autoForm.method === 'LICENSE_PLATE' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Biển số xe *
                  </label>

                  <input
                    type="text"
                    required
                    placeholder="VD: 29A-123.45"
                    value={autoForm.plate_number}
                    onChange={(e) =>
                      setAutoForm({
                        ...autoForm,
                        plate_number: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base font-bold uppercase tracking-wider"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Secure Token *
                  </label>

                  <input
                    type="text"
                    required
                    placeholder="Nhập hoặc quét mã QR / Barcode"
                    value={autoForm.secure_token}
                    onChange={(e) =>
                      setAutoForm({
                        ...autoForm,
                        secure_token: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {submitting
                  ? 'Đang xử lý...'
                  : 'Xác nhận Check-in tự động'}
              </button>
            </form>

          ) : (

            /* ============================
               FORM CHECK-IN THỦ CÔNG
            ============================ */
            <form
              onSubmit={handleManualCheckIn}
              className="space-y-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Check-in thủ công tại trạm
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  Nhân viên ghi nhận xe vào bãi khi không thể xử lý tự động.
                </p>
              </div>

              {/* Loại đối tượng */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Loại phương tiện
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setManualInMode('GUEST')}
                    className={`py-2.5 rounded-lg border text-sm font-semibold ${
                      manualInMode === 'GUEST'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Khách vãng lai
                  </button>

                  <button
                    type="button"
                    onClick={() => setManualInMode('REGISTERED')}
                    className={`py-2.5 rounded-lg border text-sm font-semibold ${
                      manualInMode === 'REGISTERED'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Xe đã đăng ký
                  </button>
                </div>
              </div>

              {/* Parking Lot ID */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Parking Lot ID *
                </label>

                <input
                  type="text"
                  required
                  placeholder="UUID bãi đỗ xe"
                  value={manualInForm.parking_lot_id}
                  onChange={(e) =>
                    setManualInForm({
                      ...manualInForm,
                      parking_lot_id: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>

              {manualInMode === 'GUEST' ? (
                <>
                  {/* Loại xe khách vãng lai */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Loại phương tiện *
                    </label>

                    <select
                      value={manualInForm.vehicle_type}
                      onChange={(e) =>
                        setManualInForm({
                          ...manualInForm,
                          vehicle_type: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="MOTORBIKE">Xe máy</option>
                      <option value="CAR">Ô tô</option>
                      <option value="BICYCLE">Xe đạp</option>
                    </select>
                  </div>

                  {/* Biển số / mã xe */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Biển số hoặc mã xe *
                    </label>

                    <input
                      type="text"
                      required
                      placeholder={
                        manualInForm.vehicle_type === 'BICYCLE'
                          ? 'Nhập mã nhận diện xe đạp'
                          : 'VD: 30E-999.99'
                      }
                      value={manualInForm.guest_plate}
                      onChange={(e) =>
                        setManualInForm({
                          ...manualInForm,
                          guest_plate: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold uppercase"
                    />
                  </div>
                </>
              ) : (
                /* Xe đã đăng ký */
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vehicle ID *
                  </label>

                  <input
                    type="text"
                    required
                    placeholder="UUID phương tiện đã xác minh"
                    value={manualInForm.vehicle_id}
                    onChange={(e) =>
                      setManualInForm({
                        ...manualInForm,
                        vehicle_id: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {submitting
                  ? 'Đang tạo phiên gửi...'
                  : 'Xác nhận cho xe vào bãi'}
              </button>
            </form>
          )}
        </div>

        {/* Kết quả xử lý */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
            Kết quả check-in
          </h3>

          {!lastResult ? (
            <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-xs text-slate-500">
              Chưa có giao dịch nào.
              <br />
              Nhập thông tin bên trái để thực hiện check-in.
            </div>
          ) : lastResult.success ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{lastResult.title}</span>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 space-y-2 text-xs">
                {Object.entries(lastResult.data || {}).map(([key, value]) => {
                  if (value === null || value === undefined) {
                    return null;
                  }

                  return (
                    <div
                      key={key}
                      className="flex justify-between gap-3 border-b border-slate-200 pb-2 last:border-none"
                    >
                      <span className="text-slate-500 font-mono">
                        {key}
                      </span>

                      <strong className="text-slate-900 text-right break-all">
                        {typeof value === 'object'
                          ? JSON.stringify(value)
                          : String(value)}
                      </strong>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />

              <div>
                <div className="font-bold">
                  {lastResult.title}
                </div>

                {lastResult.code && (
                  <div className="font-mono text-xs mt-1">
                    Mã lỗi: {lastResult.code}
                  </div>
                )}

                <div className="text-xs mt-1">
                  {lastResult.message}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
