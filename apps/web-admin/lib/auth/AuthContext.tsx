"use client";

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { AuthUser } from '@/lib/api/auth';
import { getAuthToken, handleAuthFailure } from '@/lib/api/auth';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, user: AuthUser, rememberMe?: boolean) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ROLE_REDIRECT: Record<string, string> = {
  SUPER_ADMIN: '/super-admin/dashboard',
  CLUB_ADMIN: '/organizer-admin/dashboard',
  PLAYER: '/app/home',
  MARKER: '/app/scoring',
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // Restore session on mount
  useEffect(() => {
    const checkAuth = () => {
      try {
        const storedUser = localStorage.getItem('oc_user');
        
        if (storedUser) {
          setUser(JSON.parse(storedUser));
        }
      } catch {
        // ignore
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();

    // Sync across tabs
    const syncAuth = (e: StorageEvent) => {
      if (e.key === 'oc_user') {
        if (!e.newValue) {
          setUser(null);
          router.replace('/login');
        } else {
          setUser(JSON.parse(e.newValue));
        }
      }
    };

    window.addEventListener('storage', syncAuth);
    return () => window.removeEventListener('storage', syncAuth);
  }, [router]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    let inFlight = false;
    let lastPingAt = 0;

    const ping = async (force = false) => {
      if (cancelled) return;
      if (inFlight) return;
      const now = Date.now();
      if (!force && now - lastPingAt < 15000) return;
      inFlight = true;
      lastPingAt = now;
      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          method: 'GET',
          credentials: 'include',
          cache: 'no-store',
        });
        if (!res.ok) {
          await handleAuthFailure(res);
        } else {
          const freshUser = await res.json();
          const storedStr = localStorage.getItem('oc_user');
          const freshStr = JSON.stringify(freshUser);
          if (storedStr !== freshStr) {
            localStorage.setItem('oc_user', freshStr);
            setUser(freshUser);
          }
        }
      } catch {
        // ignore transient network errors
      } finally {
        inFlight = false;
      }
    };

    ping(true);
    const id = window.setInterval(() => {
      if (document.hidden) return;
      ping(false);
    }, 60000);

    const onFocus = () => ping(false);
    const onVisibility = () => {
      if (!document.hidden) ping(false);
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      window.clearInterval(id);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [user]);

  const login = (token: string, user: AuthUser, rememberMe: boolean = false) => {
    localStorage.setItem('oc_user', JSON.stringify(user));
    
    setUser(user);
    setIsLoading(false);
    // Use replace to prevent the login page from staying in history
    router.replace(ROLE_REDIRECT[user.role] ?? '/');
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await fetch(`${API_BASE}/auth/logout`, { method: 'POST', credentials: 'include' });
    } catch {
      // ignore
    }
    localStorage.removeItem('oc_user');
    setUser(null);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
