import { useState, useEffect } from 'react';
import {
  User,
  Lock,
  Save,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  Mail,
  Shield,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { profileApi } from '../../api/profile.api';
import { useAuthStore } from '../../stores/useAuthStore';
import './ProfilePage.css';

export default function ProfilePage() {
  const { user, updateUser } = useAuthStore();

  // State thông tin cá nhân
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: user?.phone || '',
    status: user?.status || 'ACTIVE',
    role: user?.role || 'CUSTOMER',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  // State đổi mật khẩu
  const [passForm, setPassForm] = useState({
    oldPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showPass, setShowPass] = useState({
    old: false,
    new: false,
    confirm: false,
  });
  const [savingPass, setSavingPass] = useState(false);

  // Gọi API lấy thông tin mới nhất từ DB khi vào trang
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await profileApi.getProfile();
        const data = res.data.data || res.data;
        const resolvedName = data.fullName || data.full_name || '';

        setProfileForm({
          fullName: resolvedName,
          email: data.email || '',
          phone: data.phone || '',
          status: data.status || 'ACTIVE',
          role: data.role || 'CUSTOMER',
        });

        updateUser({
          fullName: resolvedName,
          phone: data.phone,
          status: data.status,
        });
      } catch (error) {
        toast.error(
          error.response?.data?.error?.message || 'Không thể tải thông tin hồ sơ'
        );
      }
    };

    fetchProfile();
  }, []);

  // Xử lý cập nhật thông tin cá nhân
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!profileForm.fullName.trim()) {
      return toast.error('Vui lòng nhập họ và tên');
    }

    setSavingProfile(true);
    try {
      const res = await profileApi.updateProfile({
        fullName: profileForm.fullName.trim(),
        phone: profileForm.phone.trim(),
      });
      const updated = res.data.data || res.data;
      const newName = updated?.fullName || updated?.full_name || profileForm.fullName.trim();
      const newPhone = updated?.phone || profileForm.phone.trim();

      updateUser({ fullName: newName, phone: newPhone });
      toast.success('Cập nhật thông tin cá nhân thành công!');
    } catch (error) {
      toast.error(
        error.response?.data?.error?.message || 'Cập nhật thất bại, vui lòng thử lại!'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  // Xử lý đổi mật khẩu
  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passForm.newPassword.length < 6) {
      return toast.error('Mật khẩu mới phải có ít nhất 6 ký tự');
    }
    if (passForm.newPassword !== passForm.confirmPassword) {
      return toast.error('Mật khẩu xác nhận không khớp!');
    }

    setSavingPass(true);
    try {
      await profileApi.changePassword({
        oldPassword: passForm.oldPassword,
        newPassword: passForm.newPassword,
      });

      toast.success('Đổi mật khẩu thành công!');
      setPassForm({ oldPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      toast.error(
        error.response?.data?.error?.message || 'Đổi mật khẩu không thành công, vui lòng kiểm tra lại mật khẩu hiện tại và mật khẩu mới!'
      );
    } finally {
      setSavingPass(false);
    }
  };

  const getInitials = (name) => {
    if (!name) return 'KH';
    const parts = name.trim().split(' ');
    return parts[parts.length - 1][0].toUpperCase();
  };

  return (
    <div className="profile-container">
      {/* Banner thông tin tổng quan */}
      <div className="profile-banner-card">
        <div className="profile-banner-left">
          <div className="profile-large-avatar">
            {getInitials(profileForm.fullName)}
          </div>
          <div className="profile-banner-info">
            <h2>{profileForm.fullName || 'Khách hàng'}</h2>
            <div className="profile-banner-meta">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Mail size={14} /> {profileForm.email}
              </span>
              <span>•</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Shield size={14} /> Vai trò: Khách hàng
              </span>
            </div>
          </div>
        </div>

        <div className="status-badge">
          <CheckCircle2 size={15} />
          <span>Trạng thái: {profileForm.status === 'ACTIVE' ? 'Đang hoạt động' : profileForm.status}</span>
        </div>
      </div>

      {/* Lưới 2 cột: Cập nhật hồ sơ & Đổi mật khẩu */}
      <div className="profile-grid">
        {/* Cột 1: Thông tin cá nhân */}
        <div className="profile-card">
          <div className="card-header">
            <div className="card-icon-box">
              <User size={20} />
            </div>
            <div>
              <h3 className="card-title">Thông tin cá nhân</h3>
              <p className="card-desc">Cập nhật họ tên và số điện thoại liên hệ của bạn</p>
            </div>
          </div>

          <form onSubmit={handleUpdateProfile}>
            <div className="p-form-group">
              <label className="p-label">Địa chỉ Email</label>
              <input
                type="email"
                className="p-input"
                value={profileForm.email}
                disabled
              />
              <span className="p-hint">Email dùng để đăng nhập và nhận thông báo, không thể thay đổi.</span>
            </div>

            <div className="p-form-group">
              <label className="p-label">Họ và tên</label>
              <input
                type="text"
                required
                className="p-input"
                placeholder="Nhập họ và tên"
                value={profileForm.fullName}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, fullName: e.target.value })
                }
              />
            </div>

            <div className="p-form-group">
              <label className="p-label">Số điện thoại</label>
              <input
                type="tel"
                required
                className="p-input"
                placeholder="Nhập số điện thoại"
                value={profileForm.phone}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, phone: e.target.value })
                }
              />
            </div>

            <button type="submit" className="p-btn-primary" disabled={savingProfile}>
              <Save size={17} />
              <span>{savingProfile ? 'Đang lưu thay đổi...' : 'Lưu thông tin'}</span>
            </button>
          </form>
        </div>

        {/* Cột 2: Đổi mật khẩu */}
        <div className="profile-card">
          <div className="card-header">
            <div className="card-icon-box security">
              <Lock size={20} />
            </div>
            <div>
              <h3 className="card-title">Bảo mật & Đổi mật khẩu</h3>
              <p className="card-desc">Sử dụng mật khẩu mạnh để bảo vệ ví SmartPay của bạn</p>
            </div>
          </div>

          <form onSubmit={handleChangePassword}>
            <div className="p-form-group">
              <label className="p-label">Mật khẩu hiện tại</label>
              <div className="p-input-wrap">
                <input
                  type={showPass.old ? 'text' : 'password'}
                  required
                  className="p-input"
                  style={{ paddingRight: '40px' }}
                  placeholder="Nhập mật khẩu đang sử dụng"
                  value={passForm.oldPassword}
                  onChange={(e) =>
                    setPassForm({ ...passForm, oldPassword: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="p-eye-btn"
                  onClick={() => setShowPass({ ...showPass, old: !showPass.old })}
                >
                  {showPass.old ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="p-form-group">
              <label className="p-label">Mật khẩu mới</label>
              <div className="p-input-wrap">
                <input
                  type={showPass.new ? 'text' : 'password'}
                  required
                  minLength={6}
                  className="p-input"
                  style={{ paddingRight: '40px' }}
                  placeholder="Tối thiểu 6 ký tự"
                  value={passForm.newPassword}
                  onChange={(e) =>
                    setPassForm({ ...passForm, newPassword: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="p-eye-btn"
                  onClick={() => setShowPass({ ...showPass, new: !showPass.new })}
                >
                  {showPass.new ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <div className="p-form-group">
              <label className="p-label">Xác nhận mật khẩu mới</label>
              <div className="p-input-wrap">
                <input
                  type={showPass.confirm ? 'text' : 'password'}
                  required
                  className="p-input"
                  style={{ paddingRight: '40px' }}
                  placeholder="Nhập lại mật khẩu mới"
                  value={passForm.confirmPassword}
                  onChange={(e) =>
                    setPassForm({ ...passForm, confirmPassword: e.target.value })
                  }
                />
                <button
                  type="button"
                  className="p-eye-btn"
                  onClick={() =>
                    setShowPass({ ...showPass, confirm: !showPass.confirm })
                  }
                >
                  {showPass.confirm ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button type="submit" className="p-btn-primary" disabled={savingPass}>
              <KeyRound size={17} />
              <span>{savingPass ? 'Đang cập nhật...' : 'Đổi mật khẩu'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}