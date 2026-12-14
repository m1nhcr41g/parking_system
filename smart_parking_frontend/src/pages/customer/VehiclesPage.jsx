import { useEffect, useState } from 'react';
import {
  Car,
  Bike,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  RefreshCw,
  FileText,
  X,
  ShieldCheck,
  Clock,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { vehicleApi } from '../../api/vehicle.api';

const VEHICLE_TYPES = [
  { value: 'MOTORBIKE', label: 'Xe máy' },
  { value: 'CAR', label: 'Ô tô' },
  { value: 'BICYCLE', label: 'Xe đạp' },
];

const VERIFY_BADGE = {
  VERIFIED: {
    label: 'Đã xác minh',
    cls: 'bg-emerald-100 text-emerald-700',
    icon: ShieldCheck,
  },
  UNDER_REVIEW: {
    label: 'Đang kiểm duyệt',
    cls: 'bg-blue-100 text-blue-700',
    icon: Clock,
  },
  PENDING: {
    label: 'Chờ xác minh',
    cls: 'bg-amber-100 text-amber-800',
    icon: Clock,
  },
  REJECTED: {
    label: 'Bị từ chối',
    cls: 'bg-rose-100 text-rose-700',
    icon: XCircle,
  },
};

const INITIAL_FORM = {
  type: 'MOTORBIKE',
  plate_number: '',
  brand: '',
  model: '',
  color: '',
  manufacture_year: '',
  chassis_number: '',
  engine_number: '',
  document_type: 'CAVET',
  document_number: '',
  owner_name: '',
  registration_date: '',
  issuing_authority: '',
  file: null,
};

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [detailVehicle, setDetailVehicle] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const isBicycle = form.type === 'BICYCLE';
  const isMotorized = !isBicycle;

  const fetchVehicles = async () => {
    setLoading(true);
    try {
      const res = await vehicleApi.getAll();
      const list = res.data?.data || res.data || [];
      setVehicles(Array.isArray(list) ? list : []);
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể tải danh sách phương tiện'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVehicles();
  }, []);

  const handleTypeChange = (nextType) => {
    setForm((prev) => ({
      ...prev,
      type: nextType,
      ...(nextType === 'BICYCLE'
        ? {
            plate_number: '',
            chassis_number: '',
            engine_number: '',
            document_number: '',
            owner_name: '',
            registration_date: '',
            issuing_authority: '',
            file: null,
          }
        : {}),
    }));
  };

  const openCreateModal = () => {
    setEditingVehicle(null);
    setForm(INITIAL_FORM);
    setFormModalOpen(true);
  };

  const openEditModal = async (vehicle) => {
    const vType = vehicle.type || 'MOTORBIKE';
    const vIsBicycle = vType === 'BICYCLE';
    setEditingVehicle(vehicle);
    setFormModalOpen(true);
    setForm({
      type: vType,
      plate_number: vIsBicycle ? '' : vehicle.plate_number || '',
      brand: vehicle.brand || '',
      model: vehicle.model || '',
      color: vehicle.color || '',
      manufacture_year: vehicle.manufacture_year || '',
      chassis_number: vIsBicycle ? '' : vehicle.chassis_number || '',
      engine_number: vIsBicycle ? '' : vehicle.engine_number || '',
      document_type: 'CAVET',
      document_number: '',
      owner_name: '',
      registration_date: '',
      issuing_authority: '',
      file: null,
    });

    try {
      const res = await vehicleApi.getById(vehicle.id);
      const detail = res.data?.data || res.data;
      if (detail) {
        const detailType = detail.type || vType;
        const detailIsBicycle = detailType === 'BICYCLE';
        setForm((prev) => ({
          ...prev,
          type: detailType,
          plate_number: detailIsBicycle
            ? ''
            : detail.plate_number ?? prev.plate_number,
          brand: detail.brand ?? prev.brand,
          model: detail.model ?? prev.model,
          color: detail.color ?? prev.color,
          manufacture_year: detail.manufacture_year ?? prev.manufacture_year,
          chassis_number: detailIsBicycle
            ? ''
            : detail.chassis_number ?? prev.chassis_number,
          engine_number: detailIsBicycle
            ? ''
            : detail.engine_number ?? prev.engine_number,
        }));
      }
    } catch {
      // Giữ dữ liệu có sẵn trong danh sách
    }
  };

  const handleOpenDetail = async (id) => {
    setLoadingDetail(true);
    setDetailVehicle({ id });
    try {
      const res = await vehicleApi.getById(id);
      setDetailVehicle(res.data?.data || res.data);
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể lấy chi tiết phương tiện'
      );
      setDetailVehicle(null);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (editingVehicle) {
        const updatePayload = {
          plate_number: isMotorized ? form.plate_number?.trim() || null : null,
          brand: form.brand?.trim() || null,
          model: form.model?.trim() || null,
          color: form.color?.trim() || null,
          manufacture_year: form.manufacture_year
            ? Number(form.manufacture_year)
            : null,
          chassis_number: isMotorized
            ? form.chassis_number?.trim() || null
            : null,
          engine_number: isMotorized
            ? form.engine_number?.trim() || null
            : null,
        };
        await vehicleApi.update(editingVehicle.id, updatePayload);
        toast.success('Cập nhật phương tiện thành công!');
      } else {
        if (isMotorized && !form.file) {
          setSubmitting(false);
          return toast.error('Vui lòng tải lên ảnh/file giấy tờ đăng ký xe');
        }

        const fd = new FormData();
        fd.append('type', form.type);
        if (isMotorized && form.plate_number.trim()) {
          fd.append('plate_number', form.plate_number.trim().toUpperCase());
        }
        if (form.brand.trim()) fd.append('brand', form.brand.trim());
        if (form.model.trim()) fd.append('model', form.model.trim());
        if (form.color.trim()) fd.append('color', form.color.trim());
        if (form.manufacture_year) {
          fd.append('manufacture_year', String(form.manufacture_year));
        }
        if (isMotorized && form.chassis_number.trim()) {
          fd.append('chassis_number', form.chassis_number.trim());
        }
        if (isMotorized && form.engine_number.trim()) {
          fd.append('engine_number', form.engine_number.trim());
        }

        if (isMotorized) {
          fd.append('document_type', form.document_type);
          fd.append('document_number', form.document_number.trim());
          fd.append('owner_name', form.owner_name.trim());
          if (form.registration_date) {
            fd.append('registration_date', form.registration_date);
          }
          if (form.issuing_authority.trim()) {
            fd.append('issuing_authority', form.issuing_authority.trim());
          }
          if (form.file) {
            fd.append('registration_document', form.file);
          }
        }

        await vehicleApi.create(fd);
        toast.success(
          isBicycle
            ? 'Đăng ký xe đạp thành công!'
            : 'Đăng ký phương tiện thành công! Hồ sơ đang chờ xác minh.'
        );
      }

      setFormModalOpen(false);
      fetchVehicles();
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Thao tác không thành công'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (vehicle) => {
    const label =
      vehicle.plate_number ||
      [vehicle.brand, vehicle.model].filter(Boolean).join(' ') ||
      (vehicle.type === 'BICYCLE' ? 'xe đạp này' : 'phương tiện này');
    if (!window.confirm(`Ngừng kích hoạt / xóa ${label}?`)) return;

    try {
      await vehicleApi.remove(vehicle.id);
      toast.success('Đã cập nhật trạng thái phương tiện');
      fetchVehicles();
    } catch (err) {
      toast.error(
        err.response?.data?.error?.message ||
          err.response?.data?.message ||
          'Không thể xóa phương tiện'
      );
    }
  };

  const filtered = vehicles.filter((v) => {
    const matchType = typeFilter === 'ALL' || v.type === typeFilter;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      (v.plate_number || '').toLowerCase().includes(q) ||
      (v.brand || '').toLowerCase().includes(q) ||
      (v.model || '').toLowerCase().includes(q);
    return matchType && matchQuery;
  });

  const detailIsBicycle = detailVehicle?.type === 'BICYCLE';

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-lg px-3 py-2 min-w-[240px] text-slate-500">
            <Search size={16} />
            <input
              type="text"
              placeholder="Tìm biển số, hãng xe, dòng xe..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border-none outline-none text-sm text-slate-900 w-full bg-transparent"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter('ALL')}
              className={`px-3 py-1.5 rounded-full text-[13px] font-medium border cursor-pointer transition-colors ${
                typeFilter === 'ALL'
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Tất cả ({vehicles.length})
            </button>
            {VEHICLE_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTypeFilter(t.value)}
                className={`px-3 py-1.5 rounded-full text-[13px] font-medium border cursor-pointer transition-colors ${
                  typeFilter === t.value
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={fetchVehicles}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 cursor-pointer"
          >
            <RefreshCw size={15} />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
          >
            <Plus size={16} />
            <span>Đăng ký phương tiện</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl py-9 px-5 text-center text-slate-500">
          Đang tải danh sách phương tiện...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl py-9 px-5 text-center text-slate-500 flex flex-col items-center gap-3">
          <p>Chưa có phương tiện nào phù hợp.</p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] cursor-pointer"
          >
            <Plus size={16} />
            <span>Thêm phương tiện đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((v) => {
            const badge = VERIFY_BADGE[v.verify_status] || {
              label: v.verify_status || 'Chờ xác minh',
              cls: 'bg-amber-100 text-amber-800',
              icon: Clock,
            };
            const BadgeIcon = badge.icon;
            const isCar = v.type === 'CAR';
            const cardIsBicycle = v.type === 'BICYCLE';

            return (
              <div
                key={v.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-[10px] bg-blue-50 text-[#2563EB] flex items-center justify-center">
                    {isCar ? <Car size={20} /> : <Bike size={20} />}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${badge.cls}`}
                  >
                    <BadgeIcon size={13} />
                    <span>{badge.label}</span>
                  </span>
                </div>

                <div className="text-lg font-bold text-slate-900">
                  {cardIsBicycle
                    ? [v.brand, v.model].filter(Boolean).join(' ') || 'Xe đạp'
                    : v.plate_number || 'Chưa có biển số'}
                </div>
                <div className="text-[13px] text-slate-500">
                  {cardIsBicycle
                    ? [v.color, v.manufacture_year ? `SX ${v.manufacture_year}` : '']
                        .filter(Boolean)
                        .join(' • ') || 'Xe đạp cá nhân'
                    : [v.brand, v.model, v.color].filter(Boolean).join(' • ') ||
                      'Chưa cập nhật model'}
                </div>

                <div className="flex justify-between text-xs text-slate-600 pt-1.5 border-t border-slate-100">
                  <span>
                    Loại: <strong>{v.type}</strong>
                  </span>
                  <span>
                    Trạng thái:{' '}
                    <strong
                      className={
                        v.status === 'ACTIVE' ? 'text-emerald-700' : 'text-red-600'
                      }
                    >
                      {v.status || 'ACTIVE'}
                    </strong>
                  </span>
                </div>

                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(v.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-[7px] border border-slate-200 bg-slate-50 text-slate-700 text-[13px] font-medium hover:bg-slate-200 cursor-pointer"
                  >
                    <Eye size={15} />
                    <span>Chi tiết</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(v)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-[7px] border border-slate-200 bg-slate-50 text-slate-700 text-[13px] font-medium hover:bg-slate-200 cursor-pointer"
                  >
                    <Pencil size={15} />
                    <span>Sửa</span>
                  </button>
                  {v.status !== 'INACTIVE' && (
                    <button
                      type="button"
                      onClick={() => handleDelete(v)}
                      className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-[7px] border border-red-200 bg-red-50 text-red-600 text-[13px] font-medium hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 size={15} />
                      <span>Xóa</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {formModalOpen && (
        <div
          onClick={() => setFormModalOpen(false)}
          className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[14px] w-full max-w-[660px] max-h-[90vh] overflow-y-auto p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="m-0 text-lg font-bold text-slate-900">
                {editingVehicle
                  ? isBicycle
                    ? 'Cập nhật xe đạp'
                    : 'Cập nhật phương tiện'
                  : isBicycle
                  ? 'Đăng ký xe đạp'
                  : 'Đăng ký phương tiện mới'}
              </h3>
              <button
                type="button"
                onClick={() => setFormModalOpen(false)}
                className="bg-slate-100 border-none rounded-lg p-1.5 cursor-pointer text-slate-700 hover:bg-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="flex flex-col gap-3.5">
              {!editingVehicle && (
                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-slate-700">
                    Loại phương tiện *
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => handleTypeChange(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
                  >
                    {VEHICLE_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label} ({t.value})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div
                className={`grid grid-cols-1 ${
                  isMotorized ? 'sm:grid-cols-2' : ''
                } gap-3`}
              >
                {isMotorized && (
                  <div className="flex flex-col gap-1">
                    <label className="text-[13px] font-semibold text-slate-700">
                      Biển số xe *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="VD: 29A-123.45"
                      value={form.plate_number}
                      onChange={(e) =>
                        setForm({ ...form, plate_number: e.target.value })
                      }
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-slate-700">
                    Màu sắc
                  </label>
                  <input
                    type="text"
                    placeholder={
                      isBicycle ? 'VD: Đen nhám, Xanh rêu...' : 'VD: Đen, Trắng...'
                    }
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-slate-700">
                    Hãng xe
                  </label>
                  <input
                    type="text"
                    placeholder={
                      isBicycle ? 'VD: Giant, Trek, Asama...' : 'VD: Honda, Toyota...'
                    }
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-slate-700">
                    Dòng xe / Model
                  </label>
                  <input
                    type="text"
                    placeholder={
                      isBicycle ? 'VD: Escape 3, Marlin 5...' : 'VD: Air Blade, Vios...'
                    }
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>
              </div>

              <div
                className={`grid grid-cols-1 ${
                  isMotorized ? 'sm:grid-cols-3' : ''
                } gap-3`}
              >
                <div className="flex flex-col gap-1">
                  <label className="text-[13px] font-semibold text-slate-700">
                    Năm sản xuất
                  </label>
                  <input
                    type="number"
                    min="1980"
                    max="2026"
                    placeholder="2024"
                    value={form.manufacture_year}
                    onChange={(e) =>
                      setForm({ ...form, manufacture_year: e.target.value })
                    }
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                  />
                </div>

                {isMotorized && (
                  <>
                    <div className="flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-slate-700">
                        Số khung
                      </label>
                      <input
                        type="text"
                        value={form.chassis_number}
                        onChange={(e) =>
                          setForm({ ...form, chassis_number: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-slate-700">
                        Số máy
                      </label>
                      <input
                        type="text"
                        value={form.engine_number}
                        onChange={(e) =>
                          setForm({ ...form, engine_number: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900"
                      />
                    </div>
                  </>
                )}
              </div>

              {!editingVehicle && isMotorized && (
                <div className="bg-slate-50 border border-slate-200 rounded-[10px] p-3.5 flex flex-col gap-3">
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-blue-700">
                    <FileText size={16} />
                    <span>Giấy tờ đăng ký xe (bắt buộc để xác minh)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-slate-700">
                        Loại giấy tờ *
                      </label>
                      <select
                        value={form.document_type}
                        onChange={(e) =>
                          setForm({ ...form, document_type: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
                      >
                        <option value="CAVET">Giấy đăng ký xe (Cà vẹt)</option>
                        <option value="REGISTRATION_CERT">
                          Giấy chứng nhận đăng ký
                        </option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-slate-700">
                        Số giấy tờ *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Số đăng ký xe"
                        value={form.document_number}
                        onChange={(e) =>
                          setForm({ ...form, document_number: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-slate-700">
                        Tên chủ xe trên giấy tờ *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Trùng khớp tên đăng ký"
                        value={form.owner_name}
                        onChange={(e) =>
                          setForm({ ...form, owner_name: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-slate-700">
                        Ngày cấp
                      </label>
                      <input
                        type="date"
                        value={form.registration_date}
                        onChange={(e) =>
                          setForm({ ...form, registration_date: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-slate-700">
                        Nơi cấp
                      </label>
                      <input
                        type="text"
                        placeholder="VD: Công an TP. Hà Nội"
                        value={form.issuing_authority}
                        onChange={(e) =>
                          setForm({ ...form, issuing_authority: e.target.value })
                        }
                        className="px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[13px] font-semibold text-slate-700">
                        File ảnh / PDF giấy tờ *
                      </label>
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        required
                        onChange={(e) =>
                          setForm({ ...form, file: e.target.files?.[0] || null })
                        }
                        className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm text-slate-900 bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2.5 mt-2">
                <button
                  type="button"
                  onClick={() => setFormModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-white text-slate-700 border border-slate-300 hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? 'Đang xử lý...'
                    : editingVehicle
                    ? 'Lưu cập nhật'
                    : 'Gửi đăng ký'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailVehicle && (
        <div
          onClick={() => setDetailVehicle(null)}
          className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-[14px] w-full max-w-[460px] max-h-[90vh] overflow-y-auto p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="m-0 text-lg font-bold text-slate-900">
                Chi tiết phương tiện
              </h3>
              <button
                type="button"
                onClick={() => setDetailVehicle(null)}
                className="bg-slate-100 border-none rounded-lg p-1.5 cursor-pointer text-slate-700 hover:bg-slate-200"
              >
                <X size={18} />
              </button>
            </div>
            {loadingDetail ? (
              <div className="py-8 text-center text-slate-500">
                Đang tải chi tiết...
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 text-sm">
                {!detailIsBicycle && (
                  <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                    <span className="text-slate-500">Biển số:</span>
                    <strong>{detailVehicle.plate_number || '—'}</strong>
                  </div>
                )}
                <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                  <span className="text-slate-500">Loại xe:</span>
                  <strong>{detailVehicle.type || '—'}</strong>
                </div>
                <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                  <span className="text-slate-500">Hãng / Dòng:</span>
                  <strong>
                    {[detailVehicle.brand, detailVehicle.model]
                      .filter(Boolean)
                      .join(' ') || '—'}
                  </strong>
                </div>
                <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                  <span className="text-slate-500">Màu sắc:</span>
                  <strong>{detailVehicle.color || '—'}</strong>
                </div>
                <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                  <span className="text-slate-500">Năm SX:</span>
                  <strong>{detailVehicle.manufacture_year || '—'}</strong>
                </div>
                {!detailIsBicycle && (
                  <>
                    <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                      <span className="text-slate-500">Số khung:</span>
                      <strong>{detailVehicle.chassis_number || '—'}</strong>
                    </div>
                    <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                      <span className="text-slate-500">Số máy:</span>
                      <strong>{detailVehicle.engine_number || '—'}</strong>
                    </div>
                  </>
                )}
                <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                  <span className="text-slate-500">Xác minh:</span>
                  <strong>{detailVehicle.verify_status || '—'}</strong>
                </div>
                <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                  <span className="text-slate-500">Trạng thái:</span>
                  <strong>{detailVehicle.status || '—'}</strong>
                </div>
                {detailVehicle.status_reason && (
                  <div className="flex justify-between gap-3 pb-2 border-b border-slate-100">
                    <span className="text-slate-500">Lý do trạng thái:</span>
                    <strong>{detailVehicle.status_reason}</strong>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}