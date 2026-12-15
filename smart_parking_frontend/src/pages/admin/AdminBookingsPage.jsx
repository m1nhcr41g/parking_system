import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Search, RefreshCw, XCircle, Calendar, Building2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { bookingApi } from '../../api/booking.api';

const STATUS_LABELS = {
  PENDING: { text: 'Chờ nhận chỗ', color: 'bg-amber-100 text-amber-800' },
  CONFIRMED: { text: 'Đã xác nhận', color: 'bg-blue-100 text-blue-800' },
  CHECKED_IN: { text: 'Đang đỗ', color: 'bg-emerald-100 text-emerald-800' },
  COMPLETED: { text: 'Hoàn thành', color: 'bg-slate-100 text-slate-700' },
  EXPIRED: { text: 'Hết hạn', color: 'bg-rose-100 text-rose-800' },
  CANCELLED: { text: 'Đã hủy', color: 'bg-gray-100 text-gray-500' },
};

const formatLocalDateTime = (dt) => {
  if (!dt) return '—';
  const d = new Date(String(dt).replace('Z', ''));
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
};

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingApi.getAllBookings({
        date: dateFilter || undefined,
        status: statusFilter,
        search: search || undefined,
      });
      setBookings(res.data?.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Lỗi tải dữ liệu đặt chỗ');
    } finally {
      setLoading(false);
    }
  }, [dateFilter, statusFilter, search]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const stats = useMemo(() => {
    const total = bookings.length;
    const active = bookings.filter((b) => ['PENDING', 'CONFIRMED', 'CHECKED_IN'].includes(b.status)).length;
    const completed = bookings.filter((b) => b.status === 'COMPLETED').length;
    const revenue = bookings
      .filter((b) => b.status !== 'CANCELLED' && b.status !== 'EXPIRED')
      .reduce((sum, b) => sum + Number(b.estimated_fee || 0), 0);
    return { total, active, completed, revenue };
  }, [bookings]);

  const handleAdminCancel = async (id) => {
    if (!window.confirm('Bạn có chắc chắn muốn hủy đơn đặt chỗ này?')) return;
    try {
      await bookingApi.adminCancelBooking(id);
      toast.success('Đã hủy đơn đặt chỗ thành công');
      fetchBookings();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Hủy đơn thất bại');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Giám sát Đặt chỗ Toàn hệ thống</h1>
          <p className="text-sm text-slate-500 mt-1">Theo dõi toàn bộ lịch sử đặt chỗ theo ngày, tỷ lệ sử dụng và xử lý hủy đơn ngoại lệ</p>
        </div>
        <button
          onClick={fetchBookings}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* Thẻ thống kê nhanh */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Tổng lượt đặt</div>
          <div className="text-2xl font-bold text-slate-800 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Đang giữ chỗ / Đang đỗ</div>
          <div className="text-2xl font-bold text-blue-600 mt-1">{stats.active}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Đã hoàn thành</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{stats.completed}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Doanh thu đặt trước (ước tính)</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">{stats.revenue.toLocaleString('vi-VN')} đ</div>
        </div>
      </div>

      {/* Thanh lọc */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Lọc theo ngày (để trống = tất cả)</label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Trạng thái</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chờ nhận chỗ</option>
            <option value="CONFIRMED">Đã xác nhận</option>
            <option value="CHECKED_IN">Đang đỗ</option>
            <option value="COMPLETED">Hoàn thành</option>
            <option value="EXPIRED">Hết hạn</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-500 mb-1">Tìm kiếm</label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Biển số, mã ô, tên khách hàng, số điện thoại..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
        </div>
      </div>

      {/* Bảng danh sách */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Bãi đỗ & Ô</th>
                <th className="py-3.5 px-4">Khách hàng</th>
                <th className="py-3.5 px-4">Phương tiện</th>
                <th className="py-3.5 px-4">Thời gian đặt</th>
                <th className="py-3.5 px-4">Phí đặt chỗ</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-500">
                    Không tìm thấy đơn đặt chỗ nào phù hợp.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => {
                  const st = STATUS_LABELS[b.status] || { text: b.status, color: 'bg-gray-100 text-gray-700' };
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800 flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" /> {b.lot_name}
                        </div>
                        <div className="text-xs text-blue-600 font-medium">{b.area_name} • Ô {b.slot_code}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{b.customer_name}</div>
                        <div className="text-xs text-slate-500">{b.customer_phone}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{b.plate_number}</div>
                        <div className="text-xs text-slate-500">{b.vehicle_type}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div>Từ: {formatLocalDateTime(b.start_time)}</div>
                        <div>Đến: {formatLocalDateTime(b.end_time)}</div>
                      </td>   
                      <td className="py-3.5 px-4 font-semibold text-slate-800">
                        {Number(b.estimated_fee || 0).toLocaleString('vi-VN')} đ
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${st.color}`}>
                          {st.text}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {['PENDING', 'CONFIRMED'].includes(b.status) && (
                          <button
                            onClick={() => handleAdminCancel(b.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Hủy đơn
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}