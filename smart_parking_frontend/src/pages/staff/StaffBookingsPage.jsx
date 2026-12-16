import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Search, RefreshCw, CheckCircle, LogOut, ArrowRightLeft, AlertTriangle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { bookingApi } from '../../api/booking.api';

const STATUS_BADGES = {
  PENDING: { label: 'Chờ thanh toán', className: 'bg-amber-100 text-amber-800 border-amber-200' },
  CONFIRMED: { label: 'Đã xác nhận', className: 'bg-blue-100 text-blue-800 border-blue-200' },
  CHECKED_IN: { label: 'Đang đỗ', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  COMPLETED: { label: 'Hoàn thành', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  EXPIRED: { label: 'Quá hạn nhận', className: 'bg-rose-100 text-rose-800 border-rose-200' },
  CANCELLED: { label: 'Đã hủy', className: 'bg-gray-100 text-gray-500 border-gray-200' },
};

// Kiểm tra quá giờ thực tế (ân hạn 15 phút sau end_time)
const isBookingOverstay = (booking) => {
  if (!booking) return false;
  if (booking.is_overstay === 1) {
    const end = new Date(String(booking.end_time).replace('Z', ''));
    if (!Number.isNaN(end.getTime())) {
      return new Date() > new Date(end.getTime() + 15 * 60 * 1000);
    }
    return true;
  }
  if (!booking.end_time) return false;
  const end = new Date(String(booking.end_time).replace('Z', ''));
  if (Number.isNaN(end.getTime())) return false;
  return new Date() > new Date(end.getTime() + 15 * 60 * 1000);
};

// Kiểm tra đơn còn hiệu lực để khách có thể ra/vào nhiều lần
const isStillWithinBookingWindow = (booking) => {
  if (!booking?.end_time) return false;
  const end = new Date(String(booking.end_time).replace('Z', ''));
  if (Number.isNaN(end.getTime())) return false;
  return new Date() < end;
};

export default function StaffBookingsPage() {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  // Modal đổi ô đỗ
  const [reassignModal, setReassignModal] = useState({ open: false, booking: null, availableSlots: [], newSlotId: '' });

  // Modal Check-out
  const [checkoutModal, setCheckoutModal] = useState({ open: false, booking: null, paymentMethod: 'CASH' });

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingApi.getAllBookings({
        date: selectedDate || undefined,
        status: statusFilter,
        search: search || undefined,
      });
      setBookings(res.data?.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể tải danh sách đặt chỗ');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, statusFilter, search]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleOpenReassign = async (booking) => {
    try {
      const res = await bookingApi.getAvailableSlots({
        areaId: booking.area_id,
        startTime: String(booking.start_time).replace('Z', ''),
        endTime: String(booking.end_time).replace('Z', ''),
      });
      const slots = (res.data?.data || []).filter((s) => s.id !== booking.slot_id);
      setReassignModal({
        open: true,
        booking,
        availableSlots: slots,
        newSlotId: slots[0]?.id || '',
      });
    } catch (error) {
      toast.error('Không tải được danh sách ô trống');
    }
  };

  const handleConfirmReassign = async () => {
    if (!reassignModal.newSlotId) return toast.error('Vui lòng chọn ô đỗ mới');
    try {
      await bookingApi.reassignSlot(reassignModal.booking.id, reassignModal.newSlotId);
      toast.success('Đã chuyển sang ô đỗ mới thành công');
      setReassignModal({ open: false, booking: null, availableSlots: [], newSlotId: '' });
      fetchBookings();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Đổi ô thất bại');
    }
  };

  const handleCheckIn = async (bookingId) => {
    try {
      await bookingApi.checkInBooking(bookingId);
      toast.success('Xác nhận xe vào bãi thành công');
      fetchBookings();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Check-in thất bại');
    }
  };

  const handleConfirmCheckOut = async () => {
    try {
      const res = await bookingApi.checkOutBooking(checkoutModal.booking.id, checkoutModal.paymentMethod);
      const data = res.data?.data;
      if (data?.canReEnter) {
        toast.success('Check-out thành công. Ô đỗ vẫn được giữ cho khách trong thời hạn đặt chỗ.');
      } else {
        toast.success(res.data?.message || 'Check-out thành công');
      }
      setCheckoutModal({ open: false, booking: null, paymentMethod: 'CASH' });
      fetchBookings();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Check-out thất bại');
    }
  };

  const formatDateTime = (dt) => {
    if (!dt) return '';
    return new Date(String(dt).replace('Z', '')).toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const checkoutTarget = checkoutModal.booking;
  const overstay = isBookingOverstay(checkoutTarget);
  const canReEnterAfterExit = isStillWithinBookingWindow(checkoutTarget);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Quản lý Đặt chỗ & Giữ chỗ tại bãi</h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi lịch đặt chỗ theo ngày, điều phối ô đỗ và xử lý Check-in / Check-out
          </p>
        </div>
        <button
          onClick={fetchBookings}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* Bộ lọc */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Ngày trực bãi</label>
          <div className="relative">
            <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Trạng thái</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="PENDING">Chờ thanh toán (PENDING)</option>
            <option value="CONFIRMED">Đã xác nhận (CONFIRMED)</option>
            <option value="CHECKED_IN">Đang đỗ (CHECKED_IN)</option>
            <option value="COMPLETED">Hoàn thành (COMPLETED)</option>
            <option value="EXPIRED">Quá hạn nhận (EXPIRED)</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-medium text-slate-500 mb-1">Tìm kiếm nhanh</label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Nhập biển số, mã ô (A01...), tên hoặc SĐT khách hàng..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>
      </div>

      {/* Bảng dữ liệu */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                <th className="py-3.5 px-4">Vị trí ô</th>
                <th className="py-3.5 px-4">Phương tiện</th>
                <th className="py-3.5 px-4">Khách hàng</th>
                <th className="py-3.5 px-4">Thời hạn đặt</th>
                <th className="py-3.5 px-4">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-slate-500">
                    Không có lịch đặt chỗ nào trong ngày đã chọn.
                  </td>
                </tr>
              ) : (
                bookings.map((item) => {
                  const badge = STATUS_BADGES[item.status] || { label: item.status, className: 'bg-gray-100 text-gray-700' };
                  const isWaiting = ['PENDING', 'CONFIRMED'].includes(item.status);
                  const canCheckIn = isWaiting && item.payment_status === 'PAID';
                  const isSlotBlocked = canCheckIn && item.slot_status === 'OCCUPIED';

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-blue-600 text-base">Ô {item.slot_code}</div>
                        <div className="text-xs text-slate-500">{item.area_name}</div>
                        {isSlotBlocked && (
                          <span className="inline-flex items-center gap-1 mt-1 text-xs font-medium text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                            <AlertTriangle className="w-3 h-3" /> Ô đang bị xe khác chiếm
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{item.plate_number}</div>
                        <div className="text-xs text-slate-500">{item.vehicle_type}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{item.customer_name}</div>
                        <div className="text-xs text-slate-500">{item.customer_phone}</div>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-slate-600 space-y-1">
                        <div><span className="font-medium">Nhận:</span> {formatDateTime(item.start_time)}</div>
                        <div><span className="font-medium">Trả:</span> {formatDateTime(item.end_time)}</div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${badge.className}`}>
                          {badge.label}
                        </span>
                        {item.is_overstay === 1 && (
                          <div className="mt-1 text-xs font-semibold text-rose-600">
                            Đang đỗ quá giờ!
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right space-x-2">
                        {isWaiting && canCheckIn && (
                          <>
                            <button
                              onClick={() => handleOpenReassign(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg"
                              title="Chuyển sang ô trống khác nếu ô cũ bị kẹt"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              Đổi ô
                            </button>
                            <button
                              onClick={() => handleCheckIn(item.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                            >
                              <CheckCircle className="w-3.5 h-3.5" />
                              Nhận chỗ
                            </button>
                          </>
                        )}
                        {isWaiting && !canCheckIn && (
                          <span className="text-xs font-medium text-amber-700">
                            Chờ thanh toán
                          </span>
                        )}

                        {item.status === 'CHECKED_IN' && (
                          <button
                            onClick={() => setCheckoutModal({ open: true, booking: item, paymentMethod: 'CASH' })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                            Check-out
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

      {/* Modal Đổi Ô Tương Đương */}
      {reassignModal.open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-slate-800">Điều chuyển ô đỗ tương đương</h3>
            <p className="text-sm text-slate-600">
              Xe <span className="font-semibold">{reassignModal.booking?.plate_number}</span> (đang đặt{' '}
              <span className="font-semibold">Ô {reassignModal.booking?.slot_code}</span>) sẽ được chuyển sang ô trống khác trong{' '}
              <span className="font-semibold">{reassignModal.booking?.area_name}</span>:
            </p>

            {reassignModal.availableSlots.length === 0 ? (
              <div className="p-3 bg-rose-50 text-rose-700 text-sm rounded-lg">
                Khu vực này hiện không còn ô trống nào khác trong khung giờ này.
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Chọn ô trống thay thế</label>
                <select
                  value={reassignModal.newSlotId}
                  onChange={(e) => setReassignModal({ ...reassignModal, newSlotId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {reassignModal.availableSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      Ô {slot.code} (Trống)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setReassignModal({ open: false, booking: null, availableSlots: [], newSlotId: '' })}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Hủy
              </button>
              {reassignModal.availableSlots.length > 0 && (
                <button
                  onClick={handleConfirmReassign}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  Xác nhận đổi ô
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Xác nhận Check-out */}
      {checkoutModal.open && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-slate-800">Xác nhận trả chỗ (Check-out)</h3>
            <div className="text-sm text-slate-600 space-y-1.5 bg-slate-50 p-3 rounded-lg">
              <div>Biển số xe: <span className="font-semibold text-slate-800">{checkoutTarget?.plate_number}</span></div>
              <div>Vị trí: <span className="font-semibold text-slate-800">Ô {checkoutTarget?.slot_code}</span></div>
              <div>Giờ hết hạn đăng ký: <span className="font-semibold text-slate-800">{formatDateTime(checkoutTarget?.end_time)}</span></div>
            </div>

            {!overstay ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 space-y-1">
                <div className="font-semibold">Trong thời hạn đặt chỗ — Không phát sinh phí (0 ₫)</div>
                {canReEnterAfterExit && (
                  <div>Khách vẫn còn thời hạn giữ chỗ đến {formatDateTime(checkoutTarget?.end_time)} và có thể quay lại gửi tiếp.</div>
                )}
              </div>
            ) : (
              <>
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                  Xe rời bãi muộn hơn giờ đăng ký (đã quá 15 phút ân hạn). Hệ thống sẽ tự động tính phụ phí quá giờ theo đơn giá của bãi.
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Hình thức thanh toán phí quá giờ</label>
                  <select
                    value={checkoutModal.paymentMethod}
                    onChange={(e) => setCheckoutModal({ ...checkoutModal, paymentMethod: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="CASH">Tiền mặt tại cổng (CASH)</option>
                    <option value="QR_CODE">Chuyển khoản QR (QR_CODE)</option>
                    <option value="WALLET">Ví SmartPay (WALLET)</option>
                  </select>
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setCheckoutModal({ open: false, booking: null, paymentMethod: 'CASH' })}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Đóng
              </button>
              <button
                onClick={handleConfirmCheckOut}
                className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg"
              >
                Hoàn tất Check-out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}