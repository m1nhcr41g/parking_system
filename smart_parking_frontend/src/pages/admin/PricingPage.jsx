import { useEffect, useMemo, useState } from 'react';
import {
  Edit2,
  Filter,
  Plus,
  RefreshCw,
  Search,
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

const INITIAL_FORM = {
  lot_id: '',
  vehicle_type: 'CAR',
  first_hour_fee: '',
  next_hour_fee: '',
  max_daily_fee: '',
  daily_booking_fee: '',
};

const INITIAL_PLAN_FORM = {
  name: '',
  duration: 'MONTHLY',
  price: '',
  vehicle_type: 'CAR',
};

const DURATION_LABELS = {
  WEEKLY: '1 tuần',
  MONTHLY: '1 tháng',
  HALF_YEAR: '6 tháng',
  YEARLY: '1 năm',
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(amount || 0)
  );

export default function PricingPage() {
  const [rules, setRules] = useState([]);
  const [plans, setPlans] = useState([]);
  const [lots, setLots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState(INITIAL_PLAN_FORM);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [rulesRes, lotsRes, plansRes] = await Promise.allSettled([
        adminApi.getPricingRules(),
        adminApi.getParkingLots(),
        adminApi.getSubscriptionPlans(),
      ]);

      if (rulesRes.status === 'fulfilled') {
        const rawRules = rulesRes.value.data?.data || rulesRes.value.data || [];
        setRules(Array.isArray(rawRules) ? rawRules : []);
      } else {
        toast.error('Không thể tải danh sách biểu phí');
      }

      if (lotsRes.status === 'fulfilled') {
        const rawLots = lotsRes.value.data?.data || lotsRes.value.data || [];
        setLots(Array.isArray(rawLots) ? rawLots : []);
      } else {
        toast.error('Không thể tải danh sách bãi đỗ');
      }

      if (plansRes.status === 'fulfilled') {
        const rawPlans = plansRes.value.data?.data || plansRes.value.data || [];
        setPlans(Array.isArray(rawPlans) ? rawPlans : []);
      } else {
        toast.error('Không thể tải danh sách gói thuê bao');
      }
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
      const vType = (rule.vehicle_type || rule.vehicleType || 'CAR').toUpperCase();
      const lotName = (
        rule.parking_lot_name ||
        lotMap[String(rule.parking_lot_id || rule.lot_id)] ||
        ''
      ).toLowerCase();
      const matchSearch = lotName.includes(searchTerm.trim().toLowerCase());
      const matchVehicle = vehicleFilter === 'ALL' || vType === vehicleFilter;
      return matchSearch && matchVehicle;
    });
  }, [rules, lotMap, searchTerm, vehicleFilter]);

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
      lot_id: rule.parking_lot_id || rule.lot_id ? String(rule.parking_lot_id || rule.lot_id) : '',
      vehicle_type: (rule.vehicle_type || rule.vehicleType || 'CAR').toUpperCase(),
      first_hour_fee: String(rule.first_hour_fee ?? ''),
      next_hour_fee: String(rule.next_hour_fee ?? ''),
      max_daily_fee: String(rule.max_daily_fee ?? ''),
      daily_booking_fee: String(rule.daily_booking_fee ?? ''),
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
      parkingLotId: formData.lot_id,
      vehicleType: formData.vehicle_type,
      firstHourFee: Number(formData.first_hour_fee),
      nextHourFee: Number(formData.next_hour_fee),
      maxDailyFee: Number(formData.max_daily_fee),
      dailyBookingFee: Number(formData.daily_booking_fee),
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
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Lưu bảng giá thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (rule) => {
    const id = rule.id || rule.pricing_id;
    const lotName =
      rule.parking_lot_name ||
      lotMap[String(rule.parking_lot_id || rule.lot_id)] ||
      `#${id}`;
    if (!window.confirm(`Xác nhận xóa biểu phí cho "${lotName}"?`)) return;

    try {
      await adminApi.deletePricingRule(id);
      setRules((prev) => prev.filter((item) => (item.id || item.pricing_id) !== id));
      toast.success('Đã xóa biểu phí');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể xóa biểu phí này');
    }
  };

  const openCreatePlanModal = () => {
    setEditingPlan(null);
    setPlanForm(INITIAL_PLAN_FORM);
    setIsPlanModalOpen(true);
  };

  const openEditPlanModal = (plan) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name,
      duration: plan.duration,
      price: String(plan.price),
      vehicle_type: plan.vehicle_type,
    });
    setIsPlanModalOpen(true);
  };

  const handlePlanSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const payload = {
      name: planForm.name.trim(),
      duration: planForm.duration,
      price: Number(planForm.price),
      vehicleType: planForm.vehicle_type,
    };

    try {
      if (editingPlan) {
        await adminApi.updateSubscriptionPlan(editingPlan.id, {
          ...payload,
          status: editingPlan.status,
        });
        toast.success('Đã cập nhật gói thuê bao');
      } else {
        await adminApi.createSubscriptionPlan(payload);
        toast.success('Đã tạo gói thuê bao');
      }
      setIsPlanModalOpen(false);
      await fetchData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Lưu gói thuê bao thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePlanStatus = async (plan) => {
    const nextStatus = plan.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await adminApi.updateSubscriptionPlan(plan.id, {
        name: plan.name,
        duration: plan.duration,
        price: Number(plan.price),
        vehicleType: plan.vehicle_type,
        status: nextStatus,
      });
      await fetchData();
      toast.success(
        nextStatus === 'ACTIVE'
          ? 'Đã mở bán gói thuê bao'
          : 'Đã ngừng bán gói thuê bao'
      );
    } catch (error) {
      toast.error(error.response?.data?.message || 'Cập nhật trạng thái gói thất bại');
    }
  };

  const handleDeletePlan = async (plan) => {
    const id = plan.id || plan.plan_id;
    if (!window.confirm(`Xác nhận xóa gói "${plan.name}"? Gói đã được sử dụng sẽ không thể xóa.`)) {
      return;
    }

    try {
      await adminApi.deleteSubscriptionPlan(id);
      setPlans((previous) =>
        previous.filter((item) => (item.id || item.plan_id) !== id)
      );
      toast.success('Đã xóa gói thuê bao');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể xóa gói thuê bao');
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
            Quản lý biểu phí theo bãi và gói thuê bao theo loại xe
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
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
      <section className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Bảng giá</h2>
            <p className="text-xs text-slate-500 mt-1">
              Biểu phí gửi xe theo bãi đỗ và loại phương tiện.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            disabled={lots.length === 0}
            className="h-9 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            Thêm biểu phí
          </button>
        </div>

      <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên bãi đỗ..."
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

        </div>
      </div>

      <div className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Bãi đỗ</th>
                <th className="py-3.5 px-4">Loại xe</th>
                <th className="py-3.5 px-4 text-right">Giờ đầu</th>
                <th className="py-3.5 px-4 text-right">Mỗi giờ tiếp theo</th>
                <th className="py-3.5 px-4 text-right">Tối đa / ngày (vãng lai)</th>
                <th className="py-3.5 px-4 text-right">Đặt trước / ngày</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    Đang tải biểu phí...
                  </td>
                </tr>
              ) : filteredRules.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    Chưa có biểu phí nào phù hợp bộ lọc
                  </td>
                </tr>
              ) : (
                filteredRules.map((rule) => {
                  const id = rule.id || rule.pricing_id;
                  const vType = (rule.vehicle_type || rule.vehicleType || 'CAR').toUpperCase();
                  const vCfg = VEHICLE_LABELS[vType] || VEHICLE_LABELS.CAR;
                  const lotName =
                    rule.parking_lot_name ||
                    lotMap[String(rule.parking_lot_id || rule.lot_id)] ||
                    '—';

                  return (
                    <tr key={id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 text-slate-600">{lotName}</td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2 py-0.5 text-[11px] font-medium rounded-md border ${vCfg.badge}`}
                        >
                          {vCfg.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900">
                        {formatCurrency(rule.first_hour_fee)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-slate-600">
                        {formatCurrency(rule.next_hour_fee)}/giờ
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-slate-600">
                        {formatCurrency(rule.max_daily_fee)}
                      </td>

                      <td className="py-3.5 px-4 text-right font-mono text-slate-600">
                        {rule.daily_booking_fee == null
                          ? <span className="text-rose-600">Chưa cấu hình</span>
                          : formatCurrency(rule.daily_booking_fee)}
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
      </section>

      <section className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Gói vé / Gói thuê bao</h2>
            <p className="text-xs text-slate-500 mt-1">
              Gói được tính theo thời hạn và loại xe; có thể tạm ngừng bán mà không xóa dữ liệu.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreatePlanModal}
            className="h-9 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm gói thuê bao
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Tên gói</th>
                <th className="py-3.5 px-4">Thời hạn</th>
                <th className="py-3.5 px-4">Loại xe</th>
                <th className="py-3.5 px-4 text-right">Giá</th>
                <th className="py-3.5 px-4 text-center">Trạng thái</th>
                <th className="py-3.5 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr><td colSpan="6" className="py-10 text-center text-slate-400">Đang tải gói thuê bao...</td></tr>
              ) : plans.length === 0 ? (
                <tr><td colSpan="6" className="py-10 text-center text-slate-400">Chưa có gói thuê bao</td></tr>
              ) : plans.map((plan) => {
                const id = plan.id || plan.plan_id;
                const vehicle = VEHICLE_LABELS[plan.vehicle_type] || VEHICLE_LABELS.CAR;
                const active = plan.status === 'ACTIVE';
                return (
                  <tr key={id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{plan.name}</td>
                    <td className="py-3.5 px-4 text-slate-600">{DURATION_LABELS[plan.duration] || plan.duration}</td>
                    <td className="py-3.5 px-4 text-slate-600">{vehicle.label}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900">{formatCurrency(plan.price)}</td>
                    <td className="py-3.5 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleTogglePlanStatus(plan)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-full border transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {active ? 'Đang mở bán' : 'Ngừng bán'}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEditPlanModal(plan)}
                          title="Chỉnh sửa"
                          className="p-1.5 text-slate-500 hover:text-[#1D4ED8] hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlan(plan)}
                          title="Xóa gói"
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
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
              <p className="text-xs text-slate-500">
                Giá vãng lai theo giờ/ngày và giá đặt trước theo ngày được cấu hình riêng.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Bãi đỗ áp dụng
                  </label>
                  <select
                    name="lot_id"
                    required
                    disabled={Boolean(editingRule)}
                    value={formData.lot_id}
                    onChange={handleChange}
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-100"
                  >
                    <option value="" disabled>Chọn bãi đỗ</option>
                    {lots.map((lot) => {
                      const id = lot.id || lot.lot_id;
                      return <option key={id} value={id}>{lot.name || lot.lot_name}</option>;
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Loại phương tiện
                  </label>
                  <select
                    name="vehicle_type"
                    disabled={Boolean(editingRule)}
                    value={formData.vehicle_type}
                    onChange={handleChange}
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-100"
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
                    Phí giờ đầu (VNĐ)
                  </label>
                  <input
                    type="number"
                    name="first_hour_fee"
                    required
                    min="0"
                    step="1000"
                    value={formData.first_hour_fee}
                    onChange={handleChange}
                    className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Mỗi giờ tiếp theo (VNĐ)
                  </label>
                  <input
                    type="number"
                    name="next_hour_fee"
                    required
                    min="0"
                    step="1000"
                    value={formData.next_hour_fee}
                    onChange={handleChange}
                    className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Mức tối đa mỗi ngày (VNĐ)
                </label>
                <input
                  type="number"
                  name="max_daily_fee"
                  required
                  min="0"
                  step="1000"
                  value={formData.max_daily_fee}
                  onChange={handleChange}
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Giá đặt trước mỗi ngày (VNĐ)
                </label>
                <input
                  type="number"
                  name="daily_booking_fee"
                  required
                  min="0"
                  step="1000"
                  value={formData.daily_booking_fee}
                  onChange={handleChange}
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

      {isPlanModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                {editingPlan ? 'Cập nhật gói thuê bao' : 'Tạo gói thuê bao'}
              </h3>
              <button
                type="button"
                onClick={() => setIsPlanModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={handlePlanSubmit}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Tên gói
                </label>
                <input
                  type="text"
                  name="name"
                  required
                  maxLength="100"
                  value={planForm.name}
                  onChange={(event) =>
                    setPlanForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Thời hạn
                  </label>
                  <select
                    name="duration"
                    value={planForm.duration}
                    onChange={(event) =>
                      setPlanForm((prev) => ({ ...prev, duration: event.target.value }))
                    }
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {Object.entries(DURATION_LABELS).map(([duration, label]) => (
                      <option key={duration} value={duration}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Loại phương tiện
                  </label>
                  <select
                    name="vehicle_type"
                    value={planForm.vehicle_type}
                    onChange={(event) =>
                      setPlanForm((prev) => ({
                        ...prev,
                        vehicle_type: event.target.value,
                      }))
                    }
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="CAR">Ô tô</option>
                    <option value="MOTORBIKE">Xe máy</option>
                    <option value="BICYCLE">Xe đạp</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Giá gói (VNĐ)
                </label>
                <input
                  type="number"
                  name="price"
                  required
                  min="0"
                  step="1000"
                  value={planForm.price}
                  onChange={(event) =>
                    setPlanForm((prev) => ({ ...prev, price: event.target.value }))
                  }
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(false)}
                  className="h-9 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 text-white rounded-lg transition-colors cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : editingPlan ? 'Lưu thay đổi' : 'Tạo gói'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}