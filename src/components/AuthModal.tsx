import React from 'react';
import { useTranslation } from 'react-i18next';
import { X, Mail, Lock, User as UserIcon, HelpCircle, CheckCircle } from 'lucide-react';
import { login, register, getSecurityQuestion, resetPassword, requestPasswordReset, verifyOTP } from '../services/api';
import { motion } from 'motion/react';

interface AuthModalProps {
  onClose: () => void;
  onSuccess: (user: any) => void;
}

type AuthMode = 'login' | 'register' | 'forgot_email' | 'forgot_reset' | 'otp_verify';

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, onSuccess }) => {
  const { t } = useTranslation();
  const [mode, setMode] = React.useState<AuthMode>('login');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [displayName, setDisplayName] = React.useState('');
  const [otpInput, setOtpInput] = React.useState('');
  
  // Security question state
  const [securityQuestion, setSecurityQuestion] = React.useState('What is your favorite travel destination?');
  const [securityAnswer, setSecurityAnswer] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
  const [retrievedQuestion, setRetrievedQuestion] = React.useState('');
  const [successMsg, setSuccessMsg] = React.useState('');

  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const handleOTPVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpInput) {
      setError('Vui lòng nhập mã OTP.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await verifyOTP(email, otpInput);
      setSuccessMsg(res.message || 'Xác thực tài khoản thành công! Bây giờ bạn đã có thể đăng nhập.');
      setMode('login');
      setOtpInput('');
    } catch (err: any) {
      setError(err.message || 'Xác thực mã OTP thất bại. Vui lòng kiểm tra lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Vui lòng cung cấp địa chỉ email.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await requestPasswordReset(email);
      setSuccessMsg(res.message || 'Yêu cầu khôi phục mật khẩu thành công! Vui lòng kiểm tra email của bạn để lấy liên kết thay đổi mật khẩu.');
      setEmail('');
    } catch (err: any) {
      setError(err.message || 'Không thể gửi yêu cầu đặt lại mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  const handleRetrieveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Please provide your email address.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await getSecurityQuestion(email);
      setRetrievedQuestion(res.securityQuestion);
      setMode('forgot_reset');
    } catch (err: any) {
      setError(err.message || 'Could not find security question for this email.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!securityAnswer || !newPassword || !confirmNewPassword) {
      setError('All fields are required.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await resetPassword({
        email,
        securityAnswer,
        newPassword,
      });
      setSuccessMsg('Your password has been successfully reset! You can now log in.');
      setMode('login');
      setPassword('');
      setError('');
    } catch (err: any) {
      setError(err.message || 'Verification failed. Password reset incomplete.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (mode === 'login') {
        const user = await login({ email, password });
        onSuccess(user);
        onClose();
      } else if (mode === 'register') {
        if (!securityQuestion || !securityAnswer) {
          setError('Security question and answer are required.');
          setLoading(false);
          return;
        }
        const data = await register({ 
          email, 
          password, 
          displayName, 
          securityQuestion, 
          securityAnswer 
        });
        setSuccessMsg(data.message || 'Đăng ký thành công! Hãy nhập mã OTP gồm 6 chữ số vừa được gửi tới email của bạn để kích hoạt tài khoản.');
        setMode('otp_verify');
        setPassword('');
        setError('');
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-full max-w-sm bg-white rounded-3xl border border-black/5 p-10 shadow-2xl relative"
      >
        <button onClick={onClose} className="absolute top-6 right-6 text-black/20 hover:text-black">
          <X className="h-6 w-6" />
        </button>

        <div className="text-center mb-8">
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-editorial-accent block mb-2">Member Access</span>
          <h2 className="text-3xl font-serif font-black tracking-tight leading-tight">
            {mode === 'login' && 'Welcome Back'}
            {mode === 'register' && 'Join the Journal'}
            {mode === 'forgot_email' && 'Recover Account'}
            {mode === 'forgot_reset' && 'Reset Password'}
            {mode === 'otp_verify' && 'Verify Account'}
          </h2>
        </div>

        {successMsg && (
          <div className="mb-6 bg-green-50 border border-green-200 rounded-xl p-4 flex gap-3 text-xs text-green-800 leading-relaxed font-serif">
            <CheckCircle className="h-5 w-5 shrink-0 text-green-600" />
            <span>{successMsg}</span>
          </div>
        )}

        {mode === 'otp_verify' ? (
          <form onSubmit={handleOTPVerify} className="space-y-6">
            <p className="text-xs text-black/50 font-serif leading-relaxed italic text-center">
              Nhập mã xác minh OTP gồm 6 chữ số vừa gửi tới hòm thư <strong>{email}</strong> của bạn để xác thực kích hoạt tài khoản.
            </p>
            
            <div className="relative">
              <input 
                type="text"
                placeholder="Mã OTP (6 chữ số)"
                required
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                className="w-full text-center py-3 bg-transparent border-b border-black text-lg tracking-[0.5em] focus:border-editorial-accent outline-none font-sans font-bold placeholder:text-black/20 placeholder:tracking-normal placeholder:text-sm"
              />
            </div>

            {error && <p className="text-red-500 text-[10px] font-bold uppercase tracking-widest text-center">{error}</p>}

            <button 
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-black text-white rounded-full text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent transition-all shadow-xl active:scale-95 disabled:opacity-30"
            >
              {loading ? 'Đang xác minh...' : 'Kích Hoạt Tài Khoản'}
            </button>

            <div className="text-center">
              <button 
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setSuccessMsg('');
                }}
                className="text-[9px] font-bold uppercase tracking-widest text-black/40 hover:text-black transition-colors"
              >
                Quay lại đăng nhập
              </button>
            </div>
          </form>
        ) : mode === 'forgot_email' ? (
          <form onSubmit={handleSendResetEmail} className="space-y-6">
            <p className="text-xs text-black/40 font-serif leading-relaxed italic text-center">
              Nhập địa chỉ email của bạn để nhận liên kết đặt lại mật khẩu mới được xác thực trực tiếp qua hòm thư điện tử.
            </p>
            
            <div className="relative">
              <Mail className="absolute left-0 top-3 h-4 w-4 text-black/20" />
              <input 
                type="email"
                placeholder="Email Address"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-8 py-3 bg-transparent border-b border-black/5 text-black placeholder:text-black/10 focus:border-editorial-accent outline-none transition-all"
              />
            </div>

            {error && <p className="text-red-500 text-[10px] font-bold uppercase tracking-widest text-center">{error}</p>}

            <button 
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-black text-white rounded-full text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent transition-all shadow-xl active:scale-95 disabled:opacity-30"
            >
              {loading ? 'Đang gửi...' : 'Gửi Link Đặt Lại'}
            </button>
          </form>
        ) : mode === 'forgot_reset' ? (
          <form onSubmit={handleResetPasswordSubmit} className="space-y-6">
            <div className="bg-gray-50 border border-black/5 rounded-2xl p-4 mb-4">
              <span className="text-[9px] font-bold uppercase tracking-widest text-black/30 block mb-2">Security Challenge</span>
              <p className="text-sm font-serif font-bold italic text-black">"{retrievedQuestion}"</p>
            </div>

            <div className="relative">
              <HelpCircle className="absolute left-0 top-3 h-4 w-4 text-black/20" />
              <input 
                type="text"
                placeholder="Your Answer"
                required
                value={securityAnswer}
                onChange={(e) => setSecurityAnswer(e.target.value)}
                className="w-full pl-8 py-3 bg-transparent border-b border-black/5 text-black placeholder:text-black/10 focus:border-editorial-accent outline-none transition-all"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-0 top-3 h-4 w-4 text-black/20" />
              <input 
                type="password"
                placeholder="New Password (min 6 char)"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pl-8 py-3 bg-transparent border-b border-black/5 text-black placeholder:text-black/10 focus:border-editorial-accent outline-none transition-all"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-0 top-3 h-4 w-4 text-black/20" />
              <input 
                type="password"
                placeholder="Confirm New Password"
                required
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full pl-8 py-3 bg-transparent border-b border-black/5 text-black placeholder:text-black/10 focus:border-editorial-accent outline-none transition-all"
              />
            </div>

            {error && <p className="text-red-500 text-[10px] font-bold uppercase tracking-widest text-center">{error}</p>}

            <button 
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-black text-white rounded-full text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent transition-all shadow-xl active:scale-95 disabled:opacity-30"
            >
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {mode === 'register' && (
              <div className="relative">
                <UserIcon className="absolute left-0 top-3 h-4 w-4 text-black/20" />
                <input 
                  type="text"
                  placeholder="Full Name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full pl-8 py-3 bg-transparent border-b border-black/5 text-black placeholder:text-black/10 focus:border-editorial-accent outline-none transition-all"
                />
              </div>
            )}
            
            <div className="relative">
              <Mail className="absolute left-0 top-3 h-4 w-4 text-black/20" />
              <input 
                type="email"
                placeholder="Email Address"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-8 py-3 bg-transparent border-b border-black/5 text-black placeholder:text-black/10 focus:border-editorial-accent outline-none transition-all"
              />
            </div>

            <div className="relative">
              <Lock className="absolute left-0 top-3 h-4 w-4 text-black/20" />
              <input 
                type="password"
                placeholder="Password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-8 py-3 bg-transparent border-b border-black/5 text-black placeholder:text-black/10 focus:border-editorial-accent outline-none transition-all"
              />
            </div>

            {mode === 'register' && (
              <div className="space-y-4 pt-2 border-t border-black/5 mt-4">
                <span className="text-[9px] font-bold uppercase tracking-widest text-black/40 block">Password Recovery Setup</span>
                <div className="relative">
                  <select 
                    value={securityQuestion}
                    onChange={(e) => setSecurityQuestion(e.target.value)}
                    className="w-full py-2 bg-transparent border-b border-black/5 text-xs text-black/70 focus:border-editorial-accent outline-none font-serif"
                  >
                    <option value="What is your favorite travel destination?">What is your favorite travel destination?</option>
                    <option value="What was your first vacation city?">What was your first vacation city?</option>
                    <option value="What is your dream holiday landmark?">What is your dream holiday landmark?</option>
                    <option value="What is the name of your first travel companion?">What is the name of your first travel companion?</option>
                  </select>
                </div>
                <div className="relative">
                  <HelpCircle className="absolute left-0 top-3 h-4 w-4 text-black/20" />
                  <input 
                    type="text"
                    placeholder="Your Security Answer"
                    required
                    value={securityAnswer}
                    onChange={(e) => setSecurityAnswer(e.target.value)}
                    className="w-full pl-8 py-3 bg-transparent border-b border-black/5 text-black placeholder:text-black/10 focus:border-editorial-accent outline-none transition-all"
                  />
                </div>
              </div>
            )}

            {error && <p className="text-red-500 text-[10px] font-bold uppercase tracking-widest text-center">{error}</p>}

            <button 
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-black text-white rounded-full text-[11px] font-bold uppercase tracking-widest hover:bg-editorial-accent transition-all shadow-xl active:scale-95 disabled:opacity-30"
            >
              {loading ? 'Processing...' : (mode === 'login' ? 'Sign In' : 'Create Account')}
            </button>
          </form>
        )}

        {mode === 'login' && (
          <div className="mt-4 text-center">
            <button 
              onClick={() => { setMode('forgot_email'); setError(''); setSuccessMsg(''); }}
              className="text-[9px] font-bold uppercase tracking-widest text-editorial-accent hover:text-black transition-colors"
            >
              Forgot Password? (Quên mật khẩu)
            </button>
          </div>
        )}

        <div className="mt-8 text-center pt-4 border-t border-black/5">
          <button 
            onClick={() => {
              setError('');
              setSuccessMsg('');
              if (mode === 'login') {
                setMode('register');
              } else {
                setMode('login');
              }
            }}
            className="text-[10px] font-bold uppercase tracking-widest text-black/30 hover:text-black transition-colors"
          >
            {mode === 'login' ? "Don't have an account? Sign Up" : "Already a member? Sign In"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

