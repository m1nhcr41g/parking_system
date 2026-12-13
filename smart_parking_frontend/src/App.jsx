import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { Toaster } from 'react-hot-toast';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ProtectedRoute from './components/ProtectedRoute';

import CustomerLayout from './layouts/CustomerLayout';
import ProfilePage from './pages/customer/ProfilePage';
import IncidentPage from './pages/customer/IncidentPage';
import HistoryPage from './pages/customer/HistoryPage';
import DashboardWalletPage from './pages/customer/DashboardWalletPage';
import BookingSubscriptionPage from './pages/customer/BookingSubscriptionPage';
import PaymentResultPage from './pages/customer/PaymentResultPage';

import AdminLayout from './layouts/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import PricingPage from './pages/admin/PricingPage';
import CustomerManagementPage from './pages/admin/CustomerManagementPage';
import StaffManagementPage from './pages/admin/StaffManagementPage';
import ReportsPage from './pages/admin/ReportsPage';

import StaffLayout from './layouts/StaffLayout';
import IncidentQueuePage from './pages/staff/IncidentQueuePage';

const PlaceholderPage = ({ title }) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200/80">
    <h2 className="m-0 mb-2 text-lg font-bold text-slate-900">{title}</h2>
    <p className="m-0 text-xs text-slate-500">Giao diện chức năng đang được phát triển...</p>
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/payment/success" element={<PaymentResultPage type="success" />} />
        <Route path="/payment/cancel" element={<PaymentResultPage type="cancel" />} />

        <Route element={<ProtectedRoute allowedRoles={['CUSTOMER']} />}>
          <Route path="/customer" element={<CustomerLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardWalletPage />} />
            <Route path="bookings" element={<BookingSubscriptionPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="incidents" element={<IncidentPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="vehicles" element={<PlaceholderPage title="Quản lý Phương tiện & Upload giấy tờ" />} />
            <Route path="smartpass" element={<PlaceholderPage title="Quản lý Thẻ SmartPass & AutoPay" />} />
          </Route>

          <Route path="/dashboard" element={<CustomerLayout />}>
            <Route index element={<Navigate to="wallet" replace />} />
            <Route path="wallet" element={<DashboardWalletPage />} />
            <Route path="bookings" element={<BookingSubscriptionPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="incidents" element={<IncidentPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="vehicles" element={<PlaceholderPage title="Quản lý Phương tiện & Upload giấy tờ" />} />
            <Route path="smartpass" element={<PlaceholderPage title="Quản lý Thẻ SmartPass & AutoPay" />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['STAFF', 'ADMIN']} />}>
          <Route path="/staff" element={<StaffLayout />}>
            <Route index element={<Navigate to="gate" replace />} />
            <Route path="gate" element={<PlaceholderPage title="Trạm kiểm soát Ra/Vào" />} />
            <Route path="vehicles" element={<PlaceholderPage title="Duyệt hồ sơ xe" />} />
            <Route path="sessions" element={<PlaceholderPage title="Phiên đang gửi" />} />
            <Route path="incidents" element={<IncidentQueuePage />} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="incidents" element={<IncidentQueuePage />} />
            <Route path="parking" element={<PlaceholderPage title="Quản lý Bãi đỗ & Ô đỗ" />} />
            <Route path="pricing" element={<PricingPage />} />

            <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
              <Route path="reports" element={<ReportsPage />} />
              <Route path="access-logs" element={<PlaceholderPage title="Nhật ký Ra/Vào bãi" />} />
              <Route path="customers" element={<CustomerManagementPage />} />
              <Route path="staff" element={<StaffManagementPage />} />
              <Route path="vehicles" element={<PlaceholderPage title="Quản lý Phương tiện" />} />
              <Route path="credentials" element={<PlaceholderPage title="Quản lý Xác thực" />} />
              <Route path="payments" element={<PlaceholderPage title="Quản lý Thanh toán" />} />
              <Route path="users" element={<Navigate to="/admin/customers" replace />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
