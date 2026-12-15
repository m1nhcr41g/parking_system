import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  ArrowRight,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  DollarSign,
  RefreshCw,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';

const SLOT_STATUS_STYLE = {
  AVAILABLE: {
    label: 'Trống',
    card: 'bg-white border-slate-200 hover:border-[#1D4ED8]',
    dot: 'bg-emerald-500',
    text: 'text-emerald-700',
  },
  OCCUPIED: {
    label: 'Đang đỗ',
    card: 'bg-blue-50/70 border-blue-200',
    dot: 'bg-[#1D4ED8]',
    text: 'text-[#1D4ED8]',
  },
  RESERVED: {
    label: 'Đã đặt',
    card: 'bg-amber-50/70 border-amber-200',
    dot: 'bg-amber-500',
    text: 'text-amber-700',
  },
  MAINTENANCE: {
    label: 'Bảo trì',
    card: 'bg-rose-50/70 border-rose-200',
    dot: 'bg-rose-500',
    text: 'text-rose-700',
  },
  DISABLED: {
    label: 'Ngừng hoạt động',
    card: 'bg-slate-100 border-slate-300',
    dot: 'bg-slate-400',
    text: 'text-slate-600',
  },
};

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.error?.message ||
  error?.response?.data?.message ||
  fallback;

const formatCurrency = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(amount || 0)
  );

const positionAreaSlots = (areaSlots, columns) => {
  const occupied = new Set();
  const positions = new Map();
  let nextIndex = 0;
  areaSlots.forEach((slot) => {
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
    positions.set(String(slot.id || slot.slot_id), { x, y });
  });
  return positions;
};

