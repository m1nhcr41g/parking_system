import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  CheckCircle2,
  Receipt,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { walletApi } from '../../api/wallet.api';

const TERMINAL_STATUSES = ['PAID', 'CANCELLED', 'FAILED', 'REFUNDED'];

export default function PaymentResultPage({ type = 'success' }) {
  const [searchParams] = useSearchParams();
  const orderCode = searchParams.get('orderCode');
  const flow = searchParams.get('flow');
  const cancelRequested =
    type === 'cancel' || searchParams.get('cancel') === 'true';
  const [paymentStatus, setPaymentStatus] = useState('');
  const [paymentType, setPaymentType] = useState('');
  const [verificationError, setVerificationError] = useState('');

  useEffect(() => {
    if (!orderCode) return undefined;

    let active = true;
    let timer;
    let attempts = 0;

    const checkStatus = async () => {
      attempts += 1;
      try {
        const response = await walletApi.checkPaymentStatus(orderCode);
        if (!active) return;

        const payment = response.data?.data;
        if (payment?.status) setPaymentStatus(payment.status);
        if (payment?.type) setPaymentType(payment.type);
        setVerificationError('');

        if (
          TERMINAL_STATUSES.includes(payment?.status) ||
          attempts >= 15
        ) {
          return;
        }
      } catch (error) {
        if (!active) return;
        if (attempts >= 15) {
          setVerificationError(
            error.response?.data?.message ||
              'Không thể xác minh giao dịch với máy chủ'
          );
          return;
        }
      }

      timer = setTimeout(checkStatus, 2000);
    };

    checkStatus();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [orderCode]);

  const isSuccess = paymentStatus === 'PAID';
  const isRefunded = paymentStatus === 'REFUNDED';
  const isCancelled =
    ['CANCELLED', 'FAILED'].includes(paymentStatus) ||
    (!orderCode && cancelRequested);
  const isPending =
    Boolean(orderCode) &&
    !isSuccess &&
    !isRefunded &&
    !isCancelled &&
    !verificationError;
  const isServiceFlow =
    flow === 'booking' || ['BOOKING', 'SUBSCRIPTION'].includes(paymentType);
  const backPath = isServiceFlow ? '/customer/bookings' : '/dashboard/wallet';
  const backLabel =
    paymentType === 'SUBSCRIPTION'
      ? 'Về vé tháng của tôi'
      : isServiceFlow
        ? 'Về đặt chỗ của tôi'
        : 'Về Ví SmartPay';

  let title = 'Chưa thể xác minh thanh toán';
  let message =
    verificationError ||
    'Không tìm thấy mã giao dịch để kiểm tra trạng thái thanh toán.';
  if (isSuccess) {
    title = 'Thanh toán thành công';
    if (paymentType === 'BOOKING' || flow === 'booking') {
      message =
        'Thanh toán đã được xác nhận. Lịch đặt chỗ của bạn đã được xác nhận.';
    } else if (paymentType === 'SUBSCRIPTION') {
      message = 'Thanh toán đã được xác nhận. Vé tháng của bạn đã được kích hoạt.';
    } else {
      message = 'Giao dịch đã được máy chủ xác nhận.';
    }
  } else if (isRefunded) {
    title = 'Giao dịch đã được hoàn tiền';
    message =
      'Dịch vụ không còn hiệu lực khi thanh toán hoàn tất. Số tiền đã được hoàn vào ví SmartPay.';
  } else if (isCancelled) {
    title = 'Thanh toán chưa hoàn tất';
    message =
      paymentType === 'SUBSCRIPTION'
        ? 'Giao dịch đã bị hủy hoặc thất bại. Vé tháng chưa được kích hoạt.'
        : 'Giao dịch đã bị hủy hoặc thất bại. Đơn dịch vụ chưa được xác nhận.';
  } else if (isPending) {
    title = 'Đang chờ xác nhận thanh toán';
    message =
      'Máy chủ đang kiểm tra giao dịch với payOS. Bạn có thể quay lại sau để kiểm tra trạng thái.';
  }

  const statusLabel = paymentStatus || (isPending ? 'Đang xác minh' : 'Chưa xác minh');
  const showSuccessIcon = isSuccess;
  const showPendingIcon = isPending;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-2xl p-8 text-center shadow-sm">
        <div
          className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center ${
            showSuccessIcon
              ? 'bg-emerald-50 text-emerald-600'
              : showPendingIcon
                ? 'bg-amber-50 text-amber-600'
                : 'bg-rose-50 text-rose-600'
          }`}
        >
          {showSuccessIcon ? (
            <CheckCircle2 className="w-8 h-8" />
          ) : showPendingIcon ? (
            <RefreshCw className="w-8 h-8 animate-spin" />
          ) : (
            <XCircle className="w-8 h-8" />
          )}
        </div>

        <h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">{message}</p>

        {(orderCode || paymentStatus) && (
          <div className="mt-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-left space-y-1.5 text-xs">
            {orderCode && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Mã đơn hàng</span>
                <span className="font-mono font-semibold text-slate-900">
                  {orderCode}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Trạng thái</span>
              <span className="font-semibold text-slate-800">{statusLabel}</span>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <Link
            to={backPath}
            className="flex-1 h-10 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {backLabel}
          </Link>
          <Link
            to="/customer/history"
            className="flex-1 h-10 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg transition-colors"
          >
            <Receipt className="w-4 h-4" />
            Lịch sử thanh toán
          </Link>
        </div>
      </div>
    </div>
  );
}
