import { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Car,
  CheckCircle2,
  Clock,
  Filter,
  Lock,
  RefreshCw,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';

const SLOT_STATUS_CONFIG = {
  AVAILABLE: {
    label: 'Còn trống',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    cardClass: 'bg-white border-emerald-200 hover:border-emerald-400 text-slate-900',
    dotClass: 'bg-emerald-500',
  },
  OCCUPIED: {
    label: 'Đang đỗ',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    cardClass: 'bg-blue-50/70 border-blue-200 hover:border-blue-400 text-blue-950',
    dotClass: 'bg-blue-600',
  },
  RESERVED: {
    label: 'Đã đặt trước',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    cardClass: 'bg-amber-50/70 border-amber-200 hover:border-amber-400 text-amber-950',
    dotClass: 'bg-amber-500',
  },
  MAINTENANCE: {
    label: 'Bảo trì',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
    cardClass: 'bg-slate-100/80 border-slate-300 hover:border-slate-400 text-slate-500',
    dotClass: 'bg-slate-400',
  },
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(amount || 0)
  );

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [period, setPeriod] = useState('7d');

  const [overview, setOverview] = useState({
    todayRevenue: 0,
    monthRevenue: 0,
    activeSessions: 0,
    occupancyRate: 0,
  });
  const [revenueSeries, setRevenueSeries] = useState([]);
  const [lots, setLots] = useState([]);
  const [selectedLotId, setSelectedLotId] = useState('');
  const [slots, setSlots] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState('ALL');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [updatingSlot, setUpdatingSlot] = useState(false);

  const fetchDashboardData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [overviewRes, revenueRes, lotsRes] = await Promise.allSettled([
        adminApi.getOverviewReport(),
        adminApi.getRevenueReport({ period }),
        adminApi.getParkingLots(),
      ]);

      if (overviewRes.status === 'fulfilled') {
        const raw = overviewRes.value.data?.data || overviewRes.value.data || {};
        setOverview({
          todayRevenue: raw.todayRevenue ?? raw.today_revenue ?? 0,
          monthRevenue: raw.monthRevenue ?? raw.month_revenue ?? 0,
          activeSessions: raw.activeSessions ?? raw.active_sessions ?? 0,
          occupancyRate: raw.occupancyRate ?? raw.occupancy_rate ?? 0,
        });
      }

      if (revenueRes.status === 'fulfilled') {
        const rawSeries = revenueRes.value.data?.data || revenueRes.value.data || [];
        const normalized = Array.isArray(rawSeries)
          ? rawSeries.map((item) => ({
              label: item.date || item.label || item.day || '',
              revenue: Number(item.revenue ?? item.total_amount ?? 0),
              sessions: Number(item.sessions ?? item.total_sessions ?? 0),
            }))
          : [];
        setRevenueSeries(normalized);
      }

      if (lotsRes.status === 'fulfilled') {
        const rawLots = lotsRes.value.data?.data || lotsRes.value.data || [];
        const lotList = Array.isArray(rawLots) ? rawLots : [];
        setLots(lotList);
        if (lotList.length > 0 && !selectedLotId) {
          const firstId = String(lotList[0].id || lotList[0].lot_id);
          setSelectedLotId(firstId);
        }
      }
    } catch {
      toast.error('Không thể tải dữ liệu tổng quan');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const fetchSlotsByLot = async (lotId) => {
    if (!lotId) return;
    try {
      const res = await adminApi.getParkingSlots(lotId);
      const rawSlots = res.data?.data || res.data || [];
      setSlots(Array.isArray(rawSlots) ? rawSlots : []);
    } catch {
      setSlots([]);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [period]);

  useEffect(() => {
    if (selectedLotId) {
      fetchSlotsByLot(selectedLotId);
    }
  }, [selectedLotId]);

  const handleUpdateSlotStatus = async (nextStatus) => {
    if (!selectedSlot) return;
    const slotId = selectedSlot.id || selectedSlot.slot_id;
    setUpdatingSlot(true);
    try {
      await adminApi.updateSlotStatus(slotId, nextStatus);
      setSlots((prev) =>
        prev.map((s) =>
          (s.id || s.slot_id) === slotId ? { ...s, status: nextStatus } : s
        )
      );
      setSelectedSlot((prev) => (prev ? { ...prev, status: nextStatus } : null));
      toast.success('Đã cập nhật trạng thái ô đỗ');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Cập nhật thất bại');
    } finally {
      setUpdatingSlot(false);
    }
  };

  const slotCounts = useMemo(() => {
    return slots.reduce(
      (acc, slot) => {
        const st = (slot.status || 'AVAILABLE').toUpperCase();
        acc.ALL += 1;
        if (acc[st] !== undefined) acc[st] += 1;
        return acc;
      },
      { ALL: 0, AVAILABLE: 0, OCCUPIED: 0, RESERVED: 0, MAINTENANCE: 0 }
    );
  }, [slots]);

  const filteredSlots = useMemo(() => {
    return slots.filter((slot) => {
      const st = (slot.status || 'AVAILABLE').toUpperCase();
      const vType = (slot.vehicle_type || slot.vehicleType || 'CAR').toUpperCase();
      const matchStatus = statusFilter === 'ALL' || st === statusFilter;
      const matchType = vehicleTypeFilter === 'ALL' || vType === vehicleTypeFilter;
      return matchStatus && matchType;
    });
  }, [slots, statusFilter, vehicleTypeFilter]);

  const computedOccupancy = useMemo(() => {
    if (overview.occupancyRate > 0) return overview.occupancyRate;
    if (slotCounts.ALL === 0) return 0;
    const used = slotCounts.OCCUPIED + slotCounts.RESERVED;
    return Math.round((used / slotCounts.ALL) * 100);
  }, [overview.occupancyRate, slotCounts]);

  const kpiCards = [
    {
      title: 'Doanh thu hôm nay',
      value: formatCurrency(overview.todayRevenue),
      sub: 'Cập nhật thời gian thực',
      icon: Banknote,
      accent: 'text-emerald-600 bg-emerald-50 border-emerald-200/70',
    },
    {
      title: 'Doanh thu tháng này',
      value: formatCurrency(overview.monthRevenue),
      sub: 'Bao gồm vé lượt & vé tháng',
      icon: TrendingUp,
      accent: 'text-blue-600 bg-blue-50 border-blue-200/70',
    },
    {
      title: 'Xe đang gửi trong bãi',
      value: `${overview.activeSessions || slotCounts.OCCUPIED} xe`,
      sub: `${slotCounts.RESERVED} chỗ đã đặt trước`,
      icon: Car,
      accent: 'text-indigo-600 bg-indigo-50 border-indigo-200/70',
    },
    {
      title: 'Tỷ lệ lấp đầy',
      value: `${computedOccupancy}%`,
      sub: `${slotCounts.AVAILABLE}/${slotCounts.ALL} vị trí trống`,
      icon: CheckCircle2,
      accent: 'text-amber-600 bg-amber-50 border-amber-200/70',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Tổng quan vận hành & Sơ đồ bãi xe
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Theo dõi doanh thu, lưu lượng xe và trạng thái từng ô đỗ theo khu vực
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="h-9 px-3 text-xs font-medium bg-white border border-slate-200/80 rounded-lg text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="7d">7 ngày gần nhất</option>
            <option value="30d">30 ngày gần nhất</option>
            <option value="12m">12 tháng năm nay</option>
          </select>

          <button
            type="button"
            onClick={() => {
              fetchDashboardData(true);
              fetchSlotsByLot(selectedLotId);
            }}
            disabled={refreshing}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="bg-white border border-slate-200/80 rounded-xl p-5 flex items-start justify-between"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{item.title}</p>
                <p className="text-xl font-bold font-mono text-slate-900 mt-2">
                  {loading ? '---' : item.value}
                </p>
                <p className="text-[11px] text-slate-400 mt-1.5">{item.sub}</p>
              </div>
              <div className={`p-2.5 rounded-lg border ${item.accent}`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Biểu đồ doanh thu bãi xe</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tổng hợp giao dịch thanh toán qua ví nội bộ và cổng payOS
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded-md">
            Đơn vị: VNĐ
          </span>
        </div>

        <div className="h-72 w-full">
          {revenueSeries.length === 0 ? (
            <div className="h-full flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-400">
              Chưa có dữ liệu doanh thu trong khoảng thời gian đã chọn
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueSeries} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value) => [formatCurrency(value), 'Doanh thu']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  fill="url(#revenueFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white border border-slate-200/80 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Sơ đồ trạng thái ô đỗ</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Nhấn vào từng ô để xem thông tin xe hoặc khóa bảo trì
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedLotId}
                onChange={(e) => {
                  setSelectedLotId(e.target.value);
                  setSelectedSlot(null);
                }}
                className="h-9 px-3 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-[#1D4ED8]"
              >
                {lots.length === 0 && <option value="">Chưa có dữ liệu bãi xe</option>}
                {lots.map((lot) => {
                  const id = lot.id || lot.lot_id;
                  return (
                    <option key={id} value={id}>
                      {lot.name || lot.lot_name}
                    </option>
                  );
                })}
              </select>

              <div className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={vehicleTypeFilter}
                  onChange={(e) => setVehicleTypeFilter(e.target.value)}
                  className="text-xs font-medium bg-transparent text-slate-700 focus:outline-none"
                >
                  <option value="ALL">Tất cả loại xe</option>
                  <option value="CAR">Ô tô</option>
                  <option value="MOTORBIKE">Xe máy</option>
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 my-4">
            {[
              { key: 'ALL', label: `Tất cả (${slotCounts.ALL})` },
              { key: 'AVAILABLE', label: `Trống (${slotCounts.AVAILABLE})` },
              { key: 'OCCUPIED', label: `Đang đỗ (${slotCounts.OCCUPIED})` },
              { key: 'RESERVED', label: `Đặt trước (${slotCounts.RESERVED})` },
              { key: 'MAINTENANCE', label: `Bảo trì (${slotCounts.MAINTENANCE})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {filteredSlots.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-400">
              Không có ô đỗ nào phù hợp bộ lọc hiện tại
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
              {filteredSlots.map((slot) => {
                const slotId = slot.id || slot.slot_id;
                const st = (slot.status || 'AVAILABLE').toUpperCase();
                const cfg = SLOT_STATUS_CONFIG[st] || SLOT_STATUS_CONFIG.AVAILABLE;
                const isSelected = (selectedSlot?.id || selectedSlot?.slot_id) === slotId;

                return (
                  <button
                    key={slotId}
                    type="button"
                    onClick={() => setSelectedSlot(slot)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      cfg.cardClass
                    } ${isSelected ? 'ring-2 ring-[#1D4ED8]' : ''}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold font-mono">
                        {slot.slot_code || slot.code || `#${slotId}`}
                      </span>
                      <span className={`w-2 h-2 rounded-full ${cfg.dotClass}`} />
                    </div>
                    <p className="text-[11px] font-mono mt-2 truncate opacity-85">
                      {slot.plate_number || slot.license_plate || cfg.label}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 pb-4 border-b border-slate-100">
              Chi tiết vị trí đỗ
            </h2>

            {!selectedSlot ? (
              <div className="py-16 text-center text-xs text-slate-400">
                Chọn một ô đỗ trên sơ đồ bên trái để xem chi tiết và điều chỉnh trạng thái
              </div>
            ) : (
              <div className="space-y-4 mt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-500">Mã vị trí</p>
                    <p className="text-lg font-bold font-mono text-slate-900">
                      {selectedSlot.slot_code || selectedSlot.code}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${
                      (
                        SLOT_STATUS_CONFIG[(selectedSlot.status || 'AVAILABLE').toUpperCase()] ||
                        SLOT_STATUS_CONFIG.AVAILABLE
                      ).badgeClass
                    }`}
                  >
                    {
                      (
                        SLOT_STATUS_CONFIG[(selectedSlot.status || 'AVAILABLE').toUpperCase()] ||
                        SLOT_STATUS_CONFIG.AVAILABLE
                      ).label
                    }
                  </span>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200/70 rounded-lg space-y-2.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Khu vực / Tầng</span>
                    <span className="font-mono font-medium text-slate-800">
                      {selectedSlot.zone || selectedSlot.floor || 'Khu A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Loại phương tiện</span>
                    <span className="font-medium text-slate-800">
                      {(selectedSlot.vehicle_type || selectedSlot.vehicleType) === 'MOTORBIKE'
                        ? 'Xe máy'
                        : 'Ô tô'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Biển số hiện tại</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedSlot.plate_number || selectedSlot.license_plate || '—'}
                    </span>
                  </div>
                  {selectedSlot.check_in_time && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Giờ vào bãi</span>
                      <span className="font-mono text-slate-700 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" />
                        {new Date(selectedSlot.check_in_time).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Điều chỉnh trạng thái nhanh</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={
                        updatingSlot ||
                        (selectedSlot.status || '').toUpperCase() === 'AVAILABLE' ||
                        (selectedSlot.status || '').toUpperCase() === 'OCCUPIED'
                      }
                      onClick={() => handleUpdateSlotStatus('AVAILABLE')}
                      className="h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mở trống
                    </button>

                    <button
                      type="button"
                      disabled={
                        updatingSlot ||
                        (selectedSlot.status || '').toUpperCase() === 'MAINTENANCE' ||
                        (selectedSlot.status || '').toUpperCase() === 'OCCUPIED'
                      }
                      onClick={() => handleUpdateSlotStatus('MAINTENANCE')}
                      className="h-9 px-3 inline-flex items-center justify-center gap-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      Khóa bảo trì
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-400">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>Không thể khóa bảo trì khi ô đang có xe gửi thực tế.</span>
          </div>
        </div>
      </div>
    </div>
  );
}