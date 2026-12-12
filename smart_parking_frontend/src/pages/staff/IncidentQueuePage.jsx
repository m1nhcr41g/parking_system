import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  DoorOpen,
  FileText,
  Filter,
  HelpCircle,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  User,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { staffApi } from '../../api/staff.api';

const INCIDENT_TYPE_CONFIG = {
  GATE_ERROR: {
    label: 'Lỗi cổng / Barrier',
    icon: DoorOpen,
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  PAYMENT_ERROR: {
    label: 'Lỗi thanh toán / Ví',
    icon: CreditCard,
    badge: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  LOST_QR: {
    label: 'Mất / Lộ mã QR',
    icon: QrCode,
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  OTHER: {
    label: 'Sự cố khác',
    icon: HelpCircle,
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

const STATUS_CONFIG = {
  PENDING: {
    label: 'Chờ tiếp nhận',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  IN_PROGRESS: {
    label: 'Đang xử lý',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  RESOLVED: {
    label: 'Đã giải quyết',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  REJECTED: {
    label: 'Từ chối',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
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

export default function IncidentQueuePage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const [selectedIncident, setSelectedIncident] = useState(null);
  const [nextStatus, setNextStatus] = useState('RESOLVED');
  const [staffNote, setStaffNote] = useState('');
  const [reissueQrChecked, setReissueQrChecked] = useState(false);

  const fetchIncidents = async () => {
    setLoading(true);
    try {
      const res = await staffApi.getIncidents();
      const rawList = res.data?.data || res.data || [];
      setIncidents(Array.isArray(rawList) ? rawList : []);
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Không thể tải danh sách phiếu sự cố'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIncidents();
  }, []);

  const stats = useMemo(() => {
    return incidents.reduce(
      (acc, item) => {
        const st = (item.status || 'PENDING').toUpperCase();
        if (st === 'PENDING') acc.pending += 1;
        else if (st === 'IN_PROGRESS') acc.inProgress += 1;
        else if (st === 'RESOLVED') acc.resolved += 1;
        else if (st === 'REJECTED') acc.rejected += 1;
        return acc;
      },
      { pending: 0, inProgress: 0, resolved: 0, rejected: 0 }
    );
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return incidents.filter((item) => {
      const st = (item.status || 'PENDING').toUpperCase();
      const tp = (
        item.incident_type ||
        item.type ||
        item.category ||
        'OTHER'
      ).toUpperCase();

      const idStr = String(item.id || item.incident_id || '').toLowerCase();
      const plate = String(
        item.plate_number || item.license_plate || ''
      ).toLowerCase();
      const customer = String(
        item.customer_name || item.full_name || item.user_name || ''
      ).toLowerCase();
      const desc = String(
        item.description || item.title || ''
      ).toLowerCase();

      const matchSearch =
        !keyword ||
        idStr.includes(keyword) ||
        plate.includes(keyword) ||
        customer.includes(keyword) ||
        desc.includes(keyword);
      const matchStatus = statusFilter === 'ALL' || st === statusFilter;
      const matchType = typeFilter === 'ALL' || tp === typeFilter;

      return matchSearch && matchStatus && matchType;
    });
  }, [incidents, searchTerm, statusFilter, typeFilter]);

  const openProcessModal = (item) => {
    const currentStatus = (item.status || 'PENDING').toUpperCase();
    const incidentType = (
      item.incident_type ||
      item.type ||
      item.category ||
      'OTHER'
    ).toUpperCase();

    setSelectedIncident(item);
    setNextStatus(
      currentStatus === 'PENDING' || currentStatus === 'IN_PROGRESS'
        ? 'RESOLVED'
        : currentStatus
    );
    setStaffNote(item.staff_note || item.resolution_note || '');
    setReissueQrChecked(incidentType === 'LOST_QR' && currentStatus !== 'RESOLVED');
  };

  const closeProcessModal = () => {
    setSelectedIncident(null);
    setStaffNote('');
    setReissueQrChecked(false);
  };

  const handleProcessSubmit = async (e) => {
    e.preventDefault();
    if (!selectedIncident) return;

    const id = selectedIncident.id || selectedIncident.incident_id;
    const incidentType = (
      selectedIncident.incident_type ||
      selectedIncident.type ||
      selectedIncident.category ||
      'OTHER'
    ).toUpperCase();

    if (nextStatus === 'REJECTED' && !staffNote.trim()) {
      toast.error('Vui lòng nhập lý do từ chối phiếu sự cố');
      return;
    }

    setSubmitting(true);
    try {
      if (
        incidentType === 'LOST_QR' &&
        reissueQrChecked &&
        nextStatus === 'RESOLVED'
      ) {
        await staffApi.reissueLostQr(id, {
          vehicle_id: selectedIncident.vehicle_id,
          smartpass_id: selectedIncident.smartpass_id,
          staff_note: staffNote.trim(),
        });
      }

      await staffApi.updateIncidentStatus(id, {
        status: nextStatus,
        staff_note: staffNote.trim(),
        resolution_note: staffNote.trim(),
      });

      toast.success(
        reissueQrChecked && incidentType === 'LOST_QR' && nextStatus === 'RESOLVED'
          ? 'Đã cấp lại mã QR mới và đóng phiếu sự cố'
          : 'Đã cập nhật trạng thái xử lý sự cố'
      );
      closeProcessModal();
      fetchIncidents();
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Cập nhật xử lý sự cố thất bại'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Hàng đợi Xử lý Sự cố
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Tiếp nhận sự cố tại cổng, đối chiếu giao dịch ví và cấp lại thẻ QR cho khách hàng
          </p>
        </div>

        <button
          type="button"
          onClick={fetchIncidents}
          disabled={loading}
          className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-60 self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Làm mới hàng đợi
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Chờ tiếp nhận</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-2">
            {stats.pending}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Đang xử lý</span>
            <Wrench className="w-4 h-4 text-[#1D4ED8]" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-2">
            {stats.inProgress}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Đã giải quyết</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-2">
            {stats.resolved}
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Từ chối</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-slate-900 mt-2">
            {stats.rejected}
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo mã phiếu, biển số xe, tên khách hàng..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs font-medium bg-transparent text-slate-700 focus:outline-none"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="PENDING">Chờ tiếp nhận</option>
              <option value="IN_PROGRESS">Đang xử lý</option>
              <option value="RESOLVED">Đã giải quyết</option>
              <option value="REJECTED">Từ chối</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg">
            <AlertTriangle className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-xs font-medium bg-transparent text-slate-700 focus:outline-none"
            >
              <option value="ALL">Tất cả loại sự cố</option>
              <option value="GATE_ERROR">Lỗi cổng / Barrier</option>
              <option value="PAYMENT_ERROR">Lỗi thanh toán / Ví</option>
              <option value="LOST_QR">Mất / Lộ mã QR</option>
              <option value="OTHER">Sự cố khác</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-5">Mã phiếu</th>
                <th className="py-3.5 px-4">Phân loại</th>
                <th className="py-3.5 px-4">Khách hàng & Biển số</th>
                <th className="py-3.5 px-4">Nội dung sự cố</th>
                <th className="py-3.5 px-4">Thời gian gửi</th>
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
                <th className="py-3.5 px-5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    Đang tải hàng đợi sự cố...
                  </td>
                </tr>
              ) : filteredIncidents.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    Không có phiếu sự cố nào phù hợp bộ lọc
                  </td>
                </tr>
              ) : (
                filteredIncidents.map((item) => {
                  const id = item.id || item.incident_id;
                  const typeKey = (
                    item.incident_type ||
                    item.type ||
                    item.category ||
                    'OTHER'
                  ).toUpperCase();
                  const statusKey = (item.status || 'PENDING').toUpperCase();

                  const typeCfg =
                    INCIDENT_TYPE_CONFIG[typeKey] || INCIDENT_TYPE_CONFIG.OTHER;
                  const statusCfg =
                    STATUS_CONFIG[statusKey] || STATUS_CONFIG.PENDING;
                  const TypeIcon = typeCfg.icon;

                  return (
                    <tr key={id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5 font-mono font-bold text-slate-900">
                        #INC-{id}
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium rounded-md border ${typeCfg.badge}`}
                        >
                          <TypeIcon className="w-3 h-3" />
                          {typeCfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">
                          {item.customer_name || item.full_name || 'Khách vãng lai'}
                        </p>
                        {(item.plate_number || item.license_plate) && (
                          <p className="text-[11px] font-mono text-[#1D4ED8] mt-0.5">
                            {item.plate_number || item.license_plate}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-slate-700 line-clamp-2">
                          {item.description || item.title || 'Không có mô tả chi tiết'}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-slate-500 whitespace-nowrap">
                        {formatDateTime(item.created_at || item.createdAt)}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 text-[11px] font-semibold rounded-full border ${statusCfg.badge}`}
                        >
                          {statusCfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => openProcessModal(item)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                            statusKey === 'PENDING' || statusKey === 'IN_PROGRESS'
                              ? 'bg-[#1D4ED8] hover:bg-blue-800 text-white'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          {statusKey === 'PENDING' || statusKey === 'IN_PROGRESS'
                            ? 'Xử lý'
                            : 'Chi tiết'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedIncident && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#1D4ED8]" />
                <h3 className="text-sm font-bold text-slate-900">
                  Xử lý phiếu sự cố{' '}
                  <span className="font-mono text-[#1D4ED8]">
                    #INC-{selectedIncident.id || selectedIncident.incident_id}
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={closeProcessModal}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleProcessSubmit} className="p-6 space-y-4">
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1.5 text-slate-600">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-semibold text-slate-900 truncate">
                      {selectedIncident.customer_name ||
                        selectedIncident.full_name ||
                        'Khách hàng'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-slate-600">
                    <Car className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono font-bold text-[#1D4ED8]">
                      {selectedIncident.plate_number ||
                        selectedIncident.license_plate ||
                        'Chưa gắn biển số'}
                    </span>
                  </div>
                </div>

                {selectedIncident.smartpass_code && (
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                    <span className="text-slate-500">Mã thẻ SmartPass hiện tại</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedIncident.smartpass_code}
                    </span>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-200/70">
                  <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1 mb-1">
                    <FileText className="w-3 h-3" />
                    Mô tả từ khách hàng:
                  </p>
                  <p className="text-slate-800 leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200/60">
                    {selectedIncident.description ||
                      selectedIncident.title ||
                      'Không có nội dung chi tiết'}
                  </p>
                </div>
              </div>

              {(
                selectedIncident.incident_type ||
                selectedIncident.type ||
                selectedIncident.category ||
                ''
              ).toUpperCase() === 'LOST_QR' && (
                <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2">
                  <label className="inline-flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reissueQrChecked}
                      onChange={(e) => setReissueQrChecked(e.target.checked)}
                      className="w-4 h-4 mt-0.5 rounded border-rose-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <span className="text-xs text-rose-950">
                      <span className="font-semibold block">
                        Vô hiệu hóa mã QR cũ & Cấp phát mã QR mới
                      </span>
                      <span className="text-[11px] text-rose-700 block mt-0.5">
                        Hệ thống sẽ thu hồi token QR bị mất và đồng bộ mã mới cho chủ xe.
                      </span>
                    </span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Trạng thái cập nhật
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="IN_PROGRESS">Đang xử lý (Tiếp nhận kiểm tra)</option>
                  <option value="RESOLVED">Đã giải quyết (Hoàn tất)</option>
                  <option value="REJECTED">Từ chối yêu cầu</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Ghi chú phản hồi cho khách hàng
                </label>
                <textarea
                  rows="3"
                  value={staffNote}
                  onChange={(e) => setStaffNote(e.target.value)}
                  placeholder="Nhập kết quả kiểm tra cổng, đối chiếu giao dịch hoặc hướng dẫn nhận mã QR mới..."
                  className="w-full p-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeProcessModal}
                  className="h-9 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'Đang cập nhật...' : 'Lưu kết quả xử lý'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}