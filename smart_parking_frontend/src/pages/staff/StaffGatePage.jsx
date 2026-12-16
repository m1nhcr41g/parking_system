import { useEffect, useMemo, useState } from 'react';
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
  RefreshCw,
  LayoutGrid,
  CreditCard,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { accessApi } from '../../api/access.api';
import { staffApi } from '../../api/staff.api';
import { adminApi } from '../../api/admin.api';

const SLOT_STATUS_STYLE = {
  AVAILABLE: {
    label: 'Trống',
    card: 'bg-emerald-50/80 border-emerald-200 text-emerald-900 hover:border-emerald-500 cursor-pointer',
    dot: 'bg-emerald-500',
  },
  OCCUPIED: {
    label: 'Có xe',
    card: 'bg-rose-50/80 border-rose-200 text-rose-800 opacity-75 cursor-not-allowed',
    dot: 'bg-rose-500',
  },
  RESERVED: {
    label: 'Đã đặt',
    card: 'bg-amber-50/80 border-amber-200 text-amber-800 opacity-75 cursor-not-allowed',
    dot: 'bg-amber-500',
  },
  MAINTENANCE: {
    label: 'Bảo trì',
    card: 'bg-slate-100 border-slate-300 text-slate-500 opacity-75 cursor-not-allowed',
    dot: 'bg-slate-500',
  },
  DISABLED: {
    label: 'Ngừng hoạt động',
    card: 'bg-slate-200 border-slate-300 text-slate-500 opacity-75 cursor-not-allowed',
    dot: 'bg-slate-400',
  },
};

const getSlotPositions = (slots, columns) => {
  const occupied = new Set();
  const positions = new Map();
  let nextIndex = 0;
  slots.forEach((slot) => {
    let x = Number.isInteger(Number(slot.layout_x)) ? Number(slot.layout_x) : -1;
    let y = Number.isInteger(Number(slot.layout_y)) ? Number(slot.layout_y) : -1;
    let key = `${x}:${y}`;
    if (x < 0 || x >= columns || y < 0 || occupied.has(key)) {
      do {
        x = nextIndex % columns;
        y = Math.floor(nextIndex / columns);
        nextIndex += 1;
        key = `${x}:${y}`;
      } while (occupied.has(key));
    }
    occupied.add(key);
    positions.set(String(slot.id), { x, y });
  });
  return positions;
};

