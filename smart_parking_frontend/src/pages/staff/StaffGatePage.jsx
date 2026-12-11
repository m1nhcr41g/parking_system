// src/pages/staff/StaffGatePage.jsx
import { useState } from 'react';
import {
  ScanLine,
  Wrench,
  ArrowDownToLine,
  ArrowUpFromLine,
  QrCode,
  Barcode,
  CarFront,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { accessApi } from '../../api/access.api';
import { staffApi } from '../../api/staff.api';

function formatCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0 ₫';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(num);
}

export default function StaffGatePage() {
  const [mode, setMode] = useState('AUTO'); // 'AUTO' | 'MANUAL'
  const [direction, setDirection] = useState('IN'); // 'IN' | 'OUT'
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  // State chế độ tự động
  const [autoForm, setAutoForm] = useState({
    parking_lot_id: '',
    access_method: 'LICENSE_PLATE', // 'LICENSE_PLATE' | 'QR_CODE' | 'BARCODE'
    plate_number: '',
    token: '',
    gate_id: 'GATE-01',
  });

  // State chế độ thủ công
  const [manualInForm, setManualInForm] = useState({
    parking_lot_id: '',
    plate_number: '',
    vehicle_type: 'MOTORBIKE', // 'MOTORBIKE' | 'CAR' | 'BICYCLE'
    slot_id: '',
  });

  const [manualOutForm, setManualOutForm] = useState({
    sessionId: '',
    plateNumber: '',
    paymentMethod: 'CASH', // 'CASH' | 'WALLET'
  });

  const handleAutoSubmit = async (e) => {
    e.preventDefault();
    if (!autoForm.parking_lot_id.trim()) {
      return toast.error('Vui lòng nhập Parking Lot ID');
    }

    const isPlate = autoForm.access_method === 'LICENSE_PLATE';
    if (isPlate && !autoForm.plate_number.trim()) {
      return toast.error('Vui lòng nhập biển số xe');
    }
    if (!isPlate && !autoForm.token.trim()) {
      return toast.error('Vui lòng quét hoặc nhập mã QR / Barcode');
    }

    const payload = {
      parking_lot_id: autoForm.parking_lot_id.trim(),
      access_method: autoForm.access_method,
      gate_id: autoForm.gate_id.trim() || undefined,
      ...(isPlate
        ? { plate_number: autoForm.plate_number.trim().toUpperCase() }
        : { token: autoForm.token.trim() }),
    };

    setSubmitting(true);
    setLastResult(null);
    try {
      const res =
        direction === 'IN'
          ? await accessApi.autoCheckIn(payload)
          : await accessApi.autoCheckOut(payload);

      const data = res.data?.data || res.data;
      setLastResult({
        success: true,
        title:
          direction === 'IN'
            ? 'Mở barrier XE VÀO (Tự động)'
            : 'Mở barrier XE RA (Tự động)',
        data,
      });
      toast.success(
        direction === 'IN'
          ? 'Check-in tự động thành công!'
          : 'Check-out tự động thành công!'
      );
      setAutoForm((prev) => ({ ...prev, plate_number: '', token: '' }));
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Xử lý cổng tự động thất bại';
      setLastResult({ success: false, title: 'Từ chối qua cổng', message: msg });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setLastResult(null);

    try {
      if (direction === 'IN') {
        if (!manualInForm.parking_lot_id.trim() || !manualInForm.plate_number.trim()) {
          setSubmitting(false);
          return toast.error('Vui lòng nhập Parking Lot ID và Biển số xe');
        }

        const res = await staffApi.manualCheckIn({
          parking_lot_id: manualInForm.parking_lot_id.trim(),
          plate_number: manualInForm.plate_number.trim().toUpperCase(),
          vehicle_type: manualInForm.vehicle_type,
          slot_id: manualInForm.slot_id.trim() || undefined,
        });
        const data = res.data?.data || res.data;
        setLastResult({
          success: true,
          title: 'Check-in thủ công thành công',
          data,
        });
        toast.success('Đã cho xe vào bãi thủ công!');
        setManualInForm((prev) => ({ ...prev, plate_number: '', slot_id: '' }));
      } else {
        if (!manualOutForm.sessionId.trim() && !manualOutForm.plateNumber.trim()) {
          setSubmitting(false);
          return toast.error('Vui lòng nhập Session ID hoặc Biển số xe cần xuất bãi');
        }

        const res = await staffApi.manualCheckOut({
          sessionId: manualOutForm.sessionId.trim() || undefined,
          plateNumber: manualOutForm.plateNumber.trim().toUpperCase() || undefined,
          paymentMethod: manualOutForm.paymentMethod,
        });
        const data = res.data?.data || res.data;
        setLastResult({
          success: true,
          title: 'Check-out thủ công thành công',
          data,
        });
        toast.success('Đã hoàn tất cho xe ra bãi thủ công!');
        setManualOutForm((prev) => ({ ...prev, sessionId: '', plateNumber: '' }));
      }
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Thao tác thủ công thất bại';
      setLastResult({ success: false, title: 'Thao tác thất bại', message: msg });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Thanh chọn Chế độ & Chiều làn xe */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('AUTO');
              setLastResult(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
              mode === 'AUTO'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ScanLine className="w-4 h-4" />
            <span>Kiểm soát tự động (Access)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('MANUAL');
              setLastResult(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
              mode === 'MANUAL'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Wrench className="w-4 h-4" />
            <span>Xử lý thủ công (Staff)</span>
          </button>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setDirection('IN');
              setLastResult(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
              direction === 'IN'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            <span>LÀN XE VÀO (CHECK-IN)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDirection('OUT');
              setLastResult(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
              direction === 'OUT'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowUpFromLine className="w-3.5 h-3.5" />
            <span>LÀN XE RA (CHECK-OUT)</span>
          </button>
        </div>
      </div>

      {/* Lưới 2 cột: Form thao tác & Kết quả phản hồi trạm */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          {mode === 'AUTO' ? (
            <form onSubmit={handleAutoSubmit} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {direction === 'IN'
                    ? 'Mô phỏng / Xử lý Xe vào tự động'
                    : 'Mô phỏng / Xử lý Xe ra tự động'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Gọi API <code className="font-mono">/api/v1/access/{direction === 'IN' ? 'check-in' : 'check-out'}</code>
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                      setAutoForm({ ...autoForm, parking_lot_id: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mã cổng (Gate ID)
                  </label>
                  <input
                    type="text"
                    placeholder="VD: GATE-01"
                    value={autoForm.gate_id}
                    onChange={(e) =>
                      setAutoForm({ ...autoForm, gate_id: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phương thức nhận diện
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'LICENSE_PLATE', label: 'Biển số', icon: CarFront },
                    { value: 'QR_CODE', label: 'QR Code', icon: QrCode },
                    { value: 'BARCODE', label: 'Barcode', icon: Barcode },
                  ].map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() =>
                          setAutoForm({ ...autoForm, access_method: m.value })
                        }
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          autoForm.access_method === m.value
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {autoForm.access_method === 'LICENSE_PLATE' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Biển số xe nhận diện *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: 29A-123.45"
                    value={autoForm.plate_number}
                    onChange={(e) =>
                      setAutoForm({ ...autoForm, plate_number: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-base font-bold uppercase tracking-wider"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Chuỗi Token từ QR / Barcode *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Dán hoặc quét mã token SmartPass..."
                    value={autoForm.token}
                    onChange={(e) =>
                      setAutoForm({ ...autoForm, token: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className={`w-full py-2.5 rounded-lg text-white text-sm font-semibold disabled:opacity-50 cursor-pointer ${
                  direction === 'IN'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {submitting
                  ? 'Đang xử lý...'
                  : direction === 'IN'
                  ? 'Xác nhận Xe vào (Tự động)'
                  : 'Xác nhận Xe ra (Tự động)'}
              </button>
            </form>
          ) : direction === 'IN' ? (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Check-in thủ công tại trạm
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dùng cho khách vãng lai hoặc khi camera/đầu đọc thẻ gặp sự cố
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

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
                    <option value="MOTORBIKE">Xe máy (MOTORBIKE)</option>
                    <option value="CAR">Ô tô (CAR)</option>
                    <option value="BICYCLE">Xe đạp (BICYCLE)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Biển số xe *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: 30E-999.99"
                    value={manualInForm.plate_number}
                    onChange={(e) =>
                      setManualInForm({
                        ...manualInForm,
                        plate_number: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Slot ID chỉ định (tùy chọn)
                  </label>
                  <input
                    type="text"
                    placeholder="Để trống để hệ thống tự xếp ô"
                    value={manualInForm.slot_id}
                    onChange={(e) =>
                      setManualInForm({ ...manualInForm, slot_id: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang tạo phiên gửi...' : 'Cho xe vào bãi thủ công'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Check-out thủ công tại trạm
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nhập Session ID hoặc Biển số xe đang gửi để tính phí và mở cổng ra
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Biển số xe
                  </label>
                  <input
                    type="text"
                    placeholder="VD: 30E-999.99"
                    value={manualOutForm.plateNumber}
                    onChange={(e) =>
                      setManualOutForm({
                        ...manualOutForm,
                        plateNumber: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-bold uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hoặc Session ID
                  </label>
                  <input
                    type="text"
                    placeholder="UUID phiên gửi xe"
                    value={manualOutForm.sessionId}
                    onChange={(e) =>
                      setManualOutForm({
                        ...manualOutForm,
                        sessionId: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phương thức thu phí
                </label>
                <select
                  value={manualOutForm.paymentMethod}
                  onChange={(e) =>
                    setManualOutForm({
                      ...manualOutForm,
                      paymentMethod: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="CASH">Tiền mặt tại cổng (CASH)</option>
                  <option value="WALLET">Ví điện tử / Chuyển khoản (WALLET)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang xuất bãi...' : 'Xác nhận Check-out thủ công'}
              </button>
            </form>
          )}
        </div>

        {/* Cột phải: Bảng hiển thị trạng thái phản hồi Barrier / Hóa đơn */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
              Trạng thái cổng & Kết quả xử lý
            </h3>

            {!lastResult ? (
              <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-xs text-slate-500">
                Chưa có giao dịch nào trong phiên làm việc này. Điền thông tin bên trái để kiểm tra luồng ra/vào.
              </div>
            ) : lastResult.success ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>{lastResult.title}</span>
                </div>

                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 space-y-2 text-xs">
                  {Object.entries(lastResult.data || {}).map(([k, v]) => {
                    if (v === null || v === undefined || typeof v === 'object') return null;
                    const isFee = k.toLowerCase().includes('fee') || k.toLowerCase().includes('amount');
                    return (
                      <div key={k} className="flex justify-between gap-3 border-b border-slate-200/60 pb-1.5 last:border-none">
                        <span className="text-slate-500 font-mono">{k}</span>
                        <strong className="text-slate-900 text-right">
                          {isFee ? formatCurrency(v) : String(v)}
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
                  <div className="font-bold">{lastResult.title}</div>
                  <div className="text-xs mt-1">{lastResult.message}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}