import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  CreditCard,
  Download,
  Eye,
  Filter,
  Receipt,
  RefreshCw,
  RotateCcw,
  Search,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';

const PAYMENT_TYPE_MAP = {
  WALLET_TOPUP: {
    label: 'Nạp ví payOS',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  TOPUP: {
    label: 'Nạp ví payOS',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PARKING_FEE: {
    label: 'Phí gửi xe lượt',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  GUEST_PARKING: {
    label: 'Khách vãng lai',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  SUBSCRIPTION: {
    label: 'Đăng ký vé tháng',
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  BOOKING: {
    label: 'Đặt chỗ trước',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  SMART_PASS: {
    label: 'Vé lượt SmartPass',
    badge: 'bg-violet-50 text-violet-700 border-violet-200',
  },
};

const METHOD_LABEL_MAP = {
  PAYOS: 'Cổng VietQR / payOS',
  WALLET: 'Ví SmartPay',
  CASH: 'Tiền mặt tại trạm',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
};

const STATUS_CONFIG = {
  PAID: {
    label: 'Đã thanh toán',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  PENDING: {
    label: 'Chờ thanh toán',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  REFUNDED: {
    label: 'Đã hoàn tiền',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  FAILED: {
    label: 'Thất bại',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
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

const formatShortDate = (dateStr) => {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
};

const formatDateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getDefaultDateRange = () => {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 14);
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
};

export default function ReportsPage() {
  const defaults = useMemo(() => getDefaultDateRange(), []);

  const [loading, setLoading] = useState(true);
  const [fromDate, setFromDate] = useState(defaults.from);
  const [toDate, setToDate] = useState(defaults.to);
  const [typeFilter, setTypeFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const [summary, setSummary] = useState({
    total_revenue: 0,
    parking_revenue: 0,
    subscription_revenue: 0,
    total_topup: 0,
    total_transactions: 0,
  });
  const [byType, setByType] = useState([]);
  const [byMethod, setByMethod] = useState([]);
  const [dailyData, setDailyData] = useState([]);
  const [payments, setPayments] = useState([]);

  const [detailModal, setDetailModal] = useState({
    open: false,
    loading: false,
    payment: null,
  });
  const [refundingId, setRefundingId] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const reportParams = {
        from: fromDate || undefined,
        to: toDate || undefined,
      };

      const paymentParams = {
        from: fromDate || undefined,
        to: toDate || undefined,
        type: typeFilter || undefined,
        method: methodFilter || undefined,
        status: statusFilter || undefined,
        search: appliedSearch.trim() || undefined,
      };

      const [reportRes, paymentsRes] = await Promise.all([
        adminApi.getRevenueReport(reportParams),
        adminApi.getAllPayments(paymentParams),
      ]);

      const reportPayload = reportRes.data?.data || {};
      setSummary({
        total_revenue: Number(reportPayload.summary?.total_revenue || 0),
        parking_revenue: Number(reportPayload.summary?.parking_revenue || 0),
        subscription_revenue: Number(reportPayload.summary?.subscription_revenue || 0),
        total_topup: Number(reportPayload.summary?.total_topup || 0),
        total_transactions: Number(reportPayload.summary?.total_transactions || 0),
      });
      setByType(Array.isArray(reportPayload.by_type) ? reportPayload.by_type : []);
      setByMethod(Array.isArray(reportPayload.by_method) ? reportPayload.by_method : []);
      setDailyData(Array.isArray(reportPayload.daily) ? reportPayload.daily : []);

      const paymentList = paymentsRes.data?.data || [];
      setPayments(Array.isArray(paymentList) ? paymentList : []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không thể tải dữ liệu báo cáo và thanh toán'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [fromDate, toDate, typeFilter, methodFilter, statusFilter, appliedSearch]);

  const maxDailyRevenue = useMemo(() => {
    if (dailyData.length === 0) return 1;
    const maxVal = Math.max(...dailyData.map((d) => Number(d.revenue || 0)));
    return maxVal > 0 ? maxVal : 1;
  }, [dailyData]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setAppliedSearch(searchInput);
  };

  const handleOpenDetail = async (payment) => {
    setDetailModal({ open: true, loading: true, payment });
    try {
      const res = await adminApi.getPaymentDetail(payment.id);
      setDetailModal({
        open: true,
        loading: false,
        payment: res.data?.data || payment,
      });
    } catch (error) {
      setDetailModal({ open: true, loading: false, payment });
      toast.error(getErrorMessage(error, 'Không thể tải chi tiết giao dịch'));
    }
  };

  const handleRefund = async (payment) => {
    const orderDisplay = payment.order_code || payment.id;
    const confirmed = window.confirm(
      `Xác nhận hoàn ${formatCurrency(payment.amount)} cho đơn #${orderDisplay} và cộng lại số dư vào ví khách hàng?`
    );
    if (!confirmed) return;

    setRefundingId(payment.id);
    try {
      const res = await adminApi.refundPayment(payment.id);
      toast.success(res.data?.message || 'Hoàn tiền thành công!');
      if (detailModal.open && detailModal.payment?.id === payment.id) {
        setDetailModal((prev) => ({
          ...prev,
          payment: { ...prev.payment, status: 'REFUNDED' },
        }));
      }
      fetchData();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Hoàn tiền thất bại'));
    } finally {
      setRefundingId(null);
    }
  };

  const handleExportCsv = () => {
    if (payments.length === 0) {
      toast.error('Không có dữ liệu giao dịch để xuất file');
      return;
    }

    const headers = [
      'Ma_don_hang',
      'Ma_giao_dich',
      'Khach_hang',
      'Email',
      'Loai_dich_vu',
      'Phuong_thuc',
      'So_tien_VND',
      'Trang_thai',
      'Thoi_gian',
    ];

    const rows = payments.map((p) => [
      p.order_code || '',
      p.id,
      `"${(p.full_name || 'Khách vãng lai').replace(/"/g, '""')}"`,
      p.email || '',
      PAYMENT_TYPE_MAP[p.type]?.label || p.type || '',
      METHOD_LABEL_MAP[p.method] || p.method || '',
      Number(p.amount || 0),
      STATUS_CONFIG[p.status]?.label || p.status || '',
      formatDateTime(p.created_at),
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `bao_cao_doanh_thu_${fromDate}_${toDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Đã xuất file báo cáo CSV');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Báo cáo Doanh thu & Đối soát Thanh toán
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Theo dõi biến động doanh thu theo ngày, cơ cấu kênh thanh toán và xử lý hoàn tiền ví SmartPay
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 h-9 px-3 bg-slate-50 border border-slate-200 rounded-lg">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[11px] text-slate-500">Từ ngày</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="text-xs font-mono bg-transparent text-slate-800 focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center gap-2 h-9 px-3 bg-slate-50 border border-slate-200 rounded-lg">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[11px] text-slate-500">Đến ngày</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="text-xs font-mono bg-transparent text-slate-800 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span>
            Tổng giao dịch thành công:{' '}
            <strong className="font-mono text-slate-800">
              {summary.total_transactions.toLocaleString('vi-VN')}
            </strong>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Tổng doanh thu dịch vụ</span>
            <div className="p-2 rounded-lg bg-blue-50 text-[#1D4ED8]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-3">
            {formatCurrency(summary.total_revenue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Không tính giao dịch nạp ví</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Doanh thu gửi xe & đặt chỗ</span>
            <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-3">
            {formatCurrency(summary.parking_revenue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Gửi lượt, SmartPass & đặt trước</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Doanh thu vé tháng</span>
            <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-3">
            {formatCurrency(summary.subscription_revenue)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Đăng ký mới & gia hạn gói tháng</p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Tổng dòng tiền nạp payOS</span>
            <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-3">
            {formatCurrency(summary.total_topup)}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">Tiền khách nạp vào ví SmartPay</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#1D4ED8]" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Biểu đồ dòng tiền giao dịch theo ngày
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tổng giá trị các giao dịch đã thanh toán (PAID) mỗi ngày
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              {dailyData.length} ngày có phát sinh
            </span>
          </div>

          {loading ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              Đang tải dữ liệu biểu đồ...
            </div>
          ) : dailyData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl mt-4">
              Chưa có giao dịch phát sinh trong khoảng ngày đã chọn
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto pb-2">
              <div className="min-w-[480px] h-56 flex items-end gap-3 px-2 pt-8 border-b border-slate-200">
                {dailyData.map((item) => {
                  const val = Number(item.revenue || 0);
                  const heightPercent = Math.max(6, Math.round((val / maxDailyRevenue) * 100));

                  return (
                    <div
                      key={item.date}
                      className="flex-1 min-w-[36px] h-full flex flex-col justify-end items-center group relative"
                    >
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none absolute -top-2 z-10 bg-[#0B1120] text-white text-[10px] rounded-lg px-2.5 py-1.5 whitespace-nowrap shadow-lg">
                        <p className="font-mono font-bold">{formatCurrency(val)}</p>
                        <p className="text-slate-300">
                          {item.date} • {item.count} lượt GD
                        </p>
                      </div>

                      <div
                        style={{ height: `${heightPercent}%` }}
                        className="w-full max-w-[34px] bg-[#1D4ED8] group-hover:bg-blue-600 rounded-t-md transition-all"
                      />
                    </div>
                  );
                })}
              </div>

              <div className="min-w-[480px] flex items-center gap-3 px-2 pt-2">
                {dailyData.map((item) => (
                  <div
                    key={item.date}
                    className="flex-1 min-w-[36px] text-center text-[10px] font-mono text-slate-500"
                  >
                    {formatShortDate(item.date)}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200/80 rounded-xl p-5">
            <h3 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
              Cơ cấu theo nguồn thu
            </h3>
            {byType.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">Chưa có dữ liệu</p>
            ) : (
              <div className="space-y-3 mt-4">
                {byType.map((row) => (
                  <div key={row.type} className="flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {PAYMENT_TYPE_MAP[row.type]?.label || row.type}
                      </p>
                      <p className="text-[11px] text-slate-400">{row.count} giao dịch</p>
                    </div>
                    <span className="font-mono font-bold text-slate-900">
                      {formatCurrency(row.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200/80 rounded-xl p-5">
            <h3 className="text-sm font-bold text-slate-900 pb-3 border-b border-slate-100">
              Cơ cấu theo kênh thanh toán
            </h3>
            {byMethod.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">Chưa có dữ liệu</p>
            ) : (
              <div className="space-y-3 mt-4">
                {byMethod.map((row) => (
                  <div key={row.method} className="flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {METHOD_LABEL_MAP[row.method] || row.method}
                      </p>
                      <p className="text-[11px] text-slate-400">{row.count} giao dịch</p>
                    </div>
                    <span className="font-mono font-bold text-[#1D4ED8]">
                      {formatCurrency(row.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Nhật ký Giao dịch Thanh toán ({payments.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tra cứu theo mã đơn payOS, khách hàng, kênh thanh toán và thực hiện hoàn tiền về ví
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleSearchSubmit} className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Mã đơn, tên, email..."
                className="h-9 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
              />
            </form>

            <div className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="text-xs font-medium bg-transparent text-slate-700 focus:outline-none"
              >
                <option value="">Tất cả loại GD</option>
                <option value="WALLET_TOPUP">Nạp ví payOS</option>
                <option value="PARKING_FEE">Phí gửi xe lượt</option>
                <option value="SUBSCRIPTION">Vé tháng</option>
                <option value="BOOKING">Đặt chỗ trước</option>
                <option value="SMART_PASS">SmartPass</option>
              </select>
            </div>

            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="h-9 px-3 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="">Tất cả kênh TT</option>
              <option value="PAYOS">payOS (VietQR)</option>
              <option value="WALLET">Ví SmartPay</option>
              <option value="CASH">Tiền mặt</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-3 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-[#1D4ED8]"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PAID">Đã thanh toán</option>
              <option value="PENDING">Chờ thanh toán</option>
              <option value="REFUNDED">Đã hoàn tiền</option>
              <option value="CANCELLED">Đã hủy</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-6">Mã đơn / GD</th>
                <th className="py-3.5 px-4">Khách hàng</th>
                <th className="py-3.5 px-4">Loại dịch vụ</th>
                <th className="py-3.5 px-4">Kênh TT</th>
                <th className="py-3.5 px-4">Thời gian</th>
                <th className="py-3.5 px-4 text-right">Số tiền</th>
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
                <th className="py-3.5 px-6 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    Đang tải danh sách giao dịch...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    Không có giao dịch nào phù hợp với bộ lọc hiện tại
                  </td>
                </tr>
              ) : (
                payments.map((tx) => {
                  const typeCfg = PAYMENT_TYPE_MAP[tx.type] || {
                    label: tx.type || 'Khác',
                    badge: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  const statusCfg = STATUS_CONFIG[tx.status] || {
                    label: tx.status,
                    badge: 'bg-slate-100 text-slate-600 border-slate-200',
                  };
                  const isTopup = tx.type === 'WALLET_TOPUP' || tx.type === 'TOPUP';
                  const canRefund = tx.status === 'PAID' && !isTopup;

                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 font-mono">
                        <p className="font-bold text-slate-900">
                          {tx.order_code ? `#${tx.order_code}` : `#${String(tx.id).slice(0, 8)}`}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate max-w-[120px]">
                          {tx.id}
                        </p>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">
                          {tx.full_name || 'Khách vãng lai'}
                        </p>
                        <p className="text-[11px] text-slate-400">{tx.email || '—'}</p>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-md border ${typeCfg.badge}`}
                        >
                          {isTopup ? (
                            <ArrowDownLeft className="w-3 h-3" />
                          ) : (
                            <ArrowUpRight className="w-3 h-3" />
                          )}
                          {typeCfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-600 font-medium">
                        {METHOD_LABEL_MAP[tx.method] || tx.method || '—'}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-500">
                        {formatDateTime(tx.created_at)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900">
                        {formatCurrency(tx.amount)}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${statusCfg.badge}`}
                        >
                          {statusCfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDetail(tx)}
                            title="Xem chi tiết giao dịch"
                            className="p-1.5 text-slate-500 hover:text-[#1D4ED8] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {canRefund && (
                            <button
                              type="button"
                              onClick={() => handleRefund(tx)}
                              disabled={refundingId === tx.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <RotateCcw className="w-3 h-3" />
                              {refundingId === tx.id ? 'Đang xử lý...' : 'Hoàn tiền'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailModal.open && detailModal.payment && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Chi tiết Giao dịch Thanh toán
                </h3>
                <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                  ID: {detailModal.payment.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal({ open: false, loading: false, payment: null })}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailModal.loading ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Đang tải chi tiết giao dịch...
              </div>
            ) : (
              <div className="p-6 space-y-4 text-xs">
                <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-slate-500">Giá trị giao dịch</p>
                    <p className="text-xl font-bold font-mono text-slate-900 mt-1">
                      {formatCurrency(detailModal.payment.amount)}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 text-xs font-semibold rounded-full border ${
                      STATUS_CONFIG[detailModal.payment.status]?.badge ||
                      'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {STATUS_CONFIG[detailModal.payment.status]?.label ||
                      detailModal.payment.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <p className="text-slate-400">Mã đơn hàng (Order Code)</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">
                      {detailModal.payment.order_code || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Thời gian tạo</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">
                      {formatDateTime(detailModal.payment.created_at)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Khách hàng</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {detailModal.payment.full_name || 'Khách vãng lai'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Email</p>
                    <p className="text-slate-700 mt-0.5">
                      {detailModal.payment.email || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Loại dịch vụ</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {PAYMENT_TYPE_MAP[detailModal.payment.type]?.label ||
                        detailModal.payment.type}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Phương thức thanh toán</p>
                    <p className="font-semibold text-slate-900 mt-0.5">
                      {METHOD_LABEL_MAP[detailModal.payment.method] ||
                        detailModal.payment.method}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Mã đặt chỗ (Booking ID)</p>
                    <p className="font-mono text-slate-700 mt-0.5">
                      {detailModal.payment.booking_id || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Mã vé tháng / Phiên xe</p>
                    <p className="font-mono text-slate-700 mt-0.5">
                      {detailModal.payment.subscription_id ||
                        detailModal.payment.session_id ||
                        '—'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                  {detailModal.payment.status === 'PAID' &&
                    detailModal.payment.type !== 'WALLET_TOPUP' &&
                    detailModal.payment.type !== 'TOPUP' && (
                      <button
                        type="button"
                        onClick={() => handleRefund(detailModal.payment)}
                        disabled={refundingId === detailModal.payment.id}
                        className="h-9 px-4 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Hoàn tiền về ví
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() =>
                      setDetailModal({ open: false, loading: false, payment: null })
                    }
                    className="h-9 px-4 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}