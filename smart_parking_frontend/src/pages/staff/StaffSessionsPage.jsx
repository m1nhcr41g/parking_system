// src/pages/staff/StaffSessionsPage.jsx
import { useEffect, useState } from 'react';
import {
  Car,
  Search,
  RefreshCw,
  LogOut,
  MapPin,
  Clock,
  CreditCard,
  CheckCircle2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { staffApi } from '../../api/staff.api';

function formatDateTime(value) {
  if (!value) return '—';
  const clean = String(value).replace('Z', '');
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatDuration(minutes) {
  const totalMins = Number(minutes);
  if (!Number.isFinite(totalMins) || totalMins < 0) return '—';
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours === 0) return `${mins} phút`;
  return `${hours}g ${mins}p`;
}

function formatCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0 ₫';
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(num);
}

// Kiểm tra phiên gửi xe có thuộc diện miễn phí (Đặt chỗ / Vé tháng còn hạn + 15 phút ân hạn) không
function getSessionBillingInfo(session) {
  if (!session) return { isReserved: false, isFreeInPeriod: false, isOverstay: false, endTime: null };
  const isReserved = Boolean(session.booking_id || session.subscription_id);
  const rawEnd = session.booking_end_time || session.subscription_end_date;

  if (!isReserved) {
    return { isReserved: false, isFreeInPeriod: false, isOverstay: false, endTime: null };
  }

  if (!rawEnd) {
    return { isReserved: true, isFreeInPeriod: true, isOverstay: false, endTime: null };
  }

  const endDate = new Date(String(rawEnd).replace('Z', ''));
  if (Number.isNaN(endDate.getTime())) {
    return { isReserved: true, isFreeInPeriod: true, isOverstay: false, endTime: rawEnd };
  }

  const graceEnd = new Date(endDate.getTime() + 15 * 60 * 1000);
  const isOverstay = new Date() > graceEnd;

  return {
    isReserved: true,
    isFreeInPeriod: !isOverstay,
    isOverstay,
    endTime: rawEnd,
  };
}

