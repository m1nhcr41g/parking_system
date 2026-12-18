import { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CalendarClock,
  Car,
  Clock,
  CreditCard,
  MapPin,
  Plus,
  RefreshCw,
  Ticket,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router';
import toast from 'react-hot-toast';
import { bookingApi } from '../../api/booking.api';
import { incidentApi } from '../../api/incident.api';
import { walletApi } from '../../api/wallet.api';
import ParkingSlotMap from '../../components/ParkingSlotMap';

const BOOKING_STATUS_CONFIG = {
  PENDING: {
    label: 'Chờ thanh toán',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  CONFIRMED: {
    label: 'Đã xác nhận',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  CHECKED_IN: {
    label: 'Đang sử dụng',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  ACTIVE: {
    label: 'Đang sử dụng',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  COMPLETED: {
    label: 'Hoàn thành',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  EXPIRED: {
    label: 'Hết hạn',
    badge: 'bg-slate-100 text-slate-500 border-slate-200',
  },
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(
    Number(amount || 0)
  );

const PLAN_DURATION_LABELS = {
  WEEKLY: '1 tuần',
  MONTHLY: '1 tháng',
  HALF_YEAR: '6 tháng',
  YEARLY: '1 năm',
};

// Xóa chữ 'Z' để trình duyệt đọc đúng giờ Việt Nam từ SQL Server mà không tự cộng thêm 7 tiếng
const parseLocalDateTime = (value) => {
  if (!value) return null;
  const clean = String(value).replace('Z', '');
  const d = new Date(clean);
  return Number.isNaN(d.getTime()) ? null : d;
};

const formatDateTime = (value) => {
  const d = parseLocalDateTime(value);
  if (!d) return '—';
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatDate = (value) => {
  const d = parseLocalDateTime(value);
  if (!d) return '—';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

// Format chuỗi YYYY-MM-DD HH:mm:ss giữ nguyên giờ Việt Nam khi gửi lên Backend
const toLocalSqlString = (date) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
};

const getVehicleType = (vehicle) =>
  (
    vehicle?.vehicle_type ||
    vehicle?.vehicleType ||
    vehicle?.type ||
    ''
  ).toUpperCase();

const getTodayDateInput = () => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

// Tính khung thời gian chuẩn theo Ngày: Bắt đầu 07:00 ngày nhận -> Kết thúc 23:59 ngày trả
const buildDailyRange = (startDateStr, durationDays) => {
  if (!startDateStr) return null;
  const [y, m, d] = startDateStr.split('-').map(Number);
  if (!y || !m || !d) return null;

  const days = Math.max(1, Number(durationDays || 1));
  const start = new Date(y, m - 1, d, 6, 0, 0);
  const end = new Date(y, m - 1, d + (days - 1), 23, 0, 0);

  return { start, end, days };
};

const buildSubscriptionRange = (duration) => {
  const start = new Date();
  const end = new Date(start);
  const addMonthsClamped = (date, months) => {
    const dayOfMonth = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + months);
    const lastDayOfMonth = new Date(
      date.getFullYear(),
      date.getMonth() + 1,
      0
    ).getDate();
    date.setDate(Math.min(dayOfMonth, lastDayOfMonth));
  };

  switch (duration) {
    case 'WEEKLY':
      end.setDate(end.getDate() + 7);
      break;
    case 'MONTHLY':
      addMonthsClamped(end, 1);
      break;
    case 'HALF_YEAR':
      addMonthsClamped(end, 6);
      break;
    case 'YEARLY':
      addMonthsClamped(end, 12);
      break;
    default:
      return null;
  }

  return { start, end };
};

export default function BookingSubscriptionPage() {
  const [activeTab, setActiveTab] = useState('BOOKING');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [walletBalance, setWalletBalance] = useState(0);
  const [vehicles, setVehicles] = useState([]);
  const [lots, setLots] = useState([]);
  const [areas, setAreas] = useState([]);
  const [slots, setSlots] = useState([]);
  const [subscriptionAreas, setSubscriptionAreas] = useState([]);
  const [subscriptionSlots, setSubscriptionSlots] = useState([]);
  const [myBookings, setMyBookings] = useState([]);
  const [plans, setPlans] = useState([]);
  const [mySubscriptions, setMySubscriptions] = useState([]);
  const [pricingState, setPricingState] = useState({
    key: '',
    rule: null,
    error: '',
  });

  const [bookingForm, setBookingForm] = useState({
    vehicle_id: '',
    lot_id: '',
    area_id: '',
    slot_id: '',
    start_date: getTodayDateInput(),
    duration_days: '1',
    payment_method: 'WALLET',
  });

  const [subForm, setSubForm] = useState({
    vehicle_id: '',
    plan_id: '',
    lot_id: '',
    area_id: '',
    slot_id: '',
    auto_renew: false,
  });

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [walletRes, vehicleRes, lotRes, bookingRes, planRes, mySubRes] =
        await Promise.allSettled([
          walletApi.getWalletInfo(),
          incidentApi.getMyVehicles(),
          bookingApi.getAvailableLots(),
          bookingApi.getMyBookings(),
          bookingApi.getSubscriptionPlans(),
          bookingApi.getMySubscriptions(),
        ]);

      if (walletRes.status === 'fulfilled') {
        const raw = walletRes.value.data?.data || walletRes.value.data || {};
        setWalletBalance(
          Number(raw.wallet_balance ?? raw.balance ?? raw.available_balance ?? 0)
        );
      }

      if (vehicleRes.status === 'fulfilled') {
        const rawVehicles = vehicleRes.value.data?.data || vehicleRes.value.data || [];
        const approvedList = Array.isArray(rawVehicles) ? rawVehicles : [];
        setVehicles(approvedList);
        if (approvedList.length > 0) {
          const defaultVehicleId = String(approvedList[0].id || approvedList[0].vehicle_id);
          setBookingForm((prev) => ({
            ...prev,
            vehicle_id: prev.vehicle_id || defaultVehicleId,
          }));
          setSubForm((prev) => ({
            ...prev,
            vehicle_id: prev.vehicle_id || defaultVehicleId,
          }));
        }
      }

      if (lotRes.status === 'fulfilled') {
        const rawLots = lotRes.value.data?.data || lotRes.value.data || [];
        const lotList = Array.isArray(rawLots)
          ? rawLots.filter(
              (lot) => !lot.status || lot.status.toUpperCase() === 'ACTIVE'
            )
          : [];
        setLots(lotList);
        if (lotList.length > 0) {
          const defaultLotId = String(lotList[0].id || lotList[0].lot_id);
          setBookingForm((prev) => ({ ...prev, lot_id: prev.lot_id || defaultLotId }));
          setSubForm((prev) => ({ ...prev, lot_id: prev.lot_id || defaultLotId }));
        }
      } else {
        toast.error('Không thể tải danh sách bãi đỗ');
      }

      if (bookingRes.status === 'fulfilled') {
        const rawBookings = bookingRes.value.data?.data || bookingRes.value.data || [];
        setMyBookings(Array.isArray(rawBookings) ? rawBookings : []);
      }

      if (planRes.status === 'fulfilled') {
        const rawPlans = planRes.value.data?.data || planRes.value.data || [];
        const planList = Array.isArray(rawPlans)
          ? rawPlans.filter(
              (plan) => !plan.status || plan.status.toUpperCase() === 'ACTIVE'
            )
          : [];
        setPlans(planList);
        if (planList.length > 0) {
          const defaultPlanId = String(planList[0].id || planList[0].plan_id);
          setSubForm((prev) => ({ ...prev, plan_id: prev.plan_id || defaultPlanId }));
        }
      }

      if (mySubRes.status === 'fulfilled') {
        const rawMySubs = mySubRes.value.data?.data || mySubRes.value.data || [];
        setMySubscriptions(Array.isArray(rawMySubs) ? rawMySubs : []);
      }
    } catch {
      toast.error('Không thể tải dữ liệu đặt chỗ và vé tháng');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  const selectedBookingVehicle = useMemo(() => {
    return vehicles.find(
      (v) => String(v.id || v.vehicle_id) === String(bookingForm.vehicle_id)
    );
  }, [vehicles, bookingForm.vehicle_id]);

  const bookingVehicleType = getVehicleType(selectedBookingVehicle);
  const pricingKey =
    bookingForm.lot_id && bookingVehicleType
      ? `${bookingForm.lot_id}:${bookingVehicleType}`
      : '';
  const selectedPricingRule =
    pricingState.key === pricingKey ? pricingState.rule : null;
  const pricingLoading = Boolean(pricingKey) && pricingState.key !== pricingKey;
  const pricingError =
    pricingState.key === pricingKey ? pricingState.error : '';

  const selectedSubVehicle = useMemo(() => {
    return vehicles.find(
      (v) => String(v.id || v.vehicle_id) === String(subForm.vehicle_id)
    );
  }, [vehicles, subForm.vehicle_id]);
  const subscriptionVehicleType = getVehicleType(selectedSubVehicle);

  useEffect(() => {
    if (!pricingKey) return undefined;

    let cancelled = false;
    bookingApi
      .getPricingRule(bookingForm.lot_id, bookingVehicleType)
      .then((res) => {
        if (cancelled) return;
        const rule = res.data?.data || null;
        setPricingState({
          key: pricingKey,
          rule,
          error: rule ? '' : 'Bãi chưa cấu hình biểu phí cho loại xe này',
        });
      })
      .catch((error) => {
        if (cancelled) return;
        setPricingState({
          key: pricingKey,
          rule: null,
          error:
            error.response?.data?.message ||
            'Không thể tải biểu phí của bãi',
        });
      });

    return () => {
      cancelled = true;
    };
  }, [bookingForm.lot_id, bookingVehicleType, pricingKey]);

  useEffect(() => {
    let cancelled = false;

    const loadAreas = async () => {
      setAreas([]);
      setSlots([]);
      setBookingForm((prev) => ({ ...prev, area_id: '', slot_id: '' }));
      if (!bookingForm.lot_id) return;

      try {
        const res = await bookingApi.getAreasByLot(bookingForm.lot_id);
        const rawAreas = res.data?.data || res.data || [];
        const vehicleType = bookingVehicleType;
        const areaList = (Array.isArray(rawAreas) ? rawAreas : []).filter((area) => {
          const areaType = (area.vehicle_type || area.vehicleType || '').toUpperCase();
          return !vehicleType || !areaType || areaType === vehicleType;
        });

        if (cancelled) return;
        setAreas(areaList);
        setBookingForm((prev) => ({
          ...prev,
          area_id: areaList[0] ? String(areaList[0].id || areaList[0].area_id) : '',
        }));
      } catch {
        if (!cancelled) {
          setAreas([]);
          toast.error('Không thể tải khu vực của bãi đỗ');
        }
      }
    };

    loadAreas();
    return () => {
      cancelled = true;
    };
  }, [bookingForm.lot_id, bookingVehicleType, selectedBookingVehicle]);

  useEffect(() => {
    let cancelled = false;

    const loadAvailableSlots = async () => {
      setSlots([]);
      setBookingForm((prev) => ({ ...prev, slot_id: '' }));
      if (!bookingForm.area_id || !bookingForm.start_date || !bookingForm.duration_days) {
        return;
      }

      const range = buildDailyRange(bookingForm.start_date, bookingForm.duration_days);
      if (!range) return;

      try {
        const res = await bookingApi.getAvailableSlots({
          areaId: bookingForm.area_id,
          startTime: toLocalSqlString(range.start),
          endTime: toLocalSqlString(range.end),
        });
        const rawSlots = res.data?.data || res.data || [];
        const availableList = Array.isArray(rawSlots) ? rawSlots : [];
        if (cancelled) return;
        setSlots(availableList);
        const firstAvailable = availableList.find(
          (slot) => slot.is_available === true || Number(slot.is_available) === 1
        );
        setBookingForm((prev) => ({
          ...prev,
          slot_id: firstAvailable
            ? String(firstAvailable.id || firstAvailable.slot_id)
            : '',
        }));
      } catch {
        if (!cancelled) {
          setSlots([]);
          toast.error('Không thể tải danh sách ô đỗ còn trống');
        }
      }
    };

    loadAvailableSlots();
    return () => {
      cancelled = true;
    };
  }, [
    bookingForm.area_id,
    bookingForm.start_date,
    bookingForm.duration_days,
    selectedBookingVehicle,
  ]);

  // Tính phí giữ chỗ theo Ngày (số ngày * đơn giá ngày)
  const estimatedBookingFee = useMemo(() => {
    if (!selectedPricingRule || selectedPricingRule.daily_booking_fee == null) {
      return null;
    }

    const dailyRate = Number(selectedPricingRule.daily_booking_fee);
    if (!Number.isFinite(dailyRate) || dailyRate < 0) {
      return null;
    }

    const days = Math.max(1, Number(bookingForm.duration_days || 1));
    return days * dailyRate;
  }, [selectedPricingRule, bookingForm.duration_days]);

  const bookingDatePreview = useMemo(() => {
    return buildDailyRange(bookingForm.start_date, bookingForm.duration_days);
  }, [bookingForm.start_date, bookingForm.duration_days]);

  const filteredPlans = useMemo(() => {
    if (!selectedSubVehicle) return [];
    const vType = getVehicleType(selectedSubVehicle);
    return plans.filter((plan) => {
      const planType = (plan.vehicle_type || plan.vehicleType || '').toUpperCase();
      return planType === vType;
    });
  }, [plans, selectedSubVehicle]);

  const selectedPlan = useMemo(() => {
    return (
      filteredPlans.find(
        (p) => String(p.id || p.plan_id) === String(subForm.plan_id)
      ) || filteredPlans[0]
    );
  }, [filteredPlans, subForm.plan_id]);

  useEffect(() => {
    let cancelled = false;

    const loadSubscriptionAreas = async () => {
      setSubscriptionAreas([]);
      setSubscriptionSlots([]);
      if (!subForm.lot_id) {
        setSubForm((prev) => ({ ...prev, area_id: '', slot_id: '' }));
        return;
      }

      try {
        const res = await bookingApi.getAreasByLot(subForm.lot_id);
        const rawAreas = res.data?.data || res.data || [];
        const areaList = (Array.isArray(rawAreas) ? rawAreas : []).filter((area) => {
          const areaType = (area.vehicle_type || area.vehicleType || '').toUpperCase();
          return (
            !subscriptionVehicleType ||
            !areaType ||
            areaType === subscriptionVehicleType
          );
        });

        if (cancelled) return;
        setSubscriptionAreas(areaList);
        setSubForm((prev) => ({
          ...prev,
          area_id: areaList[0] ? String(areaList[0].id || areaList[0].area_id) : '',
          slot_id: '',
        }));
      } catch {
        if (!cancelled) {
          setSubscriptionAreas([]);
          setSubForm((prev) => ({ ...prev, area_id: '', slot_id: '' }));
          toast.error('Không thể tải khu vực cho gói thuê bao');
        }
      }
    };

    loadSubscriptionAreas();
    return () => {
      cancelled = true;
    };
  }, [subForm.lot_id, subscriptionVehicleType]);

  useEffect(() => {
    let cancelled = false;

    const loadSubscriptionSlots = async () => {
      setSubscriptionSlots([]);
      setSubForm((prev) => ({ ...prev, slot_id: '' }));
      if (!subForm.area_id || !selectedPlan?.duration) return;

      const range = buildSubscriptionRange(selectedPlan.duration.toUpperCase());
      if (!range) return;

      try {
        const res = await bookingApi.getAvailableSlots({
          areaId: subForm.area_id,
          startTime: toLocalSqlString(range.start),
          endTime: toLocalSqlString(range.end),
        });
        const rawSlots = res.data?.data || res.data || [];
        const slotList = Array.isArray(rawSlots) ? rawSlots : [];

        if (cancelled) return;
        setSubscriptionSlots(slotList);
        const firstAvailable = slotList.find(
          (slot) => slot.is_available === true || Number(slot.is_available) === 1
        );
        setSubForm((prev) => ({
          ...prev,
          slot_id: firstAvailable
            ? String(firstAvailable.id || firstAvailable.slot_id)
            : '',
        }));
      } catch {
        if (!cancelled) {
          setSubscriptionSlots([]);
          toast.error('Không thể tải ô đỗ còn trống trong thời hạn gói');
        }
      }
    };

    loadSubscriptionSlots();
    return () => {
      cancelled = true;
    };
  }, [subForm.area_id, selectedPlan?.duration]);

  const handleCreateBooking = async (e) => {
    e.preventDefault();
    if (!bookingForm.vehicle_id) {
      toast.error('Vui lòng chọn phương tiện trước khi đặt chỗ');
      return;
    }
    if (!bookingForm.lot_id || !bookingForm.area_id || !bookingForm.slot_id) {
      toast.error('Vui lòng chọn bãi đỗ, khu vực và vị trí còn trống');
      return;
    }
    if (estimatedBookingFee === null) {
      toast.error('Bãi chưa cấu hình đơn giá đặt chỗ theo ngày');
      return;
    }
    if (bookingForm.payment_method === 'WALLET' && estimatedBookingFee > walletBalance) {
      toast.error('Số dư ví SmartPay không đủ để thanh toán');
      return;
    }
    if (bookingForm.payment_method === 'PAYOS' && estimatedBookingFee <= 0) {
      toast.error('Số tiền đặt chỗ phải lớn hơn 0 để thanh toán qua payOS');
      return;
    }

    const range = buildDailyRange(bookingForm.start_date, bookingForm.duration_days);
    if (!range) {
      toast.error('Ngày nhận chỗ không hợp lệ');
      return;
    }

    setSubmitting(true);
    try {
      const response = await bookingApi.createBooking({
        vehicleId: bookingForm.vehicle_id,
        slotId: bookingForm.slot_id,
        startTime: toLocalSqlString(range.start),
        endTime: toLocalSqlString(range.end),
        paymentMethod: bookingForm.payment_method,
      });
      const booking = response.data?.data;
      if (bookingForm.payment_method === 'PAYOS') {
        const checkoutUrl = booking?.payment_link?.checkoutUrl;
        if (!checkoutUrl) {
          throw new Error('Không nhận được liên kết thanh toán payOS');
        }
        window.location.assign(checkoutUrl);
        return;
      }
      if (booking?.payment_status !== 'PAID') {
        throw new Error('Thanh toán chưa được xác nhận, vui lòng kiểm tra lại');
      }
      toast.success('Thanh toán và đặt giữ chỗ theo ngày thành công');
      await fetchAllData();
    } catch (error) {
      toast.error(
        error.response?.data?.message || error.message || 'Đặt chỗ thất bại'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Xác nhận hủy lịch đặt chỗ này?')) return;
    try {
      await bookingApi.cancelBooking(bookingId);
      toast.success('Đã hủy đặt chỗ');
      fetchAllData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Không thể hủy đặt chỗ');
    }
  };

  const handlePurchaseSubscription = async (e) => {
    e.preventDefault();
    if (!subForm.vehicle_id) {
      toast.error('Vui lòng chọn phương tiện đăng ký vé tháng');
      return;
    }
    const planId = selectedPlan?.id || selectedPlan?.plan_id;
    if (!planId) {
      toast.error('Vui lòng chọn gói vé tháng');
      return;
    }
    if (!subForm.lot_id || !subForm.area_id || !subForm.slot_id) {
      toast.error('Vui lòng chọn bãi đỗ, khu vực và ô đỗ cố định');
      return;
    }

    setSubmitting(true);
    try {
      await bookingApi.purchaseSubscription({
        vehicleId: subForm.vehicle_id,
        planId,
        slotId: subForm.slot_id,
        autoRenew: subForm.auto_renew,
      });
      toast.success('Đăng ký gói vé tháng thành công');
      fetchAllData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Đăng ký vé tháng thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRenewSubscription = async (subId) => {
    if (!window.confirm('Xác nhận gia hạn gói vé tháng này từ ví SmartPay?')) return;
    try {
      await bookingApi.renewSubscription(subId);
      toast.success('Gia hạn vé tháng thành công');
      fetchAllData();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Gia hạn thất bại');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Đặt chỗ theo Ngày & Gói vé tháng
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Giữ cố định vị trí ô đỗ theo ngày hoặc đăng ký gói vé tháng thanh toán qua ví SmartPay
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="h-9 px-3.5 bg-white border border-slate-200/80 rounded-lg inline-flex items-center gap-2">
            <Wallet className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span className="text-xs text-slate-500">Số dư ví:</span>
            <span className="text-xs font-bold font-mono text-slate-900">
              {formatCurrency(walletBalance)}
            </span>
          </div>

          <button
            type="button"
            onClick={fetchAllData}
            disabled={loading}
            className="h-9 px-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('BOOKING')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'BOOKING'
              ? 'bg-white text-slate-900 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CalendarClock className="w-4 h-4 text-[#1D4ED8]" />
          Đặt chỗ giữ ô theo Ngày
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('SUBSCRIPTION')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg inline-flex items-center gap-2 transition-colors cursor-pointer ${
            activeTab === 'SUBSCRIPTION'
              ? 'bg-white text-slate-900 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Ticket className="w-4 h-4 text-[#1D4ED8]" />
          Gói vé tháng cố định
        </button>
      </div>

      {vehicles.length === 0 && !loading && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-amber-800">
            Bạn chưa có phương tiện nào được liên kết trong tài khoản. Vui lòng thêm xe trước khi đặt chỗ hoặc mua vé tháng.
          </p>
          <Link
            to="/customer/vehicles"
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shrink-0 text-center"
          >
            Thêm phương tiện
          </Link>
        </div>
      )}

      {activeTab === 'BOOKING' ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200/80 rounded-xl p-6">
            <h2 className="text-sm font-bold text-slate-900 pb-4 border-b border-slate-100">
              Đặt giữ chỗ theo ngày
            </h2>

            <form onSubmit={handleCreateBooking} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Chọn phương tiện
                </label>
                <select
                  required
                  value={bookingForm.vehicle_id}
                  onChange={(e) =>
                    setBookingForm((prev) => ({ ...prev, vehicle_id: e.target.value }))
                  }
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">-- Chọn biển số xe --</option>
                  {vehicles.map((v) => {
                    const id = v.id || v.vehicle_id;
                    return (
                      <option key={id} value={id}>
                        {v.plate_number || v.license_plate} ({v.brand || v.vehicle_type})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Bãi đỗ xe
                </label>
                <select
                  required
                  value={bookingForm.lot_id}
                  onChange={(e) => {
                    const lotId = e.target.value;
                    setBookingForm((prev) => ({
                      ...prev,
                      lot_id: lotId,
                      area_id: '',
                      slot_id: '',
                    }));
                  }}
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">-- Chọn bãi đỗ xe --</option>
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
                  Khu vực
                </label>
                <select
                  required
                  value={bookingForm.area_id}
                  disabled={!bookingForm.lot_id || areas.length === 0}
                  onChange={(e) =>
                    setBookingForm((prev) => ({
                      ...prev,
                      area_id: e.target.value,
                      slot_id: '',
                    }))
                  }
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50"
                >
                  <option value="">
                    {!bookingForm.lot_id
                      ? '-- Chọn bãi đỗ trước --'
                      : areas.length === 0
                        ? '-- Không có khu vực phù hợp --'
                        : '-- Chọn khu vực --'}
                  </option>
                  {areas.map((area) => {
                    const id = area.id || area.area_id;
                    return (
                      <option key={id} value={id}>
                        {area.name || area.area_name}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <ParkingSlotMap
                  slots={slots}
                  selectedSlotId={bookingForm.slot_id}
                  label="Chọn ô trống cho đặt chỗ theo ngày"
                  onSelect={(slotId) =>
                    setBookingForm((prev) => ({ ...prev, slot_id: String(slotId) }))
                  }
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Ngày nhận chỗ
                  </label>
                  <input
                    type="date"
                    required
                    min={getTodayDateInput()}
                    value={bookingForm.start_date}
                    onChange={(e) =>
                      setBookingForm((prev) => ({ ...prev, start_date: e.target.value }))
                    }
                    className="w-full h-9 px-2.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Số ngày giữ chỗ
                  </label>
                  <select
                    value={bookingForm.duration_days}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        duration_days: e.target.value,
                      }))
                    }
                    className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    {[1, 2, 3, 5, 7, 14].map((d) => (
                      <option key={d} value={d}>
                        {d} ngày
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl space-y-2 text-xs">
                {bookingDatePreview && (
                  <div className="flex items-center justify-between text-[11px] pb-1.5 border-b border-slate-200/70">
                    <span className="text-slate-500">Hiệu lực giữ ô</span>
                    <span className="font-mono font-medium text-slate-700">
                      {formatDate(bookingDatePreview.start)} → {formatDate(bookingDatePreview.end)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Phí giữ chỗ theo ngày</span>
                  <span className="font-mono font-bold text-slate-900">
                    {estimatedBookingFee === null
                      ? pricingError ||
                        (pricingLoading
                          ? 'Đang tải biểu phí...'
                          : 'Chưa cấu hình đơn giá đặt theo ngày')
                      : formatCurrency(estimatedBookingFee)}
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Phương thức thanh toán
                  </label>
                  <select
                    value={bookingForm.payment_method}
                    onChange={(e) =>
                      setBookingForm((prev) => ({
                        ...prev,
                        payment_method: e.target.value,
                      }))
                    }
                    className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="WALLET">Ví SmartPay</option>
                    <option value="PAYOS">payOS</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Số dư ví SmartPay: {formatCurrency(walletBalance)}
                  </p>
                  {bookingForm.payment_method === 'WALLET' &&
                    estimatedBookingFee !== null &&
                    estimatedBookingFee > walletBalance && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        Số dư ví không đủ. Hãy nạp tiền hoặc chọn payOS.
                      </p>
                    )}
                  {bookingForm.payment_method === 'PAYOS' &&
                    estimatedBookingFee !== null &&
                    estimatedBookingFee <= 0 && (
                      <p className="mt-1 text-[11px] font-medium text-rose-600">
                        payOS yêu cầu số tiền thanh toán lớn hơn 0.
                      </p>
                    )}
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Chính sách</span>
                  <span className="font-medium text-slate-600">
                    Giữ cố định ô đỗ trong suốt ngày đặt
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={
                  submitting ||
                  vehicles.length === 0 ||
                  !slots.some(
                    (slot) =>
                      slot.is_available === true || Number(slot.is_available) === 1
                  ) ||
                  loading ||
                  pricingLoading ||
                  estimatedBookingFee === null ||
                  (bookingForm.payment_method === 'WALLET' &&
                    estimatedBookingFee > walletBalance) ||
                  (bookingForm.payment_method === 'PAYOS' &&
                    estimatedBookingFee <= 0)
                }
                className="w-full h-10 bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {submitting
                  ? 'Đang xử lý đặt chỗ...'
                  : bookingForm.payment_method === 'PAYOS'
                    ? 'Thanh toán payOS và đặt chỗ'
                    : 'Thanh toán và đặt giữ chỗ'}
              </button>
            </form>
          </div>

          <div className="xl:col-span-2 bg-white border border-slate-200/80 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Danh sách lịch đặt chỗ theo ngày của tôi</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Vị trí ô đỗ được khóa riêng cho xe của bạn trong suốt thời gian đăng ký
                </p>
              </div>
              <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md">
                {myBookings.length} lượt đặt
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-6">Mã / Biển số</th>
                    <th className="py-3 px-4">Bãi đỗ & Vị trí</th>
                    <th className="py-3 px-4">Thời hạn giữ chỗ</th>
                    <th className="py-3 px-4 text-right">Phí giữ chỗ</th>
                    <th className="py-3 px-4 text-center">Trạng thái</th>
                    <th className="py-3 px-6 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        Đang tải lịch đặt chỗ...
                      </td>
                    </tr>
                  ) : myBookings.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400">
                        Bạn chưa có lịch đặt chỗ nào
                      </td>
                    </tr>
                  ) : (
                    myBookings.map((item) => {
                      const id = item.id || item.booking_id;
                      const st = (item.status || 'PENDING').toUpperCase();
                      const cfg = BOOKING_STATUS_CONFIG[st] || BOOKING_STATUS_CONFIG.PENDING;
                      const canCancel = st === 'PENDING' || st === 'CONFIRMED';

                      return (
                        <tr key={id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3.5 px-6">
                            <p className="font-mono font-bold text-slate-900">
                              {item.plate_number || item.license_plate || `#BK-${id}`}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400">Mã #{id}</p>
                          </td>

                          <td className="py-3.5 px-4">
                            <p className="font-medium text-slate-800">
                              {item.lot_name || '—'}
                            </p>
                            <p className="text-[11px] font-mono text-[#1D4ED8] mt-0.5">
                              {item.area_name ? `${item.area_name} · ` : ''}
                              Ô {item.slot_code || item.slot_id || '—'}
                            </p>
                          </td>

                          <td className="py-3.5 px-4 font-mono text-slate-600">
                            <p>{formatDateTime(item.start_time)}</p>
                            {item.end_time && (
                              <p className="text-[11px] text-slate-400">
                                → {formatDateTime(item.end_time)}
                              </p>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900">
                            {item.estimated_fee == null
                              ? '—'
                              : formatCurrency(item.estimated_fee)}
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`inline-flex px-2.5 py-0.5 text-[11px] font-semibold rounded-md border ${cfg.badge}`}
                            >
                              {cfg.label}
                            </span>
                          </td>

                          <td className="py-3.5 px-6 text-right">
                            {canCancel ? (
                              <button
                                type="button"
                                onClick={() => handleCancelBooking(id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-lg transition-colors cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                Hủy chỗ
                              </button>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200/80 rounded-xl p-6">
            <h2 className="text-sm font-bold text-slate-900 pb-4 border-b border-slate-100">
              Đăng ký gói vé tháng
            </h2>

            <form onSubmit={handlePurchaseSubscription} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Phương tiện áp dụng
                </label>
                <select
                  required
                  value={subForm.vehicle_id}
                  onChange={(e) =>
                    setSubForm((prev) => ({ ...prev, vehicle_id: e.target.value }))
                  }
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">-- Chọn biển số xe --</option>
                  {vehicles.map((v) => {
                    const id = v.id || v.vehicle_id;
                    return (
                      <option key={id} value={id}>
                        {v.plate_number || v.license_plate} ({v.brand || v.vehicle_type})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Chọn gói thuê bao
                </label>
                {filteredPlans.length === 0 ? (
                  <div className="p-3 border border-dashed border-slate-200 rounded-lg text-xs text-slate-400 text-center">
                    {selectedSubVehicle
                      ? 'Chưa có gói vé tháng đang mở bán cho loại phương tiện này'
                      : 'Vui lòng chọn phương tiện để xem các gói phù hợp'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredPlans.map((plan) => {
                      const id = String(plan.id || plan.plan_id);
                      const isSelected = String(selectedPlan?.id || selectedPlan?.plan_id) === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSubForm((prev) => ({ ...prev, plan_id: id }))}
                          className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'bg-blue-50/60 border-[#1D4ED8]'
                              : 'bg-white border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-slate-900">
                              {plan.name || plan.plan_name || 'Gói vé tháng tiêu chuẩn'}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Thời hạn {PLAN_DURATION_LABELS[plan.duration] || '1 tháng'}
                            </p>
                          </div>
                          <span className="text-xs font-bold font-mono text-[#1D4ED8]">
                            {formatCurrency(plan.base_price ?? plan.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Bãi đỗ áp dụng
                </label>
                <select
                  required
                  value={subForm.lot_id}
                  onChange={(e) =>
                    setSubForm((prev) => ({
                      ...prev,
                      lot_id: e.target.value,
                      area_id: '',
                      slot_id: '',
                    }))
                  }
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">-- Chọn bãi đỗ --</option>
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
                  Khu vực
                </label>
                <select
                  required
                  value={subForm.area_id}
                  disabled={!subForm.lot_id || subscriptionAreas.length === 0}
                  onChange={(e) =>
                    setSubForm((prev) => ({
                      ...prev,
                      area_id: e.target.value,
                      slot_id: '',
                    }))
                  }
                  className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1D4ED8] disabled:bg-slate-50"
                >
                  <option value="">
                    {!subForm.lot_id
                      ? '-- Chọn bãi đỗ trước --'
                      : subscriptionAreas.length === 0
                        ? '-- Không có khu vực phù hợp --'
                        : '-- Chọn khu vực --'}
                  </option>
                  {subscriptionAreas.map((area) => {
                    const id = area.id || area.area_id;
                    return (
                      <option key={id} value={id}>
                        {area.name || area.area_name}
                      </option>
                    );
                  })}
                </select>
              </div>

              <ParkingSlotMap
                slots={subscriptionSlots}
                selectedSlotId={subForm.slot_id}
                label="Chọn ô đỗ cố định trong thời hạn gói"
                onSelect={(slotId) =>
                  setSubForm((prev) => ({ ...prev, slot_id: String(slotId) }))
                }
              />

              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={subForm.auto_renew}
                  onChange={(e) =>
                    setSubForm((prev) => ({ ...prev, auto_renew: e.target.checked }))
                  }
                  className="w-4 h-4 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span className="text-xs text-slate-700">
                  Tự động gia hạn bằng ví SmartPay khi sắp hết hạn
                </span>
              </label>

              <button
                type="submit"
                disabled={
                  submitting ||
                  vehicles.length === 0 ||
                  filteredPlans.length === 0 ||
                  !subscriptionSlots.some(
                    (slot) =>
                      slot.is_available === true || Number(slot.is_available) === 1
                  )
                }
                className="w-full h-10 bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <CreditCard className="w-4 h-4" />
                {submitting ? 'Đang thanh toán...' : 'Thanh toán & Kích hoạt vé tháng'}
              </button>
            </form>
          </div>

          <div className="xl:col-span-2 space-y-4">
            <div className="bg-white border border-slate-200/80 rounded-xl p-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Thẻ vé tháng đang sở hữu</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Xe có vé tháng còn hạn được giữ vị trí cố định và miễn phí qua cổng tự động
                  </p>
                </div>
                <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md">
                  {mySubscriptions.length} gói
                </span>
              </div>

              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Đang tải danh sách gói vé tháng...
                </div>
              ) : mySubscriptions.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Bạn chưa đăng ký gói vé tháng nào
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  {mySubscriptions.map((sub) => {
                    const id = sub.id || sub.subscription_id;
                    const st = (sub.status || 'ACTIVE').toUpperCase();
                    const isActive = st === 'ACTIVE';

                    return (
                      <div
                        key={id}
                        className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/40 flex flex-col justify-between space-y-4"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <div className="p-2 rounded-lg bg-blue-50 text-[#1D4ED8]">
                                <Car className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-sm font-bold font-mono text-slate-900">
                                  {sub.plate_number || sub.license_plate}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {sub.plan_name || 'Gói vé tháng'}
                                </p>
                              </div>
                            </div>

                            <span
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${
                                isActive
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {isActive ? 'Đang hiệu lực' : 'Hết hạn'}
                            </span>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-200/70 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                Bãi áp dụng
                              </span>
                              <span className="font-medium text-slate-800">
                                {sub.lot_name || 'Toàn hệ thống'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="shrink-0 text-slate-500 inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                Vị trí đỗ
                              </span>
                              <span className="text-right font-medium text-slate-800">
                                {sub.slot_code ? `Ô ${sub.slot_code}` : 'Chưa có vị trí'}
                                {(sub.area_name || sub.lot_name) && (
                                  <span className="block text-[11px] font-normal text-slate-500">
                                    {[sub.area_name, sub.lot_name]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </span>
                                )}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-slate-500 inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                Hiệu lực đến
                              </span>
                              <span className="font-mono font-semibold text-slate-900">
                                {formatDate(sub.end_date || sub.expired_at)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2">
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
                            <BadgeCheck className="w-3.5 h-3.5" />
                            {sub.auto_renew ? 'Tự động gia hạn: Bật' : 'Tự động gia hạn: Tắt'}
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRenewSubscription(id)}
                            className="px-3 py-1.5 text-xs font-semibold bg-white hover:bg-blue-50 text-[#1D4ED8] border border-blue-200 rounded-lg transition-colors cursor-pointer"
                          >
                            Gia hạn ngay
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}