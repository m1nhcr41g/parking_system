import { useEffect, useMemo, useState } from 'react';
import {
  Building,
  Car,
  Bike,
  Clock,
  Edit3,
  Layers,
  LayoutGrid,
  MapPin,
  Plus,
  RefreshCw,
  Trash2,
  Wrench,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminApi } from '../../api/admin.api';

const VEHICLE_LABELS = {
  CAR: { label: 'Ô tô', icon: Car, badge: 'bg-blue-50 text-[#1D4ED8] border-blue-200' },
  MOTORBIKE: { label: 'Xe máy', icon: Bike, badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  BICYCLE: { label: 'Xe đạp', icon: Bike, badge: 'bg-amber-50 text-amber-700 border-amber-200' },
};

const SLOT_STATUS_STYLE = {
  AVAILABLE: {
    label: 'Còn trống',
    card: 'bg-emerald-50/70 border-emerald-200 text-emerald-900 hover:border-emerald-400',
    dot: 'bg-emerald-500',
  },
  OCCUPIED: {
    label: 'Đang có xe',
    card: 'bg-rose-50/80 border-rose-200 text-rose-900 hover:border-rose-400',
    dot: 'bg-rose-500',
  },
  RESERVED: {
    label: 'Đã đặt trước',
    card: 'bg-amber-50/80 border-amber-200 text-amber-900 hover:border-amber-400',
    dot: 'bg-amber-500',
  },
  MAINTENANCE: {
    label: 'Bảo trì',
    card: 'bg-slate-100 border-slate-300 text-slate-600 hover:border-slate-400',
    dot: 'bg-slate-500',
  },
};

export default function ParkingManagementPage() {
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const isAdmin = String(currentUser?.role || '').toUpperCase() === 'ADMIN';

  const [lots, setLots] = useState([]);
  const [selectedLotId, setSelectedLotId] = useState('');
  const [areas, setAreas] = useState([]);
  const [selectedAreaId, setSelectedAreaId] = useState('ALL');
  const [slots, setSlots] = useState([]);

  const [loadingLots, setLoadingLots] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Modal Bãi đỗ
  const [lotModalOpen, setLotModalOpen] = useState(false);
  const [editingLot, setEditingLot] = useState(null);
  const [lotForm, setLotForm] = useState({
    name: '',
    address: '',
    openingHours: '24/7',
    status: 'ACTIVE',
  });

  // Modal Khu vực
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState(null);
  const [areaForm, setAreaForm] = useState({
    name: '',
    capacity: 20,
    vehicleType: 'CAR',
  });

  // Modal Tạo ô đỗ
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [slotMode, setSlotMode] = useState('BATCH');
  const [slotForm, setSlotForm] = useState({
    parkingAreaId: '',
    code: '',
    prefix: 'A-',
    count: 1,
  });

  const [submitting, setSubmitting] = useState(false);

  const selectedLot = useMemo(
    () => lots.find((l) => String(l.id) === String(selectedLotId)) || null,
    [lots, selectedLotId]
  );

  const targetSlotAreaInfo = useMemo(() => {
    const area = areas.find((a) => String(a.id) === String(slotForm.parkingAreaId));
    if (!area) return { area: null, created: 0, capacity: 0, remaining: 0 };
    const created = slots.filter(
      (s) => String(s.parking_area_id) === String(area.id)
    ).length;
    const capacity = Number(area.capacity) || 0;
    const remaining = Math.max(0, capacity - created);
    return { area, created, capacity, remaining };
  }, [areas, slots, slotForm.parkingAreaId]);

  const fetchLots = async () => {
    setLoadingLots(true);
    try {
      const res = await adminApi.getParkingLots();
      const list = res.data?.data || [];
      setLots(list);
      if (list.length > 0 && !selectedLotId) {
        setSelectedLotId(list[0].id);
      } else if (list.length === 0) {
        setSelectedLotId('');
        setAreas([]);
        setSlots([]);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể tải danh sách bãi đỗ');
    } finally {
      setLoadingLots(false);
    }
  };

  const fetchLotDetails = async (lotId) => {
    if (!lotId) return;
    setLoadingDetails(true);
    try {
      const [areasRes, slotsRes] = await Promise.all([
        adminApi.getParkingAreas(lotId),
        adminApi.getParkingSlots(lotId),
      ]);
      setAreas(areasRes.data?.data || []);
      setSlots(slotsRes.data?.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Lỗi tải khu vực và sơ đồ ô đỗ');
    } finally {
      setLoadingDetails(false);
    }
  };

  useEffect(() => {
    fetchLots();
  }, []);

  useEffect(() => {
    if (selectedLotId) {
      setSelectedAreaId('ALL');
      fetchLotDetails(selectedLotId);
      const intervalId = window.setInterval(
        () => fetchLotDetails(selectedLotId),
        30000
      );
      return () => window.clearInterval(intervalId);
    }
  }, [selectedLotId]);

  const filteredSlots = useMemo(() => {
    if (selectedAreaId === 'ALL') return slots;
    return slots.filter((s) => String(s.parking_area_id) === String(selectedAreaId));
  }, [slots, selectedAreaId]);

  const slotStats = useMemo(() => {
    return filteredSlots.reduce(
      (acc, s) => {
        const st = (s.status || 'AVAILABLE').toUpperCase();
        acc.total += 1;
        if (st === 'AVAILABLE') acc.available += 1;
        else if (st === 'OCCUPIED') acc.occupied += 1;
        else if (st === 'RESERVED') acc.reserved += 1;
        else if (st === 'MAINTENANCE') acc.maintenance += 1;
        return acc;
      },
      { total: 0, available: 0, occupied: 0, reserved: 0, maintenance: 0 }
    );
  }, [filteredSlots]);

  // --- XỬ LÝ BÃI ĐỖ (CHỈ ADMIN) ---
  const openCreateLot = () => {
    setEditingLot(null);
    setLotForm({ name: '', address: '', openingHours: '24/7', status: 'ACTIVE' });
    setLotModalOpen(true);
  };

  const openEditLot = (lot) => {
    setEditingLot(lot);
    setLotForm({
      name: lot.name || '',
      address: lot.address || '',
      openingHours: lot.opening_hours || '24/7',
      status: lot.status || 'ACTIVE',
    });
    setLotModalOpen(true);
  };

  const handleSaveLot = async (e) => {
    e.preventDefault();
    if (!lotForm.name.trim() || !lotForm.address.trim()) {
      toast.error('Vui lòng nhập tên và địa chỉ bãi đỗ');
      return;
    }
    setSubmitting(true);
    try {
      if (editingLot) {
        await adminApi.updateParkingLot(editingLot.id, lotForm);
        toast.success('Cập nhật thông tin bãi đỗ thành công');
      } else {
        const res = await adminApi.createParkingLot(lotForm);
        const created = res.data?.data;
        toast.success('Thêm bãi đỗ mới thành công');
        if (created?.id) setSelectedLotId(created.id);
      }
      setLotModalOpen(false);
      fetchLots();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Thao tác bãi đỗ thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteLot = async (lot) => {
    if (!window.confirm(`Bạn chắc chắn muốn xóa bãi đỗ "${lot.name}"?`)) return;
    try {
      await adminApi.deleteParkingLot(lot.id);
      toast.success('Đã xóa bãi đỗ');
      if (String(selectedLotId) === String(lot.id)) {
        setSelectedLotId('');
      }
      fetchLots();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể xóa bãi đỗ (có thể còn khu vực/dữ liệu liên quan)');
    }
  };

  // --- XỬ LÝ KHU VỰC (CHỈ ADMIN) ---
  const openCreateArea = () => {
    setEditingArea(null);
    setAreaForm({ name: '', capacity: 20, vehicleType: 'CAR' });
    setAreaModalOpen(true);
  };

  const openEditArea = (area) => {
    setEditingArea(area);
    setAreaForm({
      name: area.name || '',
      capacity: area.capacity || 20,
      vehicleType: area.vehicle_type || 'CAR',
    });
    setAreaModalOpen(true);
  };

  const handleSaveArea = async (e) => {
    e.preventDefault();
    if (!areaForm.name.trim()) {
      toast.error('Vui lòng nhập tên khu vực');
      return;
    }

    const newCapacity = Number(areaForm.capacity);
    if (editingArea) {
      const existingSlotsCount = slots.filter(
        (s) => String(s.parking_area_id) === String(editingArea.id)
      ).length;
      if (newCapacity < existingSlotsCount) {
        toast.error(
          `Khu vực này đã có ${existingSlotsCount} ô đỗ, sức chứa tối đa không thể nhỏ hơn ${existingSlotsCount}`
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingArea) {
        await adminApi.updateParkingArea(editingArea.id, {
          name: areaForm.name.trim(),
          capacity: newCapacity,
          vehicleType: areaForm.vehicleType,
        });
        toast.success('Cập nhật khu vực thành công');
      } else {
        await adminApi.createParkingArea({
          parkingLotId: selectedLotId,
          name: areaForm.name.trim(),
          capacity: newCapacity,
          vehicleType: areaForm.vehicleType,
        });
        toast.success('Thêm khu vực mới thành công');
      }
      setAreaModalOpen(false);
      fetchLotDetails(selectedLotId);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Thao tác khu vực thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteArea = async (area) => {
    if (!window.confirm(`Xóa khu vực "${area.name}"?`)) return;
    try {
      await adminApi.deleteParkingArea(area.id);
      toast.success('Đã xóa khu vực');
      if (String(selectedAreaId) === String(area.id)) setSelectedAreaId('ALL');
      fetchLotDetails(selectedLotId);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể xóa khu vực đang chứa ô đỗ');
    }
  };

  // --- XỬ LÝ Ô ĐỖ ---
  const openCreateSlotModal = () => {
    if (areas.length === 0) {
      toast.error('Vui lòng tạo ít nhất 1 khu vực trước khi thêm ô đỗ');
      return;
    }
    const defaultAreaId =
      selectedAreaId !== 'ALL' ? selectedAreaId : areas[0]?.id || '';
    const targetArea = areas.find((a) => String(a.id) === String(defaultAreaId));
    const createdCount = slots.filter(
      (s) => String(s.parking_area_id) === String(defaultAreaId)
    ).length;
    const rem = Math.max(0, (Number(targetArea?.capacity) || 0) - createdCount);

    setSlotMode('BATCH');
    setSlotForm({
      parkingAreaId: defaultAreaId,
      code: '',
      prefix: 'A-',
      count: rem > 0 ? Math.min(rem, 10) : 1,
    });
    setSlotModalOpen(true);
  };

  const handleAreaChangeInSlotModal = (newAreaId) => {
    const targetArea = areas.find((a) => String(a.id) === String(newAreaId));
    const createdCount = slots.filter(
      (s) => String(s.parking_area_id) === String(newAreaId)
    ).length;
    const rem = Math.max(0, (Number(targetArea?.capacity) || 0) - createdCount);

    setSlotForm((prev) => ({
      ...prev,
      parkingAreaId: newAreaId,
      count: rem > 0 ? Math.min(prev.count, rem) : 1,
    }));
  };

  const handleSaveSlots = async (e) => {
    e.preventDefault();
    if (!slotForm.parkingAreaId) {
      toast.error('Vui lòng chọn khu vực');
      return;
    }

    const { remaining, capacity, area } = targetSlotAreaInfo;
    if (remaining <= 0) {
      toast.error(
        `Khu vực "${area?.name}" đã đạt sức chứa tối đa (${capacity} ô). Hãy tăng sức chứa hoặc xóa bớt ô cũ.`
      );
      return;
    }

    const requestCount = slotMode === 'SINGLE' ? 1 : Number(slotForm.count);
    if (requestCount <= 0 || requestCount > remaining) {
      toast.error(
        `Khu vực "${area?.name}" chỉ còn tạo thêm được tối đa ${remaining} ô (Sức chứa: ${capacity} ô)`
      );
      return;
    }

    setSubmitting(true);
    try {
      if (slotMode === 'SINGLE') {
        if (!slotForm.code.trim()) {
          toast.error('Vui lòng nhập mã ô đỗ');
          setSubmitting(false);
          return;
        }
        await adminApi.createParkingSlot({
          parkingAreaId: slotForm.parkingAreaId,
          code: slotForm.code.trim().toUpperCase(),
        });
        toast.success('Tạo ô đỗ thành công');
      } else {
        await adminApi.createBatchSlots({
          parkingAreaId: slotForm.parkingAreaId,
          prefix: slotForm.prefix.trim().toUpperCase(),
          count: requestCount,
        });
        toast.success(`Đã tạo hàng loạt ${requestCount} ô đỗ`);
      }
      setSlotModalOpen(false);
      fetchLotDetails(selectedLotId);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Tạo ô đỗ thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleSlotMaintenance = async (slot) => {
    const current = (slot.status || 'AVAILABLE').toUpperCase();
    if (current === 'OCCUPIED' || current === 'RESERVED') {
      toast.error('Ô đỗ đang có xe hoặc đã được đặt trước, không thể chuyển sang bảo trì');
      return;
    }
    const nextStatus = current === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE';
    try {
      await adminApi.updateSlotStatus(slot.id, nextStatus);
      toast.success(
        nextStatus === 'MAINTENANCE'
          ? `Đã khóa bảo trì ô ${slot.code}`
          : `Đã mở lại ô ${slot.code}`
      );
      fetchLotDetails(selectedLotId);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Đổi trạng thái ô đỗ thất bại');
    }
  };

  const handleDeleteSlot = async (slot) => {
    const status = (slot.status || '').toUpperCase();
    if (status === 'OCCUPIED' || status === 'RESERVED') {
      toast.error('Không thể xóa ô đang có xe hoặc đã được đặt trước');
      return;
    }
    if (!window.confirm(`Xóa ô đỗ "${slot.code}"?`)) return;
    try {
      await adminApi.deleteParkingSlot(slot.id);
      toast.success(`Đã xóa ô ${slot.code}`);
      fetchLotDetails(selectedLotId);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể xóa ô đỗ');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAdmin
              ? 'Quản lý Bãi đỗ, Khu vực & Sơ đồ Ô đỗ'
              : 'Tổng quan Bãi đỗ & Sơ đồ Chỗ trống'}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {isAdmin
              ? 'Cấu hình hạ tầng bãi xe, phân khu theo loại phương tiện và giám sát trạng thái từng vị trí đỗ'
              : 'Theo dõi tình trạng chỗ trống theo từng khu vực và cập nhật trạng thái bảo trì ô đỗ'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => selectedLotId && fetchLotDetails(selectedLotId)}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingDetails ? 'animate-spin' : ''}`} />
            Làm mới
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={openCreateLot}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm bãi đỗ
            </button>
          )}
        </div>
      </div>

      {/* Layout 2 cột */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* CỘT TRÁI: DANH SÁCH BÃI ĐỖ */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5 text-[#1D4ED8]" />
              Danh sách bãi đỗ ({lots.length})
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {loadingLots ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Đang tải danh sách bãi đỗ...
              </div>
            ) : lots.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Chưa có bãi đỗ nào.
              </div>
            ) : (
              lots.map((lot) => {
                const isSelected = String(lot.id) === String(selectedLotId);
                const isActive = (lot.status || 'ACTIVE').toUpperCase() === 'ACTIVE';

                return (
                  <div
                    key={lot.id}
                    onClick={() => setSelectedLotId(lot.id)}
                    className={`p-4 cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {lot.name}
                          </h3>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                              isActive
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                          >
                            {isActive ? 'Hoạt động' : 'Tạm ngưng'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-1.5">
                          <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                          <span className="truncate">{lot.address}</span>
                        </p>
                        <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
                          <Clock className="w-3 h-3 shrink-0" />
                          Giờ mở cửa: {lot.opening_hours || '24/7'}
                        </p>
                      </div>

                      {isAdmin && (
                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditLot(lot)}
                            title="Chỉnh sửa bãi đỗ"
                            className="p-1.5 text-slate-500 hover:text-[#1D4ED8] hover:bg-white rounded-lg cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLot(lot)}
                            title="Xóa bãi đỗ"
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-white rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* CỘT PHẢI: KHU VỰC & SƠ ĐỒ Ô ĐỖ */}
        <div className="lg:col-span-8 space-y-6">
          {!selectedLot ? (
            <div className="bg-white border border-slate-200/80 rounded-xl p-12 text-center text-xs text-slate-400">
              Chọn một bãi đỗ bên trái để xem thông tin khu vực và sơ đồ ô đỗ
            </div>
          ) : (
            <>
              {/* Phần 1: Khu vực */}
              <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-[#1D4ED8]" />
                      Khu vực thuộc {selectedLot.name}
                    </h2>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Nhấn vào từng khu vực để lọc sơ đồ ô đỗ bên dưới
                    </p>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openCreateArea}
                      className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer self-start"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Thêm khu vực
                    </button>
                  )}
                </div>

                {areas.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                    Bãi đỗ này chưa có khu vực nào.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {areas.map((area) => {
                      const vType = (area.vehicle_type || 'CAR').toUpperCase();
                      const vCfg = VEHICLE_LABELS[vType] || VEHICLE_LABELS.CAR;
                      const VIcon = vCfg.icon;
                      const areaSlots = slots.filter(
                        (s) => String(s.parking_area_id) === String(area.id)
                      );
                      const availableInArea = areaSlots.filter(
                        (s) => (s.status || 'AVAILABLE').toUpperCase() === 'AVAILABLE'
                      ).length;
                      const isOverCapacity = areaSlots.length > area.capacity;

                      return (
                        <div
                          key={area.id}
                          onClick={() =>
                            setSelectedAreaId(
                              String(selectedAreaId) === String(area.id) ? 'ALL' : area.id
                            )
                          }
                          className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                            String(selectedAreaId) === String(area.id)
                              ? 'border-[#1D4ED8] bg-blue-50/40 ring-1 ring-[#1D4ED8]'
                              : 'border-slate-200 hover:border-slate-300 bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold rounded border ${vCfg.badge}`}
                            >
                              <VIcon className="w-3 h-3" />
                              {vCfg.label}
                            </span>

                            {isAdmin && (
                              <div
                                className="flex items-center gap-0.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={() => openEditArea(area)}
                                  className="p-1 text-slate-400 hover:text-[#1D4ED8] rounded cursor-pointer"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteArea(area)}
                                  className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>

                          <h3 className="text-sm font-bold text-slate-900 mt-2">
                            {area.name}
                          </h3>
                          <p
                            className={`text-[11px] mt-1 font-mono ${
                              isOverCapacity ? 'text-rose-600 font-semibold' : 'text-slate-500'
                            }`}
                          >
                            {isAdmin
                              ? `Đã tạo: ${areaSlots.length} / ${area.capacity} ô`
                              : `Còn trống: ${availableInArea} / ${areaSlots.length} ô`}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Phần 2: Sơ đồ Ô đỗ */}
              <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <LayoutGrid className="w-4 h-4 text-[#1D4ED8]" />
                      Sơ đồ vị trí đỗ ({slotStats.total} ô)
                    </h2>
                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        Trống: <b>{slotStats.available}</b>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-rose-500" />
                        Có xe: <b>{slotStats.occupied}</b>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-amber-500" />
                        Đã đặt: <b>{slotStats.reserved}</b>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-slate-500" />
                        Bảo trì: <b>{slotStats.maintenance}</b>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={selectedAreaId}
                      onChange={(e) => setSelectedAreaId(e.target.value)}
                      className="h-8 px-2.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    >
                      <option value="ALL">Tất cả khu vực</option>
                      {areas.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={openCreateSlotModal}
                        className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Thêm ô đỗ
                      </button>
                    )}
                  </div>
                </div>

                {filteredSlots.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                    Chưa có ô đỗ nào trong khu vực này.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                    {filteredSlots.map((slot) => {
                      const st = (slot.status || 'AVAILABLE').toUpperCase();
                      const style = SLOT_STATUS_STYLE[st] || SLOT_STATUS_STYLE.AVAILABLE;

                      return (
                        <div
                          key={slot.id}
                          className={`group relative p-2.5 rounded-lg border transition-all ${style.card}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                            <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                              {st !== 'OCCUPIED' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSlotMaintenance(slot)}
                                    title={
                                      st === 'MAINTENANCE'
                                        ? 'Mở hoạt động lại'
                                        : 'Khóa bảo trì'
                                    }
                                    className="p-0.5 hover:bg-white/80 rounded cursor-pointer"
                                  >
                                    {st === 'MAINTENANCE' ? (
                                      <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                                    ) : (
                                      <Wrench className="w-3 h-3 text-slate-700" />
                                    )}
                                  </button>

                                  {isAdmin && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSlot(slot)}
                                      title="Xóa ô đỗ"
                                      className="p-0.5 hover:bg-white/80 rounded cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3 text-rose-600" />
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          <p className="font-mono font-bold text-sm mt-1.5 text-center">
                            {slot.code}
                          </p>
                          <p className="text-[10px] text-center opacity-80 truncate mt-0.5">
                            {slot.area_name || style.label}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* CÁC MODAL THÊM / SỬA CHỈ HIỂN THỊ KHI LÀ ADMIN */}
      {isAdmin && lotModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingLot ? 'Cập nhật bãi đỗ xe' : 'Thêm bãi đỗ xe mới'}
              </h3>
              <button
                type="button"
                onClick={() => setLotModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLot} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Tên bãi đỗ *</label>
                <input
                  type="text"
                  value={lotForm.name}
                  onChange={(e) => setLotForm({ ...lotForm, name: e.target.value })}
                  placeholder="VD: Bãi xe Trung tâm Quận 1"
                  className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Địa chỉ *</label>
                <input
                  type="text"
                  value={lotForm.address}
                  onChange={(e) => setLotForm({ ...lotForm, address: e.target.value })}
                  placeholder="VD: 123 Nguyễn Huệ, Quận 1, TP.HCM"
                  className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Giờ mở cửa</label>
                  <input
                    type="text"
                    value={lotForm.openingHours}
                    onChange={(e) => setLotForm({ ...lotForm, openingHours: e.target.value })}
                    placeholder="24/7 hoặc 06:00 - 23:00"
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Trạng thái</label>
                  <select
                    value={lotForm.status}
                    onChange={(e) => setLotForm({ ...lotForm, status: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="ACTIVE">Đang hoạt động</option>
                    <option value="INACTIVE">Tạm ngưng</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setLotModalOpen(false)}
                  className="h-9 px-4 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu bãi đỗ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAdmin && areaModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingArea ? 'Cập nhật khu vực' : 'Thêm khu vực đỗ xe'}
              </h3>
              <button
                type="button"
                onClick={() => setAreaModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveArea} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Tên khu vực *</label>
                <input
                  type="text"
                  value={areaForm.name}
                  onChange={(e) => setAreaForm({ ...areaForm, name: e.target.value })}
                  placeholder="VD: Khu A - Tầng hầm B1"
                  className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Loại xe</label>
                  <select
                    value={areaForm.vehicleType}
                    onChange={(e) => setAreaForm({ ...areaForm, vehicleType: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="CAR">Ô tô</option>
                    <option value="MOTORBIKE">Xe máy</option>
                    <option value="BICYCLE">Xe đạp</option>
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 mb-1">Sức chứa tối đa</label>
                  <input
                    type="number"
                    min="1"
                    value={areaForm.capacity}
                    onChange={(e) => setAreaForm({ ...areaForm, capacity: e.target.value })}
                    className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAreaModalOpen(false)}
                  className="h-9 px-4 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-9 px-4 font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu khu vực'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAdmin && slotModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Khởi tạo vị trí ô đỗ</h3>
              <button
                type="button"
                onClick={() => setSlotModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSlots} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Chọn khu vực *</label>
                <select
                  value={slotForm.parkingAreaId}
                  onChange={(e) => handleAreaChangeInSlotModal(e.target.value)}
                  className="w-full h-9 px-3 border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                >
                  {areas.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div
                className={`p-3 rounded-lg border flex items-start gap-2 ${
                  targetSlotAreaInfo.remaining > 0
                    ? 'bg-blue-50/70 border-blue-200 text-slate-700'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#1D4ED8]" />
                <div>
                  <p className="font-semibold">
                    Đã tạo {targetSlotAreaInfo.created} / {targetSlotAreaInfo.capacity} ô
                  </p>
                  <p className="text-[11px] mt-0.5">
                    {targetSlotAreaInfo.remaining > 0
                      ? `Bạn có thể khởi tạo thêm tối đa ${targetSlotAreaInfo.remaining} ô đỗ cho khu vực này.`
                      : 'Khu vực đã đạt sức chứa tối đa. Hãy xóa bớt ô thừa hoặc chỉnh sửa tăng sức chứa khu vực.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSlotMode('BATCH')}
                  className={`py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                    slotMode === 'BATCH' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Tạo hàng loạt
                </button>
                <button
                  type="button"
                  onClick={() => setSlotMode('SINGLE')}
                  className={`py-1.5 font-semibold rounded-md transition-colors cursor-pointer ${
                    slotMode === 'SINGLE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Tạo 1 ô đơn lẻ
                </button>
              </div>

              {slotMode === 'BATCH' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1">Tiền tố mã (Prefix)</label>
                    <input
                      type="text"
                      value={slotForm.prefix}
                      onChange={(e) => setSlotForm({ ...slotForm, prefix: e.target.value })}
                      placeholder="VD: A- hoặc B1-"
                      className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700 mb-1">
                      Số lượng ô (Tối đa {targetSlotAreaInfo.remaining})
                    </label>
                    <input
                      type="number"
                      min="1"
                      max={Math.max(1, targetSlotAreaInfo.remaining)}
                      value={slotForm.count}
                      onChange={(e) => setSlotForm({ ...slotForm, count: e.target.value })}
                      disabled={targetSlotAreaInfo.remaining <= 0}
                      className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-100"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Mã ô đỗ *</label>
                  <input
                    type="text"
                    value={slotForm.code}
                    onChange={(e) => setSlotForm({ ...slotForm, code: e.target.value })}
                    placeholder="VD: A-01"
                    disabled={targetSlotAreaInfo.remaining <= 0}
                    className="w-full h-9 px-3 font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-100"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSlotModalOpen(false)}
                  className="h-9 px-4 font-semibold text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting || targetSlotAreaInfo.remaining <= 0}
                  className="h-9 px-4 font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Đang khởi tạo...' : 'Tạo ô đỗ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}