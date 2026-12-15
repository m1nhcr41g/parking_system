import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { Toaster } from 'react-hot-toast';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ProtectedRoute from './components/ProtectedRoute';

import CustomerLayout from './layouts/CustomerLayout';
import ProfilePage from './pages/customer/ProfilePage';
import IncidentPage from './pages/customer/IncidentPage';
import HistoryPage from './pages/customer/HistoryPage';
import VehiclesPage from './pages/customer/VehiclesPage';
import SmartPassPage from './pages/customer/SmartPassPage';
import DashboardWalletPage from './pages/customer/DashboardWalletPage';
import BookingSubscriptionPage from './pages/customer/BookingSubscriptionPage';
import PaymentResultPage from './pages/customer/PaymentResultPage';

import AdminLayout from './layouts/AdminLayout';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import PricingPage from './pages/admin/PricingPage';
import CustomerManagementPage from './pages/admin/CustomerManagementPage';
import StaffManagementPage from './pages/admin/StaffManagementPage';
import AdminAccessLogsPage from './pages/admin/AdminAccessLogsPage';
import AdminVehiclesPage from './pages/admin/AdminVehiclesPage';
import AdminCredentialsPage from './pages/admin/AdminCredentialsPage';
import ParkingManagementPage from './pages/admin/ParkingManagementPage';
import ReportsPage from './pages/admin/ReportsPage';
import PaymentsPage from './pages/admin/PaymentsPage';
import AdminBookingsPage from './pages/admin/AdminBookingsPage';

import StaffLayout from './layouts/StaffLayout';
import StaffGatePage from './pages/staff/StaffGatePage';
import StaffVehiclesPage from './pages/staff/StaffVehiclesPage';
import StaffSessionsPage from './pages/staff/StaffSessionsPage';
import StaffAccessLogsPage from './pages/staff/StaffAccessLogsPage';
import IncidentQueuePage from './pages/staff/IncidentQueuePage';
import StaffBookingsPage from './pages/staff/StaffBookingsPage';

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
            <Route path="vehicles" element={<VehiclesPage />} />
            <Route path="smartpass" element={<SmartPassPage />} />
          </Route>

          <Route path="/dashboard" element={<CustomerLayout />}>
            <Route index element={<Navigate to="wallet" replace />} />
            <Route path="wallet" element={<DashboardWalletPage />} />
            <Route path="bookings" element={<BookingSubscriptionPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="incidents" element={<IncidentPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="vehicles" element={<VehiclesPage />} />
            <Route path="smartpass" element={<SmartPassPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['STAFF', 'ADMIN']} />}>
          <Route path="/staff" element={<StaffLayout />}>
            <Route index element={<Navigate to="gate" replace />} />
            <Route path="gate" element={<StaffGatePage />} />
            <Route path="bookings" element={<StaffBookingsPage />} />
            <Route path="vehicles" element={<StaffVehiclesPage />} />
            <Route path="sessions" element={<StaffSessionsPage />} />
            <Route path="access-logs" element={<StaffAccessLogsPage />} />
            <Route path="incidents" element={<IncidentQueuePage />} />
            <Route path="parking" element={<ParkingManagementPage />} />
          </Route>

          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="incidents" element={<IncidentQueuePage />} />
            <Route path="parking" element={<ParkingManagementPage />} />
            <Route path="pricing" element={<PricingPage />} />

            <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
              <Route path="bookings" element={<AdminBookingsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="access-logs" element={<AdminAccessLogsPage />} />
              <Route path="customers" element={<CustomerManagementPage />} />
              <Route path="staff" element={<StaffManagementPage />} />
              <Route path="vehicles" element={<AdminVehiclesPage />} />
              <Route path="credentials" element={<AdminCredentialsPage />} />
              <Route path="payments" element={<PaymentsPage />} />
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