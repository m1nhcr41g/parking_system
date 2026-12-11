import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Car, Eye, EyeOff, QrCode, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../../api/auth.api';
import { useAuthStore } from '../../stores/useAuthStore';
import './Auth.css';
import loginHeroImg from '../../assets/login.jpg';

export default function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const res = await authApi.login(formData);
      const { user, accessToken, refreshToken } = res.data.data || res.data;

      setAuth(user, accessToken, refreshToken);
      toast.success(`Chào mừng ${user.fullName || 'bạn'} quay trở lại!`);

      const role = user.role?.toUpperCase();
      if (role === 'ADMIN') navigate('/admin/dashboard');
      else if (role === 'STAFF') navigate('/staff/incidents');
      else navigate('/customer/dashboard');
    } catch (error) {
      const msg =
        error.response?.data?.error?.message ||
        error.response?.data?.message ||
        'Email hoặc mật khẩu không chính xác';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrapper">
      {/* Cột trái */}
      <div className="login-left">
        <div className="brand-header">
          <div className="brand-logo-badge">
            <Car size={24} />
          </div>
          <span>SMART PARKING</span>
        </div>

        <div className="illustration-box">
            <img
                src={loginHeroImg}alt="Smart Parking Logo"className="parking-hero-img"
            />
        </div>

        <h2 className="brand-tagline">
          <span>Đỗ xe thông minh mỗi ngày, quản lý hành trình dễ dàng.</span>
          Nhanh chóng qua từng lượt chạm.
        </h2>
      </div>

      {/* Cột phải */}
      <div className="login-right">
        <div className="login-form-box">
          <h1 className="login-title">Đăng nhập</h1>
          <p className="login-subtitle">
            Chào mừng bạn đã quay trở lại. Truy cập vé xe SmartPass và lịch sử gửi xe của bạn.
          </p>

          {errorMsg && <div className="error-alert">{errorMsg}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email</label>
              <div className="input-wrapper">
                <input
                  type="email"
                  required
                  placeholder="Enter your email"
                  className="form-input"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Mật khẩu</label>
              <div className="input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••••••"
                  className="form-input"
                  style={{ paddingRight: '40px' }}
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
                <button
                  type="button"
                  className="toggle-password-btn"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="forgot-row">
              <Link to="/forgot-password" className="forgot-link">
                Quên mật khẩu?
              </Link>
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? 'Đang đăng nhập...' : 'Sign In'}
            </button>
          </form>

          <div className="register-footer">
            Bạn chưa có tài khoản? <Link to="/register">Đăng ký</Link>
          </div>
        </div>
      </div>
    </div>
  );
}