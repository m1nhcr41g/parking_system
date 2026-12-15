import { useMemo, useState } from 'react';
import { GripVertical, Minus, Plus, Save, X } from 'lucide-react';
import toast from 'react-hot-toast';

const STATUS_STYLE = {
  AVAILABLE: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  OCCUPIED: 'border-rose-300 bg-rose-50 text-rose-800',
  RESERVED: 'border-amber-300 bg-amber-50 text-amber-800',
  MAINTENANCE: 'border-slate-300 bg-slate-100 text-slate-600',
  DISABLED: 'border-slate-300 bg-slate-200 text-slate-500',
};

const normalizeLayout = (slots, columns, requestedRows) => {
  const occupied = new Set();
  const normalized = [];
  let nextIndex = 0;

  slots.forEach((slot) => {
    let x = Number.isInteger(Number(slot.layout_x ?? slot.x))
      ? Number(slot.layout_x ?? slot.x)
      : -1;
    let y = Number.isInteger(Number(slot.layout_y ?? slot.y))
      ? Number(slot.layout_y ?? slot.y)
      : -1;
    let key = `${x}:${y}`;

    if (x < 0 || x >= columns || y < 0 || occupied.has(key)) {
      do {
        x = nextIndex % columns;
        y = Math.floor(nextIndex / columns);
        nextIndex += 1;
        key = `${x}:${y}`;
      } while (occupied.has(key));
    }

    occupied.add(key);
    normalized.push({ ...slot, x, y });
  });

  const lastUsedRow = normalized.reduce((max, slot) => Math.max(max, slot.y + 1), 0);
  return {
    slots: normalized,
    rows: Math.max(requestedRows, lastUsedRow, 4),
  };
};

