// src/pages/staff/StaffVehiclesPage.jsx
import { useEffect, useState } from 'react';
import {
  FileCheck2,
  History,
  Search,
  RefreshCw,
  Play,
  CheckCircle2,
  XCircle,
  Eye,
  FileText,
  ExternalLink,
  X,
  Clock,
  ScanSearch,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { staffApi } from '../../api/staff.api';

const API_ORIGIN =
  import.meta.env.VITE_API_URL?.replace(/\/api\/v\d+\/?$/, '') ||
  'http://localhost:5000';

const TYPE_LABEL = {
  MOTORBIKE: 'Xe máy',
  CAR: 'Ô tô',
  BICYCLE: 'Xe đạp',
};

function resolveFileUrl(fileUrl) {
  if (!fileUrl) return '';
  if (/^https?:\/\//i.test(fileUrl)) return fileUrl;
  const normalized = fileUrl.startsWith('/') ? fileUrl : `/${fileUrl}`;
  return `${API_ORIGIN}${normalized}`;
}

function getDocumentFileUrl(vehicle) {
  if (!vehicle) return '';
  return (
    vehicle.file_url ||
    vehicle.document_file_url ||
    vehicle.document?.file_url ||
    vehicle.documents?.[0]?.file_url ||
    vehicle.registration_document?.file_url ||
    vehicle.registration_documents?.[0]?.file_url ||
    ''
  );
}

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function formatVehicleTitle(item) {
  if (!item) return 'Phương tiện';
  if (item.plate_number) return item.plate_number;
  const modelText = [item.brand, item.model].filter(Boolean).join(' ');
  return item.type === 'BICYCLE'
    ? modelText
      ? `Xe đạp • ${modelText}`
      : 'Xe đạp'
    : modelText || 'Chưa có biển số';
}

export default function StaffVehiclesPage() {
  const [activeTab, setActiveTab] = useState('PENDING'); // 'PENDING' | 'HISTORY'
  const [queueList, setQueueList] = useState([]);
  const [historyLogs, setHistoryLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal xem chi tiết & ra quyết định
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [vehicleLogs, setVehicleLogs] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [reviewingId, setReviewingId] = useState(null);
  const [decision, setDecision] = useState('VERIFIED'); // 'VERIFIED' | 'REJECTED'
  const [reason, setReason] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);

  const loadQueue = async () => {
    const res = await staffApi.getPendingVehicles();
    const rows = res.data?.data || res.data || [];
    setQueueList(Array.isArray(rows) ? rows : []);
  };

  const loadHistory = async () => {
    const res = await staffApi.getVerificationHistoryLogs();
    const rows = res.data?.data || res.data || [];
    setHistoryLogs(Array.isArray(rows) ? rows : []);
  };

  const fetchAll = async () => {
    setLoading(true);
    try {
      await Promise.all([loadQueue(), loadHistory()]);
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể tải dữ liệu xác minh xe'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const openReviewModal = async (vehicleId, autoStartReview = false) => {
    setLoadingDetail(true);
    setSelectedVehicle({ id: vehicleId });
    setVehicleLogs([]);
    setDecision('VERIFIED');
    setReason('');

    try {
      if (autoStartReview) {
        setReviewingId(vehicleId);
        await staffApi.startVehicleReview(vehicleId);
        toast.success('Đã tiếp nhận hồ sơ — trạng thái chuyển sang UNDER_REVIEW');
      }

      const [detailRes, logsRes] = await Promise.all([
        staffApi.getVehicleForReview(vehicleId),
        staffApi.getVehicleVerificationLogs(vehicleId),
      ]);

      const detailData = detailRes.data?.data || detailRes.data;
      const logsData = logsRes.data?.data || logsRes.data || [];

      setSelectedVehicle(detailData);
      setVehicleLogs(Array.isArray(logsData) ? logsData : []);

      if (autoStartReview) {
        await loadQueue();
      }
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể mở hồ sơ phương tiện'
      );
      setSelectedVehicle(null);
    } finally {
      setLoadingDetail(false);
      setReviewingId(null);
    }
  };

  const handleQuickStartReview = async (vehicleId) => {
    await openReviewModal(vehicleId, true);
  };

  const handleSubmitDecision = async (e) => {
    e.preventDefault();
    if (!selectedVehicle?.id) return;

    if (decision === 'REJECTED' && !reason.trim()) {
      return toast.error('Vui lòng nhập lý do từ chối hồ sơ');
    }

    setSubmittingDecision(true);
    try {
      await staffApi.verifyVehicle(selectedVehicle.id, {
        decision,
        reason: reason.trim(),
      });

      toast.success(
        decision === 'VERIFIED'
          ? 'Đã duyệt phương tiện thành công (VERIFIED)!'
          : 'Đã từ chối hồ sơ phương tiện (REJECTED).'
      );
      setSelectedVehicle(null);
      await fetchAll();
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Gửi quyết định xác minh thất bại'
      );
    } finally {
      setSubmittingDecision(false);
    }
  };

  const q = search.trim().toLowerCase();

  const filteredQueue = queueList.filter((item) => {
    if (!q) return true;
    return (
      (item.plate_number || '').toLowerCase().includes(q) ||
      (item.owner_name || '').toLowerCase().includes(q) ||
      (item.brand || '').toLowerCase().includes(q) ||
      (item.model || '').toLowerCase().includes(q) ||
      (item.document_number || '').toLowerCase().includes(q)
    );
  });

  const underReviewItems = filteredQueue.filter(
    (item) => item.verify_status === 'UNDER_REVIEW'
  );
  const pendingItems = filteredQueue.filter(
    (item) => item.verify_status !== 'UNDER_REVIEW'
  );

  const filteredHistory = historyLogs.filter((log) => {
    if (!q) return true;
    return (
      (log.plate_number || '').toLowerCase().includes(q) ||
      (log.reviewer_name || '').toLowerCase().includes(q) ||
      (log.decision || '').toLowerCase().includes(q) ||
      (log.reason || '').toLowerCase().includes(q)
    );
  });

  const isSelectedBicycle = selectedVehicle?.type === 'BICYCLE';
  const docFileUrl = getDocumentFileUrl(selectedVehicle);
  const resolvedDocUrl = resolveFileUrl(docFileUrl);
  const isPdfDoc = /\.pdf(\?|$)/i.test(docFileUrl);
  const hasDocInfo = Boolean(
    docFileUrl ||
      selectedVehicle?.document_number ||
      selectedVehicle?.owner_name ||
      selectedVehicle?.issuing_authority
  );

  const renderQueueTable = (items, mode) => {
    const isReviewMode = mode === 'UNDER_REVIEW';

    return (
      <div
        className={`bg-white border rounded-xl overflow-hidden ${
          isReviewMode ? 'border-blue-200' : 'border-slate-200'
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                <th className="py-3 px-4 font-semibold">Phương tiện</th>
                <th className="py-3 px-4 font-semibold">Thông tin</th>
                <th className="py-3 px-4 font-semibold">Giấy tờ</th>
                <th className="py-3 px-4 font-semibold">Ngày gửi</th>
                <th className="py-3 px-4 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const rowIsBicycle = item.type === 'BICYCLE';
                return (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">
                        {formatVehicleTitle(item)}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {TYPE_LABEL[item.type] || item.type}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-slate-800 font-medium">
                        {[item.brand, item.model].filter(Boolean).join(' ') || '—'}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {item.color || 'Không rõ màu'}
                        {item.manufacture_year ? ` • ${item.manufacture_year}` : ''}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {rowIsBicycle && !item.document_number && !item.owner_name ? (
                        <span className="text-xs text-slate-400">
                          Không cần giấy tờ
                        </span>
                      ) : (
                        <div>
                          <div className="text-slate-800 text-xs font-medium">
                            {item.document_type || 'Giấy tờ'} •{' '}
                            <span className="font-mono">
                              {item.document_number || '—'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            Chủ xe: {item.owner_name || '—'}
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(item.created_at)}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openReviewModal(item.id, false)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Chi tiết</span>
                        </button>

                        {isReviewMode ? (
                          <button
                            type="button"
                            onClick={() => openReviewModal(item.id, false)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                          >
                            <ScanSearch className="w-3.5 h-3.5" />
                            <span>Tiếp tục duyệt</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={reviewingId === item.id}
                            onClick={() => handleQuickStartReview(item.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>
                              {reviewingId === item.id
                                ? 'Đang mở...'
                                : 'Tiếp nhận'}
                            </span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Thanh điều khiển tab + tìm kiếm */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('PENDING')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'PENDING'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            <span>Hàng đợi duyệt ({queueList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('HISTORY')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'HISTORY'
                ? 'bg-[#2563EB] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Lịch sử ({historyLogs.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 min-w-[230px]">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Tìm biển số, chủ xe, hãng..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-transparent border-none outline-none text-sm text-slate-900 w-full"
            />
          </div>

          <button
            type="button"
            onClick={fetchAll}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Nội dung Tab */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
          Đang tải danh sách hồ sơ phương tiện...
        </div>
      ) : activeTab === 'PENDING' ? (
        filteredQueue.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
            Không có hồ sơ phương tiện nào cần xử lý.
          </div>
        ) : (
          <div className="space-y-6">
            {underReviewItems.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                      <ScanSearch className="w-3.5 h-3.5" />
                      Đang kiểm duyệt ({underReviewItems.length})
                    </span>
                    <span className="text-xs text-slate-500">
                      Đã tiếp nhận — chờ ra quyết định duyệt hoặc từ chối
                    </span>
                  </div>
                </div>
                {renderQueueTable(underReviewItems, 'UNDER_REVIEW')}
              </section>
            )}

            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                    <Clock className="w-3.5 h-3.5" />
                    Chờ tiếp nhận ({pendingItems.length})
                  </span>
                </div>
              </div>

              {pendingItems.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-slate-400 text-sm">
                  Không còn hồ sơ mới ở trạng thái chờ tiếp nhận.
                </div>
              ) : (
                renderQueueTable(pendingItems, 'PENDING')
              )}
            </section>
          </div>
        )
      ) : filteredHistory.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
          Chưa có lịch sử xác minh phương tiện nào.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Thời gian</th>
                  <th className="py-3 px-4 font-semibold">Biển số / Mã xe</th>
                  <th className="py-3 px-4 font-semibold">Người duyệt</th>
                  <th className="py-3 px-4 font-semibold">Quyết định</th>
                  <th className="py-3 px-4 font-semibold">Lý do / Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredHistory.map((log) => {
                  const isApproved = log.decision === 'VERIFIED';
                  const isRejected = log.decision === 'REJECTED';
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {log.plate_number || log.vehicle_id?.slice(0, 8)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        {log.reviewer_name || log.reviewer_id || '—'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            isApproved
                              ? 'bg-emerald-100 text-emerald-800'
                              : isRejected
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {isApproved && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {isRejected && <XCircle className="w-3.5 h-3.5" />}
                          <span>{log.decision || log.status}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {log.reason || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Chi tiết hồ sơ + Duyệt / Từ chối */}
      {selectedVehicle && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setSelectedVehicle(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl border border-slate-200 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {formatVehicleTitle(selectedVehicle)}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Trạng thái:{' '}
                  <strong className="text-slate-800">
                    {selectedVehicle.verify_status || 'PENDING'}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVehicle(null)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingDetail ? (
              <div className="py-8 text-center text-sm text-slate-500">
                Đang tải chi tiết hồ sơ...
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 p-4 rounded-xl border border-slate-200/70">
                  <div>
                    <span className="text-slate-500">Loại xe:</span>{' '}
                    <strong className="text-slate-900">
                      {TYPE_LABEL[selectedVehicle.type] || selectedVehicle.type}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Hãng / Dòng:</span>{' '}
                    <strong className="text-slate-900">
                      {[selectedVehicle.brand, selectedVehicle.model]
                        .filter(Boolean)
                        .join(' ') || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Màu sắc:</span>{' '}
                    <strong className="text-slate-900">
                      {selectedVehicle.color || '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Năm sản xuất:</span>{' '}
                    <strong className="text-slate-900">
                      {selectedVehicle.manufacture_year || '—'}
                    </strong>
                  </div>

                  {!isSelectedBicycle && (
                    <>
                      <div>
                        <span className="text-slate-500">Chủ xe:</span>{' '}
                        <strong className="text-slate-900">
                          {selectedVehicle.owner_name || '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Giấy tờ:</span>{' '}
                        <strong className="text-slate-900">
                          {selectedVehicle.document_type || '—'} (
                          {selectedVehicle.document_number || '—'})
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Số khung:</span>{' '}
                        <strong className="font-mono text-xs text-slate-900">
                          {selectedVehicle.chassis_number || '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Số máy:</span>{' '}
                        <strong className="font-mono text-xs text-slate-900">
                          {selectedVehicle.engine_number || '—'}
                        </strong>
                      </div>
                      <div className="sm:col-span-2">
                        <span className="text-slate-500">Nơi cấp:</span>{' '}
                        <strong className="text-slate-900">
                          {selectedVehicle.issuing_authority || '—'}
                        </strong>
                      </div>
                    </>
                  )}
                </div>

                {docFileUrl ? (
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
                        Tệp PDF — bấm &ldquo;Mở tài liệu&rdquo; để xem đầy đủ.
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
                  !isSelectedBicycle &&
                  hasDocInfo && (
                    <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                      Chưa có tệp giấy tờ đăng ký đính kèm.
                    </div>
                  )
                )}

                {/* Lịch sử thao tác của riêng xe này */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Lịch sử xác minh ({vehicleLogs.length})
                  </h4>
                  {vehicleLogs.length === 0 ? (
                    <p className="text-xs text-slate-500">Chưa có log xác minh.</p>
                  ) : (
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg px-3">
                      {vehicleLogs.map((l) => (
                        <div
                          key={l.id}
                          className="py-2 text-xs flex justify-between gap-2"
                        >
                          <div>
                            <strong className="text-slate-800">
                              {l.decision || l.status}
                            </strong>{' '}
                            <span className="text-slate-500">
                              • {l.reviewer_name || l.reviewer_id || 'Staff'}
                            </span>
                            {l.reason && (
                              <div className="text-slate-600 mt-0.5">
                                {l.reason}
                              </div>
                            )}
                          </div>
                          <span className="text-slate-400 shrink-0">
                            {formatDateTime(l.created_at)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selectedVehicle.verify_status === 'PENDING' && (
                  <div className="pt-2 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleQuickStartReview(selectedVehicle.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      <span>Tiếp nhận kiểm duyệt</span>
                    </button>
                  </div>
                )}

                {selectedVehicle.verify_status === 'UNDER_REVIEW' && (
                  <form
                    onSubmit={handleSubmitDecision}
                    className="pt-3 border-t border-slate-200 space-y-3"
                  >
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setDecision('VERIFIED')}
                        className={`flex-1 py-2.5 px-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                          decision === 'VERIFIED'
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Duyệt (VERIFIED)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDecision('REJECTED')}
                        className={`flex-1 py-2.5 px-3 rounded-lg border text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                          decision === 'REJECTED'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Từ chối (REJECTED)</span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {decision === 'REJECTED'
                          ? 'Lý do từ chối *'
                          : 'Ghi chú duyệt (không bắt buộc)'}
                      </label>
                      <textarea
                        rows={2}
                        required={decision === 'REJECTED'}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder={
                          decision === 'REJECTED'
                            ? 'VD: Ảnh giấy tờ bị mờ, thông tin chưa khớp...'
                            : 'VD: Hồ sơ hợp lệ'
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedVehicle(null)}
                        className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Đóng
                      </button>
                      <button
                        type="submit"
                        disabled={submittingDecision}
                        className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] disabled:opacity-50 cursor-pointer"
                      >
                        {submittingDecision ? 'Đang lưu...' : 'Xác nhận'}
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}