import { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router';
import {
  LayoutDashboard,
  History,
  AlertTriangle,
  BarChart3,
  Users,
  UserCog,
  Car,
  ShieldCheck,
  CreditCard,
  Building,
  Tags,
  LogOut,
  Menu,
  X,
  CarFront,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    title: 'Giám sát & Báo cáo',
    items: [
      {
        path: '/admin/dashboard',
        label: 'Tổng quan & Sơ đồ bãi',
        icon: LayoutDashboard,
      },
      {
        path: '/admin/access-logs',
        label: 'Nhật ký Ra/Vào bãi',
        icon: History,
      },
      {
        path: '/admin/incidents',
        label: 'Quản lý Sự cố',
        icon: AlertTriangle,
      },
      {
        path: '/admin/reports',
        label: 'Báo cáo thống kê',
        icon: BarChart3,
      },
    ],
  },
  {
    title: 'Người dùng & Phương tiện',
    items: [
      {
        path: '/admin/customers',
        label: 'Quản lý Khách hàng',
        icon: Users,
      },
      {
        path: '/admin/staff',
        label: 'Quản lý Nhân viên',
        icon: UserCog,
      },
      {
        path: '/admin/vehicles',
        label: 'Quản lý Phương tiện',
        icon: Car,
      },
      {
        path: '/admin/credentials',
        label: 'Quản lý Xác thực',
        icon: ShieldCheck,
      },
    ],
  },
  {
    title: 'Tài chính & Giao dịch',
    items: [
      {
        path: '/admin/payments',
        label: 'Quản lý Thanh toán',
        icon: CreditCard,
      },
    ],
  },
  {
    title: 'Cấu hình hạ tầng & Giá',
    items: [
      {
        path: '/admin/parking',
        label: 'Quản lý Bãi đỗ & Ô đỗ',
        icon: Building,
      },
      {
        path: '/admin/pricing',
        label: 'Bảng giá & Gói vé',
        icon: Tags,
      },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const storedUser = JSON.parse(localStorage.getItem('user') || '{}');
  const adminName = storedUser.full_name || 'admin';
  const adminEmail = storedUser.email || 'admin@smartparking.vn';
  const avatarLetter = adminName.charAt(0).toUpperCase();

  const currentNav = ALL_NAV_ITEMS.find((item) =>
    location.pathname.startsWith(item.path)
  );

  const handleLogout = () => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-[#0B1120] text-slate-300 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 pt-6 pb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1D4ED8] flex items-center justify-center text-white shrink-0">
              <CarFront className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-wide text-white leading-tight">
                SMART PARKING
              </span>
              <span className="block text-[11px] text-slate-400 mt-0.5">
                Bảng điều khiển quản trị
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-2 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-[#1D4ED8] text-white shadow-sm shadow-blue-950/50'
                          : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800/80">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 lg:px-8 flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base font-bold text-slate-900">
              {currentNav ? currentNav.label : 'Tổng quan & Sơ đồ bãi'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 bg-slate-100/80 border border-slate-200/60 rounded-full pl-1.5 pr-4 py-1">
            <div className="w-8 h-8 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {avatarLetter}
            </div>
            <div className="hidden sm:block leading-tight">
              <p className="text-xs font-semibold text-slate-900">
                {adminName}
              </p>
              <p className="text-[11px] text-slate-500">{adminEmail}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}