export default function StaffGatePage() {
  const [mode, setMode] = useState('AUTO'); // 'AUTO' | 'MANUAL'
  const [direction, setDirection] = useState('IN'); // 'IN' | 'OUT'
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState(null);

  // Dữ liệu bãi đỗ, khu vực, ô đỗ và phiên đang hoạt động
  const [lots, setLots] = useState([]);
  const [areas, setAreas] = useState([]);
  const [slots, setSlots] = useState([]);
  const [activeSessions, setActiveSessions] = useState([]);
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('ALL');
  const [loadingLotData, setLoadingLotData] = useState(false);

  // Form Tự động (Check-in & Check-out)
  const [autoForm, setAutoForm] = useState({
    parking_lot_id: '',
    method: 'LICENSE_PLATE', // 'LICENSE_PLATE' | 'QR_CODE' | 'BARCODE'
    plate_number: '',
    secure_token: '',
    payment_method: 'WALLET', // 'WALLET' | 'CASH'
  });

  // Form Thủ công - Check-in
  const [manualInMode, setManualInMode] = useState('GUEST'); // 'GUEST' | 'REGISTERED'
  const [manualInForm, setManualInForm] = useState({
    parking_lot_id: '',
    guest_plate: '',
    vehicle_id: '',
    vehicle_type: 'MOTORBIKE', // 'MOTORBIKE' | 'CAR' | 'BICYCLE'
    slot_id: '',
  });

  // Form Thủ công - Check-out
  const [manualOutForm, setManualOutForm] = useState({
    session_id: '',
    payment_method: 'CASH',
  });

  const activeLotId =
    mode === 'AUTO' ? autoForm.parking_lot_id : manualInForm.parking_lot_id;

  const loadLots = async () => {
    setLoadingLotData(true);
    try {
      const res = await adminApi.getParkingLots();
      const list = res.data?.data || [];
      setLots(list);
      if (list.length > 0) {
        const firstActive =
          list.find((l) => String(l.status || '').toUpperCase() === 'ACTIVE') ||
          list[0];
        setAutoForm((prev) => ({
          ...prev,
          parking_lot_id: prev.parking_lot_id || firstActive.id,
        }));
        setManualInForm((prev) => ({
          ...prev,
          parking_lot_id: prev.parking_lot_id || firstActive.id,
        }));
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Không thể tải danh sách bãi đỗ'
      );
    } finally {
      setLoadingLotData(false);
    }
  };

  const loadLotAreasAndSlots = async (lotId) => {
    if (!lotId) {
      setAreas([]);
      setSlots([]);
      return;
    }
    setLoadingLotData(true);
    try {
      const [areasRes, slotsRes, sessionsRes] = await Promise.all([
        adminApi.getParkingAreas(lotId),
        adminApi.getParkingSlots(lotId),
        staffApi.getActiveSessions(lotId),
      ]);
      setAreas(areasRes.data?.data || []);
      setSlots(slotsRes.data?.data || []);
      const sList = sessionsRes.data?.data || sessionsRes.data || [];
      setActiveSessions(Array.isArray(sList) ? sList : []);
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Không thể tải dữ liệu bãi đỗ'
      );
    } finally {
      setLoadingLotData(false);
    }
  };

  useEffect(() => {
    loadLots();
  }, []);

  useEffect(() => {
    if (activeLotId) {
      setSelectedAreaFilter('ALL');
      loadLotAreasAndSlots(activeLotId);
    }
  }, [activeLotId]);

  const areaTypeMap = useMemo(() => {
    const map = new Map();
    areas.forEach((a) => {
      map.set(String(a.id), String(a.vehicle_type || '').toUpperCase());
    });
    return map;
  }, [areas]);

  const displayedSlots = useMemo(() => {
    return slots.filter((s) => {
      if (
        selectedAreaFilter !== 'ALL' &&
        String(s.parking_area_id) !== String(selectedAreaFilter)
      ) {
        return false;
      }
      if (mode === 'MANUAL' && direction === 'IN' && manualInMode === 'GUEST') {
        const slotVehicleType =
          s.vehicle_type || areaTypeMap.get(String(s.parking_area_id));
        if (
          slotVehicleType &&
          String(slotVehicleType).toUpperCase() !==
            String(manualInForm.vehicle_type).toUpperCase()
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    slots,
    selectedAreaFilter,
    mode,
    direction,
    manualInMode,
    manualInForm.vehicle_type,
    areaTypeMap,
  ]);

  const displayedSlotGroups = useMemo(() => {
    const groups = new Map();
    displayedSlots.forEach((slot) => {
      const areaId = String(slot.parking_area_id);
      if (!groups.has(areaId)) groups.set(areaId, []);
      groups.get(areaId).push(slot);
    });
    return Array.from(groups.entries()).map(([areaId, areaSlots]) => {
      const area = areas.find((item) => String(item.id) === areaId);
      const columns = Math.min(
        24,
        Math.max(4, Number(area?.layout_columns || areaSlots[0]?.layout_columns) || 12)
      );
      const positions = getSlotPositions(areaSlots, columns);
      const rows = Math.max(
        Number(area?.layout_rows || areaSlots[0]?.layout_rows) || 8,
        ...Array.from(positions.values(), (position) => position.y + 1),
        4
      );
      const slotsByPosition = new Map(
        areaSlots.map((slot) => {
          const position = positions.get(String(slot.id));
          return [`${position.x}:${position.y}`, slot];
        })
      );
      return {
        areaId,
        areaName: area?.name || areaSlots[0]?.area_name,
        areaSlots,
        columns,
        rows,
        slotsByPosition,
      };
    });
  }, [areas, displayedSlots]);

  const selectedManualSlotObj = useMemo(
    () =>
      slots.find((s) => String(s.id) === String(manualInForm.slot_id)) || null,
    [slots, manualInForm.slot_id]
  );

  const handleLotChange = (newLotId) => {
    setAutoForm((prev) => ({ ...prev, parking_lot_id: newLotId }));
    setManualInForm((prev) => ({
      ...prev,
      parking_lot_id: newLotId,
      slot_id: '',
    }));
  };

  const handleManualSlotClick = (slot) => {
    if (mode !== 'MANUAL' || direction !== 'IN') return;

    const st = String(slot.status || 'AVAILABLE').toUpperCase();
    if (st !== 'AVAILABLE') {
      toast.error(
        `Ô ${slot.code} đang ở trạng thái ${
          SLOT_STATUS_STYLE[st]?.label || st
        }, không thể chọn`
      );
      return;
    }

    setManualInForm((prev) => ({
      ...prev,
      slot_id: String(prev.slot_id) === String(slot.id) ? '' : slot.id,
    }));
  };

  // --- CHECK-IN TỰ ĐỘNG ---
  const handleAutoCheckInSubmit = async (e) => {
    e.preventDefault();

    const lotId = autoForm.parking_lot_id.trim();
    const isPlate = autoForm.method === 'LICENSE_PLATE';
    const plate = autoForm.plate_number.trim().toUpperCase();
    const token = autoForm.secure_token.trim();

    if (!lotId) return toast.error('Vui lòng chọn bãi đỗ xe');
    if (isPlate && !plate) return toast.error('Vui lòng nhập biển số xe');
    if (!isPlate && !token) {
      return toast.error('Vui lòng nhập hoặc quét mã secure_token (QR / Barcode)');
    }

    const payload = {
      parking_lot_id: lotId,
      method: autoForm.method,
      ...(isPlate ? { plate_number: plate } : { secure_token: token }),
    };

    setSubmitting(true);
    setLastResult(null);
    try {
      const res = await accessApi.autoCheckIn(payload);
      const data = res.data?.data || res.data;
      setLastResult({
        success: true,
        title: 'Mở barrier XE VÀO (Tự động xếp chỗ)',
        data,
      });
      toast.success('Check-in tự động thành công!');
      setAutoForm((prev) => ({ ...prev, plate_number: '', secure_token: '' }));
      loadLotAreasAndSlots(lotId);
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Check-in tự động thất bại';
      const code = err.response?.data?.error?.code;
      setLastResult({
        success: false,
        title: 'Từ chối qua cổng',
        code,
        message: msg,
      });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // --- CHECK-OUT TỰ ĐỘNG ---
  const handleAutoCheckOutSubmit = async (e) => {
    e.preventDefault();

    const isPlate = autoForm.method === 'LICENSE_PLATE';
    const plate = autoForm.plate_number.trim().toUpperCase();
    const token = autoForm.secure_token.trim();

    if (isPlate && !plate) return toast.error('Vui lòng nhập biển số xe ra');
    if (!isPlate && !token) {
      return toast.error('Vui lòng nhập hoặc quét mã secure_token (QR / Barcode)');
    }

    const payload = {
      method: autoForm.method,
      payment_method: autoForm.payment_method,
      ...(isPlate ? { plate_number: plate } : { secure_token: token }),
    };

    setSubmitting(true);
    setLastResult(null);
    try {
      const res = await accessApi.autoCheckOut(payload);
      const data = res.data?.data || res.data;
      setLastResult({
        success: true,
        title: 'Mở barrier XE RA (Check-out tự động)',
        data,
      });
      toast.success('Check-out tự động thành công!');
      setAutoForm((prev) => ({ ...prev, plate_number: '', secure_token: '' }));
      if (activeLotId) loadLotAreasAndSlots(activeLotId);
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Check-out tự động thất bại';
      const code = err.response?.data?.error?.code;
      setLastResult({
        success: false,
        title: 'Check-out tự động thất bại',
        code,
        message: msg,
      });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // --- CHECK-IN THỦ CÔNG ---
  const handleManualCheckInSubmit = async (e) => {
    e.preventDefault();

    const lotId = manualInForm.parking_lot_id.trim();
    if (!lotId) return toast.error('Vui lòng chọn bãi đỗ xe');

    let payload;
    if (manualInMode === 'REGISTERED') {
      const vehId = manualInForm.vehicle_id.trim();
      if (!vehId) return toast.error('Vui lòng nhập Vehicle ID của phương tiện');
      payload = {
        parking_lot_id: lotId,
        vehicle_id: vehId,
        slot_id: manualInForm.slot_id.trim() || undefined,
      };
    } else {
      const isBicycle = manualInForm.vehicle_type === 'BICYCLE';
      const rawPlate = manualInForm.guest_plate.trim().toUpperCase();
      if (!isBicycle && !rawPlate) {
        return toast.error('Vui lòng nhập biển số khách vãng lai');
      }

      const resolvedPlate =
        rawPlate || `BIKE-${String(Date.now()).slice(-6)}`;

      payload = {
        parking_lot_id: lotId,
        guest_plate: resolvedPlate,
        vehicle_type: manualInForm.vehicle_type,
        slot_id: manualInForm.slot_id.trim() || undefined,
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
      toast.success('Đã cho xe vào bãi thủ công!');
      setManualInForm((prev) => ({
        ...prev,
        guest_plate: '',
        vehicle_id: '',
        slot_id: '',
      }));
      loadLotAreasAndSlots(lotId);
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Check-in thủ công thất bại';
      const code = err.response?.data?.error?.code;
      setLastResult({
        success: false,
        title: 'Check-in thất bại',
        code,
        message: msg,
      });
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // --- CHECK-OUT THỦ CÔNG ---
  const handleManualCheckOutSubmit = async (e) => {
    e.preventDefault();

    const sessId = manualOutForm.session_id.trim();
    if (!sessId) return toast.error('Vui lòng chọn phiên gửi xe cần Check-out');

    setSubmitting(true);
    setLastResult(null);
    try {
      const res = await staffApi.manualCheckOut({
        session_id: sessId,
        payment_method: manualOutForm.payment_method,
      });
      const data = res.data?.data || res.data;
      setLastResult({
        success: true,
        title: 'Check-out thủ công thành công',
        data,
      });
      toast.success('Đã cho xe rời bãi & giải phóng ô đỗ!');
      setManualOutForm((prev) => ({ ...prev, session_id: '' }));
      if (activeLotId) loadLotAreasAndSlots(activeLotId);
    } catch (err) {
      const msg =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Check-out thủ công thất bại';
      const code = err.response?.data?.error?.code;
      setLastResult({
        success: false,
        title: 'Check-out thủ công thất bại',
        code,
        message: msg,
      });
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
            <span>Tự động (Quét cổng)</span>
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
            <span>Thủ công (Staff)</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg">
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
              <span>XE VÀO (CHECK-IN)</span>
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
              <span>XE RA (CHECK-OUT)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => activeLotId && loadLotAreasAndSlots(activeLotId)}
            title="Cập nhật lại sơ đồ ô đỗ"
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loadingLotData ? 'animate-spin' : ''}`}
            />
            <span>Sơ đồ</span>
          </button>
        </div>
      </div>

      {/* Lưới 2 cột: Form thao tác & Kết quả phản hồi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          {direction === 'OUT' && mode === 'AUTO' ? (
            <form onSubmit={handleAutoCheckOutSubmit} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Check-out xe ra tự động
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tự động tính phí (0 ₫ nếu còn hạn đặt chỗ / vé tháng), giải phóng ô đỗ và lưu lịch sử ra bãi
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phương thức nhận diện (method)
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
                          setAutoForm({ ...autoForm, method: m.value })
                        }
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          autoForm.method === m.value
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

              {autoForm.method === 'LICENSE_PLATE' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Biển số xe ra (plate_number) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: 18A-11775"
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
                    Mã định danh thẻ (secure_token) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Dán hoặc quét secure_token từ QR / Barcode..."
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nguồn thanh toán (nếu phát sinh phí)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'WALLET', label: 'Ví điện tử (AutoPay)' },
                    { value: 'CASH', label: 'Tiền mặt tại cổng' },
                  ].map((pm) => (
                    <button
                      key={pm.value}
                      type="button"
                      onClick={() =>
                        setAutoForm({ ...autoForm, payment_method: pm.value })
                      }
                      className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                        autoForm.payment_method === pm.value
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>{pm.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận Xe ra (Tự động)'}
              </button>
            </form>
          ) : direction === 'OUT' && mode === 'MANUAL' ? (
            <form onSubmit={handleManualCheckOutSubmit} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Check-out xe ra thủ công (Staff)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chọn xe đang đỗ trong bãi để kết thúc phiên và thu phí tiền mặt (nếu có)
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Chọn xe đang đỗ trong bãi *
                </label>
                <select
                  required
                  value={manualOutForm.session_id}
                  onChange={(e) =>
                    setManualOutForm({
                      ...manualOutForm,
                      session_id: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm bg-white"
                >
                  <option value="">
                    -- Chọn phiên gửi xe đang hoạt động ({activeSessions.length}) --
                  </option>
                  {activeSessions.map((s) => (
                    <option key={s.session_id} value={s.session_id}>
                      {s.plate_number || 'KHÔNG BIỂN'} • Ô {s.slot_code || '—'} ({s.area_name || 'Khu vực'})
                    </option>
                  ))}
                </select>
              </div>

              {manualOutForm.session_id &&
                (() => {
                  const picked = activeSessions.find(
                    (item) =>
                      String(item.session_id) === String(manualOutForm.session_id)
                  );
                  if (!picked) return null;

                  const isReserved = Boolean(
                    picked.booking_id || picked.subscription_id
                  );
                  const rawEnd =
                    picked.booking_end_time || picked.subscription_end_date;
                  const isFreeInPeriod =
                    isReserved &&
                    (!rawEnd ||
                      new Date() <=
                        new Date(
                          new Date(String(rawEnd).replace('Z', '')).getTime() +
                            15 * 60 * 1000
                        ));

                  return isFreeInPeriod ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 space-y-1">
                      <div className="font-bold">
                        {picked.booking_id
                          ? 'Khách đặt chỗ trước trong hạn — Miễn phí (0 ₫)'
                          : 'Khách vé tháng còn hiệu lực — Miễn phí (0 ₫)'}
                      </div>
                      <div>
                        Vị trí: <strong>{picked.slot_code || '—'}</strong> • Đã gửi:{' '}
                        <strong>{picked.duration_minutes ?? 0} phút</strong>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                        {isReserved
                          ? 'Xe quá hạn đặt chỗ / vé tháng — Hệ thống sẽ tính phụ phí quá giờ'
                          : 'Khách vãng lai — Hệ thống sẽ tính phí theo bảng giá giờ'}
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Phương thức thanh toán tại cổng
                        </label>
                        <input
                          type="text"
                          disabled
                          value="Tiền mặt tại cổng (CASH)"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                        />
                      </div>
                    </div>
                  );
                })()}

              <button
                type="submit"
                disabled={submitting || !manualOutForm.session_id}
                className="w-full py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang xử lý...' : 'Hoàn tất Check-out thủ công'}
              </button>
            </form>
          ) : mode === 'AUTO' ? (
            <form onSubmit={handleAutoCheckInSubmit} className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Check-in xe vào tự động
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hệ thống tự xếp chỗ trống phù hợp sau khi xác thực biển số
                  hoặc mã QR / Barcode
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bãi đỗ xe *
                </label>
                {lots.length > 0 ? (
                  <select
                    required
                    value={autoForm.parking_lot_id}
                    onChange={(e) => handleLotChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {lots.map((lot) => (
                      <option key={lot.id} value={lot.id}>
                        {lot.name} ({lot.status || 'ACTIVE'})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="UUID bãi đỗ xe"
                    value={autoForm.parking_lot_id}
                    onChange={(e) => handleLotChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Phương thức nhận diện (method)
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
                          setAutoForm({ ...autoForm, method: m.value })
                        }
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                          autoForm.method === m.value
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

              {autoForm.method === 'LICENSE_PLATE' ? (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Biển số xe (plate_number) *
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
                    Mã định danh thẻ (secure_token) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Dán hoặc quét secure_token từ QR / Barcode..."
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

              <div className="bg-blue-50/70 border border-blue-200 rounded-lg px-3 py-2 text-xs text-blue-900">
                Chế độ tự động: hệ thống sẽ <b>tự nhận diện đặt chỗ / vé tháng</b> và mở barrier.
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang xử lý...' : 'Xác nhận Xe vào (Tự động)'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleManualCheckInSubmit} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Check-in xe vào thủ công (Staff)
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Staff có thể bấm chọn ô trống trên sơ đồ bên dưới hoặc để
                    hệ thống tự xếp
                  </p>
                </div>

                <div className="flex gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setManualInMode('GUEST')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      manualInMode === 'GUEST'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Khách vãng lai
                  </button>
                  <button
                    type="button"
                    onClick={() => setManualInMode('REGISTERED')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      manualInMode === 'REGISTERED'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Xe đã đăng ký
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bãi đỗ xe *
                  </label>
                  {lots.length > 0 ? (
                    <select
                      required
                      value={manualInForm.parking_lot_id}
                      onChange={(e) => handleLotChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      {lots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          {lot.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      placeholder="UUID bãi đỗ xe"
                      value={manualInForm.parking_lot_id}
                      onChange={(e) => handleLotChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                    />
                  )}
                </div>

                {manualInMode === 'GUEST' ? (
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
                          slot_id: '',
                        })
                      }
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                    >
                      <option value="MOTORBIKE">Xe máy (MOTORBIKE)</option>
                      <option value="CAR">Ô tô (CAR)</option>
                      <option value="BICYCLE">Xe đạp (BICYCLE)</option>
                    </select>
                  </div>
                ) : (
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
              </div>

              {manualInMode === 'GUEST' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {manualInForm.vehicle_type === 'BICYCLE'
                      ? 'Mã thẻ / Biển tạm xe đạp (tự sinh nếu trống)'
                      : 'Biển số xe (guest_plate) *'}
                  </label>
                  <input
                    type="text"
                    required={manualInForm.vehicle_type !== 'BICYCLE'}
                    placeholder={
                      manualInForm.vehicle_type === 'BICYCLE'
                        ? 'Để trống để tự tạo BIKE-...'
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
              )}

              <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs">
                <span className="text-slate-600">
                  Ô đỗ gán cho xe:{' '}
                  <strong className="font-mono text-slate-900">
                    {selectedManualSlotObj
                      ? `${selectedManualSlotObj.code} (${
                          selectedManualSlotObj.area_name || 'Khu vực'
                        })`
                      : 'Tự động xếp ô trống'}
                  </strong>
                </span>
                {selectedManualSlotObj && (
                  <button
                    type="button"
                    onClick={() =>
                      setManualInForm((prev) => ({ ...prev, slot_id: '' }))
                    }
                    className="text-[#2563EB] font-semibold hover:underline cursor-pointer"
                  >
                    Tự động xếp
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Đang tạo phiên gửi...' : 'Cho xe vào bãi thủ công'}
              </button>
            </form>
          )}
        </div>

        {/* Cột phải: Kết quả phản hồi */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
            Trạng thái cổng & Kết quả xử lý
          </h3>

          {!lastResult ? (
            <div className="border border-dashed border-slate-300 rounded-xl p-8 text-center text-xs text-slate-500">
              Chưa có lượt thao tác nào trong phiên làm việc này. Điền thông
              tin bên trái để thực hiện Check-in hoặc Check-out.
            </div>
          ) : lastResult.success ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{lastResult.title}</span>
              </div>

              {/* Khung nổi bật số tiền cần thu / miễn phí khi Check-out */}
              {'total_fee' in (lastResult.data || {}) && (
                <div
                  className={`p-4 rounded-xl border ${
                    Number(lastResult.data.total_fee) > 0
                      ? 'bg-amber-50 border-amber-300 text-amber-950'
                      : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                  }`}
                >
                  <div className="text-xs font-semibold uppercase tracking-wide opacity-80">
                    {Number(lastResult.data.total_fee) > 0
                      ? 'Số tiền cần thu của khách'
                      : 'Phí gửi xe phát sinh'}
                  </div>
                  <div className="text-2xl font-extrabold mt-0.5">
                    {new Intl.NumberFormat('vi-VN', {
                      style: 'currency',
                      currency: 'VND',
                    }).format(Number(lastResult.data.total_fee || 0))}
                  </div>
                  {Number(lastResult.data.total_fee) > 0 ? (
                    <div className="text-xs mt-1 font-medium">
                      Hình thức thu:{' '}
                      <strong>
                        {lastResult.data.payment_method ||
                          lastResult.data.payment?.method ||
                          'CASH'}
                      </strong>{' '}
                      • Trạng thái: <strong>ĐÃ THANH TOÁN</strong>
                    </div>
                  ) : (
                    <div className="text-xs mt-1 opacity-85">
                      Miễn phí (Đặt chỗ trước / Vé tháng trong thời hạn)
                    </div>
                  )}
                </div>
              )}

              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 space-y-2 text-xs">
                {Object.entries(lastResult.data || {}).map(([k, v]) => {
                  if (v === null || v === undefined) return null;
                  if (typeof v === 'object') {
                    return (
                      <div
                        key={k}
                        className="border-b border-slate-200/60 pb-1.5 last:border-none"
                      >
                        <div className="text-slate-500 font-mono mb-1">{k}</div>
                        <pre className="bg-white border border-slate-200 rounded-lg p-2 text-[11px] overflow-x-auto text-slate-800">
                          {JSON.stringify(v, null, 2)}
                        </pre>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={k}
                      className="flex justify-between gap-3 border-b border-slate-200/60 pb-1.5 last:border-none"
                    >
                      <span className="text-slate-500 font-mono">{k}</span>
                      <strong className="text-slate-900 text-right">
                        {String(v)}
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
                {lastResult.code && (
                  <div className="font-mono text-[11px] mt-0.5 opacity-80">
                    {lastResult.code}
                  </div>
                )}
                <div className="text-xs mt-1">{lastResult.message}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sơ đồ ô đỗ */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-[#2563EB]" />
              {mode === 'MANUAL' && direction === 'IN'
                ? `Sơ đồ chọn ô đỗ thủ công (${displayedSlots.length} ô)`
                : `Sơ đồ tình trạng ô đỗ hiện tại (${displayedSlots.length} ô)`}
            </h2>
            <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Trống{' '}
                {mode === 'MANUAL' && direction === 'IN'
                  ? '(click để chọn)'
                  : ''}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Có xe
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-slate-500" />
                Bảo trì
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedAreaFilter}
              onChange={(e) => setSelectedAreaFilter(e.target.value)}
              className="h-8 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#2563EB]"
            >
              <option value="ALL">Tất cả khu vực</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {displayedSlots.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
            Không có ô đỗ nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="space-y-4">
            {displayedSlotGroups.map((group) => (
              <section key={group.areaId} className="space-y-2">
                {(selectedAreaFilter === 'ALL' ||
                  displayedSlotGroups.length > 1) && (
                  <h3 className="text-xs font-semibold text-slate-700">
                    {group.areaName}
                  </h3>
                )}
                <div className="overflow-x-auto rounded-lg bg-slate-50 p-3">
                  <div
                    className="grid gap-2.5"
                    style={{
                      gridTemplateColumns: `repeat(${group.columns}, minmax(88px, 1fr))`,
                      gridTemplateRows: `repeat(${group.rows}, minmax(82px, auto))`,
                      minWidth: `${group.columns * 104}px`,
                    }}
                  >
                    {Array.from(
                      { length: group.columns * group.rows },
                      (_, index) => {
                        const x = index % group.columns;
                        const y = Math.floor(index / group.columns);
                        const slot = group.slotsByPosition.get(`${x}:${y}`);
                        if (!slot) {
                          return (
                            <div
                              key={`empty-${group.areaId}-${x}-${y}`}
                              className="min-h-[82px] rounded-lg border border-dashed border-slate-300 bg-white/70"
                              title={`Vị trí trống ${x + 1}, ${y + 1}`}
                            />
                          );
                        }
                        const st = String(
                          slot.status || 'AVAILABLE'
                        ).toUpperCase();
                        const style =
                          SLOT_STATUS_STYLE[st] || SLOT_STATUS_STYLE.AVAILABLE;
                        const canPick =
                          mode === 'MANUAL' &&
                          direction === 'IN' &&
                          st === 'AVAILABLE';
                        const isPicked =
                          mode === 'MANUAL' &&
                          direction === 'IN' &&
                          String(manualInForm.slot_id) === String(slot.id);

                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={!canPick}
                            onClick={() => handleManualSlotClick(slot)}
                            className={`min-h-[82px] p-2.5 rounded-lg border text-left transition-all ${
                              style.card
                            } ${
                              !(mode === 'MANUAL' && direction === 'IN')
                                ? 'cursor-default'
                                : ''
                            } ${
                              isPicked
                                ? 'ring-2 ring-[#2563EB] border-[#2563EB] bg-blue-50 text-blue-950'
                                : ''
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span
                                className={`w-2 h-2 rounded-full ${style.dot}`}
                              />
                              <span className="text-[10px] font-semibold">
                                {isPicked ? 'Đã chọn' : style.label}
                              </span>
                            </div>
                            <p className="font-mono font-bold text-sm mt-1.5 text-center">
                              {slot.code}
                            </p>
                            <p className="text-[10px] text-center opacity-75 truncate mt-0.5">
                              {slot.area_name || ''}
                            </p>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}