export default function StaffSessionsPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [parkingLotId, setParkingLotId] = useState('');
  const [search, setSearch] = useState('');

  // Modal check-out thủ công
  const [checkingOutSession, setCheckingOutSession] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [checkoutReceipt, setCheckoutReceipt] = useState(null);

  const fetchSessions = async (lotFilter = parkingLotId) => {
    setLoading(true);
    try {
      const res = await staffApi.getActiveSessions(lotFilter.trim());
      const list = res.data?.data || res.data || [];
      setSessions(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể tải danh sách phiên gửi xe đang hoạt động'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions('');
  }, []);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchSessions(parkingLotId);
  };

  const openCheckoutModal = (session) => {
    setCheckingOutSession(session);
    setPaymentMethod('CASH');
    setCheckoutReceipt(null);
  };

  const handleConfirmCheckout = async (e) => {
    e.preventDefault();
    if (!checkingOutSession?.session_id) return;

    setSubmittingCheckout(true);
    try {
      const res = await staffApi.manualCheckOut({
        session_id: checkingOutSession.session_id,
        payment_method: paymentMethod,
      });
      const receipt = res.data?.data || res.data;
      setCheckoutReceipt(receipt);
      toast.success(
        `Đã check-out xe ${checkingOutSession.plate_number || ''} thành công!`
      );
      await fetchSessions(parkingLotId);
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Check-out thủ công thất bại'
      );
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const q = search.trim().toLowerCase();
  const filteredSessions = sessions.filter((s) => {
    if (!q) return true;
    return (
      (s.plate_number || '').toLowerCase().includes(q) ||
      (s.parking_lot_name || '').toLowerCase().includes(q) ||
      (s.area_name || '').toLowerCase().includes(q) ||
      (s.slot_code || '').toLowerCase().includes(q) ||
      (s.session_id || '').toLowerCase().includes(q)
    );
  });

  const modalBilling = getSessionBillingInfo(checkingOutSession);

  return (
    <div className="space-y-5">
      {/* Thống kê & bộ lọc */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <Car className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Lượt gửi xe đang hoạt động ({filteredSessions.length})
              </h2>
              <p className="text-xs text-slate-500">
                Theo dõi xe đang đỗ trong bãi và thực hiện check-out thủ công khi khách rời bãi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchSessions(parkingLotId)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>

        <form
          onSubmit={handleFilterSubmit}
          className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100"
        >
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Tìm biển số, khu vực, vị trí đỗ..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent border-none outline-none text-sm text-slate-900 w-full"
            />
          </div>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Lọc theo Parking Lot ID (tùy chọn)"
              value={parkingLotId}
              onChange={(e) => setParkingLotId(e.target.value)}
              className="bg-transparent border-none outline-none text-sm text-slate-900 w-full"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer"
            >
              Áp dụng lọc
            </button>
            {parkingLotId && (
              <button
                type="button"
                onClick={() => {
                  setParkingLotId('');
                  fetchSessions('');
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 text-sm hover:bg-slate-50 cursor-pointer"
              >
                Xóa lọc
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Bảng phiên đang gửi */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
          Đang tải danh sách phiên gửi xe...
        </div>
      ) : filteredSessions.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
          Hiện không có lượt gửi xe nào đang hoạt động.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Biển số & Loại xe</th>
                  <th className="py-3 px-4">Bãi & Vị trí đỗ</th>
                  <th className="py-3 px-4">Giờ vào</th>
                  <th className="py-3 px-4">Thời gian đã đỗ</th>
                  <th className="py-3 px-4">Hình thức vào</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSessions.map((s) => (
                  <tr key={s.session_id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900">
                        {s.plate_number || 'KHÔNG BIỂN'}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <span>{s.vehicle_type || '—'}</span>
                        {s.booking_id ? (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
                            Đặt chỗ ngày
                          </span>
                        ) : s.subscription_id ? (
                          <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 font-semibold">
                            Vé tháng
                          </span>
                        ) : (
                          <span>• {s.vehicle_id ? 'Xe đăng ký' : 'Khách vãng lai'}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-800">
                        {s.parking_lot_name || s.parking_lot_id}
                      </div>
                      <div className="text-xs text-slate-500">
                        Khu: {s.area_name || '—'} • Ô: <strong>{s.slot_code || '—'}</strong>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {formatDateTime(s.entry_time)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-[#1D4ED8]">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDuration(s.duration_minutes)}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                        {s.access_method || 'ACTIVE'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openCheckoutModal(s)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Check-out</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Check-out thủ công */}
      {checkingOutSession && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setCheckingOutSession(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Xác nhận Check-out thủ công
              </h3>
              <button
                type="button"
                onClick={() => setCheckingOutSession(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!checkoutReceipt ? (
              <form onSubmit={handleConfirmCheckout} className="space-y-4">
                <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5 text-sm border border-slate-200/70">
                  <div>
                    <span className="text-slate-500">Biển số:</span>{' '}
                    <strong className="text-slate-900">
                      {checkingOutSession.plate_number || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Bãi / Ô đỗ:</span>{' '}
                    <strong className="text-slate-900">
                      {checkingOutSession.parking_lot_name} ({checkingOutSession.slot_code || '—'})
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Giờ vào:</span>{' '}
                    <span className="text-slate-700">
                      {formatDateTime(checkingOutSession.entry_time)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Thời gian đã gửi:</span>{' '}
                    <strong className="text-[#2563EB]">
                      {formatDuration(checkingOutSession.duration_minutes)}
                    </strong>
                  </div>
                  {modalBilling.endTime && (
                    <div>
                      <span className="text-slate-500">Hạn đặt chỗ / vé:</span>{' '}
                      <strong className="text-slate-800">
                        {formatDateTime(modalBilling.endTime)}
                      </strong>
                    </div>
                  )}
                </div>

                {modalBilling.isFreeInPeriod ? (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 space-y-1">
                    <div className="font-bold">
                      {checkingOutSession.booking_id
                        ? 'Khách đặt chỗ trước trong hạn — Không phát sinh phí (0 ₫)'
                        : 'Khách vé tháng còn hiệu lực — Không phát sinh phí (0 ₫)'}
                    </div>
                    <div>
                      Bấm hoàn tất để kết thúc phiên và giải phóng ô đỗ.
                    </div>
                  </div>
                ) : (
                  <>
                    {modalBilling.isOverstay && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                        Xe rời bãi quá giờ đăng ký (sau 15 phút ân hạn). Hệ thống sẽ tự động tính phụ phí quá giờ.
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {modalBilling.isOverstay
                          ? 'Phương thức thanh toán phụ phí quá giờ'
                          : 'Phương thức thanh toán'}
                      </label>
                      <div className="grid grid-cols-2 gap-2.5">
                        {[
                          { value: 'CASH', label: 'Tiền mặt (CASH)' },
                          { value: 'WALLET', label: 'Ví / Khác (WALLET)' },
                        ].map((m) => (
                          <button
                            key={m.value}
                            type="button"
                            onClick={() => setPaymentMethod(m.value)}
                            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                              paymentMethod === m.value
                                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>{m.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCheckingOutSession(null)}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={submittingCheckout}
                    className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {submittingCheckout ? 'Đang xử lý...' : 'Hoàn tất Check-out'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-sm font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Phiên gửi xe đã hoàn tất & giải phóng ô đỗ</span>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5 text-sm border border-slate-200/70">
                  <div>
                    <span className="text-slate-500">Biển số:</span>{' '}
                    <strong>{checkoutReceipt.plate_number}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Thời lượng gửi:</span>{' '}
                    <strong>{checkoutReceipt.duration_hours} giờ</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Tổng phí phát sinh:</span>{' '}
                    <strong className="text-emerald-700 text-base">
                      {formatCurrency(checkoutReceipt.total_fee)}
                    </strong>
                  </div>
                  {Number(checkoutReceipt.total_fee) > 0 && (
                    <div>
                      <span className="text-slate-500">Thanh toán:</span>{' '}
                      <strong>{checkoutReceipt.payment_method}</strong> ({checkoutReceipt.payment_status})
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setCheckingOutSession(null)}
                  className="w-full py-2.5 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}