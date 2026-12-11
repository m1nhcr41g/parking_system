// src/pages/staff/StaffAccessLogsPage.jsx
import { useEffect, useState } from 'react';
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

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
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

export default function StaffAccessLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [plateNumber, setPlateNumber] = useState('');
  const [actionFilter, setActionFilter] = useState(''); // '' | 'CHECK_IN' | 'CHECK_OUT'

  const fetchLogs = async (plate = plateNumber, action = actionFilter) => {
    setLoading(true);
    try {
      const params = { limit: 100 };
      if (plate.trim()) params.plate_number = plate.trim().toUpperCase();
      if (action) params.action = action;

      const res = await accessApi.getStaffLogs(params);
      const list = res.data?.data || res.data || [];
      setLogs(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể tải nhật ký ra/vào'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs('', '');
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchLogs(plateNumber, actionFilter);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Nhật ký xe ra / vào bãi ({logs.length})
              </h2>
              <p className="text-xs text-slate-500">
                Tra cứu toàn bộ lượt quét barrier tự động và thao tác thủ công tại trạm
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchLogs(plateNumber, actionFilter)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>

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
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              fetchLogs(plateNumber, e.target.value);
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-800"
          >
            <option value="">Tất cả chiều (Vào & Ra)</option>
            <option value="CHECK_IN">Chỉ lượt vào (CHECK_IN)</option>
            <option value="CHECK_OUT">Chỉ lượt ra (CHECK_OUT)</option>
          </select>

          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] cursor-pointer"
          >
            Tìm kiếm
          </button>
        </form>
      </div>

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
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-4">Chiều</th>
                  <th className="py-3 px-4">Biển số</th>
                  <th className="py-3 px-4">Bãi đỗ / Cổng</th>
                  <th className="py-3 px-4">Phương thức</th>
                  <th className="py-3 px-4">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((item) => {
                  const isIn = item.action === 'CHECK_IN';
                  const isSuccess =
                    item.status === 'SUCCESS' || item.result === 'SUCCESS' || !item.error_reason;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {formatDateTime(item.created_at || item.logged_at)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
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
                          <span>{item.action}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {item.plate_number || '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        <div>{item.parking_lot_name || item.parking_lot_id || '—'}</div>
                        <div className="text-slate-400">
                          Cổng: {item.gate_id || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-xs font-medium">
                          {item.access_method || 'MANUAL'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {isSuccess ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Thành công</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                            <XCircle className="w-4 h-4" />
                            <span>{item.error_reason || item.status}</span>
                          </span>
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