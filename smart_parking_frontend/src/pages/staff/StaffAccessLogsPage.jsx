import { useCallback, useEffect, useState } from 'react';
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
function getMethodLabel(method) {
  const methods = {
    LICENSE_PLATE: 'Nhận diện biển số',
    QR_CODE: 'Mã QR',
    BARCODE: 'Mã vạch',
  };
  return methods[method] || method || '---';
}

function isSuccess(result) {
  const value = String(result || '').trim().toUpperCase();
  return value === 'ALLOW' || value === 'SUCCESS';
}

function getResultLabel(result) {
  const value = String(result || '').trim().toUpperCase();
  if (value === 'ALLOW' || value === 'SUCCESS') return 'Thành công';
  if (['DENY', 'FAILED', 'FAIL'].includes(value)) return 'Thất bại';
  return result || 'Không xác định';
}

export default function StaffAccessLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [plateNumber, setPlateNumber] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');

  const fetchLogs = useCallback(async (plate = '', direction = '') => {
    setLoading(true);
    try {
      const params = {};
      if (plate.trim()) {
        params.plate_number = plate.trim().toUpperCase();
      }
      if (direction) {
        params.direction = direction;
      }

      const res = await accessApi.getStaffLogs(params);
      const data = res.data?.data ?? res.data ?? [];
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      const message =
        err.response?.data?.error?.message ||
        err.response?.data?.message ||
        'Không thể tải nhật ký ra/vào';
      toast.error(message);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs('', '');
  }, [fetchLogs]);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchLogs(plateNumber, directionFilter);
  };

  const handleRefresh = () => {
    fetchLogs(plateNumber, directionFilter);
  };

  const handleReset = () => {
    setPlateNumber('');
    setDirectionFilter('');
    fetchLogs('', '');
  };

  const handleDirectionChange = (value) => {
    setDirectionFilter(value);
    fetchLogs(plateNumber, value);
  };

  const totalLogs = logs.length;
  const successLogs = logs.filter((item) => isSuccess(item.result)).length;
  const failedLogs = totalLogs - successLogs;

  return (
    <div className="flex flex-col gap-5">
      {/* THẺ TỔNG QUAN */}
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
            <p className="m-0 text-xs text-[#64748b]">Thành công</p>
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
            <p className="m-0 text-xs text-[#64748b]">Thất bại</p>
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
              Nhật ký xe ra / vào bãi ({totalLogs})
            </h3>
            <p className="m-0 mt-[3px] text-[13px] text-[#64748b]">
              Theo dõi lịch sử check-in và check-out tại trạm
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-[#f8fafc] px-[13px] py-2 text-[13px] font-semibold text-[#334155] transition-colors hover:bg-[#f1f5f9] disabled:opacity-60"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            <span>Làm mới</span>
          </button>
        </div>

        {/* BỘ LỌC */}
        <form
          onSubmit={handleFilter}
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
                value={plateNumber}
                onChange={(e) => setPlateNumber(e.target.value)}
                className="min-w-[210px] rounded-lg border border-[#cbd5e1] bg-white py-2 pl-[34px] pr-3 text-[13.5px] uppercase text-[#0f172a] outline-none transition-colors focus:border-[#2563eb]"
              />
            </div>

            <select
              value={directionFilter}
              onChange={(e) => handleDirectionChange(e.target.value)}
              className="rounded-lg border border-[#cbd5e1] bg-white px-3 py-2 text-[13.5px] text-[#0f172a] outline-none transition-colors focus:border-[#2563eb]"
            >
              <option value="">Tất cả chiều (Vào & Ra)</option>
              <option value="CHECK_IN">Chỉ lượt vào (CHECK_IN)</option>
              <option value="CHECK_OUT">Chỉ lượt ra (CHECK_OUT)</option>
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
            Đang tải lịch sử ra/vào...
          </div>
        ) : logs.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-[#64748b]">
            Không tìm thấy bản ghi ra/vào nào phù hợp.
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
                    Chiều ra / vào
                  </th>
                  <th className="whitespace-nowrap border-b border-[#e2e8f0] bg-[#f8fafc] px-[14px] py-3 text-left text-[12.5px] font-semibold uppercase tracking-[0.02em] text-[#475569]">
                    Phương thức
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
                {logs.map((item, index) => {
                  const isIn = item.direction === 'CHECK_IN';
                  const allowed = isSuccess(item.result);
                  const rawResult = String(item.result || '').trim().toUpperCase();

                  return (
                    <tr
                      key={item.id || `${item.timestamp}-${index}`}
                      className="transition-colors hover:bg-[#f8fafc]"
                    >
                      <td className="whitespace-nowrap border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle text-[#1e293b]">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock size={14} className="text-[#94a3b8]" />
                          <span>{formatDateTime(item.timestamp)}</span>
                        </span>
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle">
                        <span className="inline-block rounded-[6px] border border-[#cbd5e1] bg-[#f8fafc] px-[9px] py-[3px] font-mono text-[13px] font-bold text-[#0f172a]">
                          {item.plate_number || '---'}
                        </span>
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle">
                        <span
                          className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[10px] py-1 text-xs font-semibold ${
                            isIn
                              ? 'bg-[#dbeafe] text-[#1d4ed8]'
                              : 'bg-[#fef3c7] text-[#b45309]'
                          }`}
                        >
                          {isIn ? <LogIn size={13} /> : <LogOut size={13} />}
                          <span>
                            {isIn ? 'Vào bãi (CHECK_IN)' : 'Ra bãi (CHECK_OUT)'}
                          </span>
                        </span>
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle text-[#1e293b]">
                        {getMethodLabel(item.method)}
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle">
                        <span
                          className={`inline-flex items-center gap-[5px] whitespace-nowrap rounded-full px-[10px] py-1 text-xs font-semibold ${
                            allowed
                              ? 'bg-[#dcfce7] text-[#15803d]'
                              : 'bg-[#fee2e2] text-[#b91c1c]'
                          }`}
                        >
                          <span>{getResultLabel(item.result)}</span>
                        </span>
                      </td>

                      <td className="border-b border-[#f1f5f9] px-[14px] py-[14px] align-middle text-[#64748b]">
                        {item.reason || (!allowed && rawResult) || '---'}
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