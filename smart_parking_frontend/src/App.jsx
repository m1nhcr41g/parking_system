import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ProtectedRoute from './components/ProtectedRoute';

import CustomerLayout from './layouts/CustomerLayout';
import ProfilePage from './pages/customer/ProfilePage';
import IncidentPage from './pages/customer/IncidentPage';
import HistoryPage from './pages/customer/HistoryPage';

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
      </Routes>
    </BrowserRouter>
  );
}

export default App;