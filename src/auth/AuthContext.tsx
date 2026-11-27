import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { api, registerUnauthorizedHandler } from '../api/client';

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
  provider?: 'google' | 'microsoft' | 'email';
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: (password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Restore authenticated session on app start via GET /api/auth/me
  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      try {
        const response = await api.get<{ user: User }>('/api/auth/me', { skipAuthRedirect: true });
        if (isMounted) {
          setUser(response.user);
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  // Register global 401 handler
  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setUser(null);
      if (window.location.pathname.startsWith('/app')) {
        window.location.href = '/login';
      }
    });

    return () => {
      registerUnauthorizedHandler(null);
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      const response = await api.post<{ user: User }>(
        '/api/auth/login',
        { email, password },
        { skipAuthRedirect: true },
      );
      setUser(response.user);
    } finally {
      setLoading(false);
    }
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    setLoading(true);
    try {
      const response = await api.post<{ user: User }>(
        '/api/auth/signup',
        { name, email, password },
        { skipAuthRedirect: true },
      );
      setUser(response.user);
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setLoading(true);
    try {
      await api.post('/api/auth/logout', {}, { skipAuthRedirect: true });
    } catch {
      // Ignore network errors on logout
    } finally {
      setUser(null);
      setLoading(false);
    }
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    setLoading(true);
    try {
      await api.delete('/api/account', { password });
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut();
  }, [signOut]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signIn,
        signUp,
        signOut,
        deleteAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

/**
 * Testing utility retained for unit test compatibility
 */
export class MockAuth {
  private readonly storageKey = 'subsaver:auth';

  getUser(): User | null {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return null;
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }

  async signIn(email: string, _password?: string, provider: 'google' | 'microsoft' | 'email' = 'email'): Promise<User> {
    const user: User = {
      id: `${provider.slice(0, 2)}_${Date.now().toString(36)}`,
      name: email.split('@')[0],
      email: email.trim(),
      provider,
    };
    localStorage.setItem(this.storageKey, JSON.stringify(user));
    return user;
  }

  async signUp(email: string, _password?: string, name?: string): Promise<User> {
    const user: User = {
      id: `em_${Date.now().toString(36)}`,
      name: name || email.split('@')[0],
      email: email.trim(),
      provider: 'email',
    };
    localStorage.setItem(this.storageKey, JSON.stringify(user));
    return user;
  }

  async signOut(): Promise<void> {
    localStorage.removeItem(this.storageKey);
  }
}
