import { useEffect, useMemo, useState } from 'react';
import {
  Edit2,
  Filter,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';

const VEHICLE_LABELS = {
  CAR: { label: 'Ô tô', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  MOTORBIKE: { label: 'Xe máy', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  BICYCLE: { label: 'Xe đạp', badge: 'bg-teal-50 text-teal-700 border-teal-200' },
};

const PRICING_TYPE_LABELS = {
  HOURLY: 'Theo giờ',
  DAILY: 'Theo ngày',
  MONTHLY: 'Vé tháng',
  SUBSCRIPTION: 'Gói thuê bao',
};

const INITIAL_FORM = {
  name: '',
  lot_id: '',
  vehicle_type: 'CAR',
  pricing_type: 'HOURLY',
  base_price: '',
  unit_price: '',
  daily_max_price: '',
  grace_period_minutes: '15',
  is_active: true,
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(amount || 0)
  );

export default function PricingPage() {
  const [rules, setRules] = useState([]);
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [rulesRes, lotsRes] = await Promise.allSettled([
        adminApi.getPricingRules(),
        adminApi.getParkingLots(),
      ]);

      if (rulesRes.status === 'fulfilled') {
        const rawRules = rulesRes.value.data?.data || rulesRes.value.data || [];
        setRules(Array.isArray(rawRules) ? rawRules : []);
      }

      if (lotsRes.status === 'fulfilled') {
        const rawLots = lotsRes.value.data?.data || lotsRes.value.data || [];
        setLots(Array.isArray(rawLots) ? rawLots : []);
      }
    } catch {
      toast.error('Không thể tải danh sách bảng giá');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const lotMap = useMemo(() => {
    return lots.reduce((acc, lot) => {
      const id = String(lot.id || lot.lot_id);
      acc[id] = lot.name || lot.lot_name;
      return acc;
    }, {});
  }, [lots]);

  const filteredRules = useMemo(() => {
    return rules.filter((rule) => {
      const name = (rule.name || rule.rule_name || '').toLowerCase();
      const vType = (rule.vehicle_type || rule.vehicleType || 'CAR').toUpperCase();
      const pType = (rule.pricing_type || rule.pricingType || 'HOURLY').toUpperCase();

      const matchSearch = name.includes(searchTerm.trim().toLowerCase());
      const matchVehicle = vehicleFilter === 'ALL' || vType === vehicleFilter;
      const matchType = typeFilter === 'ALL' || pType === typeFilter;
      return matchSearch && matchVehicle && matchType;
    });
  }, [rules, searchTerm, vehicleFilter, typeFilter]);

  const openCreateModal = () => {
    setEditingRule(null);
    setFormData({
      ...INITIAL_FORM,
      lot_id: lots[0] ? String(lots[0].id || lots[0].lot_id) : '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (rule) => {
    setEditingRule(rule);
    setFormData({
      name: rule.name || rule.rule_name || '',
      lot_id: rule.parking_lot_id || rule.lot_id ? String(rule.parking_lot_id || rule.lot_id) : '',
      vehicle_type: (rule.vehicle_type || rule.vehicleType || 'CAR').toUpperCase(),
      pricing_type: (rule.pricing_type || rule.pricingType || 'HOURLY').toUpperCase(),
      base_price: String(rule.first_hour_fee ?? rule.base_price ?? rule.price ?? ''),
      unit_price: String(rule.next_hour_fee ?? rule.unit_price ?? rule.hourly_rate ?? ''),
      daily_max_price: String(rule.max_daily_fee ?? rule.daily_max_price ?? rule.max_daily_price ?? ''),
      grace_period_minutes: String(rule.grace_period_minutes ?? 15),
      is_active: rule.is_active !== undefined ? Boolean(rule.is_active) : true,
    });
    setIsModalOpen(true);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      parkingLotId: formData.lot_id || null,
      vehicleType: formData.vehicle_type,
      firstHourFee: Number(formData.base_price || 0),
      nextHourFee: Number(formData.unit_price || formData.base_price || 0),
      maxDailyFee: formData.daily_max_price ? Number(formData.daily_max_price) : null,
    };

    try {
      if (editingRule) {
        const id = editingRule.id || editingRule.pricing_id;
        await adminApi.updatePricingRule(id, payload);
        toast.success('Đã cập nhật cấu hình bảng giá');
      } else {
        await adminApi.createPricingRule(payload);
        toast.success('Đã thêm biểu phí mới');
      }
      setIsModalOpen(false);
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Lưu bảng giá thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (rule) => {
    const id = rule.id || rule.pricing_id;
    const ruleName = rule.name || rule.rule_name || `#${id}`;
    if (!window.confirm(`Xác nhận xóa biểu phí "${ruleName}"?`)) return;

    try {
      await adminApi.deletePricingRule(id);
      setRules((prev) => prev.filter((item) => (item.id || item.pricing_id) !== id));
      toast.success('Đã xóa biểu phí');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể xóa biểu phí này');
    }
  };

  const handleToggleActive = async (rule) => {
    const id = rule.id || rule.pricing_id;
    const nextStatus = !(rule.is_active !== undefined ? Boolean(rule.is_active) : true);
    try {
      await adminApi.updatePricingRule(id, { ...rule, is_active: nextStatus });
      setRules((prev) =>
        prev.map((item) =>
          (item.id || item.pricing_id) === id ? { ...item, is_active: nextStatus } : item
        )
      );
      toast.success(nextStatus ? 'Đã kích hoạt biểu phí' : 'Đã tạm ngưng biểu phí');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Cập nhật trạng thái thất bại');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Cấu hình Bảng giá & Gói vé
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Thiết lập đơn giá gửi xe theo giờ, qua đêm và gói thuê bao tháng cho từng bãi đỗ
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm biểu phí
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên biểu phí..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#1D4ED8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              className="text-xs font-medium bg-transparent text-slate-700 focus:outline-none"
            >
              <option value="ALL">Tất cả loại xe</option>
              <option value="CAR">Ô tô</option>
              <option value="MOTORBIKE">Xe máy</option>
              <option value="BICYCLE">Xe đạp</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-1.5 h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-lg">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-xs font-medium bg-transparent text-slate-700 focus:outline-none"
            >
              <option value="ALL">Tất cả hình thức</option>
              <option value="HOURLY">Theo giờ</option>
              <option value="DAILY">Theo ngày</option>
              <option value="MONTHLY">Vé tháng</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Tên biểu phí</th>
                <th className="py-3.5 px-4">Bãi đỗ áp dụng</th>
                <th className="py-3.5 px-4">Loại xe</th>
                <th className="py-3.5 px-4">Hình thức</th>
                <th className="py-3.5 px-4 text-right">Giá mở cửa / Gói</th>
                <th className="py-3.5 px-4 text-right">Đơn giá tiếp theo</th>
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    Đang tải cấu hình bảng giá...
                  </td>
                </tr>
              ) : filteredRules.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    Chưa có biểu phí nào phù hợp bộ lọc
                  </td>
                </tr>
              ) : (
                filteredRules.map((rule) => {
                  const id = rule.id || rule.pricing_id;
                  const vType = (rule.vehicle_type || rule.vehicleType || 'CAR').toUpperCase();
                  const pType = (rule.pricing_type || rule.pricingType || 'HOURLY').toUpperCase();
                  const vCfg = VEHICLE_LABELS[vType] || VEHICLE_LABELS.CAR;
                  const isActive = rule.is_active !== undefined ? Boolean(rule.is_active) : true;
                  const lotName = rule.lot_name || lotMap[String(rule.parking_lot_id || rule.lot_id)] || 'Toàn hệ thống';

                  return (
                    <tr key={id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-semibold text-slate-900">
                            {rule.name || rule.rule_name || `Biểu phí #${id}`}
                          </span>
                        </div>
                        {rule.grace_period_minutes > 0 && (
                          <p className="text-[11px] text-slate-400 pl-5 mt-0.5 font-mono">
                            Miễn phí {rule.grace_period_minutes} phút đầu
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-600">{lotName}</td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 text-[11px] font-medium rounded-md border ${vCfg.badge}`}
                        >
                          {vCfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        {PRICING_TYPE_LABELS[pType] || pType}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900">
                        {formatCurrency(rule.first_hour_fee ?? rule.base_price ?? rule.price)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-slate-600">
                        {pType === 'MONTHLY' || pType === 'SUBSCRIPTION'
                          ? '—'
                          : `${formatCurrency(rule.next_hour_fee ?? rule.unit_price ?? rule.hourly_rate)}/giờ`}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(rule)}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {isActive ? 'Đang áp dụng' : 'Tạm ngưng'}
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(rule)}
                            title="Chỉnh sửa"
                            className="p-1.5 text-slate-500 hover:text-[#1D4ED8] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rule)}
                            title="Xóa"
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingRule ? 'Cập nhật biểu phí' : 'Thêm biểu phí mới'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tên biểu phí
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="VD: Giá gửi ô tô theo giờ - Khu Cầu Giấy"
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Bãi đỗ áp dụng
                  </label>
                  <select
                    name="lot_id"
                    value={formData.lot_id}
                    onChange={handleChange}
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="">Toàn hệ thống</option>
                    {lots.map((lot) => {
                      const id = lot.id || lot.lot_id;
                      return (
                        <option key={id} value={id}>
                          {lot.name || lot.lot_name}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Loại phương tiện
                  </label>
                  <select
                    name="vehicle_type"
                    value={formData.vehicle_type}
                    onChange={handleChange}
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="CAR">Ô tô</option>
                    <option value="MOTORBIKE">Xe máy</option>
                    <option value="BICYCLE">Xe đạp</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Hình thức tính phí
                  </label>
                  <select
                    name="pricing_type"
                    value={formData.pricing_type}
                    onChange={handleChange}
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="HOURLY">Theo giờ</option>
                    <option value="DAILY">Theo ngày / lượt</option>
                    <option value="MONTHLY">Vé tháng</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Thời gian miễn phí đầu (phút)
                  </label>
                  <input
                    type="number"
                    name="grace_period_minutes"
                    min="0"
                    value={formData.grace_period_minutes}
                    onChange={handleChange}
                    className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {formData.pricing_type === 'MONTHLY'
                      ? 'Giá gói vé tháng (VNĐ)'
                      : 'Giá giờ đầu / mở cửa (VNĐ)'}
                  </label>
                  <input
                    type="number"
                    name="base_price"
                    required
                    min="0"
                    step="1000"
                    value={formData.base_price}
                    onChange={handleChange}
                    placeholder="25000"
                    className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                {formData.pricing_type !== 'MONTHLY' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Đơn giá mỗi giờ tiếp theo (VNĐ)
                    </label>
                    <input
                      type="number"
                      name="unit_price"
                      min="0"
                      step="1000"
                      value={formData.unit_price}
                      onChange={handleChange}
                      placeholder="15000"
                      className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                )}
              </div>

              <label className="inline-flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={handleChange}
                  className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span className="text-xs text-slate-700">
                  Kích hoạt áp dụng biểu phí này ngay sau khi lưu
                </span>
              </label>
              <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Giá tối đa mỗi ngày (VNĐ)
              </label>
              <input
                type="number"
                name="daily_max_price"
                required
                min="0"
                step="1000"
                value={formData.daily_max_price}
                onChange={handleChange}
                placeholder="Ví dụ: 100000"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg"
              />
            </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-9 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : editingRule ? 'Lưu thay đổi' : 'Tạo biểu phí'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}