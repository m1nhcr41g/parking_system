import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Users,
  CheckCircle2,
  Lock,
  Ban,
  Eye,
  X,
  Mail,
  Phone,
  Calendar,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';
import './CustomerManagementPage.css';

const STATUS_BADGES = {
  ACTIVE: {
    label: 'Hoạt động',
    className: 'admin-status-active',
  },
  BLOCKED: {
    label: 'Đang khóa',
    className: 'admin-status-blocked',
  },
  DISABLED: {
    label: 'Vô hiệu hóa',
    className: 'admin-status-disabled',
  },
};

export default function CustomerManagementPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, limit: 10 });

  const [selectedUser, setSelectedUser] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        role: 'CUSTOMER',
        page,
        limit: 10,
      };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (statusFilter) params.status = statusFilter;

      const res = await adminApi.getUsers(params);
      const data = res?.data?.data || res?.data || {};
      setCustomers(data.users || []);
      setPagination({
        total: data.total || 0,
        totalPages: Math.max(1, data.totalPages || 1),
        limit: data.limit || 10,
      });
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Không thể tải danh sách khách hàng');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const handleViewDetail = async (userId) => {
    setDetailLoading(true);
    try {
      const res = await adminApi.getUserById(userId);
      setSelectedUser(res?.data?.data || res?.data);
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Không thể tải chi tiết khách hàng');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleChangeStatus = async (user, nextStatus) => {
    const actionLabel =
      nextStatus === 'ACTIVE'
        ? 'mở khóa'
        : nextStatus === 'BLOCKED'
        ? 'tạm khóa'
        : 'vô hiệu hóa';

    if (!window.confirm(`Xác nhận ${actionLabel} tài khoản của "${user.full_name}"?`)) {
      return;
    }

    setUpdatingId(user.id);
    try {
      await adminApi.updateUserStatus(user.id, nextStatus);
      toast.success(`Đã ${actionLabel} tài khoản thành công`);
      fetchCustomers();
      if (selectedUser?.id === user.id) {
        setSelectedUser((prev) => ({ ...prev, status: nextStatus }));
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Cập nhật trạng thái thất bại');
    } finally {
      setUpdatingId(null);
    }
  };

  const formatDate = (isoString) => {
    if (!isoString) return '—';
    return new Date(isoString).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  return (
    <div className="admin-cust-container">
      {/* Header giới thiệu */}
      <div className="admin-cust-header">
        <div className="admin-cust-header-left">
          <div className="admin-cust-icon-box">
            <Users size={20} />
          </div>
          <div>
            <h2 className="admin-cust-title">Danh sách Khách hàng</h2>
            <p className="admin-cust-subtitle">
              Tra cứu thông tin chủ phương tiện, kiểm soát trạng thái hoạt động và khóa tài khoản vi phạm
            </p>
          </div>
        </div>
        <div className="admin-cust-total-badge">
          <span>Tổng cộng:</span>
          <span className="admin-cust-total-count">{pagination.total}</span>
          <span>khách hàng</span>
        </div>
      </div>

      {/* Bộ lọc & Tìm kiếm */}
      <div className="admin-cust-toolbar">
        <form onSubmit={handleSearchSubmit} className="admin-cust-search-form">
          <div className="admin-cust-search-wrapper">
            <Search className="admin-cust-search-icon" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
              className="admin-cust-search-input"
            />
          </div>
          <button type="submit" className="admin-cust-btn-primary">
            Tìm kiếm
          </button>
        </form>

        <div className="admin-cust-filter-group">
          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="admin-cust-select"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="BLOCKED">Đang tạm khóa</option>
            <option value="DISABLED">Đã vô hiệu hóa</option>
          </select>

          <button
            type="button"
            onClick={fetchCustomers}
            title="Làm mới"
            className="admin-cust-btn-refresh"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
          </button>
        </div>
      </div>

      {/* Bảng dữ liệu Khách hàng */}
      <div className="admin-cust-table-card">
        <div className="admin-cust-table-scroll">
          <table className="admin-cust-table">
            <thead>
              <tr>
                <th>Khách hàng</th>
                <th>Liên hệ</th>
                <th>Ngày đăng ký</th>
                <th>Trạng thái</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="admin-cust-empty-cell">
                    Đang tải danh sách khách hàng...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="admin-cust-empty-cell">
                    Không tìm thấy khách hàng nào phù hợp.
                  </td>
                </tr>
              ) : (
                customers.map((user) => {
                  const badge = STATUS_BADGES[user.status] || STATUS_BADGES.ACTIVE;
                  const isBusy = updatingId === user.id;

                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="admin-cust-user-info">
                          <div className="admin-cust-avatar">
                            {(user.full_name || 'K').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="admin-cust-user-name">{user.full_name}</p>
                            <p className="admin-cust-user-id">ID: {user.id.slice(0, 8)}...</p>
                          </div>
                        </div>
                      </td>

                      <td>
                        <p className="admin-cust-email">{user.email}</p>
                        <p className="admin-cust-phone">{user.phone}</p>
                      </td>

                      <td className="admin-cust-date">{formatDate(user.created_at)}</td>

                      <td>
                        <span className={`admin-status-badge ${badge.className}`}>
                          <span className="admin-status-dot" />
                          {badge.label}
                        </span>
                      </td>

                      <td>
                        <div className="admin-cust-actions">
                          <button
                            type="button"
                            onClick={() => handleViewDetail(user.id)}
                            title="Xem chi tiết"
                            className="admin-action-btn admin-action-view"
                          >
                            <Eye size={16} />
                          </button>

                          {user.status !== 'ACTIVE' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleChangeStatus(user, 'ACTIVE')}
                              title="Mở khóa tài khoản"
                              className="admin-action-btn admin-action-unlock"
                            >
                              <CheckCircle2 size={16} />
                            </button>
                          )}

                          {user.status === 'ACTIVE' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleChangeStatus(user, 'BLOCKED')}
                              title="Tạm khóa tài khoản"
                              className="admin-action-btn admin-action-lock"
                            >
                              <Lock size={16} />
                            </button>
                          )}

                          {user.status !== 'DISABLED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleChangeStatus(user, 'DISABLED')}
                              title="Vô hiệu hóa vĩnh viễn"
                              className="admin-action-btn admin-action-disable"
                            >
                              <Ban size={16} />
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

        {/* Phân trang */}
        <div className="admin-cust-pagination">
          <span>
            Trang <strong>{page}</strong> / {pagination.totalPages}
          </span>
          <div className="admin-cust-page-btns">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="admin-cust-page-btn"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="admin-cust-page-btn"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal chi tiết khách hàng */}
      {(selectedUser || detailLoading) && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3 className="admin-modal-title">Hồ sơ Khách hàng</h3>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="admin-modal-close"
              >
                <X size={16} />
              </button>
            </div>

            {detailLoading ? (
              <div className="admin-cust-empty-cell">Đang tải thông tin...</div>
            ) : (
              selectedUser && (
                <div className="admin-modal-body">
                  <div className="admin-modal-profile-top">
                    <div className="admin-modal-avatar">
                      {(selectedUser.full_name || 'K').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="admin-modal-name">{selectedUser.full_name}</p>
                      <span
                        className={`admin-status-badge ${
                          (STATUS_BADGES[selectedUser.status] || STATUS_BADGES.ACTIVE).className
                        }`}
                      >
                        <span className="admin-status-dot" />
                        {(STATUS_BADGES[selectedUser.status] || STATUS_BADGES.ACTIVE).label}
                      </span>
                    </div>
                  </div>

                  <div className="admin-modal-info-list">
                    <div className="admin-modal-info-row">
                      <Mail className="admin-modal-info-icon" />
                      <span>{selectedUser.email}</span>
                    </div>
                    <div className="admin-modal-info-row">
                      <Phone className="admin-modal-info-icon" />
                      <span>{selectedUser.phone}</span>
                    </div>
                    <div className="admin-modal-info-row">
                      <Calendar className="admin-modal-info-icon" />
                      <span>Ngày tham gia: {formatDate(selectedUser.created_at)}</span>
                    </div>
                    <div className="admin-modal-info-row">
                      <Wallet className="admin-modal-info-icon" />
                      <span>
                        Số dư ví:{' '}
                        <strong>
                          {Number(selectedUser.wallet_balance || 0).toLocaleString('vi-VN')} đ
                        </strong>
                      </span>
                    </div>
                    <div className="admin-modal-info-row">
                      <ShieldAlert className="admin-modal-info-icon" />
                      <span className="admin-modal-uuid">{selectedUser.id}</span>
                    </div>
                  </div>

                  <div className="admin-modal-footer">
                    {selectedUser.status !== 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() => handleChangeStatus(selectedUser, 'ACTIVE')}
                        className="admin-btn-emerald"
                      >
                        Mở khóa tài khoản
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleChangeStatus(selectedUser, 'BLOCKED')}
                        className="admin-btn-amber"
                      >
                        Tạm khóa tài khoản
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedUser(null)}
                      className="admin-btn-secondary"
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}