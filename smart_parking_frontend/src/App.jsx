import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from './layouts/AdminLayout';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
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
      </Routes>
    </BrowserRouter>
  );
}
