import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, XCircle, ArrowLeft, Receipt } from 'lucide-react';

export default function PaymentResultPage({ type = 'success' }) {
  const [searchParams] = useSearchParams();
  const isSuccess = type === 'success' && searchParams.get('cancel') !== 'true';

  const orderCode = searchParams.get('orderCode') || searchParams.get('id');
  const status = searchParams.get('status');

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200/80 rounded-2xl p-8 text-center shadow-sm">
        <div
          className={`w-14 h-14 mx-auto rounded-full flex items-center justify-center ${
            isSuccess
              ? 'bg-emerald-50 text-emerald-600'
              : 'bg-rose-50 text-rose-600'
          }`}
        >
          {isSuccess ? (
            <CheckCircle2 className="w-8 h-8" />
          ) : (
            <XCircle className="w-8 h-8" />
          )}
        </div>

        <h1 className="mt-4 text-xl font-bold text-slate-900">
          {isSuccess ? 'Thanh toán thành công' : 'Giao dịch đã bị hủy'}
        </h1>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          {isSuccess
            ? 'Giao dịch payOS của bạn đã được ghi nhận. Số dư ví SmartPay hoặc dịch vụ sẽ được cập nhật trong giây lát.'
            : 'Bạn đã hủy quá trình thanh toán qua payOS hoặc giao dịch chưa hoàn tất. Không có khoản tiền nào bị trừ.'}
        </p>

        {(orderCode || status) && (
          <div className="mt-5 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-left space-y-1.5 text-xs">
            {orderCode && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Mã đơn hàng</span>
                <span className="font-mono font-semibold text-slate-900">
                  {orderCode}
                </span>
              </div>
            )}
            {status && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Trạng thái</span>
                <span className="font-semibold text-slate-800">{status}</span>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
          <Link
            to="/dashboard/wallet"
            className="flex-1 h-10 px-4 inline-flex items-center justify-center gap-1.5 text-xs font-semibold bg-[#1D4ED8] hover:bg-blue-800 text-white rounded-lg transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Về Ví SmartPay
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
