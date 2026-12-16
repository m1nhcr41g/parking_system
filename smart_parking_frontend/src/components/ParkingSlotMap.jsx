import { useEffect, useMemo, useState } from 'react';
import { MapPin, X } from 'lucide-react';

const STATUS_LABELS = {
  AVAILABLE: 'Trống',
  RESERVED: 'Đã được giữ',
  OCCUPIED: 'Đang có xe',
  MAINTENANCE: 'Bảo trì',
  DISABLED: 'Ngừng hoạt động',
};

const STATUS_STYLES = {
  AVAILABLE: 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  RESERVED: 'border-amber-300 bg-amber-50 text-amber-800',
  OCCUPIED: 'border-rose-300 bg-rose-50 text-rose-800',
  MAINTENANCE: 'border-slate-300 bg-slate-100 text-slate-600',
  DISABLED: 'border-slate-300 bg-slate-200 text-slate-500',
};

const isAvailable = (slot) => slot.is_available === true || Number(slot.is_available) === 1;

const getSlotStatus = (slot) => {
  if (isAvailable(slot)) return 'AVAILABLE';
  const status = String(slot.status || 'AVAILABLE').toUpperCase();
  return status === 'AVAILABLE' ? 'RESERVED' : status;
};

const buildLayout = (slots) => {
  const columns = Math.min(24, Math.max(4, Number(slots[0]?.layout_columns) || 12));
  const occupied = new Set();
  let nextIndex = 0;

  const positionedSlots = slots.map((slot) => {
    let x = slot.layout_x == null ? -1 : Number(slot.layout_x);
    let y = slot.layout_y == null ? -1 : Number(slot.layout_y);
    let position = `${x}:${y}`;

    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      x < 0 ||
      x >= columns ||
      y < 0 ||
      occupied.has(position)
    ) {
      do {
        x = nextIndex % columns;
        y = Math.floor(nextIndex / columns);
        nextIndex += 1;
        position = `${x}:${y}`;
      } while (occupied.has(position));
    }

    occupied.add(position);
    return { ...slot, x, y };
  });

  const rows = Math.max(
    4,
    Number(slots[0]?.layout_rows) || 0,
    ...positionedSlots.map((slot) => slot.y + 1)
  );

  return { columns, rows, slots: positionedSlots };
};

export default function ParkingSlotMap({ slots, selectedSlotId, onSelect, label }) {
  const layout = useMemo(() => buildLayout(slots), [slots]);
  const [isOpen, setIsOpen] = useState(false);
  const availableCount = slots.filter(isAvailable).length;
  const selectedSlot = slots.find(
    (slot) => String(slot.id || slot.slot_id) === String(selectedSlotId)
  );

  useEffect(() => {
    if (!isOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const handleSelect = (slotId) => {
    onSelect(slotId);
    setIsOpen(false);
  };

  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 mb-1.5">{label}</label>
      <button
        type="button"
        disabled={slots.length === 0}
        onClick={() => setIsOpen(true)}
        className="w-full min-h-11 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition hover:border-blue-400 hover:bg-blue-50/40 disabled:cursor-not-allowed disabled:bg-slate-50"
      >
        {selectedSlot ? (
          <span className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-blue-600" />
              <span className="truncate text-xs font-semibold text-slate-800">
                Ô {selectedSlot.code || selectedSlot.slot_code}
              </span>
            </span>
            <span className="shrink-0 text-[11px] font-medium text-blue-700">
              Đổi vị trí
            </span>
          </span>
        ) : (
          <span className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-xs text-slate-500">
              <MapPin className="h-4 w-4 text-slate-400" />
              {slots.length === 0 ? 'Chưa có ô đỗ khả dụng' : 'Chọn vị trí đỗ'}
            </span>
            {slots.length > 0 && (
              <span className="text-[11px] font-mono text-emerald-700">
                {availableCount} ô trống
              </span>
            )}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6">
          <button
            type="button"
            aria-label="Đóng sơ đồ chọn ô đỗ"
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setIsOpen(false)}
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-label={label}
            className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-base font-bold text-slate-900">{label}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Chọn một ô màu xanh. Các ô màu khác hiện không khả dụng.
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={() => setIsOpen(false)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-slate-100 bg-slate-50 px-5 py-3 text-[11px] text-slate-600 sm:px-6">
              {['AVAILABLE', 'RESERVED', 'OCCUPIED', 'MAINTENANCE'].map((status) => (
                <span key={status} className="inline-flex items-center gap-1.5">
                  <span
                    className={`h-3 w-3 rounded border ${STATUS_STYLES[status].split(' ').slice(0, 2).join(' ')}`}
                  />
                  {STATUS_LABELS[status]}
                </span>
              ))}
              <span className="ml-auto font-mono font-semibold text-emerald-700">
                {availableCount} / {slots.length} trống
              </span>
            </div>

            <div className="overflow-auto p-4 sm:p-6">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
                <div
                  className="mx-auto grid min-w-[520px] gap-2"
                  style={{
                    gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${layout.rows}, minmax(52px, auto))`,
                  }}
                >
                  {layout.slots.map((slot) => {
                    const status = getSlotStatus(slot);
                    const available = status === 'AVAILABLE';
                    const selected = String(slot.id || slot.slot_id) === String(selectedSlotId);
                    const id = slot.id || slot.slot_id;

                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!available}
                        aria-pressed={selected}
                        aria-label={`Ô ${slot.code || slot.slot_code}: ${STATUS_LABELS[status] || status}`}
                        title={`${slot.code || slot.slot_code} · ${STATUS_LABELS[status] || status}`}
                        onClick={() => handleSelect(id)}
                        className={`flex min-h-12 flex-col items-center justify-center rounded-lg border px-1 text-[10px] font-semibold transition disabled:cursor-not-allowed ${
                          STATUS_STYLES[status] || STATUS_STYLES.DISABLED
                        } ${
                          selected
                            ? 'border-blue-700 bg-blue-600 text-white ring-2 ring-blue-300 hover:bg-blue-700'
                            : ''
                        }`}
                        style={{
                          gridColumnStart: slot.x + 1,
                          gridRowStart: slot.y + 1,
                        }}
                      >
                        <span className="max-w-full truncate">{slot.code || slot.slot_code}</span>
                        <span className="font-normal opacity-80">
                          {selected ? 'Đã chọn' : STATUS_LABELS[status] || status}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <footer className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 sm:px-6">
              <p className="text-xs text-slate-500">
                {selectedSlot
                  ? `Đang chọn ô ${selectedSlot.code || selectedSlot.slot_code}`
                  : 'Chưa chọn vị trí'}
              </p>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
              >
                Đóng
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
