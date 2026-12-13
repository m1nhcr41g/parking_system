import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { Toaster } from 'react-hot-toast';
import AdminLayout from './layouts/AdminLayout';
import CustomerLayout from './layouts/CustomerLayout';
import StaffLayout from './layouts/StaffLayout';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ProfilePage from './pages/customer/ProfilePage';
import IncidentPage from './pages/customer/IncidentPage';
import HistoryPage from './pages/customer/HistoryPage';
import VehiclesPage from './pages/customer/VehiclesPage';
import SmartPassPage from './pages/customer/SmartPassPage';
import DashboardWalletPage from './pages/customer/DashboardWalletPage';
import BookingSubscriptionPage from './pages/customer/BookingSubscriptionPage';
import StaffGatePage from './pages/staff/StaffGatePage';
import StaffVehiclesPage from './pages/staff/StaffVehiclesPage';
import StaffSessionsPage from './pages/staff/StaffSessionsPage';
import StaffAccessLogsPage from './pages/staff/StaffAccessLogsPage';
import IncidentQueuePage from './pages/staff/IncidentQueuePage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import PricingPage from './pages/admin/PricingPage';
import AdminVehiclesPage from './pages/admin/AdminVehiclesPage';
import CustomerManagementPage from './pages/admin/CustomerManagementPage';
import StaffManagementPage from './pages/admin/StaffManagementPage';
import AdminAccessLogsPage from './pages/admin/AdminAccessLogsPage';
import ParkingManagementPage from './pages/admin/ParkingManagementPage';
import AdminCredentialsPage from './pages/admin/AdminCredentialsPage';

const PlaceholderPage = ({ title }) => (
  <div className="bg-white p-6 rounded-xl border border-slate-200/80">
    <h2 className="m-0 mb-2 text-lg font-bold text-slate-900">{title}</h2>
    <p className="m-0 text-xs text-slate-500">Giao diện chức năng đang được phát triển...</p>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<ProtectedRoute allowedRoles={['CUSTOMER']} />}>
          <Route path="/customer" element={<CustomerLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DashboardWalletPage />} />
            <Route path="vehicles" element={<VehiclesPage />} />
            <Route path="smartpass" element={<SmartPassPage />} />
            <Route path="bookings" element={<BookingSubscriptionPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="incidents" element={<IncidentPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
        </Route>

        {/* STAFF */}
        <Route element={<ProtectedRoute allowedRoles={['STAFF', 'ADMIN']} />}>
          <Route path="/staff" element={<StaffLayout />}>
            <Route index element={<Navigate to="gate" replace />} />
            <Route path="gate" element={<StaffGatePage />} />
            <Route path="vehicles" element={<StaffVehiclesPage />} />
            <Route path="sessions" element={<StaffSessionsPage />} />
            <Route path="access-logs" element={<StaffAccessLogsPage />} />
            <Route path="incidents" element={<IncidentQueuePage />} />
            <Route path="parking" element={<ParkingManagementPage />} />
          </Route>
        </Route>

        {/* ADMIN */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="access-logs" element={<AdminAccessLogsPage title="Nhật ký Ra/Vào bãi" />} />
            <Route path="incidents" element={<IncidentQueuePage />} />
            <Route path="reports" element={<PlaceholderPage title="Báo cáo thống kê" />} />
            <Route path="customers" element={<CustomerManagementPage />} />
            <Route path="staff" element={<StaffManagementPage />} />
            <Route path="vehicles" element={<AdminVehiclesPage />} />
            <Route path="credentials" element={<AdminCredentialsPage title="Quản lý Xác thực" />} />
            <Route path="payments" element={<PlaceholderPage title="Quản lý Thanh toán" />} />
            <Route path="parking" element={<ParkingManagementPage />} />
            <Route path="pricing" element={<PricingPage />} />
            <Route path="users" element={<Navigate to="/admin/customers" replace />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}