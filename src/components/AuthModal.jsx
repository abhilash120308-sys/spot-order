import React, { useState } from 'react';
import { 
  X, 
  Lock, 
  Mail, 
  User, 
  Phone, 
  ShieldCheck, 
  Sparkles, 
  LogOut, 
  CheckCircle2, 
  ShoppingBag,
  LayoutDashboard,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SpotFoodLogo } from './SpotFoodLogo';

export const AuthModal = () => {
  const { 
    user, 
    isAdmin, 
    login, 
    register, 
    loginWithGoogle, 
    logout, 
    isAuthModalOpen, 
    setIsAuthModalOpen,
    setIsAdminModalOpen,
    setIsOrdersModalOpen
  } = useAuth();
  const { addToast } = useToast();

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
  });
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  if (!isAuthModalOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);

    try {
      if (mode === 'login') {
        const res = await login(formData.email, formData.password);
        if (res.success) {
          addToast(`👋 Welcome back, ${res.user.name}!`, 'success');
          setIsAuthModalOpen(false);
        } else {
          setError(res.message || 'Login failed. Please check your credentials.');
        }
      } else {
        if (!formData.name.trim()) {
          setError('Please enter your full name.');
          setLoading(false);
          return;
        }
        if (formData.password.length < 6) {
          setError('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }

        const res = await register(formData.name, formData.email, formData.password, formData.phone);
        if (res.success) {
          if (res.requiresConfirmation) {
            setInfoMessage(res.message || 'Account created! Please check your email to verify your address.');
            addToast('✉️ Please check your email to verify your account.', 'info');
          } else {
            addToast(`🎉 Welcome to Raja Foods, ${res.user.name}!`, 'success');
            setIsAuthModalOpen(false);
          }
        } else {
          setError(res.message || 'Registration failed.');
        }
      }
    } catch (err) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      const res = await loginWithGoogle();
      if (!res.success) {
        setError(res.message || 'Google sign in could not be completed.');
      }
    } catch (err) {
      setError(err.message || 'Google sign in failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleQuickLogin = async (email, pass) => {
    setFormData(prev => ({ ...prev, email, password: pass }));
    setError('');
    setLoading(true);
    const res = await login(email, pass);
    setLoading(false);
    if (res.success) {
      addToast(`Logged in as ${res.user.name} (${res.user.role})!`, 'success');
      setIsAuthModalOpen(false);
    } else {
      setError(res.message);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-black/80 backdrop-blur-md"
        onClick={() => setIsAuthModalOpen(false)}
      />

      <div className="relative w-full max-w-md bg-charcoal-900 border border-white/10 rounded-3xl shadow-2xl overflow-hidden z-10 animate-scale-up">
        
        {/* Header */}
        <div className="p-5 border-b border-white/10 bg-charcoal-850 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <SpotFoodLogo size="xs" showText={false} />
            <div>
              <h3 className="text-base font-bold font-display text-white">
                {user ? (
                  'Your Diner Profile'
                ) : mode === 'login' ? (
                  <>Sign In to <span className="text-metallic-gold">RAJA</span> <span className="text-neon-orange">FOODS</span></>
                ) : (
                  <>Create Account at <span className="text-metallic-gold">RAJA</span> <span className="text-neon-orange">FOODS</span></>
                )}
              </h3>
              <p className="text-[11px] text-gray-400">
                {user ? user.email : 'Order faster, track live meals & earn gourmet rewards'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsAuthModalOpen(false)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Logged in state view */}
        {user ? (
          <div className="p-6 space-y-5">
            <div className="flex items-center space-x-4 p-4 rounded-2xl bg-charcoal-800/80 border border-white/5">
              <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-fiery to-gold flex items-center justify-center text-charcoal-950 text-xl font-black font-display shadow-glow-orange flex-shrink-0">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.name} className="w-full h-full rounded-full object-cover" />
                ) : (
                  (user.name || 'U').charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center space-x-2">
                  <h4 className="text-base font-bold text-white truncate">{user.name}</h4>
                  {isAdmin && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-gold/20 text-gold border border-gold/40">
                      Admin
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-400 truncate">{user.email}</p>
                {user.phone && <p className="text-[11px] text-gray-400 mt-0.5">📞 {user.phone}</p>}
              </div>
            </div>

            {/* Quick Actions for Logged In User */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  setIsAuthModalOpen(false);
                  setIsOrdersModalOpen(true);
                }}
                className="flex items-center justify-center space-x-2 p-3 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-white/10 text-xs font-bold text-white hover:border-fiery/40 transition-all"
              >
                <ShoppingBag className="w-4 h-4 text-fiery" />
                <span>My Orders</span>
              </button>

              {isAdmin ? (
                <button
                  onClick={() => {
                    setIsAuthModalOpen(false);
                    setIsAdminModalOpen(true);
                  }}
                  className="flex items-center justify-center space-x-2 p-3 rounded-xl bg-gold/15 hover:bg-gold/25 border border-gold/40 text-xs font-bold text-gold transition-all shadow-glow-gold"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Admin Console</span>
                </button>
              ) : (
                <a
                  href="#reservation"
                  onClick={() => setIsAuthModalOpen(false)}
                  className="flex items-center justify-center space-x-2 p-3 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-white/10 text-xs font-bold text-gray-300 hover:text-white transition-all"
                >
                  <Sparkles className="w-4 h-4 text-gold" />
                  <span>Book Table</span>
                </a>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex gap-3">
              <button
                onClick={() => {
                  logout();
                  addToast('You have been logged out securely.', 'info');
                }}
                className="w-1/2 flex items-center justify-center space-x-2 py-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-950/80 text-rose-300 border border-rose-500/30 text-xs font-bold transition-all"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
              <button
                onClick={() => setIsAuthModalOpen(false)}
                className="w-1/2 py-2.5 rounded-xl bg-gradient-to-r from-fiery to-gold text-charcoal-950 text-xs font-black uppercase tracking-wider shadow-glow-orange"
              >
                Continue Dining
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            {/* Tab switch */}
            <div className="grid grid-cols-2 p-1 bg-charcoal-950 rounded-xl border border-white/5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setInfoMessage(''); }}
                className={`py-2 rounded-lg transition-all ${
                  mode === 'login' ? 'bg-fiery text-white shadow-md' : 'text-gray-400 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('register'); setError(''); setInfoMessage(''); }}
                className={`py-2 rounded-lg transition-all ${
                  mode === 'register' ? 'bg-fiery text-white shadow-md' : 'text-gray-400 hover:text-white'
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Google OAuth Button */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="w-full flex items-center justify-center space-x-3 py-2.5 px-4 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-white/15 text-xs font-bold text-white transition-all hover:border-gold/50 shadow-sm"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{googleLoading ? 'Connecting Google...' : 'Continue with Google'}</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-white/10" />
              <span className="flex-shrink mx-3 text-[10px] text-gray-500 uppercase tracking-widest font-bold">
                or email
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-500/40 text-xs text-rose-300 flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {infoMessage && (
              <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-xs text-emerald-300 flex items-start space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                <span>{infoMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' && (
                <div>
                  <label className="block text-[11px] font-semibold text-gray-300 mb-1">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      name="name"
                      required
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="e.g. Abhilash Reddy"
                      className="w-full bg-charcoal-950 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-fiery"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-gray-300 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                  <input
                    type="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="name@example.com"
                    className="w-full bg-charcoal-950 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-fiery"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-gray-300 mb-1">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                  <input
                    type="password"
                    name="password"
                    required
                    minLength={6}
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="•••••••• (min. 6 characters)"
                    className="w-full bg-charcoal-950 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-fiery"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-[11px] font-semibold text-gray-300 mb-1">Phone Number (Optional)</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      className="w-full bg-charcoal-950 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-fiery"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-fiery to-gold text-charcoal-950 font-black text-xs uppercase tracking-wider hover:shadow-glow-orange transition-all mt-2 disabled:opacity-50"
              >
                {loading ? 'Authenticating with Supabase...' : mode === 'login' ? 'Sign In to Account' : 'Create Account'}
              </button>
            </form>

            {/* Quick Demo One-Click Sign In */}
            <div className="pt-3 border-t border-white/10">
              <div className="text-[10px] text-gray-400 font-bold uppercase tracking-wider text-center mb-2">
                ⚡ Quick Demo One-Click Sign In
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickLogin('customer@rajafoods.in', 'customer123')}
                  className="p-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-white/5 text-[11px] font-semibold text-gray-300 hover:text-white transition-all text-center"
                >
                  👤 Diner Account
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickLogin('admin@rajafoods.in', 'admin123')}
                  className="p-2 rounded-xl bg-charcoal-800 hover:bg-charcoal-700 border border-gold/30 text-[11px] font-semibold text-gold hover:text-white transition-all text-center"
                >
                  👑 Admin Console
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
