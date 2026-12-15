import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, RefreshCw, TicketCheck } from 'lucide-react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { adminApi } from '../api/admin.api';
import { staffApi } from '../api/staff.api';

const localDate = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};

const currency = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(amount || 0)
  );

const dateTime = (value) =>
  value
    ? new Date(value).toLocaleString('vi-VN', {
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : '—';

const statusClass = (status) => {
  if (status === 'CONFIRMED' || status === 'ACTIVE' || status === 'PAID') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (status === 'PENDING') return 'bg-amber-50 text-amber-700 border-amber-200';
  if (status === 'CANCELLED' || status === 'EXPIRED' || status === 'REFUNDED') {
    return 'bg-slate-100 text-slate-600 border-slate-200';
  }
  return 'bg-blue-50 text-blue-700 border-blue-200';
};

export default function BookingOperationsPage({ staff = false }) {
  const [kind, setKind] = useState('BOOKING');
  const [from, setFrom] = useState(staff ? localDate() : '');
  const [to, setTo] = useState(staff ? localDate() : '');
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState('');
  const [cancelling, setCancelling] = useState('');

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const filters = staff
        ? { date: from || localDate() }
        : { from: from || undefined, to: to || undefined, status: status || undefined };
      const response = staff
        ? await staffApi.getBookings(filters)
        : kind === 'BOOKING'
          ? await adminApi.getBookings(filters)
          : await adminApi.getSubscriptions(filters);
      const list = response.data?.data || [];
      setRows(Array.isArray(list) ? list : []);
    } catch (error) {
      toast.error(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Không thể tải dữ liệu đặt chỗ'
      );
    } finally {
      setLoading(false);
    }
  }, [staff, kind, from, to, status]);

  useEffect(() => {
    const timer = setTimeout(fetchRows, 0);
    return () => clearTimeout(timer);
  }, [fetchRows]);

  const handleCheckIn = async (booking) => {
    const confirmed = window.confirm(
      `Xác nhận xe ${booking.plate_number} nhận ô ${booking.slot_code} tại ${booking.parking_lot_name}?`
    );
    if (!confirmed) return;
    setCheckingIn(booking.id);
    try {
      await staffApi.manualCheckIn({
        parking_lot_id: booking.parking_lot_id,
        vehicle_id: booking.vehicle_id,
      });
      toast.success('Đã xác nhận khách nhận chỗ');
      await fetchRows();
    } catch (error) {
      toast.error(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Không thể xác nhận khách nhận chỗ'
      );
    } finally {
      setCheckingIn('');
    }
  };

  const handleCancel = async (row) => {
    const paid = row.payment_status === 'PAID';
    const confirmed = window.confirm(
      `${kind === 'BOOKING' ? 'Hủy đơn đặt chỗ' : 'Hủy thuê bao'} này?` +
        (paid
          ? ' Giao dịch đã thanh toán không tự hoàn; hãy xử lý hoàn tiền riêng trong mục Thanh toán.'
          : '')
    );
    if (!confirmed) return;
    setCancelling(row.id);
    try {
      if (kind === 'BOOKING') await adminApi.cancelBooking(row.id);
      else await adminApi.cancelSubscription(row.id);
      toast.success('Đã hủy dịch vụ');
      await fetchRows();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          error.response?.data?.error?.message ||
          'Không thể hủy dịch vụ'
      );
    } finally {
      setCancelling('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {staff ? 'Đặt chỗ trong ngày' : 'Quản lý đặt chỗ & vé tháng'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {staff
              ? 'Xác nhận khách nhận chỗ; nếu ô đã bị chiếm, hệ thống tìm ô tương đương cùng khu vực.'
              : 'Tra cứu toàn bộ lịch sử đặt trước và thuê bao theo ngày, trạng thái và giao dịch.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!staff && (
            <Link
              to="/admin/payments"
              className="h-9 px-3 inline-flex items-center text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg"
            >
              Xử lý thanh toán / hoàn tiền
            </Link>
          )}
          <button
            type="button"
            onClick={fetchRows}
            disabled={loading}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        {!staff && (
          <div className="inline-flex p-1 bg-slate-100 rounded-lg">
            {['BOOKING', 'SUBSCRIPTION'].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setKind(value)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  kind === value ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
                }`}
              >
                {value === 'BOOKING' ? 'Đặt theo ngày' : 'Vé tháng / thuê bao'}
              </button>
            ))}
          </div>
        )}
        <label className="inline-flex items-center gap-2 text-xs text-slate-500">
          <CalendarDays className="w-4 h-4" />
          {staff ? 'Ngày' : 'Từ'}
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="h-8 px-2 text-xs text-slate-800 border border-slate-200 rounded-md"
          />
        </label>
        {!staff && (
          <>
            <label className="inline-flex items-center gap-2 text-xs text-slate-500">
              Đến
              <input
                type="date"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                className="h-8 px-2 text-xs text-slate-800 border border-slate-200 rounded-md"
              />
            </label>
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-8 px-2 text-xs border border-slate-200 rounded-md"
            >
              <option value="">Mọi trạng thái</option>
              {['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'ACTIVE', 'EXPIRED', 'CANCELLED'].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </>
        )}
        <span className="ml-auto text-xs text-slate-500">{rows.length} kết quả</span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Khách / xe</th>
                <th className="px-4 py-3">Bãi & ô cố định</th>
                <th className="px-4 py-3">Thời hạn</th>
                {!staff && kind === 'SUBSCRIPTION' && <th className="px-4 py-3">Gói</th>}
                <th className="px-4 py-3 text-right">Số tiền</th>
                <th className="px-4 py-3 text-center">Trạng thái</th>
                {!staff && <th className="px-4 py-3 text-center">Thanh toán</th>}
                {staff && <th className="px-4 py-3 text-right">Thao tác</th>}
                {!staff && <th className="px-4 py-3 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr><td colSpan="8" className="py-12 text-center text-slate-400">Đang tải...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan="8" className="py-12 text-center text-slate-400">Không có dữ liệu phù hợp</td></tr>
              ) : rows.map((row) => {
                const isSubscription = !staff && kind === 'SUBSCRIPTION';
                const rowStatus = row.status || '—';
                return (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{row.customer_name || '—'}</p>
                      <p className="font-mono text-slate-500">{row.plate_number || '—'}</p>
                      <p className="text-[10px] text-slate-400">{row.customer_phone || ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{row.parking_lot_name || '—'}</p>
                      <p className="text-slate-500">{row.area_name || '—'} · Ô {row.slot_code || '—'}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      <p>{dateTime(row.start_time || row.start_date)}</p>
                      <p className="text-slate-400">→ {dateTime(row.end_time || row.end_date)}</p>
                    </td>
                    {isSubscription && <td className="px-4 py-3 text-slate-600">{row.plan_name || '—'}</td>}
                    <td className="px-4 py-3 text-right font-mono font-semibold">{currency(isSubscription ? row.price : row.estimated_fee)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex px-2 py-0.5 rounded-md border ${statusClass(rowStatus)}`}>{rowStatus}</span>
                    </td>
                    {!staff && (
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex px-2 py-0.5 rounded-md border ${statusClass(row.payment_status)}`}>
                          {row.payment_status || '—'}
                        </span>
                        <p className="mt-1 text-[10px] text-slate-400">{row.payment_method || ''}</p>
                      </td>
                    )}
                    {!staff && (
                      <td className="px-4 py-3 text-right">
                        {['PENDING', 'CONFIRMED', 'ACTIVE', 'SUSPENDED'].includes(row.status) ? (
                          <button
                            type="button"
                            onClick={() => handleCancel(row)}
                            disabled={cancelling === row.id}
                            className="px-2.5 py-1 text-[11px] font-semibold text-rose-700 border border-rose-200 rounded-md disabled:opacity-60"
                          >
                            {cancelling === row.id ? 'Đang hủy' : 'Hủy'}
                          </button>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                    )}
                    {staff && (
                      <td className="px-4 py-3 text-right">
                        {row.status === 'CONFIRMED' && row.payment_status === 'PAID' ? (
                          <button
                            type="button"
                            onClick={() => handleCheckIn(row)}
                            disabled={checkingIn === row.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-700 rounded-md disabled:opacity-60"
                          >
                            <TicketCheck className="w-3.5 h-3.5" />
                            {checkingIn === row.id ? 'Đang xử lý' : 'Xác nhận nhận chỗ'}
                          </button>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
