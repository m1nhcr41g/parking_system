import { useState } from 'react';
import { NavLink, Link, Outlet, useNavigate, useLocation } from 'react-router';
import {
  LayoutDashboard,
  Car,
  QrCode,
  CalendarCheck,
  History,
  AlertTriangle,
  UserCircle,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../stores/useAuthStore';
import { authApi } from '../api/auth.api';
import './CustomerLayout.css';

const MENU_ITEMS = [
  {
    path: '/customer/dashboard',
    aliases: ['/dashboard/wallet'],
    label: 'Tổng quan & Ví SmartPay',
    icon: LayoutDashboard,
  },
  {
    path: '/customer/vehicles',
    aliases: ['/dashboard/vehicles'],
    label: 'Phương tiện của tôi',
    icon: Car,
  },
  {
    path: '/customer/smartpass',
    aliases: ['/dashboard/smartpass'],
    label: 'Thẻ SmartPass & AutoPay',
    icon: QrCode,
  },
  {
    path: '/customer/bookings',
    aliases: ['/dashboard/bookings'],
    label: 'Đặt chỗ & Vé tháng',
    icon: CalendarCheck,
  },
  {
    path: '/customer/history',
    aliases: ['/dashboard/history'],
    label: 'Quản lý lịch sử',
    icon: History,
  },
  {
    path: '/customer/incidents',
    aliases: ['/dashboard/incidents'],
    label: 'Báo cáo sự cố',
    icon: AlertTriangle,
  },
  {
    path: '/customer/profile',
    aliases: ['/dashboard/profile'],
    label: 'Hồ sơ cá nhân',
    icon: UserCircle,
  },
];

export default function CustomerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, refreshToken, logout } = useAuthStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isMenuMatch = (item) =>
    location.pathname.startsWith(item.path) ||
    Boolean(item.aliases?.some((alias) => location.pathname.startsWith(alias)));

  const currentMenu = MENU_ITEMS.find(isMenuMatch);
  const pageTitle = currentMenu ? currentMenu.label : 'Cổng khách hàng';

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Bỏ qua lỗi nếu token đã hết hạn trên server
    } finally {
      logout();
      toast.success('Đã đăng xuất tài khoản');
      navigate('/login');
    }
  };

  const getInitials = (name) => {
    if (!name) return 'KH';
    const parts = name.trim().split(' ');
    return parts[parts.length - 1][0].toUpperCase();
  };

  return (
    <div className="customer-layout">
      {/* Lớp phủ tối khi mở menu trên điện thoại */}
      {mobileOpen && (
        <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar trái */}
      <aside className={`customer-sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="sidebar-logo-icon">
            <Car size={20} />
          </div>
          <div className="sidebar-brand-text">
            <span className="sidebar-brand-title">SMART PARKING</span>
            <span className="sidebar-brand-sub">Cổng dịch vụ khách hàng</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <span className="sidebar-section-label">Danh mục dịch vụ</span>
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `sidebar-link ${isActive || isMenuMatch(item) ? 'active' : ''}`
                }
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" onClick={handleLogout} className="logout-btn">
            <LogOut size={18} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Khung phải */}
      <div className="customer-main-wrapper">
        <header className="customer-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <h1 className="topbar-page-title">{pageTitle}</h1>
          </div>

          <div className="topbar-right">
            <Link to="/customer/profile" className="user-pill">
              <div className="user-avatar">{getInitials(user?.fullName)}</div>
              <div className="user-info">
                <span className="user-name">{user?.fullName || 'Khách hàng'}</span>
                <span className="user-role">{user?.email || 'Thành viên'}</span>
              </div>
            </Link>
          </div>
        </header>

        <main className="customer-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}