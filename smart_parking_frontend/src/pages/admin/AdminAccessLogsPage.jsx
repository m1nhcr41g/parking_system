import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  ArrowRightLeft,
  LogIn,
  LogOut,
  CheckCircle,
  XCircle,
  Clock,
  Filter,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { accessApi } from '../../api/access.api';

function getMethodLabel(method) {
  const methods = {
    LICENSE_PLATE: 'Nhận diện biển số',
    QR_CODE: 'Mã QR',
    BARCODE: 'Mã vạch',
  };
  return methods[method] || method || 'LICENSE_PLATE';
}

function isSuccess(result) {
  const value = String(result || '').trim().toUpperCase();
  return value === 'ALLOW' || value === 'SUCCESS';
}

function getResultLabel(result) {
  const value = String(result || '').trim().toUpperCase();
  if (value === 'ALLOW' || value === 'SUCCESS') return 'Hợp lệ (ALLOW)';
  if (['DENY', 'FAILED', 'FAIL'].includes(value)) return 'Từ chối (DENY)';
  return result || 'Không xác định';
}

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

export default function AdminAccessLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  const [searchPlate, setSearchPlate] = useState('');
  const [searchDirection, setSearchDirection] = useState('');

  const [filters, setFilters] = useState({
    plate_number: '',
    direction: '',
  });

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (filters.plate_number) params.plate_number = filters.plate_number;
      if (filters.direction) params.direction = filters.direction;

      const response = await accessApi.getAdminLogs(params);
      const result = response?.data?.data ?? response?.data ?? [];
      setLogs(Array.isArray(result) ? result : []);
    } catch (error) {
      setLogs([]);
      toast.error(
        error.response?.data?.error?.message ||
          error.response?.data?.message ||
          'Không thể tải nhật ký ra/vào bãi'
      );
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleSearch = (e) => {
    e.preventDefault();
    setFilters({
      plate_number: searchPlate.trim().toUpperCase(),
      direction: searchDirection,
    });
  };

  const handleReset = () => {
    setSearchPlate('');
    setSearchDirection('');
    setFilters({
      plate_number: '',
      direction: '',
    });
  };

  const totalLogs = logs.length;
  const successLogs = logs.filter((item) => isSuccess(item.result)).length;
  const failedLogs = totalLogs - successLogs;

  return (
    <div className="flex flex-col gap-5">
      {/* THẺ TỔNG QUAN PHONG CÁCH CARD CUSTOMER */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-[#e2e8f0] bg-white px-4 py-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-blue-50 text-[#2563eb]">
            <ArrowRightLeft size={20} />
          </div>
          <div>
            <p className="m-0 text-xs text-[#64748b]">Tổng lượt ghi nhận</p>
            <h4 className="m-0 mt-0.5 text-[17px] font-bold text-[#0f172a]">
              {totalLogs}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-[#e2e8f0] bg-white px-4 py-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#dcfce7] text-[#15803d]">
            <CheckCircle size={20} />
          </div>
          <div>
            <p className="m-0 text-xs text-[#64748b]">Hợp lệ / Thành công</p>
            <h4 className="m-0 mt-0.5 text-[17px] font-bold text-[#15803d]">
              {successLogs}
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-[#e2e8f0] bg-white px-4 py-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#fee2e2] text-[#b91c1c]">
            <XCircle size={20} />
          </div>
          <div>
            <p className="m-0 text-xs text-[#64748b]">Từ chối / Thất bại</p>
            <h4 className="m-0 mt-0.5 text-[17px] font-bold text-[#b91c1c]">
              {failedLogs}
            </h4>
          </div>
        </div>
      </div>

      {/* KHUNG CHÍNH */}
      <div className="rounded-[14px] border border-[#e2e8f0] bg-white p-6 shadow-[0_2px_8px_rgba(15,23,42,0.03)]">
        <div className="mb-[18px] flex flex-wrap items-center justify-between gap-3.5 border-b border-[#f1f5f9] pb-4">
          <div>
            <h3 className="m-0 text-[17px] font-bold text-[#0f172a]">
              Tra cứu lịch sử Access logs ({totalLogs})
            </h3>
            <p className="m-0 mt-[3px] text-[13px] text-[#64748b]">
              Nhật ký kiểm soát xe ra vào toàn hệ thống bãi đỗ
            </p>
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] px-[13px] py-2 text-[13px] font-semibold text-[#334155] transition-colors hover:bg-[#f1f5f9] disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Làm mới</span>
          </button>
        </div>

        {/* BỘ LỌC */}
        <form
          onSubmit={handleSearch}
          className="mb-5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc]/70 p-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex items-center">
              <Search
                size={15}
                className="pointer-events-none absolute left-[11px] text-[#94a3b8]"
              />
              <input
                type="text"
                placeholder="Lọc theo biển số xe..."
                value={searchPlate}
                onChange={(e) => setSearchPlate(e.target.value)}
                className="min-w-[210px] rounded-lg border border-[#cbd5e1] bg-white py-2 pl-[34px] pr-3 text-[13.5px] text-[#0f172a] outline-none transition-colors focus:border-[#2563eb]"
              />
            </div>

            <select
              value={searchDirection}
              onChange={(e) => setSearchDirection(e.target.value)}
              className="rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-[13.5px] text-[#0f172a] outline-none transition-colors focus:border-[#2563eb]"
            >
              <option value="">Tất cả lượt (Vào & Ra)</option>
              <option value="CHECK_IN">Vào bãi (CHECK_IN)</option>
              <option value="CHECK_OUT">Ra bãi (CHECK_OUT)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#2563eb] bg-[#eff6ff] px-3 py-2 text-[12.5px] font-semibold text-[#1d4ed8] transition-colors hover:bg-[#dbeafe] disabled:opacity-60"
            >
              <Filter size={14} />
              <span>Tra cứu</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#475569] transition-colors hover:bg-[#f1f5f9]"
            >
              <span>Đặt lại</span>
            </button>
          </div>
        </form>

        {/* BẢNG DỮ LIỆU */}
        {loading ? (
          <div className="px-5 py-12 text-center text-sm text-[#64748b]">
            Đang tải nhật ký ra/vào bãi...
          </div>
        ) : logs.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-[#64748b]">
            Không tìm thấy lịch sử xe ra/vào bãi nào.
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-[13.5px]">
              <thead>
                <tr>
                  <th className="whitespace-nowrap border-b border-[#e2e8f0] bg-[#f8fafc] px-[14px] py-3 text-left text-[12.5px] font-semibold uppercase tracking-[0.02em] text-[#475569]">
                    Thời gian
                  </th>
                  <th className="whitespace-nowrap border-b border-[#e2e8f0] bg-[#f8fafc] px-[14px] py-3 text-left text-[12.5px] font-semibold uppercase tracking-[0.02em] text-[#475569]">
                    Biển số xe
                  </th>
                  <th className="whitespace-nowrap border-b border-[#e2e8f0] bg-[#f8fafc] px-[14px] py-3 text-left text-[12.5px] font-semibold uppercase tracking-[0.02em] text-[#475569]">
                    Lượt di chuyển
                  </th>
                  <th className="whitespace-nowrap border-b border-[#e2e8f0] bg-[#f8fafc] px-[14px] py-3 text-left text-[12.5px] font-semibold uppercase tracking-[0.02em] text-[#475569]">
                    Phương thức nhận diện
                  </th>
                  <th className="whitespace-nowrap border-b border-[#e2e8f0] bg-[#f8fafc] px-[14px] py-3 text-left text-[12.5px] font-semibold uppercase tracking-[0.02em] text-[#475569]">
                    Kết quả
                  </th>
                  <th className="whitespace-nowrap border-b border-[#e2e8f0] bg-[#f8fafc] px-[14px] py-3 text-left text-[12.5px] font-semibold uppercase tracking-[0.02em] text-[#475569]">
                    Ghi chú
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log, idx) => {
                  const isCheckIn = log.direction === 'CHECK_IN';
                  const allowed = isSuccess(log.result);

                  return (
                    <tr
                      key={log.id || idx}
                      className="transition-colors hover:bg-[#f8fafc]"
                    >
                      <td className="whitespace-nowrap border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle text-[#1e293b]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={14} className="text-[#94a3b8]" />
                          <span>{formatDateTime(log.timestamp || log.created_at)}</span>
                        </span>
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle">
                        <span className="inline-block rounded-[6px] border border-[#cbd5e1] bg-[#f8fafc] px-[9px] py-[3px] font-mono text-[13px] font-bold text-[#0f172a]">
                          {log.plate_number || log.plateNumber || '---'}
                        </span>
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle">
                        <span
                          className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[10px] py-1 text-xs font-semibold ${
                            isCheckIn
                              ? 'bg-[#dbeafe] text-[#1d4ed8]'
                              : 'bg-[#fef3c7] text-[#b45309]'
                          }`}
                        >
                          {isCheckIn ? <LogIn size={13} /> : <LogOut size={13} />}
                          <span>
                            {isCheckIn ? 'Vào bãi (Check-in)' : 'Ra bãi (Check-out)'}
                          </span>
                        </span>
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle text-[#1e293b]">
                        {getMethodLabel(log.method)}
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle">
                        <span
                          className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[10px] py-1 text-xs font-semibold ${
                            allowed
                              ? 'bg-[#dcfce7] text-[#15803d]'
                              : 'bg-[#fee2e2] text-[#b91c1c]'
                          }`}
                        >
                          <span>{getResultLabel(log.result)}</span>
                        </span>
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle text-[#64748b]">
                        {log.reason || '---'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}