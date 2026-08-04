import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import api from '../api/axiosInstance';
import { useCompany } from './CompanyContext';

const AuthContext = createContext(null);
const INACTIVITY_TIMEOUT = 30 * 60 * 1000; // 30 minutes

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const inactivityTimer = useRef(null);
  const { updateCompany, clearCompany } = useCompany();

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {}
    localStorage.removeItem('hr_token');
    localStorage.removeItem('hr_user');
    clearCompany();
    setUser(null);
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
  }, [clearCompany]);

  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    inactivityTimer.current = setTimeout(() => {
      logout();
      window.location.href = '/login?reason=inactivity';
    }, INACTIVITY_TIMEOUT);
  }, [logout]);

  const startInactivityWatcher = useCallback(() => {
    const events = ['mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach((e) => window.addEventListener(e, resetInactivityTimer));
    resetInactivityTimer();
    return () => {
      events.forEach((e) => window.removeEventListener(e, resetInactivityTimer));
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
    };
  }, [resetInactivityTimer]);

  useEffect(() => {
    const token = localStorage.getItem('hr_token');
    const savedUser = localStorage.getItem('hr_user');
    if (token && savedUser) {
      setUser(JSON.parse(savedUser));
      api
        .get('/auth/me')
        .then((res) => {
          setUser(res.data.user);
          localStorage.setItem('hr_user', JSON.stringify(res.data.user));
          if (res.data.company) updateCompany(res.data.company);
        })
        .catch(() => logout())
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [logout, updateCompany]);

  useEffect(() => {
    if (user) return startInactivityWatcher();
  }, [user, startInactivityWatcher]);

  const login = async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    const data = res.data;
    if (data.requires2FA) return { requires2FA: true, userId: data.userId };
    const { token, user: userData, company } = data;
    localStorage.setItem('hr_token', token);
    localStorage.setItem('hr_user', JSON.stringify(userData));
    setUser(userData);
    if (company) updateCompany(company);
    return userData;
  };

  const verify2FA = async (userId, otp) => {
    const res = await api.post('/auth/verify-2fa', { userId, otp });
    const { token, user: userData, company } = res.data;
    localStorage.setItem('hr_token', token);
    localStorage.setItem('hr_user', JSON.stringify(userData));
    setUser(userData);
    if (company) updateCompany(company);
    return userData;
  };

  const refreshToken = async () => {
    try {
      const res = await api.post('/auth/refresh');
      const { token, user: userData, company } = res.data;
      localStorage.setItem('hr_token', token);
      localStorage.setItem('hr_user', JSON.stringify(userData));
      setUser(userData);
      if (company) updateCompany(company);
      return token;
    } catch {
      logout();
      return null;
    }
  };

  const isAdmin = () => user?.role === 'admin';
  const isHR = () => ['admin', 'hr_manager'].includes(user?.role);
  const isEmployee = () => user?.role === 'employee';

  return (
    <AuthContext.Provider
      value={{ user, loading, login, verify2FA, logout, refreshToken, isAdmin, isHR, isEmployee }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
