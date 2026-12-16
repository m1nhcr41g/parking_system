import { useState, useEffect } from 'react';
import {
  CalendarCheck,
  ArrowRightLeft,
  CreditCard,
  FileText,
  Search,
  RefreshCw,
  LogIn,
  LogOut,
  Eye,
  XCircle,
  X,
  Receipt,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { historyApi } from '../../api/history.api';
import './HistoryPage.css';

const TABS = [
  {
    key: 'BOOKINGS',
    title: 'Lịch sử Booking',
    desc: 'Tra cứu lượt đặt chỗ trước',
    icon: CalendarCheck,
  },
  {
    key: 'ACCESS_LOGS',
    title: 'Lịch sử Access logs',
    desc: 'Nhật ký xe ra / vào bãi',
    icon: ArrowRightLeft,
  },
  {
    key: 'PAYMENTS',
    title: 'Lịch sử Thanh toán',
    desc: 'Giao dịch ví & cổng thanh toán',
    icon: CreditCard,
  },
  {
    key: 'INVOICES',
    title: 'Xem hóa đơn',
    desc: 'Hóa đơn điện tử tài chính',
    icon: FileText,
  },
];

const BOOKING_STATUS = {
  PENDING: { label: 'Chờ xác nhận', cls: 'yellow' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'blue' },
  CHECKED_IN: { label: 'Đã nhận chỗ', cls: 'green' },
  COMPLETED: { label: 'Hoàn thành', cls: 'green' },
  CANCELLED: { label: 'Đã hủy', cls: 'red' },
  EXPIRED: { label: 'Hết hạn', cls: 'gray' },
  NO_SHOW: { label: 'Không đến', cls: 'red' },
};

const PAYMENT_STATUS = {
  PAID: { label: 'Đã thanh toán', cls: 'green' },
  PENDING: { label: 'Chờ thanh toán', cls: 'yellow' },
  PROCESSING: { label: 'Đang xử lý', cls: 'blue' },
  FAILED: { label: 'Thất bại', cls: 'red' },
  REFUNDED: { label: 'Đã hoàn tiền', cls: 'gray' },
  CANCELLED: { label: 'Đã hủy', cls: 'red' },
};

export default function HistoryPage() {
  const [activeTab, setActiveTab] = useState('BOOKINGS');
  const [loading, setLoading] = useState(false);

  // Dữ liệu 4 tab
  const [bookings, setBookings] = useState([]);
  const [accessLogs, setAccessLogs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);

  // Bộ lọc
  const [bookingStatusFilter, setBookingStatusFilter] = useState('ALL');
  const [logDirection, setLogDirection] = useState('');
  const [logPlateSearch, setLogPlateSearch] = useState('');
  const [paymentSearch, setPaymentSearch] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');

  // Modal xem chi tiết hóa đơn
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  function formatDateTime(value) {
  if (!value) return '—';
  const clean = String(value).replace('Z', '');
  const d = new Date(clean);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

  const formatCurrency = (amount) => {
    const num = Number(amount || 0);
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
    }).format(num);
  };

  // Tải dữ liệu theo tab đang chọn
  const loadTabData = async (tabKey = activeTab) => {
    setLoading(true);
    try {
      if (tabKey === 'BOOKINGS') {
        const res = await historyApi.getMyBookings();
        const list = res.data?.data || res.data || [];
        setBookings(Array.isArray(list) ? list : []);
      } else if (tabKey === 'ACCESS_LOGS') {
        const params = {};
        if (logDirection) params.direction = logDirection;
        if (logPlateSearch.trim()) params.plate_number = logPlateSearch.trim();
        const res = await historyApi.getAccessLogs(params);
        const list = res.data?.data || res.data || [];
        setAccessLogs(Array.isArray(list) ? list : []);
      } else if (tabKey === 'PAYMENTS') {
        try {
          const res = await historyApi.getPaymentHistory();
          const list = res.data?.data || res.data || [];
          setPayments(Array.isArray(list) ? list : []);
        } catch {
          // Fallback sang lịch sử giao dịch ví SmartPay nếu backend chưa mount route /history/payments
          const walletRes = await historyApi.getWalletInfo();
          const walletData = walletRes.data?.data || walletRes.data || {};
          const txList = walletData.transactions || walletData.history || [];
          setPayments(Array.isArray(txList) ? txList : []);
        }
      } else if (tabKey === 'INVOICES') {
        try {
          const res = await historyApi.getInvoices();
          const list = res.data?.data || res.data || [];
          setInvoices(Array.isArray(list) ? list : []);
        } catch {
          setInvoices([]);
        }
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          error.response?.data?.error?.message ||
          'Không thể tải dữ liệu lịch sử'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTabData(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Hủy lịch đặt chỗ (nếu đang PENDING hoặc CONFIRMED)
  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Bạn có chắc chắn muốn hủy lượt đặt chỗ này không?')) return;
    try {
      await historyApi.cancelBooking(bookingId);
      toast.success('Đã hủy lượt đặt chỗ thành công!');
      loadTabData('BOOKINGS');
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          error.response?.data?.error?.message ||
          'Không thể hủy đặt chỗ'
      );
    }
  };

  // Dữ liệu sau lọc client-side
  const filteredBookings =
    bookingStatusFilter === 'ALL'
      ? bookings
      : bookings.filter((b) => b.status === bookingStatusFilter);

  const filteredPayments = payments.filter((p) => {
    if (!paymentSearch.trim()) return true;
    const kw = paymentSearch.toLowerCase();
    return (
      String(p.id || '').toLowerCase().includes(kw) ||
      String(p.type || '').toLowerCase().includes(kw) ||
      String(p.method || p.description || '').toLowerCase().includes(kw)
    );
  });

  const filteredInvoices = invoices.filter((inv) => {
    if (!invoiceSearch.trim()) return true;
    const kw = invoiceSearch.toLowerCase();
    return (
      String(inv.invoice_number || inv.invoiceNumber || inv.id || '')
        .toLowerCase()
        .includes(kw)
    );
  });

  return (
    <div className="history-page">
      {/* 4 TAB CHÍNH */}
      <div className="hist-tabs-bar">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              className={`hist-tab-card ${activeTab === tab.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <div className="hist-tab-icon">
                <Icon size={20} />
              </div>
              <div>
                <h4 className="hist-tab-title">{tab.title}</h4>
                <p className="hist-tab-desc">{tab.desc}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* NỘI DUNG TỪNG TAB */}
      <div className="hist-panel">
        {/* ================= TAB 1: LỊCH SỬ BOOKING ================= */}
        {activeTab === 'BOOKINGS' && (
          <>
            <div className="hist-panel-header">
              <div>
                <h3 className="hist-panel-title">Tra cứu lịch sử Booking ({filteredBookings.length})</h3>
                <p className="hist-panel-sub">Danh sách các lượt đặt chỗ gửi xe trước của tài khoản</p>
              </div>
              <div className="hist-toolbar">
                <select
                  className="hist-select"
                  value={bookingStatusFilter}
                  onChange={(e) => setBookingStatusFilter(e.target.value)}
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="PENDING">Chờ xác nhận</option>
                  <option value="CONFIRMED">Đã xác nhận</option>
                  <option value="CHECKED_IN">Đã nhận chỗ</option>
                  <option value="COMPLETED">Hoàn thành</option>
                  <option value="CANCELLED">Đã hủy</option>
                </select>
                <button
                  type="button"
                  className="hist-btn-refresh"
                  onClick={() => loadTabData('BOOKINGS')}
                >
                  <RefreshCw size={14} />
                  <span>Làm mới</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="hist-empty">Đang tải lịch sử đặt chỗ...</div>
            ) : filteredBookings.length === 0 ? (
              <div className="hist-empty">Chưa có lịch sử đặt chỗ nào.</div>
            ) : (
              <div className="hist-table-wrap">
                <table className="hist-table">
                  <thead>
                    <tr>
                      <th>Mã Booking</th>
                      <th>Biển số xe</th>
                      <th>Vị trí / Ô đỗ</th>
                      <th>Thời gian bắt đầu</th>
                      <th>Thời gian kết thúc</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.map((b, idx) => {
                      const st = BOOKING_STATUS[b.status] || { label: b.status, cls: 'gray' };
                      const canCancel = ['PENDING', 'CONFIRMED'].includes(b.status);
                      return (
                        <tr key={b.id || idx}>
                          <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                            #{String(b.id || '').slice(0, 8)}
                          </td>
                          <td>
                            <span className="hist-plate">
                              {b.plate_number || b.plateNumber || b.vehicle_id?.slice(0, 8) || '---'}
                            </span>
                          </td>
                          <td>
                            <strong>{b.slot_code || b.slotCode || b.slot_id?.slice(0, 8) || '---'}</strong>
                            {b.area_name && <div style={{ fontSize: '12px', color: '#64748b' }}>{b.area_name}</div>}
                          </td>
                          <td>{formatDateTime(b.start_time || b.startTime)}</td>
                          <td>{formatDateTime(b.end_time || b.endTime)}</td>
                          <td>
                            <span className={`hist-badge ${st.cls}`}>{st.label}</span>
                          </td>
                          <td>
                            {canCancel ? (
                              <button
                                type="button"
                                className="hist-action-btn cancel"
                                onClick={() => handleCancelBooking(b.id)}
                              >
                                <XCircle size={14} />
                                <span>Hủy lịch</span>
                              </button>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '12.5px' }}>---</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* ================= TAB 2: LỊCH SỬ ACCESS LOGS ================= */}
        {activeTab === 'ACCESS_LOGS' && (
          <>
            <div className="hist-panel-header">
              <div>
                <h3 className="hist-panel-title">Tra cứu lịch sử Access logs ({accessLogs.length})</h3>
                <p className="hist-panel-sub">Nhật ký kiểm soát xe ra vào bãi tự động & thủ công</p>
              </div>
              <div className="hist-toolbar">
                <div className="hist-search-box">
                  <Search size={15} className="hist-search-icon" />
                  <input
                    type="text"
                    className="hist-input with-icon"
                    placeholder="Lọc theo biển số xe..."
                    value={logPlateSearch}
                    onChange={(e) => setLogPlateSearch(e.target.value)}
                  />
                </div>
                <select
                  className="hist-select"
                  value={logDirection}
                  onChange={(e) => setLogDirection(e.target.value)}
                >
                  <option value="">Tất cả lượt (Vào & Ra)</option>
                  <option value="CHECK_IN">Xe vào bãi (CHECK_IN)</option>
                  <option value="CHECK_OUT">Xe ra bãi (CHECK_OUT)</option>
                </select>
                <button
                  type="button"
                  className="hist-btn-refresh"
                  onClick={() => loadTabData('ACCESS_LOGS')}
                >
                  <Search size={14} />
                  <span>Tra cứu</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="hist-empty">Đang tải nhật ký ra/vào bãi...</div>
            ) : accessLogs.length === 0 ? (
              <div className="hist-empty">Không tìm thấy lịch sử xe ra/vào bãi nào.</div>
            ) : (
              <div className="hist-table-wrap">
                <table className="hist-table">
                  <thead>
                    <tr>
                      <th>Thời gian</th>
                      <th>Biển số xe</th>
                      <th>Lượt di chuyển</th>
                      <th>Phương thức nhận diện</th>
                      <th>Kết quả</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accessLogs.map((log, idx) => {
                      const isCheckIn = log.direction === 'CHECK_IN';
                      const isAllowed = log.result === 'ALLOW';
                      return (
                        <tr key={log.id || idx}>
                          <td>{formatDateTime(log.timestamp || log.created_at)}</td>
                          <td>
                            <span className="hist-plate">
                              {log.plate_number || log.plateNumber || '---'}
                            </span>
                          </td>
                          <td>
                            <span className={`hist-badge ${isCheckIn ? 'blue' : 'yellow'}`}>
                              {isCheckIn ? <LogIn size={13} /> : <LogOut size={13} />}
                              <span>{isCheckIn ? 'Vào bãi (Check-in)' : 'Ra bãi (Check-out)'}</span>
                            </span>
                          </td>
                          <td>{log.method || 'LICENSE_PLATE'}</td>
                          <td>
                            <span className={`hist-badge ${isAllowed ? 'green' : 'red'}`}>
                              {isAllowed ? 'Hợp lệ (ALLOW)' : 'Từ chối (DENY)'}
                            </span>
                          </td>
                          <td style={{ color: '#64748b' }}>{log.reason || '---'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* ================= TAB 3: LỊCH SỬ THANH TOÁN ================= */}
        {activeTab === 'PAYMENTS' && (
          <>
            <div className="hist-panel-header">
              <div>
                <h3 className="hist-panel-title">Tra cứu lịch sử Thanh toán ({filteredPayments.length})</h3>
                <p className="hist-panel-sub">Toàn bộ giao dịch thanh toán phí gửi xe, đặt chỗ, vé tháng & nạp ví</p>
              </div>
              <div className="hist-toolbar">
                <div className="hist-search-box">
                  <Search size={15} className="hist-search-icon" />
                  <input
                    type="text"
                    className="hist-input with-icon"
                    placeholder="Tìm mã giao dịch, phương thức..."
                    value={paymentSearch}
                    onChange={(e) => setPaymentSearch(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="hist-btn-refresh"
                  onClick={() => loadTabData('PAYMENTS')}
                >
                  <RefreshCw size={14} />
                  <span>Làm mới</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="hist-empty">Đang tải lịch sử thanh toán...</div>
            ) : filteredPayments.length === 0 ? (
              <div className="hist-empty">Chưa có giao dịch thanh toán nào.</div>
            ) : (
              <div className="hist-table-wrap">
                <table className="hist-table">
                  <thead>
                    <tr>
                      <th>Mã giao dịch</th>
                      <th>Loại dịch vụ</th>
                      <th>Phương thức</th>
                      <th>Số tiền</th>
                      <th>Trạng thái</th>
                      <th>Thời gian</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPayments.map((p, idx) => {
                      const st = PAYMENT_STATUS[p.status] || {
                        label: p.status || 'Hoàn tất',
                        cls: 'green',
                      };
                      return (
                        <tr key={p.id || idx}>
                          <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>
                            #{String(p.order_code || p.id || idx).slice(0, 10)}
                          </td>
                          <td>{p.type || p.description || 'Thanh toán dịch vụ'}</td>
                          <td>{p.method || 'SMARTPAY_WALLET'}</td>
                          <td style={{ fontWeight: 700, color: '#0f172a' }}>
                            {formatCurrency(p.amount)}
                          </td>
                          <td>
                            <span className={`hist-badge ${st.cls}`}>{st.label}</span>
                          </td>
                          <td>{formatDateTime(p.created_at || p.createdAt)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {/* ================= TAB 4: XEM HÓA ĐƠN ================= */}
        {activeTab === 'INVOICES' && (
          <>
            <div className="hist-panel-header">
              <div>
                <h3 className="hist-panel-title">Danh sách Hóa đơn ({filteredInvoices.length})</h3>
                <p className="hist-panel-sub">Tra cứu và xem chi tiết hóa đơn tài chính điện tử</p>
              </div>
              <div className="hist-toolbar">
                <div className="hist-search-box">
                  <Search size={15} className="hist-search-icon" />
                  <input
                    type="text"
                    className="hist-input with-icon"
                    placeholder="Tìm số hóa đơn (INV-...)..."
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="hist-btn-refresh"
                  onClick={() => loadTabData('INVOICES')}
                >
                  <RefreshCw size={14} />
                  <span>Làm mới</span>
                </button>
              </div>
            </div>

            {loading ? (
              <div className="hist-empty">Đang tải danh sách hóa đơn...</div>
            ) : filteredInvoices.length === 0 ? (
              <div className="hist-empty">Chưa có hóa đơn điện tử nào được xuất.</div>
            ) : (
              <div className="hist-table-wrap">
                <table className="hist-table">
                  <thead>
                    <tr>
                      <th>Số hóa đơn</th>
                      <th>Mã thanh toán</th>
                      <th>Tổng tiền</th>
                      <th>Ngày xuất hóa đơn</th>
                      <th>Chi tiết</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map((inv, idx) => (
                      <tr key={inv.id || idx}>
                        <td style={{ fontWeight: 700, color: '#1d4ed8' }}>
                          {inv.invoice_number || inv.invoiceNumber || `INV-${String(inv.id).slice(0, 8)}`}
                        </td>
                        <td style={{ fontFamily: 'monospace' }}>
                          #{String(inv.payment_id || inv.paymentId || '---').slice(0, 10)}
                        </td>
                        <td style={{ fontWeight: 700 }}>{formatCurrency(inv.amount)}</td>
                        <td>{formatDateTime(inv.created_at || inv.createdAt)}</td>
                        <td>
                          <button
                            type="button"
                            className="hist-action-btn view"
                            onClick={() => setSelectedInvoice(inv)}
                          >
                            <Eye size={14} />
                            <span>Xem hóa đơn</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {/* MODAL XEM CHI TIẾT HÓA ĐƠN */}
      {selectedInvoice && (
        <div className="hist-modal-overlay" onClick={() => setSelectedInvoice(null)}>
          <div className="hist-modal" onClick={(e) => e.stopPropagation()}>
            <div className="hist-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Receipt size={20} color="#2563eb" />
                <h3 className="hist-modal-title">Chi tiết Hóa đơn Điện tử</h3>
              </div>
              <button
                type="button"
                className="hist-close-btn"
                onClick={() => setSelectedInvoice(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="hist-invoice-row">
              <span className="hist-invoice-label">Số hóa đơn:</span>
              <span className="hist-invoice-val">
                {selectedInvoice.invoice_number ||
                  selectedInvoice.invoiceNumber ||
                  `INV-${String(selectedInvoice.id).slice(0, 8)}`}
              </span>
            </div>
            <div className="hist-invoice-row">
              <span className="hist-invoice-label">Mã giao dịch thanh toán:</span>
              <span className="hist-invoice-val" style={{ fontFamily: 'monospace' }}>
                {selectedInvoice.payment_id || selectedInvoice.paymentId || '---'}
              </span>
            </div>
            <div className="hist-invoice-row">
              <span className="hist-invoice-label">Ngày lập hóa đơn:</span>
              <span className="hist-invoice-val">
                {formatDateTime(selectedInvoice.created_at || selectedInvoice.createdAt)}
              </span>
            </div>
            <div className="hist-invoice-row">
              <span className="hist-invoice-label">Đơn vị cung cấp:</span>
              <span className="hist-invoice-val">Hệ thống Bãi đỗ xe SmartPark</span>
            </div>
            <div className="hist-invoice-row">
              <span className="hist-invoice-label">Trạng thái:</span>
              <span className="hist-badge green">Đã thanh toán hợp lệ</span>
            </div>

            <div className="hist-invoice-total">
              <span style={{ fontWeight: 700, color: '#334155' }}>Tổng thanh toán:</span>
              <span className="hist-invoice-total-amount">
                {formatCurrency(selectedInvoice.amount)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}