const nextNumberForPrefix = (slots, prefix) => {
  const normalizedPrefix = prefix.trim().toUpperCase().replace(/-+$/, '');
  const escapedPrefix = normalizedPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escapedPrefix}-(\\d+)$`, 'i');
  return slots.reduce((max, slot) => {
    const match = String(slot.code || '').match(pattern);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0) + 1;
};

export default function ParkingLayoutEditor({
  areas,
  slots,
  lot,
  lotForm,
  setLotForm,
  onSaveLot,
  savingLot,
  initialAreaId,
  onClose,
  onSaved,
  createBatchSlots,
  saveLayout,
}) {
  const initialArea =
    areas.find((area) => String(area.id) === String(initialAreaId)) || areas[0];
  const [areaId, setAreaId] = useState(String(initialArea?.id || ''));
  const [columns, setColumns] = useState(Number(initialArea?.layout_columns) || 12);
  const [rows, setRows] = useState(Number(initialArea?.layout_rows) || 8);
  const [layoutSlots, setLayoutSlots] = useState(() => {
    const areaSlots = slots.filter(
      (slot) => String(slot.parking_area_id) === String(initialArea?.id)
    );
    return normalizeLayout(
      areaSlots,
      Number(initialArea?.layout_columns) || 12,
      Number(initialArea?.layout_rows) || 8
    ).slots;
  });
  const [prefix, setPrefix] = useState('A');
  const [count, setCount] = useState(4);
  const [draggedSlotId, setDraggedSlotId] = useState('');
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [dirty, setDirty] = useState(false);

  const selectedArea = areas.find((area) => String(area.id) === areaId);
  const remaining = Math.max(
    0,
    Number(selectedArea?.capacity || 0) - layoutSlots.length
  );
  const occupiedCells = useMemo(
    () => new Map(layoutSlots.map((slot) => [`${slot.x}:${slot.y}`, slot])),
    [layoutSlots]
  );
  const minimumRows = Math.max(
    4,
    ...layoutSlots.map((slot) => slot.y + 1)
  );

  const selectArea = (nextAreaId) => {
    if (
      dirty &&
      !window.confirm(
        'Bỏ vị trí chưa lưu và chuyển khu vực? Các ô vừa tạo vẫn sẽ được giữ trong khu vực cũ.'
      )
    ) return;
    const area = areas.find((item) => String(item.id) === String(nextAreaId));
    const nextColumns = Number(area?.layout_columns) || 12;
    const nextRows = Number(area?.layout_rows) || 8;
    const areaSlots = slots.filter(
      (slot) => String(slot.parking_area_id) === String(nextAreaId)
    );
    const normalized = normalizeLayout(areaSlots, nextColumns, nextRows);
    setAreaId(String(nextAreaId));
    setColumns(nextColumns);
    setRows(normalized.rows);
    setLayoutSlots(normalized.slots);
    setDirty(false);
  };

  const dropSlot = (x, y) => {
    if (saving || generating || !draggedSlotId) return;
    const moving = layoutSlots.find((slot) => String(slot.id) === draggedSlotId);
    if (!moving || (moving.x === x && moving.y === y)) {
      setDraggedSlotId('');
      return;
    }
    const target = occupiedCells.get(`${x}:${y}`);
    setLayoutSlots((current) =>
      current.map((slot) => {
        if (String(slot.id) === draggedSlotId) {
          return { ...slot, x, y };
        }
        if (target && String(slot.id) === String(target.id)) {
          return { ...slot, x: moving.x, y: moving.y };
        }
        return slot;
      })
    );
    setDraggedSlotId('');
    setDirty(true);
  };

  const updateDimensions = (nextColumns, nextRows) => {
    if (saving || generating) return;
    const safeColumns = Math.min(24, Math.max(4, Number(nextColumns) || 4));
    const safeRows = Math.min(40, Math.max(4, Number(nextRows) || 4));
    const normalized = normalizeLayout(layoutSlots, safeColumns, safeRows);
    if (normalized.rows > 40) {
      toast.error('Sơ đồ tối đa 40 hàng. Hãy tăng số cột trước khi thu hẹp mặt bằng.');
      return;
    }
    setColumns(safeColumns);
    setRows(normalized.rows);
    setLayoutSlots(normalized.slots);
    setDirty(true);
  };

  const handleGenerate = async () => {
    const numberToCreate = Number(count);
    if (!selectedArea || !prefix.trim() || !Number.isInteger(numberToCreate) ||
      numberToCreate < 1 || numberToCreate > remaining ||
      layoutSlots.length + numberToCreate > columns * 40) {
      toast.error('Kiểm tra tiền tố và số lượng ô còn được tạo trong khu vực');
      return;
    }

    setGenerating(true);
    try {
      const response = await createBatchSlots({
        parkingAreaId: areaId,
        prefix: prefix.trim(),
        count: numberToCreate,
        startNumber: nextNumberForPrefix(layoutSlots, prefix),
      });
      const created = response.data?.data || [];
      const normalized = normalizeLayout(
        [...layoutSlots, ...created],
        columns,
        rows
      );
      if (normalized.rows > 40) {
        toast.error('Không đủ không gian trên sơ đồ để thêm số ô này');
        return;
      }
      setLayoutSlots(normalized.slots);
      setRows(normalized.rows);
      setDirty(true);
      toast.success(`Đã tạo ${created.length} ô; kéo ô vào vị trí thực tế rồi lưu sơ đồ`);
      await onSaved();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể tạo thêm ô đỗ');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveLayout(areaId, {
        columns,
        rows,
        slots: layoutSlots.map(({ id, x, y }) => ({ id, x, y })),
      });
      setDirty(false);
      toast.success('Đã lưu sơ đồ mặt bằng khu vực');
      await onSaved();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể lưu sơ đồ mặt bằng');
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    if (saving || generating) return;
    if (
      dirty &&
      !window.confirm(
        'Bỏ thay đổi vị trí chưa lưu? Các ô vừa tạo vẫn tồn tại nhưng sẽ dùng vị trí mặc định.'
      )
    ) {
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-slate-950/60 p-3 sm:p-6 flex items-center justify-center">
      <section className="w-full max-w-7xl max-h-full bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Chỉnh sửa bãi đỗ</h2>
            <p className="text-xs text-slate-500 mt-1">
              Cập nhật thông tin bãi, tạo ô theo số lượng và sắp xếp sơ đồ đúng mặt bằng thực tế.
            </p>
          </div>
          <button type="button" onClick={handleClose} className="p-2 rounded-lg hover:bg-slate-100">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-4 sm:p-5 space-y-4 overflow-auto">
          {lot && (
            <section className="rounded-xl border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-800">Thông tin bãi</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="text-[11px] font-medium text-slate-600">
                  Tên bãi
                  <input
                    value={lotForm.name}
                    onChange={(event) =>
                      setLotForm((current) => ({ ...current, name: event.target.value }))
                    }
                    className="mt-1 block w-full h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="text-[11px] font-medium text-slate-600">
                  Địa chỉ
                  <input
                    value={lotForm.address}
                    onChange={(event) =>
                      setLotForm((current) => ({ ...current, address: event.target.value }))
                    }
                    className="mt-1 block w-full h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="text-[11px] font-medium text-slate-600">
                  Giờ mở cửa
                  <input
                    value={lotForm.openingHours}
                    onChange={(event) =>
                      setLotForm((current) => ({ ...current, openingHours: event.target.value }))
                    }
                    className="mt-1 block w-full h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="text-[11px] font-medium text-slate-600">
                  Trạng thái
                  <select
                    value={lotForm.status}
                    onChange={(event) =>
                      setLotForm((current) => ({ ...current, status: event.target.value }))
                    }
                    className="mt-1 block w-full h-9 px-2.5 text-xs border border-slate-200 rounded-lg"
                  >
                    <option value="ACTIVE">Đang hoạt động</option>
                    <option value="INACTIVE">Tạm ngưng</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onSaveLot}
                  disabled={savingLot || saving || generating}
                  className="h-8 px-3 text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white rounded-lg disabled:opacity-50"
                >
                  {savingLot ? 'Đang lưu...' : 'Lưu thông tin bãi'}
                </button>
              </div>
            </section>
          )}

          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Khu vực
              <select
                value={areaId}
                onChange={(event) => selectArea(event.target.value)}
                disabled={saving || generating}
                className="block h-9 min-w-48 px-2.5 bg-white border border-slate-200 rounded-lg"
              >
                {areas.map((area) => (
                  <option key={area.id} value={area.id}>{area.name}</option>
                ))}
              </select>
            </label>

            <div className="space-y-1 text-xs font-medium text-slate-600">
              <span className="block">Cột</span>
              <div className="h-9 flex items-center border border-slate-200 rounded-lg bg-white">
                <button type="button" disabled={saving || generating || columns <= 4} onClick={() => updateDimensions(columns - 1, rows)} className="h-full px-2 text-slate-500 disabled:opacity-30">
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-7 text-center font-mono">{columns}</span>
                <button type="button" disabled={saving || generating || columns >= 24} onClick={() => updateDimensions(columns + 1, rows)} className="h-full px-2 text-slate-500 disabled:opacity-30">
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
            <div className="space-y-1 text-xs font-medium text-slate-600">
              <span className="block">Hàng</span>
              <div className="h-9 flex items-center border border-slate-200 rounded-lg bg-white">
                <button type="button" disabled={saving || generating || rows <= minimumRows} onClick={() => updateDimensions(columns, rows - 1)} className="h-full px-2 text-slate-500 disabled:opacity-30">
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-7 text-center font-mono">{rows}</span>
                <button type="button" disabled={saving || generating || rows >= 40} onClick={() => updateDimensions(columns, rows + 1)} className="h-full px-2 text-slate-500 disabled:opacity-30">
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
            <span className="h-9 inline-flex items-center text-xs text-slate-500">
              {layoutSlots.length} / {selectedArea?.capacity || 0} ô
            </span>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
            <div className="flex flex-wrap items-end gap-2.5">
              <div className="mr-auto">
                <p className="text-xs font-semibold text-slate-800">Tạo nhanh theo hàng/cột</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Còn sức chứa {remaining} ô. Các ô mới tự xếp vào ô trống gần nhất.
                </p>
              </div>
              <label className="text-[11px] font-medium text-slate-600">
                Tiền tố mã
                <input
                  value={prefix}
                  onChange={(event) => setPrefix(event.target.value)}
                  disabled={saving || generating}
                  className="block h-8 w-24 px-2 font-mono border border-slate-200 rounded-md"
                  placeholder="A"
                />
              </label>
              <label className="text-[11px] font-medium text-slate-600">
                Số ô
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, remaining)}
                  value={count}
                  onChange={(event) => setCount(event.target.value)}
                  disabled={saving || generating}
                  className="block h-8 w-20 px-2 font-mono border border-slate-200 rounded-md"
                />
              </label>
              <button
                type="button"
                onClick={handleGenerate}
                disabled={generating || remaining <= 0}
                className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-md disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {generating ? 'Đang tạo...' : 'Tạo ô'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <p className="text-slate-500 inline-flex items-center gap-1.5">
              <GripVertical className="w-4 h-4" />
              Kéo thả để di chuyển; thả lên ô khác để đổi chỗ.
            </p>
            <div className="flex flex-wrap gap-3 text-slate-600">
              <span><b className="text-emerald-700">●</b> Trống</span>
              <span><b className="text-rose-700">●</b> Có xe</span>
              <span><b className="text-amber-700">●</b> Đã đặt</span>
              <span><b className="text-slate-500">●</b> Bảo trì</span>
            </div>
          </div>

          <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div
              className="grid gap-2.5"
              style={{
                gridTemplateColumns: `repeat(${columns}, minmax(88px, 1fr))`,
                gridTemplateRows: `repeat(${rows}, minmax(82px, auto))`,
                minWidth: `${columns * 104}px`,
              }}
            >
              {Array.from({ length: columns * rows }, (_, index) => {
                const x = index % columns;
                const y = Math.floor(index / columns);
                const slot = occupiedCells.get(`${x}:${y}`);
                if (!slot) {
                  return (
                    <div
                      key={`empty-${x}-${y}`}
                      onDragOver={(event) => {
                        if (!saving && !generating) event.preventDefault();
                      }}
                      onDrop={(event) => {
                        event.preventDefault();
                        dropSlot(x, y);
                      }}
                      className="min-h-[82px] rounded-lg border border-dashed border-slate-300 bg-white/70"
                      title={`Vị trí trống ${x + 1}, ${y + 1} — có thể dùng làm lối đi`}
                    />
                  );
                }
                const status = String(slot.status || 'AVAILABLE').toUpperCase();
                return (
                  <button
                    key={slot.id}
                    type="button"
                    draggable={!saving && !generating}
                    onDragStart={(event) => {
                      setDraggedSlotId(String(slot.id));
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', String(slot.id));
                    }}
                    onDragEnd={() => setDraggedSlotId('')}
                    onDragOver={(event) => {
                      if (!saving && !generating) event.preventDefault();
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      dropSlot(x, y);
                    }}
                    className={`min-h-[82px] rounded-lg border px-1.5 py-2 flex flex-col items-center justify-center gap-1 cursor-grab active:cursor-grabbing ${
                      STATUS_STYLE[status] || STATUS_STYLE.AVAILABLE
                    } ${String(slot.id) === draggedSlotId ? 'opacity-40' : ''}`}
                    title={`${slot.code} · ${status} · kéo để bố trí`}
                  >
                    <GripVertical className="w-3.5 h-3.5 opacity-50" />
                    <span className="font-mono text-[11px] font-bold truncate max-w-full">
                      {slot.code}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <footer className="px-5 py-4 border-t border-slate-200 flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500">
            Ô vuông trống đại diện cho lối đi hoặc khoảng trống trong mặt bằng.
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={handleClose} className="h-9 px-4 text-xs font-semibold border border-slate-200 rounded-lg">
              Đóng
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || generating || !selectedArea}
              className="h-9 px-4 inline-flex items-center gap-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded-lg disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Đang lưu...' : 'Lưu sơ đồ'}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
