import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { api } from '../services/api';

const AuthContext = createContext();

const ADMIN_EMAILS = ['abhilash.120308@gmail.com', 'admin@rajafoods.in', 'admin@spotfood.in'];

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('rajafoods_user') || localStorage.getItem('spotfood_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [isOrdersModalOpen, setIsOrdersModalOpen] = useState(false);

  // Helper to extract clean user object from Supabase Auth User + Profile
  const formatUser = useCallback((authUser, profileData = null) => {
    if (!authUser) return null;

    const email = (authUser.email || '').toLowerCase().trim();
    const isAdminEmail = ADMIN_EMAILS.includes(email);
    const assignedRole = isAdminEmail
      ? 'admin'
      : (profileData?.role || authUser.user_metadata?.role || 'customer');

    const name =
      profileData?.name ||
      authUser.user_metadata?.full_name ||
      authUser.user_metadata?.name ||
      authUser.user_metadata?.user_name ||
      email.split('@')[0] ||
      'Customer';

    const phone =
      profileData?.phone ||
      authUser.user_metadata?.phone ||
      '';

    const avatarUrl =
      profileData?.avatar_url ||
      authUser.user_metadata?.avatar_url ||
      authUser.user_metadata?.picture ||
      null;

    return {
      id: authUser.id,
      name,
      email,
      phone,
      role: assignedRole,
      avatarUrl,
      provider: authUser.app_metadata?.provider || 'email',
    };
  }, []);

  // Fetch or sync public.profiles row
  const fetchUserProfile = useCallback(async (authUser) => {
    if (!supabase || !authUser) return null;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.warn('[Supabase Auth] Profile query note:', error.message);
      }

      if (data) return data;

      // If profiles table exists but row is missing, insert it gracefully
      const formatted = formatUser(authUser);
      const { data: newProfile } = await supabase
        .from('profiles')
        .insert([
          {
            id: authUser.id,
            name: formatted.name,
            email: formatted.email,
            phone: formatted.phone,
            role: formatted.role,
          },
        ])
        .select()
        .maybeSingle();

      return newProfile || null;
    } catch (e) {
      console.warn('[Supabase Auth] Profile fetch fallback:', e.message);
      return null;
    }
  }, [formatUser]);

  // Handle active session update
  const syncSessionUser = useCallback(async (activeSession) => {
    if (!activeSession?.user) {
      setSession(null);
      // Only clear if not in fallback offline mode
      if (user && !user.id?.startsWith('usr-local-')) {
        setUser(null);
      }
      return;
    }

    setSession(activeSession);
    const profile = await fetchUserProfile(activeSession.user);
    const formatted = formatUser(activeSession.user, profile);
    setUser(formatted);
  }, [fetchUserProfile, formatUser, user]);

  // Initial session restoration and listener
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      if (isSupabaseConfigured() && supabase) {
        try {
          const { data, error } = await supabase.auth.getSession();
          if (error) {
            console.warn('[Supabase Auth] Get session warning:', error.message);
          }
          if (mounted && data?.session) {
            await syncSessionUser(data.session);
          }
        } catch (err) {
          console.warn('[Supabase Auth] Session init error:', err.message);
        }
      }
      if (mounted) setAuthLoading(false);
    };

    initAuth();

    // Set up auth state change subscriber
    let subscription = null;
    if (isSupabaseConfigured() && supabase) {
      const { data } = supabase.auth.onAuthStateChange(async (event, currentSession) => {
        if (!mounted) return;

        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          if (currentSession) {
            await syncSessionUser(currentSession);
          }
        } else if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
        }
      });
      subscription = data?.subscription;
    }

    return () => {
      mounted = false;
      if (subscription?.unsubscribe) {
        subscription.unsubscribe();
      }
    };
  }, [syncSessionUser]);

  // Persist user in localStorage for fast re-hydration
  useEffect(() => {
    if (user) {
      localStorage.setItem('rajafoods_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('rajafoods_user');
      localStorage.removeItem('spotfood_user');
    }
  }, [user]);

  /**
   * Log in with Email & Password via Supabase Auth
   */
  const login = async (email, password) => {
    const cleanEmail = (email || '').trim().toLowerCase();

    // 1. Try Supabase Auth first if configured
    if (isSupabaseConfigured() && supabase) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          // If Supabase returns invalid login, check if developer demo credentials
          if (
            (cleanEmail === 'admin@rajafoods.in' || cleanEmail === 'admin@spotfood.in') &&
            password === 'admin123'
          ) {
            const adminUser = {
              id: 'usr-local-admin',
              name: "Raja's Foods Master Admin",
              email: 'admin@rajafoods.in',
              role: 'admin',
              phone: '+91 78010 48676',
            };
            setUser(adminUser);
            api.setToken('mock_jwt_token_admin');
            return { success: true, user: adminUser };
          }

          if (
            (cleanEmail === 'customer@rajafoods.in' || cleanEmail === 'customer@spotfood.in') &&
            password === 'customer123'
          ) {
            const custUser = {
              id: 'usr-local-customer',
              name: 'Rahul Sharma',
              email: 'customer@rajafoods.in',
              role: 'customer',
              phone: '+91 99887 76655',
            };
            setUser(custUser);
            api.setToken('mock_jwt_token_customer');
            return { success: true, user: custUser };
          }

          return { success: false, message: error.message };
        }

        if (data?.user) {
          const profile = await fetchUserProfile(data.user);
          const formatted = formatUser(data.user, profile);
          setUser(formatted);
          setSession(data.session);
          return { success: true, user: formatted };
        }
      } catch (err) {
        console.warn('[Supabase Auth] Login exception:', err.message);
      }
    }

    // 2. Local Fallback for Demo / Offline mode
    if ((cleanEmail === 'admin@rajafoods.in' || cleanEmail === 'admin@spotfood.in') && password === 'admin123') {
      const adminUser = {
        id: 'usr-local-admin',
        name: "Raja's Foods Master Admin",
        email: 'admin@rajafoods.in',
        role: 'admin',
        phone: '+91 78010 48676',
      };
      setUser(adminUser);
      api.setToken('mock_jwt_token_admin');
      return { success: true, user: adminUser };
    }

    if ((cleanEmail === 'customer@rajafoods.in' || cleanEmail === 'customer@spotfood.in') && password === 'customer123') {
      const custUser = {
        id: 'usr-local-customer',
        name: 'Rahul Sharma',
        email: 'customer@rajafoods.in',
        role: 'customer',
        phone: '+91 99887 76655',
      };
      setUser(custUser);
      api.setToken('mock_jwt_token_customer');
      return { success: true, user: custUser };
    }

    if (cleanEmail && password.length >= 6) {
      const isAdm = ADMIN_EMAILS.includes(cleanEmail) || cleanEmail.includes('admin');
      const dynamicUser = {
        id: 'usr-local-' + Date.now(),
        name: cleanEmail.split('@')[0],
        email: cleanEmail,
        role: isAdm ? 'admin' : 'customer',
        phone: '+91 98765 43210',
      };
      setUser(dynamicUser);
      return { success: true, user: dynamicUser };
    }

    return { success: false, message: 'Invalid credentials. Password must be at least 6 characters.' };
  };

  /**
   * Register with Email & Password via Supabase Auth
   */
  const register = async (name, email, password, phone = '') => {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();

    if (!cleanEmail || !cleanName) {
      return { success: false, message: 'Name and email are required.' };
    }
    if (!password || password.length < 6) {
      return { success: false, message: 'Password must be at least 6 characters.' };
    }

    // 1. Register with Supabase Auth
    if (isSupabaseConfigured() && supabase) {
      try {
        const isAdm = ADMIN_EMAILS.includes(cleanEmail);
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              full_name: cleanName,
              name: cleanName,
              phone: phone.trim(),
              role: isAdm ? 'admin' : 'customer',
            },
          },
        });

        if (error) {
          return { success: false, message: error.message };
        }

        if (data?.user) {
          // If session is returned immediately (confirm email disabled or instant signup)
          if (data.session) {
            setSession(data.session);
            const profile = await fetchUserProfile(data.user);
            const formatted = formatUser(data.user, profile);
            setUser(formatted);
            return { success: true, user: formatted, requiresConfirmation: false };
          }

          // In case Supabase requires email verification
          return {
            success: true,
            user: {
              id: data.user.id,
              name: cleanName,
              email: cleanEmail,
              phone,
              role: isAdm ? 'admin' : 'customer',
            },
            requiresConfirmation: true,
            message: 'Registration successful! Please check your email inbox to confirm your account.',
          };
        }
      } catch (err) {
        console.warn('[Supabase Auth] SignUp exception:', err.message);
      }
    }

    // 2. Fallback local registration
    const isAdm = ADMIN_EMAILS.includes(cleanEmail);
    const newUser = {
      id: 'usr-local-' + Date.now(),
      name: cleanName,
      email: cleanEmail,
      phone: phone.trim() || '',
      role: isAdm ? 'admin' : 'customer',
    };
    setUser(newUser);
    return { success: true, user: newUser, requiresConfirmation: false };
  };

  /**
   * Sign In with Google OAuth via Supabase
   */
  const loginWithGoogle = async () => {
    if (!isSupabaseConfigured() || !supabase) {
      return { success: false, message: 'Supabase is not configured yet.' };
    }

    try {
      const redirectUrl = window.location.origin;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        return { success: false, message: error.message };
      }
      return { success: true, data };
    } catch (err) {
      return { success: false, message: err.message || 'Google sign in failed.' };
    }
  };

  /**
   * Sign Out from Supabase Auth & Clear Session
   */
  const logout = async () => {
    try {
      if (isSupabaseConfigured() && supabase) {
        await supabase.auth.signOut();
      }
    } catch (e) {
      console.warn('[Supabase Auth] SignOut error:', e.message);
    } finally {
      setUser(null);
      setSession(null);
      api.setToken(null);
      localStorage.removeItem('rajafoods_user');
      localStorage.removeItem('rajafoods_token');
      localStorage.removeItem('spotfood_user');
      localStorage.removeItem('spotfood_token');
    }
  };

  const isAdmin = Boolean(
    user && (user.role === 'admin' || ADMIN_EMAILS.includes((user.email || '').toLowerCase()))
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAdmin,
        authLoading,
        login,
        register,
        loginWithGoogle,
        logout,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isAdminModalOpen,
        setIsAdminModalOpen,
        isOrdersModalOpen,
        setIsOrdersModalOpen,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
export default AuthContext;
