import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { Toaster } from 'react-hot-toast';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ProtectedRoute from './components/ProtectedRoute';

import CustomerLayout from './layouts/CustomerLayout';
import ProfilePage from './pages/customer/ProfilePage';
import IncidentPage from './pages/customer/IncidentPage';
import HistoryPage from './pages/customer/HistoryPage';

import AdminLayout from './layouts/AdminLayout';

const PlaceholderPage = ({ title }) => (
  <div style={{ background: '#fff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
    <h2 style={{ margin: '0 0 8px 0', fontSize: '20px' }}>{title}</h2>
    <p style={{ margin: 0, color: '#64748b' }}>Giao diện chức năng đang được phát triển...</p>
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

        {/* CUSTOMER */}
        <Route element={<ProtectedRoute allowedRoles={['CUSTOMER']} />}>
          <Route path="/customer" element={<CustomerLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="incidents" element={<IncidentPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="dashboard" element={<PlaceholderPage title="Tổng quan & Ví SmartPay" />} />
            <Route path="vehicles" element={<PlaceholderPage title="Quản lý Phương tiện & Upload giấy tờ" />} />
            <Route path="smartpass" element={<PlaceholderPage title="Quản lý Thẻ SmartPass & AutoPay" />} />
            <Route path="bookings" element={<PlaceholderPage title="Đặt chỗ trước & Mua Vé tháng" />} />
          </Route>
        </Route>

        {/* ADMIN */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route
              path="dashboard"
              element={<div className="bg-white p-6 rounded-md border border-[#E2E8F0]">Trang Tổng quan & Sơ đồ bãi xe</div>}
            />
            <Route
              path="pricing"
              element={<div className="bg-white p-6 rounded-md border border-[#E2E8F0]">Trang Cấu hình Bảng giá, Gói vé & Cấp lại QR</div>}
            />
            <Route
              path="users"
              element={<div className="bg-white p-6 rounded-md border border-[#E2E8F0]">Trang Quản lý Người dùng, Nhân viên & Hoàn tiền</div>}
            />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;