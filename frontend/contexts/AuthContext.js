// File: frontend/contexts/AuthContext.js
// [CHANGED] Robust API base resolution + explicit logs
// [CHANGED] updateDescription: guaranteed Authorization header, clear logging,
//           and persist returned user so UI doesn't revert.

import React, { createContext, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';

const AuthContext = createContext();

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};

function resolveApiBase() {
  if (process.env.EXPO_PUBLIC_API_URL) {
    const v = process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '') + '/api';
    console.log('[AuthContext] Using EXPO_PUBLIC_API_URL:', v);
    return v;
  }
  const host =
    Constants?.expoGoConfig?.debuggerHost?.split(':')[0] ||
    Constants?.manifest2?.extra?.expoClient?.host ||
    Constants?.manifest?.debuggerHost?.split(':')[0];

  const base = host ? `http://${host}:3000/api` : 'http://127.0.0.1:3000/api';
  console.log('[AuthContext] Resolved API base:', base);
  return base;
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const router = useRouter();

  const API_BASE_URL = resolveApiBase();

  useEffect(() => {
    (async () => {
      try {
        const [storedToken, storedUser] = await Promise.all([
          AsyncStorage.getItem('token'),
          AsyncStorage.getItem('user'),
        ]);
        if (storedToken && storedUser) {
          console.log('[AuthContext] Bootstrapped token and user from storage');
          setToken(storedToken);
          setUser(JSON.parse(storedUser));
        } else {
          console.log('[AuthContext] No stored auth found');
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const login = async (email, password) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: (email || '').trim().toLowerCase(), password }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Login failed' };

  setUser(data.user);
  setToken(data.token);
  await AsyncStorage.setItem('token', data.token);
  await AsyncStorage.setItem('user', JSON.stringify(data.user));
  // return the user for callers that want to inspect newly-authenticated user
  return { success: true, user: data.user };
    } catch (e) {
      return { success: false, error: 'Network error' };
    }
  };

  const signup = async (firstName, lastName, email, password, role = 'member') => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: (firstName || '').trim(),
          lastName: (lastName || '').trim(),
          email: (email || '').trim().toLowerCase(),
          password,
          role,
        }),
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data?.error || 'Signup failed' };

  setUser(data.user);
  setToken(data.token);
  await AsyncStorage.setItem('token', data.token);
  await AsyncStorage.setItem('user', JSON.stringify(data.user));
  // return created user so callers can redirect to profile immediately
  return { success: true, user: data.user };
    } catch {
      return { success: false, error: 'Network error' };
    }
  };

    const refreshProfile = async () => {
      try {
        let authToken = token || (await AsyncStorage.getItem('token'));
        if (!authToken) return { success: false, error: 'Not authenticated' };
        if (!token) setToken(authToken);

        const res = await fetch(`${API_BASE_URL}/auth/profile`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) return { success: false, error: 'Failed to refresh profile' };
        const data = await res.json();
        if (data?.user) {
          setUser(data.user);
          await AsyncStorage.setItem('user', JSON.stringify(data.user));
        }
        return { success: true, user: data?.user };
      } catch (e) {
        return { success: false, error: 'Network error' };
      }
    };

  const logout = async () => {
    try {
      await Promise.all([AsyncStorage.removeItem('token'), AsyncStorage.removeItem('user')]);
    } finally {
      console.log('[AuthContext] logout: cleared storage and state');
      setUser(null);
      setToken(null);
      try {
        // Ensure we always navigate to the login screen after logout
        if (router && typeof router.replace === 'function') router.replace('/(tabs)/login');
      } catch (e) {
        console.warn('Logout redirect failed', e);
      }
    }
  };

  const updateDescription = async (description) => {
    try {
      let authToken = token;
      if (!authToken) {
        authToken = await AsyncStorage.getItem('token');
        if (authToken) setToken(authToken);
      }
      if (!authToken) {
        console.log('[AuthContext] updateDescription aborted: missing token');
        return { success: false, error: 'Not authenticated. Please log in again.' };
      }

      console.log('[AuthContext] PUT /auth/description ->', `${API_BASE_URL}/auth/description`);
      const res = await fetch(`${API_BASE_URL}/auth/description`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ description }),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        // ignore parse error; data stays null
      }

      console.log('[AuthContext] updateDescription status:', res.status, 'body:', data);

      if (!res.ok) {
        const msg = data?.error || `Failed (${res.status})`;
        return { success: false, error: msg };
      }

      if (data?.user) {
        setUser(data.user);
        await AsyncStorage.setItem('user', JSON.stringify(data.user));
      }
      return { success: true, user: data?.user };
    } catch (e) {
      console.log('[AuthContext] updateDescription error:', e?.message || e);
      return { success: false, error: 'Network error' };
    }
  };

  const updateInterests = async (interests) => {
    try {
      // guard the input
      const safe = Array.isArray(interests) ? interests : [];
      let authToken = token || (await AsyncStorage.getItem('token'));
      if (authToken && !token) setToken(authToken);
      if (!authToken) {
        return { success: false, error: 'Not authenticated. Please log in again.' };
      }

      const res = await fetch(`${API_BASE_URL}/auth/interests`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ interests: safe }),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        // ignore
      }

      if (!res.ok) {
        return { success: false, error: data?.error || `Failed (${res.status})` };
      }

      if (data?.user) {
        setUser(data.user);
        await AsyncStorage.setItem('user', JSON.stringify(data.user));
      }
      return { success: true, user: data?.user };
    } catch {
      return { success: false, error: 'Network error' };
    }
  };
  
   const updateLinks = async ({ github = '', linkedin = '' }) => {
    try {
      let authToken = token || (await AsyncStorage.getItem('token'));
      if (!authToken) return { success: false, error: 'Not authenticated.' };

      const res = await fetch(`${API_BASE_URL}/auth/links`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ links: { github, linkedin } }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) return { success: false, error: data?.error || `Failed (${res.status})` };

      if (data?.user) {
        setUser(data.user);
        await AsyncStorage.setItem('user', JSON.stringify(data.user));
      }
      return { success: true, user: data?.user };
    } catch {
      return { success: false, error: 'Network error' };
    }
  };

  // ====== NEW: free-form skills (array of strings) ======
  const updateSkills = async (skills) => {
    try {
      const safe = Array.isArray(skills)
        ? Array.from(new Set(skills.map((s) => String(s).trim()).filter(Boolean))).slice(0, 60)
        : [];

      let authToken = token || (await AsyncStorage.getItem('token'));
      if (!authToken) return { success: false, error: 'Not authenticated.' };

      const res = await fetch(`${API_BASE_URL}/auth/skills`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ skills: safe }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) return { success: false, error: data?.error || `Failed (${res.status})` };

      if (data?.user) {
        setUser(data.user);
        await AsyncStorage.setItem('user', JSON.stringify(data.user));
      }
      return { success: true, user: data?.user };
    } catch {
      return { success: false, error: 'Network error' };
    }
  };

  const updateProfilePhoto = async ({ url, key }) => {
    try {
      const trimmedUrl = typeof url === 'string' ? url.trim() : '';
      const trimmedKey = typeof key === 'string' ? key.trim() : '';
      if (!trimmedUrl) {
        return { success: false, error: 'Photo URL missing' };
      }

      let authToken = token || (await AsyncStorage.getItem('token'));
      if (!authToken) return { success: false, error: 'Not authenticated.' };
      if (!token) setToken(authToken);

      const res = await fetch(`${API_BASE_URL}/auth/photo`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          url: trimmedUrl,
          key: trimmedKey || undefined,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        return { success: false, error: data?.error || `Failed (${res.status})` };
      }

      let nextUser = data?.user;
      if (!nextUser) {
        nextUser = {
          ...(user || {}),
          pfp: trimmedUrl,
        };
        if (trimmedKey) nextUser.pfpKey = trimmedKey;
      }

      setUser(nextUser);
      await AsyncStorage.setItem('user', JSON.stringify(nextUser));

      return { success: true, user: nextUser };
    } catch (e) {
      return { success: false, error: 'Network error' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        // convenience flags
        isAdmin: !!(user && user.role === 'admin'),
        isCIOLeader: !!(user && user.role === 'cio_exec'),
        isAuthenticated: !!user,
        login,
        signup,
        logout,
        refreshProfile,
        updateDescription,
        updateInterests,
        updateLinks,          
        updateSkills,
        updateProfilePhoto,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};