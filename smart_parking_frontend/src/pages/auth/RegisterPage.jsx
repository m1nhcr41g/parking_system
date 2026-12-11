import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Car, Eye, EyeOff, QrCode, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { authApi } from '../../api/auth.api';
import './Auth.css';
import loginHeroImg from '../../assets/login.jpg';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (formData.password !== formData.confirmPassword) {
      return setErrorMsg('Mật khẩu xác nhận không khớp!');
    }

    setLoading(true);
    try {
      await authApi.register({
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
      });

      toast.success('Đăng ký tài khoản thành công! Vui lòng đăng nhập.');
      navigate('/login');
    } catch (error) {
      const msg =
        error.response?.data?.error?.message ||
        error.response?.data?.message ||
        'Đăng ký thất bại, vui lòng kiểm tra lại thông tin';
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
                src={loginHeroImg}
                alt="Smart Parking Logo"
                className="parking-hero-img"
            />
        </div>

        <h2 className="brand-tagline">
          <span>Trải nghiệm bãi đỗ xe hiện đại, đặt chỗ mọi lúc.</span>
          An toàn và minh bạch.
        </h2>
      </div>

      {/* Cột phải */}
      <div className="login-right">
        <div className="login-form-box">
          <h1 className="login-title">Đăng ký</h1>
          <p className="login-subtitle">
            Tạo tài khoản thành viên để quản lý phương tiện và đặt chỗ đỗ xe thông minh.
          </p>

          {errorMsg && <div className="error-alert">{errorMsg}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Họ và tên</label>
              <input
                type="text"
                required
                placeholder="Nguyễn Văn A"
                className="form-input"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                required
                placeholder="example@gmail.com"
                className="form-input"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Số điện thoại</label>
              <input
                type="tel"
                required
                placeholder="0912345678"
                className="form-input"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Mật khẩu</label>
              <div className="input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Tối thiểu 6 ký tự"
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

            <div className="form-group">
              <label className="form-label">Xác nhận mật khẩu</label>
              <input
                type="password"
                required
                placeholder="Nhập lại mật khẩu"
                className="form-input"
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
              />
            </div>

            <button type="submit" className="submit-btn" disabled={loading}>
              {loading ? 'Đang tạo tài khoản...' : 'Sign Up'}
            </button>
          </form>

          <div className="register-footer">
            Bạn đã có tài khoản? <Link to="/login">Đăng nhập</Link>
          </div>
        </div>
      </div>
    </div>
  );
}