export default function AdminDashboardPage() {
  const [loadingMetrics, setLoadingMetrics] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [metrics, setMetrics] = useState({
    total_revenue: 0,
    today_revenue: 0,
    total_entries_today: 0,
    occupied_slots: 0,
    available_slots: 0,
    reserved_slots: 0,
    total_customers: 0,
  });

  const [lots, setLots] = useState([]);
  const [selectedLotId, setSelectedLotId] = useState('');
  const [slots, setSlots] = useState([]);
  const [updatingSlotId, setUpdatingSlotId] = useState(null);
  const slotGroups = useMemo(() => {
    const groups = new Map();
    slots.forEach((slot) => {
      const areaId = String(slot.parking_area_id || slot.area_id || 'default');
      if (!groups.has(areaId)) groups.set(areaId, []);
      groups.get(areaId).push(slot);
    });
    return Array.from(groups.entries()).map(([areaId, areaSlots]) => {
      const columns = Math.min(
        24,
        Math.max(4, Number(areaSlots[0]?.layout_columns) || 12)
      );
      const positions = positionAreaSlots(areaSlots, columns);
      const rows = Math.max(
        Number(areaSlots[0]?.layout_rows) || 8,
        ...Array.from(positions.values(), (position) => position.y + 1),
        4
      );
      const slotsByPosition = new Map(
        areaSlots.map((slot) => {
          const position = positions.get(String(slot.id || slot.slot_id));
          return [`${position.x}:${position.y}`, slot];
        })
      );
      return {
        areaId,
        areaName: areaSlots[0]?.area_name || 'Khu vực',
        areaSlots,
        columns,
        rows,
        slotsByPosition,
      };
    });
  }, [slots]);

  const fetchDashboardData = async () => {
    setLoadingMetrics(true);
    try {
      const [statsRes, lotsRes] = await Promise.allSettled([
        adminApi.getDashboardStats(),
        adminApi.getParkingLots(),
      ]);

      if (statsRes.status === 'fulfilled') {
        const raw = statsRes.value.data?.data || {};
        setMetrics({
          total_revenue: Number(raw.total_revenue || 0),
          today_revenue: Number(raw.today_revenue || 0),
          total_entries_today: Number(raw.total_entries_today || 0),
          occupied_slots: Number(raw.occupied_slots || 0),
          available_slots: Number(raw.available_slots || 0),
          reserved_slots: Number(raw.reserved_slots || 0),
          total_customers: Number(raw.total_customers || 0),
        });
      } else {
        toast.error(
          getErrorMessage(statsRes.reason, 'Không thể tải thống kê tổng quan')
        );
      }

      if (lotsRes.status === 'fulfilled') {
        const rawLots = lotsRes.value.data?.data || lotsRes.value.data || [];
        const lotList = Array.isArray(rawLots) ? rawLots : [];
        setLots(lotList);

        if (lotList.length > 0 && !selectedLotId) {
          setSelectedLotId(String(lotList[0].id || lotList[0].lot_id));
        }
      }
    } finally {
      setLoadingMetrics(false);
    }
  };

  const fetchSlotsByLot = async (lotId) => {
    if (!lotId) return;
    setLoadingSlots(true);
    try {
      const res = await adminApi.getSlotsByLot(lotId);
      const raw = res.data?.data || res.data || [];
      setSlots(Array.isArray(raw) ? raw : []);
    } catch (error) {
      setSlots([]);
      toast.error(getErrorMessage(error, 'Không thể tải sơ đồ ô đỗ của bãi'));
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useEffect(() => {
    if (selectedLotId) {
      fetchSlotsByLot(selectedLotId);
      const intervalId = window.setInterval(
        () => {
          fetchSlotsByLot(selectedLotId);
          fetchDashboardData();
        },
        30000
      );
      return () => window.clearInterval(intervalId);
    }
  }, [selectedLotId]);

  const occupancyRate = useMemo(() => {
    const total =
      metrics.occupied_slots +
      metrics.available_slots +
      metrics.reserved_slots;
    if (total === 0) return 0;
    return Math.round(
      ((metrics.occupied_slots + metrics.reserved_slots) / total) * 100
    );
  }, [
    metrics.occupied_slots,
    metrics.available_slots,
    metrics.reserved_slots,
  ]);

  const handleToggleMaintenance = async (slot) => {
    const id = slot.id || slot.slot_id;
    const currentStatus = (slot.status || 'AVAILABLE').toUpperCase();

    if (currentStatus === 'OCCUPIED' || currentStatus === 'RESERVED') {
      toast.error('Không thể khóa bảo trì ô đang có xe hoặc đã đặt trước');
      return;
    }

    const nextStatus =
      currentStatus === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE';

    setUpdatingSlotId(id);
    try {
      await adminApi.updateSlotStatus(id, { status: nextStatus });
      setSlots((prev) =>
        prev.map((item) =>
          (item.id || item.slot_id) === id
            ? { ...item, status: nextStatus }
            : item
        )
      );
      toast.success(
        nextStatus === 'MAINTENANCE'
          ? `Đã khóa bảo trì ô ${slot.slot_code || slot.code}`
          : `Đã mở lại ô ${slot.slot_code || slot.code}`
      );
      fetchDashboardData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Cập nhật trạng thái ô đỗ thất bại'));
    } finally {
      setUpdatingSlotId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Tổng quan Vận hành Hệ thống
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Giám sát doanh thu thời gian thực, lưu lượng xe ra/vào trong ngày và trạng thái bãi đỗ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              fetchDashboardData();
              if (selectedLotId) fetchSlotsByLot(selectedLotId);
            }}
            disabled={loadingMetrics || loadingSlots}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${
                loadingMetrics || loadingSlots ? 'animate-spin' : ''
              }`}
            />
            Làm mới
          </button>

          <Link
            to="/admin/reports"
            className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg transition-colors"
          >
            Báo cáo chi tiết
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Doanh thu hôm nay
            </span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono text-emerald-700 mt-3">
            {loadingMetrics ? '—' : formatCurrency(metrics.today_revenue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Giao dịch PAID trong ngày
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Tổng doanh thu lũy kế
            </span>
            <div className="p-2 rounded-lg bg-blue-50 text-[#1D4ED8]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono text-slate-900 mt-3">
            {loadingMetrics ? '—' : formatCurrency(metrics.total_revenue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Toàn bộ lịch sử hệ thống
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Lượt xe vào hôm nay
            </span>
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono text-slate-900 mt-3">
            {loadingMetrics
              ? '—'
              : metrics.total_entries_today.toLocaleString('vi-VN')}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Phiên gửi xe ghi nhận tại cổng
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Tỷ lệ lấp đầy bãi
            </span>
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
              <Car className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-3">
            <p className="text-xl font-bold font-mono text-slate-900">
              {loadingMetrics ? '—' : `${occupancyRate}%`}
            </p>
            <span className="text-[11px] font-mono text-slate-500">
              ({metrics.occupied_slots + metrics.reserved_slots}/
              {metrics.occupied_slots +
                metrics.available_slots +
                metrics.reserved_slots}
              )
            </span>
          </div>
          <p className="text-[11px] text-emerald-600 font-medium mt-1">
            Trống {metrics.available_slots} · Đã đặt {metrics.reserved_slots}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Khách hàng đăng ký
            </span>
            <div className="p-2 rounded-lg bg-slate-100 text-slate-700">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono text-slate-900 mt-3">
            {loadingMetrics
              ? '—'
              : metrics.total_customers.toLocaleString('vi-VN')}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Tài khoản CUSTOMER hoạt động
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-blue-50 text-[#1D4ED8]">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Giám sát Trạng thái Ô đỗ Trực tiếp
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Nhấn biểu tượng cờ lê trên từng ô trống để khóa/mở bảo trì nhanh
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Trống
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#1D4ED8]" />
                Đang đỗ
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                Đã đặt
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                Bảo trì
              </span>
            </div>

            <select
              value={selectedLotId}
              onChange={(e) => setSelectedLotId(e.target.value)}
              className="h-9 px-3 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
            >
              {lots.length === 0 ? (
                <option value="">Chưa có dữ liệu bãi đỗ</option>
              ) : (
                lots.map((lot) => {
                  const id = lot.id || lot.lot_id;
                  return (
                    <option key={id} value={id}>
                      {lot.name || lot.lot_name}
                    </option>
                  );
                })
              )}
            </select>
          </div>
        </div>

        {loadingSlots ? (
          <div className="py-12 text-center text-xs text-slate-400">
            Đang tải sơ đồ ô đỗ...
          </div>
        ) : slots.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
            Chưa có ô đỗ nào được cấu hình cho bãi này
          </div>
        ) : (
          <div className="space-y-5">
            {slotGroups.map((group) => (
              <section key={group.areaId} className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-700">{group.areaName}</h3>
                <div className="overflow-x-auto rounded-lg bg-slate-50 p-3">
                  <div
                    className="grid gap-2.5"
                    style={{
                      gridTemplateColumns: `repeat(${group.columns}, minmax(88px, 1fr))`,
                      gridTemplateRows: `repeat(${group.rows}, minmax(82px, auto))`,
                      minWidth: `${group.columns * 104}px`,
                    }}
                  >
                    {Array.from({ length: group.columns * group.rows }, (_, index) => {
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
                      const id = slot.id || slot.slot_id;
                      const status = (slot.status || 'AVAILABLE').toUpperCase();
                      const cfg = SLOT_STATUS_STYLE[status] || SLOT_STATUS_STYLE.AVAILABLE;
                      const canToggle =
                        status === 'AVAILABLE' || status === 'MAINTENANCE';

                      return (
                        <div
                          key={id}
                          className={`p-3 rounded-xl border transition-colors flex flex-col justify-between space-y-2.5 ${cfg.card}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold font-mono text-slate-900">
                              {slot.slot_code || slot.code}
                            </span>
                            {canToggle ? (
                              <button
                                type="button"
                                onClick={() => handleToggleMaintenance(slot)}
                                disabled={updatingSlotId === id}
                                title={status === 'MAINTENANCE' ? 'Mở lại ô đỗ' : 'Khóa bảo trì'}
                                className="p-1 text-slate-400 hover:text-amber-600 rounded cursor-pointer disabled:opacity-40"
                              >
                                <Wrench className="w-3 h-3" />
                              </button>
                            ) : (
                              <CheckCircle2 className="w-3 h-3 text-slate-300" />
                            )}
                          </div>
                          <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold ${cfg.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                            {cfg.label}
                          </span>
                        </div>
                      );
                    })}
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