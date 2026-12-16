import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Plus,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { walletApi } from '../../api/wallet.api';
import { historyApi } from '../../api/history.api';
import { useAuthStore } from '../../stores/useAuthStore';

const QUICK_AMOUNTS = [50000, 100000, 200000, 500000, 1000000];

const formatCurrency = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(amount || 0)
  );

const formatDateTime = (value) => {
  if (!value) return '—';
  const clean = String(value).replace('Z', '');
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function DashboardWalletPage() {
  const user = useAuthStore((state) => state.user);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [wallet, setWallet] = useState({
    balance: 0,
    total_deposited: 0,
    total_spent: 0,
    status: 'ACTIVE',
  });
  const [transactions, setTransactions] = useState([]);
  const [activeBookingsCount, setActiveBookingsCount] = useState(0);

  const [isTopupOpen, setIsTopupOpen] = useState(false);
  const [amount, setAmount] = useState('100000');
  const [creatingLink, setCreatingLink] = useState(false);
  const [paymentSession, setPaymentSession] = useState(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  const pollingRef = useRef(null);

  const fetchWalletAndActivity = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const [walletRes, txRes, bookingRes] = await Promise.allSettled([
        walletApi.getWalletInfo(),
        walletApi.getTransactions({ limit: 10 }),
        historyApi.getMyBookings(),
      ]);

      if (walletRes.status === 'fulfilled') {
        const raw = walletRes.value.data?.data || walletRes.value.data || {};
        setWallet({
          balance: Number(raw.balance ?? raw.available_balance ?? 0),
          total_deposited: Number(raw.total_deposited ?? raw.totalDeposited ?? 0),
          total_spent: Number(raw.total_spent ?? raw.totalSpent ?? 0),
          status: raw.status || 'ACTIVE',
        });
      }

      if (txRes.status === 'fulfilled') {
        const rawList = Array.isArray(txRes.value)
          ? txRes.value
          : txRes.value?.data?.data || txRes.value?.data || [];
        setTransactions(Array.isArray(rawList) ? rawList : []);
      } else {
        try {
          const fallbackRes = await historyApi.getPaymentHistory();
          const rawFallback = fallbackRes.data?.data || fallbackRes.data || [];
          setTransactions(Array.isArray(rawFallback) ? rawFallback : []);
        } catch {
          setTransactions([]);
        }
      }

      if (bookingRes.status === 'fulfilled') {
        const rawBookings = bookingRes.value.data?.data || bookingRes.value.data || [];
        const activeCount = Array.isArray(rawBookings)
          ? rawBookings.filter((b) =>
              ['PENDING', 'CONFIRMED', 'ACTIVE'].includes((b.status || '').toUpperCase())
            ).length
          : 0;
        setActiveBookingsCount(activeCount);
      }
    } catch {
      toast.error('Không thể tải dữ liệu ví điện tử');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchWalletAndActivity();
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  useEffect(() => {
    if (!paymentSession?.orderCode || paymentSuccess || !isTopupOpen) {
      if (pollingRef.current) clearInterval(pollingRef.current);
      return;
    }

    pollingRef.current = setInterval(async () => {
      try {
        const res = await walletApi.checkPaymentStatus(paymentSession.orderCode);
        const raw = res.data?.data || res.data || {};
        const status = (raw.status || '').toUpperCase();

        if (status === 'PAID' || status === 'COMPLETED' || status === 'SUCCESS') {
          clearInterval(pollingRef.current);
          setPaymentSuccess(true);
          toast.success('Nạp tiền thành công! Số dư ví đã được cập nhật.');
          fetchWalletAndActivity(true);
        }
      } catch {
        // Silent retry during polling
      }
    }, 3000);

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [paymentSession, paymentSuccess, isTopupOpen]);

  const openTopupModal = () => {
    setPaymentSession(null);
    setPaymentSuccess(false);
    setAmount('100000');
    setIsTopupOpen(true);
  };

  const closeTopupModal = () => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    setIsTopupOpen(false);
    setPaymentSession(null);
    setPaymentSuccess(false);
  };

  const handleCreatePayosQr = async (e) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount < 10000) {
      toast.error('Số tiền nạp tối thiểu là 10.000đ');
      return;
    }

    setCreatingLink(true);
    try {
      const res = await walletApi.createPayosTopup({
        amount: numericAmount,
        description: `Nap vi SmartPay ${numericAmount}`,
      });
      const payload = res.data?.data || res.data || {};

      setPaymentSession({
        orderCode: payload.orderCode || payload.order_code,
        amount: payload.amount || numericAmount,
        qrCode: payload.qrCode || payload.qr_code || '',
        qrImageUrl: payload.qrImageUrl || payload.qr_url || '',
        checkoutUrl: payload.checkoutUrl || payload.checkout_url || '',
        accountNumber: payload.accountNumber || payload.account_number || '',
        accountName: payload.accountName || payload.account_name || '',
        bin: payload.bin || '',
        description: payload.description || '',
      });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể khởi tạo mã QR payOS');
    } finally {
      setCreatingLink(false);
    }
  };

  const handleCopyText = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    toast.success(`Đã sao chép ${label}`);
  };

  const buildVietQrImage = (session) => {
    if (session.qrImageUrl) return session.qrImageUrl;
    if (session.qrCode && session.qrCode.startsWith('http')) return session.qrCode;
    if (session.qrCode && session.qrCode.startsWith('data:image')) return session.qrCode;
    if (session.bin && session.accountNumber) {
      const encodedDesc = encodeURIComponent(session.description || '');
      const encodedName = encodeURIComponent(session.accountName || '');
      return `https://img.vietqr.io/image/${session.bin}-${session.accountNumber}-compact2.png?amount=${session.amount}&addInfo=${encodedDesc}&accountName=${encodedName}`;
    }
    return '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Tổng quan & Ví SmartPay
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Xin chào <span className="font-semibold text-slate-700">{user?.full_name || 'Khách hàng'}</span>, quản lý số dư ví và thanh toán phí gửi xe tự động
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchWalletAndActivity(true)}
            disabled={refreshing}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Làm mới
          </button>

          <button
            type="button"
            onClick={openTopupModal}
            className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nạp tiền qua payOS
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#0B1120] text-white rounded-2xl p-6 flex flex-col justify-between border border-slate-800">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/10 text-[11px] font-medium text-blue-200">
                <Wallet className="w-3.5 h-3.5" />
                VÍ ĐIỆN TỬ SMARTPAY
              </div>
              <p className="text-xs text-slate-400 mt-4">Số dư khả dụng hiện tại</p>
              <p className="text-3xl sm:text-4xl font-bold font-mono tracking-tight mt-1">
                {loading ? '---' : formatCurrency(wallet.balance)}
              </p>
            </div>

            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {wallet.status === 'ACTIVE' ? 'Đang hoạt động' : wallet.status}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-6 mt-6 border-t border-white/10">
            <div>
              <p className="text-[11px] text-slate-400">Tổng tiền đã nạp</p>
              <p className="text-sm font-bold font-mono text-slate-100 mt-1">
                {formatCurrency(wallet.total_deposited)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Tổng chi từ ví</p>
              <p className="text-sm font-bold font-mono text-slate-100 mt-1">
                {formatCurrency(wallet.total_spent)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 flex sm:justify-end items-end">
              <button
                type="button"
                onClick={openTopupModal}
                className="w-full sm:w-auto h-9 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-600 text-white rounded-lg transition-colors cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                Nạp tiền ngay
              </button>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Tiện ích nhanh</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Truy cập nhanh các dịch vụ bãi đỗ
            </p>

            <div className="space-y-2.5 mt-4">
              <Link
                to="/customer/bookings"
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:border-[#1D4ED8] hover:bg-blue-50/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-50 text-[#1D4ED8]">
                    <CalendarClock className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">Đặt chỗ & Vé tháng</p>
                    <p className="text-[11px] text-slate-500">
                      {activeBookingsCount} lịch đặt đang hiệu lực
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400" />
              </Link>

              <Link
                to="/customer/history"
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:border-[#1D4ED8] hover:bg-blue-50/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">Hóa đơn & Lịch sử</p>
                    <p className="text-[11px] text-slate-500">
                      Tra cứu lượt xe ra/vào bãi
                    </p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400" />
              </Link>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Tự động trừ phí qua cổng AutoPay khi số dư đủ điều kiện.</span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Biến động số dư gần đây</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Lịch sử nạp tiền qua payOS và thanh toán phí đỗ xe
            </p>
          </div>
          <Link
            to="/customer/history"
            className="text-xs font-semibold text-[#1D4ED8] hover:underline"
          >
            Xem tất cả
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-6">Mã giao dịch</th>
                <th className="py-3 px-4">Nội dung</th>
                <th className="py-3 px-4">Thời gian</th>
                <th className="py-3 px-4 text-center">Trạng thái</th>
                <th className="py-3 px-6 text-right">Số tiền</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-400">
                    Đang tải lịch sử giao dịch...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-400">
                    Chưa phát sinh giao dịch nào trong ví
                  </td>
                </tr>
              ) : (
                transactions.map((tx, idx) => {
                  const id = tx.id || tx.transaction_id || tx.order_code || idx;
                  const type = (tx.type || tx.transaction_type || '').toUpperCase();
                  const isTopup =
                    type.includes('TOPUP') ||
                    type.includes('DEPOSIT') ||
                    type.includes('REFUND') ||
                    Number(tx.amount) > 0 && !type.includes('PAYMENT');
                  const status = (tx.status || 'COMPLETED').toUpperCase();

                  return (
                    <tr key={id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 font-mono font-medium text-slate-700">
                        #{tx.order_code || tx.reference_code || id}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`p-1.5 rounded-lg ${
                              isTopup
                                ? 'bg-emerald-50 text-emerald-600'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isTopup ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <span className="font-medium text-slate-900">
                            {tx.description ||
                              (isTopup ? 'Nạp tiền vào ví SmartPay' : 'Thanh toán phí gửi xe')}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">
                        {formatDateTime(tx.created_at || tx.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                            status === 'PAID' || status === 'COMPLETED' || status === 'SUCCESS'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : status === 'PENDING'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          {status === 'PAID' || status === 'COMPLETED' || status === 'SUCCESS'
                            ? 'Thành công'
                            : status === 'PENDING'
                            ? 'Đang chờ'
                            : 'Đã hủy'}
                        </span>
                      </td>
                      <td
                        className={`py-3.5 px-6 text-right font-mono font-bold ${
                          isTopup ? 'text-emerald-600' : 'text-slate-900'
                        }`}
                      >
                        {isTopup ? '+' : '-'}
                        {formatCurrency(Math.abs(Number(tx.amount || 0)))}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isTopupOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <QrCode className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="text-sm font-bold text-slate-900">Nạp tiền qua VietQR (payOS)</h3>
              </div>
              <button
                type="button"
                onClick={closeTopupModal}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {paymentSuccess ? (
              <div className="p-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">Nạp tiền thành công!</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Hệ thống đã cộng{' '}
                    <span className="font-mono font-semibold text-emerald-600">
                      {formatCurrency(paymentSession?.amount)}
                    </span>{' '}
                    vào ví SmartPay của bạn.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeTopupModal}
                  className="w-full h-10 bg-[#1D4ED8] hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Hoàn tất
                </button>
              </div>
            ) : !paymentSession ? (
              <form onSubmit={handleCreatePayosQr} className="p-6 space-y-5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Nhập số tiền muốn nạp (VNĐ)
                  </label>
                  <input
                    type="number"
                    min="10000"
                    step="1000"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full h-11 px-3.5 text-base font-mono font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Số tiền nạp tối thiểu 10.000đ. Tiền vào ví ngay sau khi quét mã.
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-700 mb-2">Chọn nhanh mệnh giá</p>
                  <div className="grid grid-cols-3 gap-2">
                    {QUICK_AMOUNTS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAmount(String(preset))}
                        className={`py-2 px-2.5 text-xs font-mono font-semibold rounded-lg border transition-colors cursor-pointer ${
                          Number(amount) === preset
                            ? 'bg-blue-50 text-[#1D4ED8] border-[#1D4ED8]'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {preset.toLocaleString('vi-VN')}đ
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeTopupModal}
                    className="h-10 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={creatingLink}
                    className="h-10 px-5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
                  >
                    {creatingLink ? 'Đang tạo mã QR...' : 'Tạo mã QR thanh toán'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-6 space-y-4">
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 flex flex-col items-center">
                  {buildVietQrImage(paymentSession) ? (
                    <img
                      src={buildVietQrImage(paymentSession)}
                      alt="VietQR payOS"
                      className="w-52 h-52 object-contain bg-white p-2 rounded-lg border border-slate-200"
                    />
                  ) : (
                    <div className="w-52 h-52 bg-white border border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center p-4 text-center">
                      <QrCode className="w-10 h-10 text-slate-400 mb-2" />
                      <p className="text-[11px] text-slate-500">
                        Nhấn nút bên dưới để mở cổng thanh toán payOS
                      </p>
                    </div>
                  )}

                  <div className="mt-3 text-center">
                    <p className="text-[11px] text-slate-500">Số tiền cần thanh toán</p>
                    <p className="text-lg font-bold font-mono text-[#1D4ED8]">
                      {formatCurrency(paymentSession.amount)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs bg-white border border-slate-200/80 rounded-xl p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Mã đơn giao dịch</span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(paymentSession.orderCode, 'mã đơn')}
                      className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 hover:text-[#1D4ED8] cursor-pointer"
                    >
                      #{paymentSession.orderCode}
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>

                  {paymentSession.accountNumber && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Số tài khoản</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(paymentSession.accountNumber, 'số tài khoản')
                        }
                        className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 hover:text-[#1D4ED8] cursor-pointer"
                      >
                        {paymentSession.accountNumber}
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {paymentSession.description && (
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-slate-500 shrink-0">Nội dung CK</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(paymentSession.description, 'nội dung chuyển khoản')
                        }
                        className="inline-flex items-center gap-1 font-mono font-semibold text-slate-900 hover:text-[#1D4ED8] truncate cursor-pointer"
                      >
                        <span className="truncate">{paymentSession.description}</span>
                        <Copy className="w-3 h-3 shrink-0" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-600 font-medium">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Đang chờ xác nhận chuyển khoản...
                  </span>

                  {paymentSession.checkoutUrl && (
                    <a
                      href={paymentSession.checkoutUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Mở trang payOS
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}