import { useEffect, useState } from 'react';
import { Plus, Copy, Check, RefreshCw, Zap, Eye, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import Barcode from 'react-barcode';
import toast from 'react-hot-toast';
import { smartpassApi } from '../../api/smartpass.api';
import { vehicleApi } from '../../api/vehicle.api';

export default function SmartPassPage() {
  const [passes, setPasses] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [previewPass, setPreviewPass] = useState(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [passRes, vehRes] = await Promise.all([
        smartpassApi.getAll(),
        vehicleApi.getAll(),
      ]);
      const passList = passRes.data?.data || passRes.data || [];
      const vehList = vehRes.data?.data || vehRes.data || [];

      const safePasses = Array.isArray(passList) ? passList : [];
      const safeVehicles = Array.isArray(vehList) ? vehList : [];

      setPasses(safePasses);
      setVehicles(safeVehicles);

      const eligible = safeVehicles.filter(
        (v) => v.status === 'ACTIVE' && v.verify_status === 'VERIFIED'
      );
      if (eligible.length > 0 && !selectedVehicleId) {
        setSelectedVehicleId(eligible[0].id);
      }
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể tải dữ liệu SmartPass'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const eligibleVehicles = vehicles.filter(
    (v) => v.status === 'ACTIVE' && v.verify_status === 'VERIFIED'
  );

  const handleCreatePass = async (e) => {
    e.preventDefault();
    if (!selectedVehicleId) {
      return toast.error('Vui lòng chọn xe đã xác minh (VERIFIED & ACTIVE)');
    }
    setCreating(true);
    try {
      await smartpassApi.create(selectedVehicleId);
      toast.success('Đăng ký thẻ SmartPass thành công!');
      fetchData();
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể tạo SmartPass'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleToggleAutoPay = async (passItem) => {
    const id = passItem.smartpass_id || passItem.id;
    const nextAutoPay = !Boolean(passItem.auto_pay);
    setTogglingId(id);
    try {
      await smartpassApi.toggleAutoPay(id, nextAutoPay);
      setPasses((prev) =>
        prev.map((p) =>
          (p.smartpass_id || p.id) === id ? { ...p, auto_pay: nextAutoPay } : p
        )
      );
      toast.success(
        nextAutoPay
          ? 'Đã bật thanh toán tự động (AutoPay)'
          : 'Đã tắt thanh toán tự động'
      );
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Cập nhật AutoPay thất bại'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleCopyToken = async (token, id) => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopiedId(id);
      toast.success('Đã sao chép mã định danh thẻ');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error('Không thể sao chép mã');
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="m-0 mb-1 text-base font-bold text-slate-900">
            Đăng ký thẻ SmartPass mới
          </h3>
          <p className="m-0 text-[13px] text-slate-500">
            Chỉ áp dụng cho phương tiện đang hoạt động và đã được Staff xác minh (VERIFIED).
          </p>
        </div>

        <form
          onSubmit={handleCreatePass}
          className="flex flex-wrap gap-2.5 items-center"
        >
          <select
            value={selectedVehicleId}
            onChange={(e) => setSelectedVehicleId(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm min-w-[240px] bg-white text-slate-900"
          >
            <option value="">-- Chọn phương tiện đã xác minh --</option>
            {eligibleVehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate_number || 'XE ĐẠP'} ({v.type} - {v.brand || 'Xe'})
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={creating || eligibleVehicles.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563EB] text-white border-none rounded-lg text-sm font-semibold hover:bg-[#1D4ED8] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus size={16} />
            <span>{creating ? 'Đang cấp thẻ...' : 'Cấp SmartPass'}</span>
          </button>

          <button
            type="button"
            onClick={fetchData}
            className="p-2 bg-white border border-slate-300 rounded-lg cursor-pointer text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={15} />
          </button>
        </form>
      </div>

      {eligibleVehicles.length === 0 && !loading && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-[10px] text-[13px]">
          Bạn chưa có phương tiện nào ở trạng thái <strong>VERIFIED</strong> &{' '}
          <strong>ACTIVE</strong>. Vui lòng đăng ký xe và chờ Staff duyệt hồ sơ trước khi tạo
          SmartPass.
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
          Đang tải danh sách thẻ SmartPass...
        </div>
      ) : passes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500">
          Bạn chưa đăng ký thẻ SmartPass nào.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {passes.map((p) => {
            const id = p.smartpass_id || p.id;
            const token = p.qr_token || p.secure_token || '';
            const status = p.smartpass_status || p.status || 'ACTIVE';
            const autoPay = Boolean(p.auto_pay);

            return (
              <div
                key={id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3.5"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="text-[17px] font-bold text-slate-900">
                      {p.plate_number || 'SMARTPASS'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {p.vehicle_type || 'VEHICLE'} • {p.credential_type || 'QR_CODE'}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
                      status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {status}
                  </span>
                </div>

                {token && (
                  <div className="bg-slate-50 border border-dashed border-slate-300 rounded-[10px] p-3.5 flex flex-col items-center gap-2">
                    <QRCodeSVG value={token} size={112} level="M" />
                    <span className="font-mono text-xs text-slate-600" title={token}>
                      {token.slice(0, 18)}...
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyToken(token, id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-md cursor-pointer text-slate-800 hover:bg-slate-100"
                      >
                        {copiedId === id ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedId === id ? 'Đã chép' : 'Copy Token'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewPass(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-white border border-slate-300 rounded-md cursor-pointer text-slate-800 hover:bg-slate-100"
                      >
                        <Eye size={13} />
                        <span>QR / Barcode</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2.5 border-t border-slate-100">
                  <div className="flex items-center gap-2.5 text-[#2563EB]">
                    <Zap size={16} />
                    <div>
                      <div className="text-[13px] font-semibold text-slate-900">
                        Thanh toán tự động (AutoPay)
                      </div>
                      <div className="text-xs text-slate-500">
                        Trừ ví khi ra bãi tự động
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={togglingId === id || status !== 'ACTIVE'}
                    onClick={() => handleToggleAutoPay(p)}
                    className={`w-11 h-6 rounded-full border-none p-0.5 cursor-pointer transition-colors flex items-center disabled:opacity-50 ${
                      autoPay
                        ? 'bg-[#2563EB] justify-end'
                        : 'bg-slate-300 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white block" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewPass && (
        <div
          onClick={() => setPreviewPass(null)}
          className="fixed inset-0 bg-slate-900/55 flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[14px] p-5 max-w-[420px] w-full shadow-2xl"
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="m-0 text-base font-bold text-slate-900">
                Mã ra vào — {previewPass.plate_number || 'SmartPass'}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewPass(null)}
                className="bg-slate-100 border-none rounded-lg p-1.5 cursor-pointer text-slate-700 hover:bg-slate-200"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-col items-center gap-3.5">
              <QRCodeSVG
                value={
                  previewPass.qr_token || previewPass.secure_token || 'SMARTPASS'
                }
                size={180}
              />
              <div className="max-w-full overflow-x-auto">
                <Barcode
                  value={(
                    previewPass.qr_token ||
                    previewPass.secure_token ||
                    'SMARTPASS'
                  ).slice(0, 24)}
                  height={56}
                  width={1.4}
                  displayValue={false}
                />
              </div>
              <code className="break-all text-[11px] bg-slate-100 px-2.5 py-2 rounded-md w-full text-center text-slate-800">
                {previewPass.qr_token || previewPass.secure_token}
              </code>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}