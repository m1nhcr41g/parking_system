import { useCallback, useEffect, useState } from 'react';
import {
  History,
  Search,
  RefreshCw,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { accessApi } from '../../api/access.api';

// Định dạng thời gian
function formatDateTime(value) {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getResultLabel(result) {
  const value = String(result || '').trim().toUpperCase();

  if (value === 'ALLOW' || value === 'SUCCESS') {
    return 'Thành công';
  }

  if (value === 'DENY' || value === 'FAILED' || value === 'FAIL') {
    return 'Thất bại';
  }

  return result || 'Không xác định';
}

export default function StaffAccessLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const [plateNumber, setPlateNumber] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');

  // Lấy nhật ký từ Backend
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

      const data = res.data?.data || res.data || [];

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

  // Tải dữ liệu lần đầu
  useEffect(() => {
    fetchLogs('', '');
  }, [fetchLogs]);

  // Tìm kiếm
  const handleFilter = (e) => {
    e.preventDefault();
    fetchLogs(plateNumber, directionFilter);
  };

  // Làm mới
  const handleRefresh = () => {
    fetchLogs(plateNumber, directionFilter);
  };

  // Lọc chiều ra/vào
  const handleDirectionChange = (value) => {
    setDirectionFilter(value);
    fetchLogs(plateNumber, value);
  };

  return (
    <div className="space-y-5">
      {/* Tiêu đề và bộ lọc */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>

            <div>
              <h2 className="text-base font-bold text-slate-900">
                Nhật ký xe ra / vào bãi ({logs.length})
              </h2>

              <p className="text-xs text-slate-500">
                Theo dõi lịch sử check-in và check-out tại trạm.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
            />
            <span>Làm mới</span>
          </button>
        </div>

        {/* Bộ lọc */}
        <form
          onSubmit={handleFilter}
          className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100"
        >
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />

            <input
              type="text"
              placeholder="Lọc theo biển số xe..."
              value={plateNumber}
              onChange={(e) => setPlateNumber(e.target.value)}
              className="bg-transparent border-none outline-none text-sm text-slate-900 w-full uppercase"
            />
          </div>

          <select
            value={directionFilter}
            onChange={(e) => handleDirectionChange(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-800"
          >
            <option value="">Tất cả chiều (Vào & Ra)</option>
            <option value="CHECK_IN">Chỉ lượt vào</option>
            <option value="CHECK_OUT">Chỉ lượt ra</option>
          </select>

          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            Tìm kiếm
          </button>
        </form>
      </div>

      {/* Danh sách nhật ký */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
          Đang tải lịch sử ra/vào...
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-slate-500 text-sm">
          Không tìm thấy bản ghi ra/vào nào phù hợp.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4 whitespace-nowrap">Thời gian</th>
                  <th className="py-3 px-4">Chiều</th>
                  <th className="py-3 px-4">Biển số</th>
                  <th className="py-3 px-4">Phương thức</th>
                  <th className="py-3 px-4">Kết quả</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {logs.map((item, index) => {
                  const isIn = item.direction === 'CHECK_IN';

                  const rawResult = String(item.result || '').trim().toUpperCase();
                  const isSuccess = ['ALLOW', 'SUCCESS'].includes(rawResult);
                  const resultLabel = getResultLabel(item.result);

                  return (
                    <tr
                      key={item.id || `${item.timestamp}-${index}`}
                      className="hover:bg-slate-50/70"
                    >
                      {/* Thời gian */}
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(item.timestamp)}
                      </td>

                      {/* Chiều */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
                            isIn
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isIn ? (
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowUpFromLine className="w-3.5 h-3.5" />
                          )}

                          {item.direction || '—'}
                        </span>
                      </td>

                      {/* Biển số */}
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {item.plate_number || '—'}
                      </td>

                      {/* Phương thức */}
                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-1 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                          {item.method || '—'}
                        </span>
                      </td>

                      {/* Kết quả */}
                      <td className="py-3 px-4">
                        {isSuccess ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            {resultLabel}
                          </span>
                        ) : (
                          <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                              <XCircle className="w-4 h-4" />
                              {resultLabel}
                            </span>

                            {item.reason && (
                              <span className="text-xs text-slate-500">
                                {item.reason}
                              </span>
                            )}

                            {rawResult && (
                              <span className="text-xs text-slate-500">
                                {rawResult}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}