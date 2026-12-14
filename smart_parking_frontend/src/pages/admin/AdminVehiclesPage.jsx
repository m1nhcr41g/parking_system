import { useEffect, useMemo, useState } from 'react';
import {
  Car,
  Search,
  RefreshCw,
  Filter,
  Eye,
  ShieldCheck,
  Clock,
  Lock,
  Unlock,
  X,
  ChevronLeft,
  ChevronRight,
  FileText,
  User,
  ExternalLink,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';

const VEHICLE_CONFIG = {
  CAR: {
    label: 'Ô tô',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  MOTORBIKE: {
    label: 'Xe máy',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  BICYCLE: {
    label: 'Xe đạp',
    className: 'bg-teal-50 text-teal-700 border-teal-200',
  },
};

const VERIFY_CONFIG = {
  PENDING: {
    label: 'Chờ xác minh',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  UNDER_REVIEW: {
    label: 'Đang kiểm tra',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  VERIFIED: {
    label: 'Đã xác minh',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  REJECTED: {
    label: 'Bị từ chối',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  EXPIRED: {
    label: 'Hết hạn',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

const STATUS_CONFIG = {
  ACTIVE: {
    label: 'Đang hoạt động',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  INACTIVE: {
    label: 'Ngừng hoạt động',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  SUSPENDED: {
    label: 'Đã khóa',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

const API_ORIGIN =
  import.meta.env.VITE_API_URL?.replace(/\/api\/v\d+\/?$/, '') ||
  'http://localhost:5000';

function resolveFileUrl(fileUrl) {
  if (!fileUrl) return '';
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const normalized = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
  return `${API_ORIGIN}${normalized}`;
}

const formatDate = (value) => {
  if (!value) return '—';

  return new Date(value).toLocaleDateString('vi-VN');
};

const EMPTY_PAGINATION = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 0,
};

export default function AdminVehiclesPage() {
  const [vehicles, setVehicles] = useState([]);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [verifyFilter, setVerifyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [statusModal, setStatusModal] = useState(null);
  const [statusReason, setStatusReason] = useState('');

  const fetchVehicles = async (page = pagination.page, manual = false) => {
    if (manual) setRefreshing(true);
    else setLoading(true);

    try {
      const params = {
        page,
        limit: pagination.limit,
        search: searchTerm.trim() || undefined,
        type: vehicleFilter === 'ALL' ? undefined : vehicleFilter,
        verify_status:
          verifyFilter === 'ALL' ? undefined : verifyFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      };

      const res = await adminApi.getVehicles(params);
      const raw = res.data?.data || {};

      setVehicles(Array.isArray(raw.vehicles) ? raw.vehicles : []);
      setPagination(raw.pagination || EMPTY_PAGINATION);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
        error.response?.data?.error?.message ||
        'Không thể tải danh sách phương tiện'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchVehicles(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchTerm, vehicleFilter, verifyFilter, statusFilter]);

  const statistics = useMemo(() => {
    return {
      total: pagination.total,
      verified: vehicles.filter(
        (v) => v.verify_status === 'VERIFIED'
      ).length,
      pending: vehicles.filter(
        (v) => v.verify_status === 'PENDING'
      ).length,
      suspended: vehicles.filter(
        (v) => v.status === 'SUSPENDED'
      ).length,
    };
  }, [vehicles, pagination.total]);

  const handleUpdateStatus = async () => {
    if (!statusModal) return;

    const { vehicle, nextStatus } = statusModal;

    if (
      ['INACTIVE', 'SUSPENDED'].includes(nextStatus) &&
      !statusReason.trim()
    ) {
      toast.error('Vui lòng nhập lý do thay đổi trạng thái');
      return;
    }

    setUpdating(true);

    try {
      await adminApi.updateVehicleStatus(vehicle.id, {
        status: nextStatus,
        status_reason: statusReason.trim() || null,
      });

      toast.success('Cập nhật trạng thái phương tiện thành công');

      setStatusModal(null);
      setStatusReason('');

      if (selectedVehicle?.id === vehicle.id) {
        setSelectedVehicle((prev) => ({
          ...prev,
          status: nextStatus,
          status_reason: statusReason.trim() || null,
        }));
      }

      await fetchVehicles(pagination.page);
    } catch (error) {
      toast.error(
        error.response?.data?.error?.message ||
        error.response?.data?.message ||
        'Không thể cập nhật trạng thái'
      );
    } finally {
      setUpdating(false);
    }
  };

  const openStatusModal = (vehicle, nextStatus) => {
    setStatusReason('');
    setStatusModal({ vehicle, nextStatus });
  };

  const statCards = [
    {
      label: 'Tổng phương tiện',
      value: statistics.total,
      icon: Car,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Đã xác minh',
      value: statistics.verified,
      icon: ShieldCheck,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Chờ xác minh',
      value: statistics.pending,
      icon: Clock,
      color: 'text-amber-600 bg-amber-50',
    },
    {
      label: 'Đang bị khóa',
      value: statistics.suspended,
      icon: Lock,
      color: 'text-rose-600 bg-rose-50',
    },
  ];

  const vehicleType = (type) =>
    VEHICLE_CONFIG[type] || {
      label: type || '—',
      className: 'bg-slate-100 text-slate-600 border-slate-200',
    };

  const verifyStatus = (status) =>
    VERIFY_CONFIG[status] || {
      label: status || '—',
      className: 'bg-slate-100 text-slate-600 border-slate-200',
    };

  const activeStatus = (status) =>
    STATUS_CONFIG[status] || {
      label: status || '—',
      className: 'bg-slate-100 text-slate-600 border-slate-200',
    };

  const resolvedDocUrl = resolveFileUrl(selectedVehicle?.file_url);
  const isPdfDoc = /\.pdf(\?|$)/i.test(selectedVehicle?.file_url || '');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Quản lý phương tiện
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Theo dõi thông tin, trạng thái xác minh và quản lý hoạt động phương tiện trong hệ thống.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchVehicles(pagination.page, true)}
          disabled={loading || refreshing}
          className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((item) => {
          const Icon = item.icon;

          return (
            <div
              key={item.label}
              className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between"
            >
              <div>
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="text-2xl font-bold text-slate-900 mt-2">
                  {loading ? '—' : item.value}
                </p>
              </div>

              <div className={`p-3 rounded-xl ${item.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex flex-col xl:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm biển số, chủ xe, email hoặc số điện thoại..."
              className="w-full h-10 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="ALL">Tất cả loại xe</option>
              <option value="CAR">Ô tô</option>
              <option value="MOTORBIKE">Xe máy</option>
              <option value="BICYCLE">Xe đạp</option>
            </select>

            <select
              value={verifyFilter}
              onChange={(e) => setVerifyFilter(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="ALL">Tất cả xác minh</option>
              {Object.entries(VERIFY_CONFIG).map(([key, value]) => (
                <option key={key} value={key}>{value.label}</option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg"
            >
              <option value="ALL">Tất cả trạng thái</option>
              {Object.entries(STATUS_CONFIG).map(([key, value]) => (
                <option key={key} value={key}>{value.label}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Danh sách phương tiện
            </h2>
            <p className="text-[11px] text-slate-500 mt-1">
              Tổng cộng {pagination.total} phương tiện
            </p>
          </div>

          <Filter className="w-4 h-4 text-slate-400" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="px-4 py-3">Phương tiện</th>
                <th className="px-4 py-3">Chủ sở hữu</th>
                <th className="px-4 py-3">Xác minh</th>
                <th className="px-4 py-3">Hoạt động</th>
                <th className="px-4 py-3">Ngày đăng ký</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-14 text-center text-slate-400">
                    Đang tải danh sách phương tiện...
                  </td>
                </tr>
              ) : vehicles.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-14 text-center text-slate-400">
                    Không tìm thấy phương tiện phù hợp
                  </td>
                </tr>
              ) : (
                vehicles.map((vehicle) => {
                  const type = vehicleType(vehicle.type);
                  const verify = verifyStatus(vehicle.verify_status);
                  const status = activeStatus(vehicle.status);

                  return (
                    <tr key={vehicle.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-4">
                        <p className="font-bold font-mono text-slate-900">
                          {vehicle.plate_number || 'Chưa có biển số'}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`px-2 py-0.5 rounded border text-[10px] ${type.className}`}>
                            {type.label}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {[vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Chưa cập nhật'}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-800">
                          {vehicle.account_owner_name || 'Chưa có thông tin'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {vehicle.owner_phone || vehicle.owner_email || '—'}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <span className={`inline-flex px-2 py-1 rounded-md border text-[10px] font-semibold ${verify.className}`}>
                          {verify.label}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <span className={`inline-flex px-2 py-1 rounded-md border text-[10px] font-semibold ${status.className}`}>
                          {status.label}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-slate-500 font-mono">
                        {formatDate(vehicle.created_at)}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex justify-end items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setSelectedVehicle(vehicle)}
                            title="Xem chi tiết"
                            className="p-2 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {vehicle.status === 'ACTIVE' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => openStatusModal(vehicle, 'SUSPENDED')}
                                title="Khóa phương tiện"
                                className="p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Lock className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => openStatusModal(vehicle, 'INACTIVE')}
                                title="Ngừng kích hoạt"
                                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openStatusModal(vehicle, 'ACTIVE')}
                              title="Kích hoạt lại"
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50"
                            >
                              <Unlock className="w-4 h-4" />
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

        <div className="px-5 py-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Trang {pagination.page} / {Math.max(pagination.totalPages, 1)}
            {' '}· {pagination.total} phương tiện
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1 || loading}
              onClick={() => fetchVehicles(pagination.page - 1)}
              className="h-8 px-3 flex items-center gap-1 text-xs border border-slate-200 rounded-lg disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Trước
            </button>

            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages || loading}
              onClick={() => fetchVehicles(pagination.page + 1)}
              className="h-8 px-3 flex items-center gap-1 text-xs border border-slate-200 rounded-lg disabled:opacity-40"
            >
              Sau
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {selectedVehicle && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-xl shadow-xl overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Chi tiết phương tiện
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {selectedVehicle.plate_number || 'Chưa có biển số'}
                </p>
              </div>
              <button onClick={() => setSelectedVehicle(null)} className="p-2 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-3">
                  <h4 className="font-bold text-slate-800 flex items-center gap-2">
                    <Car className="w-4 h-4" /> Thông tin xe
                  </h4>

                  <Detail label="Biển số" value={selectedVehicle.plate_number} />
                  <Detail label="Loại xe" value={vehicleType(selectedVehicle.type).label} />
                  <Detail label="Hãng xe" value={selectedVehicle.brand} />
                  <Detail label="Mẫu xe" value={selectedVehicle.model} />
                  <Detail label="Màu sắc" value={selectedVehicle.color} />
                  <Detail label="Năm sản xuất" value={selectedVehicle.manufacture_year} />
                  <Detail label="Số khung" value={selectedVehicle.chassis_number} />
                  <Detail label="Số máy" value={selectedVehicle.engine_number} />
                </div>

                <div className="space-y-3">
                  <h4 className="font-bold text-slate-800 flex items-center gap-2">
                    <User className="w-4 h-4" /> Chủ sở hữu
                  </h4>

                  <Detail label="Họ tên" value={selectedVehicle.account_owner_name} />
                  <Detail label="Email" value={selectedVehicle.owner_email} />
                  <Detail label="Số điện thoại" value={selectedVehicle.owner_phone} />

                  <h4 className="font-bold text-slate-800 flex items-center gap-2 pt-3">
                    <FileText className="w-4 h-4" /> Giấy đăng ký
                  </h4>

                  <Detail label="Loại giấy tờ" value={selectedVehicle.document_type} />
                  <Detail label="Số giấy tờ" value={selectedVehicle.document_number} />
                  <Detail label="Chủ xe trên giấy" value={selectedVehicle.document_owner_name} />
                  <Detail label="Ngày đăng ký" value={formatDate(selectedVehicle.registration_date)} />
                  <Detail label="Cơ quan cấp" value={selectedVehicle.issuing_authority} />
                </div>
              </div>

              {resolvedDocUrl ? (
                <div className="space-y-2.5 p-3.5 rounded-xl border border-blue-200 bg-blue-50/60">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm text-blue-900 font-medium">
                      <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
                      <span>Giấy tờ đăng ký xe</span>
                    </div>
                    <a
                      href={resolvedDocUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline shrink-0"
                    >
                      <span></span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  {isPdfDoc ? (
                    <p className="text-xs text-slate-600">
                      Tệp định dạng PDF — bấm &ldquo;Mở tài liệu&rdquo; để xem toàn màn hình.
                    </p>
                  ) : (
                    <img
                      src={resolvedDocUrl}
                      alt={`Giấy đăng ký xe ${selectedVehicle.plate_number || ''}`}
                      className="max-h-72 w-full object-contain rounded-lg bg-white border border-slate-200"
                    />
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                  Chưa có tệp giấy tờ đăng ký đính kèm cho phương tiện này.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {statusModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-xl shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-900">
                Thay đổi trạng thái phương tiện
              </h3>
              <button
                type="button"
                onClick={() => setStatusModal(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-600">
                Phương tiện <strong>{statusModal.vehicle.plate_number || 'chưa có biển số'}</strong>
                {' '}sẽ chuyển sang trạng thái{' '}
                <strong>{activeStatus(statusModal.nextStatus).label}</strong>.
              </p>

              {statusModal.nextStatus !== 'ACTIVE' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Lý do thay đổi trạng thái *
                  </label>
                  <textarea
                    rows="3"
                    value={statusReason}
                    onChange={(e) => setStatusReason(e.target.value)}
                    placeholder="Nhập lý do..."
                    className="w-full p-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStatusModal(null)}
                  className="h-9 px-4 text-xs font-semibold text-slate-600 bg-slate-100 rounded-lg"
                >
                  Hủy
                </button>

                <button
                  type="button"
                  disabled={updating}
                  onClick={handleUpdateStatus}
                  className="h-9 px-4 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
                >
                  {updating ? 'Đang cập nhật...' : 'Xác nhận'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="flex justify-between gap-3 border-b border-slate-100 pb-2">
      <span className="text-slate-500">{label}</span>
      <span className="text-slate-800 font-medium text-right">
        {value === null || value === undefined || value === '' ? '—' : value}
      </span>
    </div>
  );
}