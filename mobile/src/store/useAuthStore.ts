import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '../api/client';

export type UserRole = 'client' | 'admin' | 'employee' | 'Grower' | string;

export interface User {
  id: string;
  email: string;
  name: string;
  companyName?: string;
  role: UserRole;
  approvalStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  avatarUrl?: string;
  mfaEnabled?: boolean;
  user_metadata?: {
    full_name?: string;
    role?: string;
    approvalStatus?: string;
  };
}

interface AuthState {
  user: User | null;
  session: { user: User } | null;
  token: string | null;
  role: UserRole;
  isLoggedIn: boolean;
  isInitialized: boolean;
  setSession: (user: User, token: string) => Promise<void>;
  updateUser: (user: Partial<User>) => Promise<void>;
  logout: () => Promise<void>;
  initialize: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  session: null,
  token: null,
  role: 'client',
  isLoggedIn: false,
  isInitialized: false,

  setSession: async (user, token) => {
    let finalName = user.name;
    let finalAvatar = user.avatarUrl;
    if (user.email) {
      try {
        const savedProfileStr = await AsyncStorage.getItem(`@saved_profile_${user.email.toLowerCase()}`);
        if (savedProfileStr) {
          const saved = JSON.parse(savedProfileStr);
          if (saved.name) finalName = saved.name;
          if (saved.avatarUrl !== undefined) finalAvatar = saved.avatarUrl;
        }
      } catch (e) {}
    }

    const enrichedUser: User = {
      ...user,
      name: finalName,
      avatarUrl: finalAvatar,
      user_metadata: {
        ...user.user_metadata,
        full_name: finalName,
        role: user.role,
        approvalStatus: user.approvalStatus
      }
    };
    await AsyncStorage.multiSet([
      ['@auth_token', token],
      ['@auth_user', JSON.stringify(enrichedUser)]
    ]);
    set({
      user: enrichedUser,
      session: { user: enrichedUser },
      token,
      isLoggedIn: true,
      role: enrichedUser.role
    });
  },

  updateUser: async (updates) => {
    set((state) => {
      if (!state.user) return state;
      const newUser = {
        ...state.user,
        ...updates,
        user_metadata: {
          ...state.user.user_metadata,
          full_name: updates.name || state.user.name,
          role: updates.role || state.user.role,
          approvalStatus: updates.approvalStatus || state.user.approvalStatus
        }
      };

      if (newUser.email) {
        AsyncStorage.multiSet([
          ['@auth_user', JSON.stringify(newUser)],
          [`@saved_profile_${newUser.email.toLowerCase()}`, JSON.stringify({ name: newUser.name, avatarUrl: newUser.avatarUrl })]
        ]).catch(console.error);
      } else {
        AsyncStorage.setItem('@auth_user', JSON.stringify(newUser)).catch(console.error);
      }

      return { user: newUser, session: { user: newUser } };
    });
  },

  logout: async () => {
    try {
      await apiClient('/auth/logout', { method: 'POST' });
    } catch (e) {
      // Non-blocking if offline
    }

    try {
      const allKeys = await AsyncStorage.getAllKeys();
      const keysToRemove = allKeys.filter(
        k =>
          k === '@auth_token' ||
          k === '@auth_user' ||
          k === 'userToken' ||
          k.startsWith('@cache_') ||
          k.startsWith('@cached_') ||
          k.startsWith('@saved_profile_') ||
          k === '@user_profile'
      );
      if (keysToRemove.length > 0) {
        await AsyncStorage.multiRemove(keysToRemove);
      }
      await AsyncStorage.removeItem('userToken');
      await AsyncStorage.removeItem('@auth_token');
      await AsyncStorage.removeItem('@auth_user');
    } catch (e) {
      console.warn('AsyncStorage logout warning:', e);
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const localKeys: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k) localKeys.push(k);
        }
        for (const k of localKeys) {
          if (
            k === '@auth_token' ||
            k === '@auth_user' ||
            k === 'userToken' ||
            k.startsWith('@cache_') ||
            k.startsWith('@cached_') ||
            k.startsWith('@saved_profile_') ||
            k === '@user_profile'
          ) {
            window.localStorage.removeItem(k);
          }
        }
      } catch (e) {}
    }
    set({ user: null, session: null, token: null, isLoggedIn: false, role: 'client' });
  },

  initialize: async () => {
    try {
      const [[, token], [, userStr]] = await AsyncStorage.multiGet(['@auth_token', '@auth_user']);
      if (token && userStr) {
        const user = JSON.parse(userStr) as User;
        set({
          user,
          session: { user },
          token,
          isLoggedIn: true,
          role: user.role,
          isInitialized: true
        });
        return;
      }
    } catch (error) {
      console.error('Failed to load auth state', error);
    }
    set({ isInitialized: true });
  }
}));
