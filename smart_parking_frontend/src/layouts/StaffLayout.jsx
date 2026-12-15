import { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router';
import {
  ScanLine,
  FileCheck2,
  Car,
  History,
  AlertTriangle,
  LayoutGrid,
  LogOut,
  Menu,
  X,
  CarFront,
  CalendarDays,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../stores/useAuthStore';
import { authApi } from '../api/auth.api';

const NAV_ITEMS = [
  {
    path: '/staff/gate',
    label: 'Trạm kiểm soát Ra/Vào',
    icon: ScanLine,
  },
  {
    path: '/staff/vehicles',
    label: 'Duyệt hồ sơ xe',
    icon: FileCheck2,
  },
  {
    path: '/staff/sessions',
    label: 'Phiên đang gửi',
    icon: Car,
  },
  {
    path: '/staff/bookings',
    label: 'Đặt chỗ trong ngày',
    icon: CalendarDays,
  },
  {
    path: '/staff/access-logs',
    label: 'Lịch sử ra/vào',
    icon: History,
  },
  {
    path: '/staff/incidents',
    label: 'Xử lý sự cố',
    icon: AlertTriangle,
  },
  {
    path: '/staff/parking',
    label: 'Sơ đồ & Bãi đỗ',
    icon: LayoutGrid,
  },
];

function getStoredUser() {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}');
  } catch {
    return {};
  }
}

export default function StaffLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, refreshToken, logout } = useAuthStore();

  const activeUser = user || getStoredUser();
  const staffName =
    activeUser?.fullName || activeUser?.full_name || 'Nhân viên vận hành';
  const staffEmail = activeUser?.email || 'staff@smartparking.vn';
  const avatarLetter = staffName.trim().charAt(0).toUpperCase() || 'S';

  const currentNav = NAV_ITEMS.find((item) =>
    location.pathname.startsWith(item.path)
  );

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // Bỏ qua nếu token đã hết hạn hoặc đã thu hồi
    } finally {
      logout();
      toast.success('Đã đăng xuất tài khoản');
      navigate('/login');
    }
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
        <div className="px-5 pt-6 pb-5 flex items-center justify-between border-b border-slate-800/80">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shrink-0">
              <CarFront className="w-5 h-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-wide text-white leading-tight">
                SMART PARKING
              </span>
              <span className="block text-[11px] text-slate-400 mt-0.5">
                Cổng nhân viên vận hành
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

        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Nghiệp vụ trạm
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#2563EB] text-white shadow-sm shadow-blue-950/50'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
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
              {currentNav ? currentNav.label : 'Trạm kiểm soát Ra/Vào'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 bg-slate-100/80 border border-slate-200/60 rounded-full pl-1.5 pr-4 py-1">
            <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {avatarLetter}
            </div>
            <div className="hidden sm:block leading-tight">
              <p className="text-xs font-semibold text-slate-900">
                {staffName}
              </p>
              <p className="text-[11px] text-slate-500">{staffEmail}</p>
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