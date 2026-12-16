import { useState, useEffect } from 'react';
import {
  AlertTriangle,
  QrCode,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  ClipboardList,
  Car,
  ShieldAlert,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { incidentApi } from '../../api/incident.api';
import './IncidentPage.css';

const INCIDENT_TYPE_MAP = {
  PAYMENT_ERROR: { label: 'Lỗi thanh toán / Ví SmartPay', color: '#2563eb' },
  GATE_ERROR: { label: 'Lỗi cổng Barrier / Nhận diện biển số', color: '#d97706' },
  LOST_QR: { label: 'Báo mất / Lộ mã QR SmartPass', color: '#dc2626' },
  LOST_BARCODE: { label: 'Báo mất / Lộ mã Barcode', color: '#dc2626' },
  OTHER: { label: 'Sự cố khác tại bãi đỗ', color: '#475569' },
};

const STATUS_MAP = {
  PENDING: { label: 'Chờ tiếp nhận', icon: Clock },
  IN_PROGRESS: { label: 'Đang xử lý', icon: Loader2 },
  RESOLVED: { label: 'Đã giải quyết', icon: CheckCircle2 },
  REJECTED: { label: 'Từ chối', icon: XCircle },
};

export default function IncidentPage() {
  const [reportMode, setReportMode] = useState('GENERAL');
  const [submitting, setSubmitting] = useState(false);

  const [generalForm, setGeneralForm] = useState({
    type: 'GATE_ERROR',
    vehicleId: '',
    note: '',
  });

  const [lostQrForm, setLostQrForm] = useState({
    credentialId: '',
    vehicleId: '',
    note: '',
  });

  const [incidents, setIncidents] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [smartPasses, setSmartPasses] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const fetchAllData = async () => {
    setLoadingList(true);
    try {
      const incRes = await incidentApi.getMyIncidents();
      const incData = incRes.data?.data || incRes.data || [];
      setIncidents(Array.isArray(incData) ? incData : []);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          error.response?.data?.error?.message ||
          'Không thể tải danh sách sự cố'
      );
    } finally {
      setLoadingList(false);
    }

    try {
      const vehRes = await incidentApi.getMyVehicles();
      const vehData = vehRes.data?.data || vehRes.data || [];
      setVehicles(Array.isArray(vehData) ? vehData : []);
    } catch {
      // Bỏ qua nếu chưa có API xe
    }

    try {
      const spRes = await incidentApi.getMySmartPasses();
      const spData = spRes.data?.data || spRes.data || [];
      setSmartPasses(Array.isArray(spData) ? spData : []);
    } catch {
      // Bỏ qua nếu chưa có API SmartPass
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const handleGeneralSubmit = async (e) => {
    e.preventDefault();
    if (!generalForm.note.trim()) {
      return toast.error('Vui lòng nhập nội dung mô tả sự cố');
    }

    setSubmitting(true);
    try {
      await incidentApi.reportGeneral({
        type: generalForm.type,
        vehicleId: generalForm.vehicleId || null,
        note: generalForm.note.trim(),
      });

      toast.success('Gửi báo cáo sự cố thành công!');
      setGeneralForm({ type: 'GATE_ERROR', vehicleId: '', note: '' });
      fetchAllData();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          error.response?.data?.error?.message ||
          'Gửi báo cáo thất bại!'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLostQrSubmit = async (e) => {
    e.preventDefault();
    if (!lostQrForm.credentialId && !lostQrForm.vehicleId) {
      return toast.error('Vui lòng chọn Thẻ SmartPass hoặc Phương tiện bị mất mã QR');
    }
    if (!lostQrForm.note.trim()) {
      return toast.error('Vui lòng nhập lý do mất hoặc lộ mã QR');
    }

    setSubmitting(true);
    try {
      await incidentApi.reportLostQr({
        credentialId: lostQrForm.credentialId || null,
        vehicleId: lostQrForm.vehicleId || null,
        note: lostQrForm.note.trim(),
      });

      toast.success('Đã gửi yêu cầu khóa & cấp lại mã QR!');
      setLostQrForm({ credentialId: '', vehicleId: '', note: '' });
      fetchAllData();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          error.response?.data?.error?.message ||
          'Gửi yêu cầu thất bại!'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formatDateTime = (dateStr) => {
    if (!dateStr) return 'Vừa xong';
    const clean = String(dateStr).replace('Z', '');
    const d = new Date(clean);
    if (Number.isNaN(d.getTime())) return String(dateStr);
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const filteredIncidents =
    statusFilter === 'ALL'
      ? incidents
      : incidents.filter((item) => item.status === statusFilter);

  return (
    <div className="incident-page">
      <div className="incident-grid">
        {/* CỘT TRÁI: FORM TẠO BÁO CÁO SỰ CỐ */}
        <div className="inc-card">
          <div className="inc-card-header">
            <div className="inc-header-left">
              <div className="inc-icon-box">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="inc-title">Gửi yêu cầu hỗ trợ</h3>
                <p className="inc-subtitle">Nhân viên bãi đỗ sẽ tiếp nhận và xử lý ngay</p>
              </div>
            </div>
          </div>

          <div className="inc-mode-tabs">
            <button
              type="button"
              className={`inc-tab-btn ${reportMode === 'GENERAL' ? 'active' : ''}`}
              onClick={() => setReportMode('GENERAL')}
            >
              <AlertTriangle size={15} />
              <span>Sự cố chung</span>
            </button>
            <button
              type="button"
              className={`inc-tab-btn ${reportMode === 'LOST_QR' ? 'active danger' : ''}`}
              onClick={() => setReportMode('LOST_QR')}
            >
              <QrCode size={15} />
              <span>Mất / Lộ mã QR</span>
            </button>
          </div>

          {reportMode === 'GENERAL' ? (
            <form onSubmit={handleGeneralSubmit}>
              <div className="inc-form-group">
                <label className="inc-label">Loại sự cố gặp phải</label>
                <select
                  className="inc-select"
                  value={generalForm.type}
                  onChange={(e) =>
                    setGeneralForm({ ...generalForm, type: e.target.value })
                  }
                >
                  <option value="GATE_ERROR">Lỗi cổng Barrier / Không nhận diện xe</option>
                  <option value="PAYMENT_ERROR">Lỗi thanh toán / Trừ tiền ví SmartPay</option>
                  <option value="OTHER">Sự cố khác tại bãi đỗ</option>
                </select>
              </div>

              <div className="inc-form-group">
                <label className="inc-label">Phương tiện liên quan (không bắt buộc)</label>
                {vehicles.length > 0 ? (
                  <select
                    className="inc-select"
                    value={generalForm.vehicleId}
                    onChange={(e) =>
                      setGeneralForm({ ...generalForm, vehicleId: e.target.value })
                    }
                  >
                    <option value="">-- Không chọn phương tiện cụ thể --</option>
                    {vehicles.map((v, idx) => (
                      <option key={v.id || idx} value={v.id}>
                        {v.plate_number || v.license_plate || v.licensePlate || 'Xe'} (
                        {v.brand || v.type || 'Phương tiện'})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    className="inc-input"
                    placeholder="Nhập ID phương tiện (nếu có)"
                    value={generalForm.vehicleId}
                    onChange={(e) =>
                      setGeneralForm({ ...generalForm, vehicleId: e.target.value })
                    }
                  />
                )}
              </div>

              <div className="inc-form-group">
                <label className="inc-label">Mô tả chi tiết sự cố *</label>
                <textarea
                  required
                  className="inc-textarea"
                  placeholder="Ví dụ: Cổng barrier làn B không mở dù đã quét thẻ thành công lúc 14:30..."
                  value={generalForm.note}
                  onChange={(e) =>
                    setGeneralForm({ ...generalForm, note: e.target.value })
                  }
                />
              </div>

              <button type="submit" className="inc-submit-btn" disabled={submitting}>
                <Send size={16} />
                <span>{submitting ? 'Đang gửi báo cáo...' : 'Gửi báo cáo sự cố'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLostQrSubmit}>
              <div className="inc-alert-box">
                <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
                <span>
                  Khi gửi yêu cầu này, nhân viên quản lý sẽ kiểm tra và vô hiệu hóa mã QR cũ
                  để tránh kẻ gian sử dụng trái phép.
                </span>
              </div>

              <div className="inc-form-group">
                <label className="inc-label">Chọn thẻ SmartPass bị mất / lộ</label>
                {smartPasses.length > 0 ? (
                  <select
                    className="inc-select"
                    value={lostQrForm.credentialId}
                    onChange={(e) =>
                      setLostQrForm({ ...lostQrForm, credentialId: e.target.value })
                    }
                  >
                    <option value="">-- Chọn thẻ SmartPass --</option>
                    {smartPasses.map((sp, idx) => {
                      const credId = sp.credential_id || sp.credentialId || sp.id;
                      const labelCode =
                        sp.code ||
                        sp.qr_code ||
                        sp.secure_token ||
                        String(credId || idx).slice(0, 12);
                      return (
                        <option key={credId || idx} value={credId || ''}>
                          Mã thẻ: {labelCode} - {sp.status || 'ACTIVE'}
                        </option>
                      );
                    })}
                  </select>
                ) : (
                  <input
                    type="text"
                    className="inc-input"
                    placeholder="Nhập ID thẻ SmartPass (credentialId)"
                    value={lostQrForm.credentialId}
                    onChange={(e) =>
                      setLostQrForm({ ...lostQrForm, credentialId: e.target.value })
                    }
                  />
                )}
              </div>

              <div className="inc-form-group">
                <label className="inc-label">Hoặc chọn phương tiện gắn với thẻ</label>
                {vehicles.length > 0 ? (
                  <select
                    className="inc-select"
                    value={lostQrForm.vehicleId}
                    onChange={(e) =>
                      setLostQrForm({ ...lostQrForm, vehicleId: e.target.value })
                    }
                  >
                    <option value="">-- Chọn phương tiện --</option>
                    {vehicles.map((v, idx) => (
                      <option key={v.id || idx} value={v.id}>
                        {v.plate_number || v.license_plate || v.licensePlate || 'Xe'} (
                        {v.brand || v.type || 'Phương tiện'})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    className="inc-input"
                    placeholder="Nhập ID phương tiện (vehicleId)"
                    value={lostQrForm.vehicleId}
                    onChange={(e) =>
                      setLostQrForm({ ...lostQrForm, vehicleId: e.target.value })
                    }
                  />
                )}
                <span className="inc-hint">
                  * Bắt buộc chọn ít nhất 1 trong 2 thông tin (Thẻ SmartPass hoặc Phương tiện).
                </span>
              </div>

              <div className="inc-form-group">
                <label className="inc-label">Lý do mất / lộ mã QR *</label>
                <textarea
                  required
                  className="inc-textarea"
                  placeholder="Ví dụ: Tôi bị rơi mất thẻ cứng SmartPass tại khu vực hầm B1..."
                  value={lostQrForm.note}
                  onChange={(e) =>
                    setLostQrForm({ ...lostQrForm, note: e.target.value })
                  }
                />
              </div>

              <button
                type="submit"
                className="inc-submit-btn danger"
                disabled={submitting}
              >
                <ShieldAlert size={16} />
                <span>{submitting ? 'Đang gửi yêu cầu...' : 'Xác nhận báo mất / lộ QR'}</span>
              </button>
            </form>
          )}
        </div>

        {/* CỘT PHẢI: DANH SÁCH LỊCH SỬ BÁO CÁO SỰ CỐ */}
        <div className="inc-card">
          <div className="inc-card-header">
            <div className="inc-header-left">
              <div className="inc-icon-box list">
                <ClipboardList size={20} />
              </div>
              <div>
                <h3 className="inc-title">Lịch sử báo cáo sự cố ({incidents.length})</h3>
                <p className="inc-subtitle">Theo dõi tiến độ xử lý và phản hồi từ nhân viên</p>
              </div>
            </div>

            <button
              type="button"
              onClick={fetchAllData}
              className="inc-filter-chip"
              title="Làm mới danh sách"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
            >
              <RefreshCw size={14} />
              <span>Làm mới</span>
            </button>
          </div>

          <div className="inc-filter-bar">
            {[
              { key: 'ALL', label: 'Tất cả' },
              { key: 'PENDING', label: 'Chờ tiếp nhận' },
              { key: 'IN_PROGRESS', label: 'Đang xử lý' },
              { key: 'RESOLVED', label: 'Đã giải quyết' },
              { key: 'REJECTED', label: 'Từ chối' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`inc-filter-chip ${statusFilter === tab.key ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {loadingList ? (
            <div className="inc-empty">Đang tải danh sách sự cố...</div>
          ) : filteredIncidents.length === 0 ? (
            <div className="inc-empty">
              Chưa có yêu cầu báo cáo sự cố nào trong mục này.
            </div>
          ) : (
            <div className="inc-list">
              {filteredIncidents.map((item, idx) => {
                const typeInfo = INCIDENT_TYPE_MAP[item.type] || {
                  label: item.type,
                  color: '#0f172a',
                };
                const statusInfo = STATUS_MAP[item.status] || {
                  label: item.status,
                  icon: Clock,
                };
                const StatusIcon = statusInfo.icon;
                const resolutionNote = item.resolution_note || item.resolutionNote;
                const createdAt = item.created_at || item.createdAt;
                const vehicleId = item.vehicle_id || item.vehicleId;

                return (
                  <div key={item.id || idx} className="inc-item">
                    <div className="inc-item-top">
                      <span
                        className="inc-type-badge"
                        style={{ color: typeInfo.color }}
                      >
                        {item.type === 'LOST_QR' || item.type === 'LOST_BARCODE' ? (
                          <QrCode size={16} />
                        ) : (
                          <AlertTriangle size={16} />
                        )}
                        <span>{typeInfo.label}</span>
                      </span>

                      <span className={`inc-status-pill ${item.status}`}>
                        <StatusIcon size={13} />
                        <span>{statusInfo.label}</span>
                      </span>
                    </div>

                    <p className="inc-item-note">{item.note}</p>

                    <div className="inc-item-meta">
                      <span>Gửi lúc: {formatDateTime(createdAt)}</span>
                      {vehicleId && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Car size={13} /> Mã xe: {String(vehicleId).slice(0, 12)}...
                        </span>
                      )}
                    </div>

                    {resolutionNote && (
                      <div className="inc-resolution-box">
                        <span className="inc-resolution-label">
                          Phản hồi từ nhân viên quản lý:
                        </span>
                        <span>{resolutionNote}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}