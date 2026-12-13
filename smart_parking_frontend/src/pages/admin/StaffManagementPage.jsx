import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  UserCog,
  UserPlus,
  CheckCircle2,
  Lock,
  Ban,
  BadgeCheck,
  Shield,
  Building2,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';
import './StaffManagementPage.css';

const STATUS_BADGES = {
  ACTIVE: {
    label: 'Đang làm việc',
    className: 'staff-status-active',
  },
  BLOCKED: {
    label: 'Tạm đình chỉ',
    className: 'staff-status-blocked',
  },
  DISABLED: {
    label: 'Đã nghỉ việc',
    className: 'staff-status-disabled',
  },
};

const DEPARTMENTS = [
  'Vận hành bãi đỗ',
  'Kiểm soát cổng & An ninh',
  'Xác minh phương tiện & Sự cố',
  'Chăm sóc khách hàng',
];

const INITIAL_FORM = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  employeeId: '',
  department: 'Vận hành bãi đỗ',
};

export default function StaffManagementPage() {
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1, limit: 10 });

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [creating, setCreating] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const fetchStaff = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: roleFilter ? 10 : 50,
      };
      if (roleFilter) params.role = roleFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (statusFilter) params.status = statusFilter;

      const res = await adminApi.getUsers(params);
      const data = res?.data?.data || res?.data || {};
      const rawUsers = data.users || [];

      const filteredUsers = roleFilter
        ? rawUsers
        : rawUsers.filter((user) => user.role !== 'CUSTOMER');

      setStaffList(filteredUsers);
      setPagination({
        total: roleFilter ? data.total || 0 : filteredUsers.length,
        totalPages: roleFilter ? Math.max(1, data.totalPages || 1) : 1,
        limit: data.limit || 10,
      });
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Không thể tải danh sách nhân sự');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, roleFilter, statusFilter]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      await adminApi.createStaff({
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
        employeeId: formData.employeeId.trim() || undefined,
        department: formData.department.trim() || 'Vận hành bãi đỗ',
      });
      toast.success('Tạo tài khoản nhân viên thành công');
      setShowCreateModal(false);
      setFormData(INITIAL_FORM);
      setPage(1);
      fetchStaff();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Tạo tài khoản nhân viên thất bại');
    } finally {
      setCreating(false);
    }
  };

  const handleChangeStatus = async (staff, nextStatus) => {
    const actionLabel =
      nextStatus === 'ACTIVE'
        ? 'kích hoạt lại'
        : nextStatus === 'BLOCKED'
        ? 'tạm đình chỉ'
        : 'đánh dấu nghỉ việc (vô hiệu hóa)';

    if (!window.confirm(`Xác nhận ${actionLabel} nhân viên "${staff.full_name}"?`)) {
      return;
    }

    setUpdatingId(staff.id);
    try {
      await adminApi.updateUserStatus(staff.id, nextStatus);
      toast.success(`Đã ${actionLabel} nhân viên thành công`);
      fetchStaff();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Cập nhật trạng thái thất bại');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="admin-staff-container">
      {/* Header + Nút Tạo nhân viên */}
      <div className="admin-staff-header">
        <div className="admin-staff-header-left">
          <div className="admin-staff-icon-box">
            <UserCog size={20} />
          </div>
          <div>
            <h2 className="admin-staff-title">
              {roleFilter === 'ADMIN'
                ? `Danh sách Quản trị viên (${pagination.total})`
                : roleFilter === 'STAFF'
                ? `Quản lý Nhân viên Vận hành (${pagination.total})`
                : `Quản lý Nhân sự & Quản trị (${pagination.total})`}
            </h2>
            <p className="admin-staff-subtitle">
              Quản lý đội ngũ quản trị hệ thống (ADMIN) và nhân viên vận hành bãi đỗ (STAFF)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="admin-staff-btn-add"
        >
          <UserPlus size={16} />
          <span>Thêm nhân viên</span>
        </button>
      </div>

      {/* Bộ lọc & Tìm kiếm */}
      <div className="admin-staff-toolbar">
        <form onSubmit={handleSearchSubmit} className="admin-staff-search-form">
          <div className="admin-staff-search-wrapper">
            <Search className="admin-staff-search-icon" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo mã NV, họ tên, email hoặc số điện thoại..."
              className="admin-staff-search-input"
            />
          </div>
          <button type="submit" className="admin-staff-btn-primary">
            Tìm kiếm
          </button>
        </form>

        <div className="admin-staff-filter-group">
          <select
            value={roleFilter}
            onChange={(e) => {
              setPage(1);
              setRoleFilter(e.target.value);
            }}
            className="admin-staff-select"
          >
            <option value="">Tất cả (STAFF & ADMIN)</option>
            <option value="STAFF">Nhân viên (STAFF)</option>
            <option value="ADMIN">Quản trị viên (ADMIN)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="admin-staff-select"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang làm việc</option>
            <option value="BLOCKED">Tạm đình chỉ</option>
            <option value="DISABLED">Đã nghỉ việc</option>
          </select>

          <button
            type="button"
            onClick={fetchStaff}
            title="Làm mới"
            className="admin-staff-btn-refresh"
          >
            <RefreshCw size={16} className={loading ? 'spin-icon' : ''} />
          </button>
        </div>
      </div>

      {/* Bảng danh sách Nhân sự */}
      <div className="admin-staff-table-card">
        <div className="admin-staff-table-scroll">
          <table className="admin-staff-table">
            <thead>
              <tr>
                <th>Mã định danh</th>
                <th>Họ tên & Vai trò</th>
                <th>Bộ phận</th>
                <th>Liên hệ</th>
                <th>Trạng thái</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="admin-staff-empty-cell">
                    Đang tải danh sách nhân sự...
                  </td>
                </tr>
              ) : staffList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="admin-staff-empty-cell">
                    Không tìm thấy tài khoản nào phù hợp.
                  </td>
                </tr>
              ) : (
                staffList.map((staff) => {
                  const badge = STATUS_BADGES[staff.status] || STATUS_BADGES.ACTIVE;
                  const profile = staff.staff_profile || {};
                  const isBusy = updatingId === staff.id;
                  const isAdmin = staff.role === 'ADMIN';

                  return (
                    <tr key={staff.id}>
                      <td>
                        <span className="admin-staff-code-badge">
                          {isAdmin ? (
                            <Shield size={14} className="admin-staff-code-icon" />
                          ) : (
                            <BadgeCheck size={14} className="admin-staff-code-icon" />
                          )}
                          {isAdmin ? 'ADMIN_SYS' : profile.employee_id || 'Chưa gán'}
                        </span>
                      </td>

                      <td>
                        <div className="admin-staff-user-info">
                          <div className="admin-staff-avatar">
                            {(staff.full_name || 'N').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="admin-staff-name">{staff.full_name}</p>
                            <span
                              className={`staff-role-pill ${
                                isAdmin ? 'staff-role-admin' : 'staff-role-staff'
                              }`}
                            >
                              {isAdmin ? 'Quản trị viên (ADMIN)' : 'Nhân viên (STAFF)'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="admin-staff-dept">
                          <Building2 size={16} className="admin-staff-dept-icon" />
                          {isAdmin
                            ? 'Quản trị toàn hệ thống'
                            : profile.department || 'Vận hành bãi đỗ'}
                        </span>
                      </td>

                      <td>
                        <p className="admin-staff-email">{staff.email}</p>
                        <p className="admin-staff-phone">{staff.phone}</p>
                      </td>

                      <td>
                        <span className={`staff-status-badge ${badge.className}`}>
                          <span className="staff-status-dot" />
                          {badge.label}
                        </span>
                      </td>

                      <td>
                        <div className="admin-staff-actions">
                          {isAdmin ? (
                            <span className="staff-protected-text">Được bảo vệ</span>
                          ) : (
                            <>
                              {staff.status !== 'ACTIVE' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleChangeStatus(staff, 'ACTIVE')}
                                  title="Kích hoạt lại tài khoản"
                                  className="staff-action-btn staff-action-activate"
                                >
                                  <CheckCircle2 size={16} />
                                </button>
                              )}

                              {staff.status === 'ACTIVE' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleChangeStatus(staff, 'BLOCKED')}
                                  title="Tạm đình chỉ"
                                  className="staff-action-btn staff-action-suspend"
                                >
                                  <Lock size={16} />
                                </button>
                              )}

                              {staff.status !== 'DISABLED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleChangeStatus(staff, 'DISABLED')}
                                  title="Đánh dấu nghỉ việc (vô hiệu hóa)"
                                  className="staff-action-btn staff-action-resign"
                                >
                                  <Ban size={16} />
                                </button>
                              )}
                            </>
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
        <div className="admin-staff-pagination">
          <span>
            Trang <strong>{page}</strong> / {pagination.totalPages}
          </span>
          <div className="admin-staff-page-btns">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="admin-staff-page-btn"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="admin-staff-page-btn"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Thêm nhân viên mới */}
      {showCreateModal && (
        <div className="staff-modal-overlay">
          <div className="staff-modal-card">
            <div className="staff-modal-header">
              <div>
                <h3 className="staff-modal-title">Tạo tài khoản Nhân viên</h3>
                <p className="staff-modal-subtitle">
                  Tài khoản mới sẽ được cấp quyền STAFF ngay sau khi tạo
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="staff-modal-close"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateStaff} className="staff-modal-form">
              <div className="staff-form-grid">
                <div>
                  <label className="staff-form-label">
                    Họ và tên <span className="staff-required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                    placeholder="Nguyễn Văn A"
                    className="staff-form-input"
                  />
                </div>

                <div>
                  <label className="staff-form-label">Mã nhân viên (tùy chọn)</label>
                  <input
                    type="text"
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    placeholder="VD: NV001 (để trống tự sinh)"
                    className="staff-form-input"
                  />
                </div>
              </div>

              <div className="staff-form-grid">
                <div>
                  <label className="staff-form-label">
                    Email đăng nhập <span className="staff-required">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="staff@smartparking.vn"
                    className="staff-form-input"
                  />
                </div>

                <div>
                  <label className="staff-form-label">
                    Số điện thoại <span className="staff-required">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="0912345678"
                    className="staff-form-input"
                  />
                </div>
              </div>

              <div className="staff-form-grid">
                <div>
                  <label className="staff-form-label">Bộ phận công tác</label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="staff-form-select"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="staff-form-label">
                    Mật khẩu khởi tạo <span className="staff-required">*</span>
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    maxLength={20}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Từ 6 đến 20 ký tự"
                    className="staff-form-input"
                  />
                </div>
              </div>

              <div className="staff-modal-footer">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="staff-btn-cancel"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="staff-btn-submit"
                >
                  {creating ? 'Đang tạo...' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}