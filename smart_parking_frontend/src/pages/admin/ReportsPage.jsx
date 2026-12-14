import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CreditCard,
  Receipt,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';

const PAYMENT_TYPE_LABEL = {
  WALLET_TOPUP: 'Nạp ví payOS',
  TOPUP: 'Nạp ví payOS',
  PARKING_FEE: 'Phí gửi xe lượt',
  GUEST_PARKING: 'Khách vãng lai',
  SUBSCRIPTION: 'Đăng ký vé tháng',
  BOOKING: 'Đặt chỗ trước',
  SMART_PASS: 'Vé lượt SmartPass',
};

const METHOD_LABEL_MAP = {
  PAYOS: 'Cổng VietQR / payOS',
  WALLET: 'Ví SmartPay',
  CASH: 'Tiền mặt tại trạm',
  BANK_TRANSFER: 'Chuyển khoản ngân hàng',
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

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getRevenueReport({
        from: fromDate || undefined,
        to: toDate || undefined,
      });

      const payload = res.data?.data || {};
      setSummary({
        total_revenue: Number(payload.summary?.total_revenue || 0),
        parking_revenue: Number(payload.summary?.parking_revenue || 0),
        subscription_revenue: Number(payload.summary?.subscription_revenue || 0),
        total_topup: Number(payload.summary?.total_topup || 0),
        total_transactions: Number(payload.summary?.total_transactions || 0),
      });
      setByType(Array.isArray(payload.by_type) ? payload.by_type : []);
      setByMethod(Array.isArray(payload.by_method) ? payload.by_method : []);
      setDailyData(Array.isArray(payload.daily) ? payload.daily : []);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Không thể tải dữ liệu báo cáo doanh thu'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, [fromDate, toDate]);

  const maxDailyRevenue = useMemo(() => {
    if (dailyData.length === 0) return 1;
    const maxVal = Math.max(...dailyData.map((d) => Number(d.revenue || 0)));
    return maxVal > 0 ? maxVal : 1;
  }, [dailyData]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Báo cáo Thống kê Doanh thu
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Phân tích doanh thu dịch vụ, biến động dòng tiền theo ngày và tỷ trọng nguồn thu
          </p>
        </div>

        <button
          type="button"
          onClick={fetchReport}
          disabled={loading}
          className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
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

        <div className="text-[11px] text-slate-500">
          Tổng giao dịch thành công:{' '}
          <strong className="font-mono text-slate-800">
            {summary.total_transactions.toLocaleString('vi-VN')}
          </strong>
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
                        {PAYMENT_TYPE_LABEL[row.type] || row.type}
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
    </div>
  );
}