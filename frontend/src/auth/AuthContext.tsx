import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { getToken, login as apiLogin, setToken } from '../api/client';

interface AuthContextValue {
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState<string | null>(getToken());

  const login = async (email: string, password: string) => {
    const accessToken = await apiLogin(email, password);
    setToken(accessToken);
    setTokenState(accessToken);
  };

  const logout = () => {
    setToken(null);
    setTokenState(null);
  };

  return (
    <AuthContext.Provider
      value={{ isAuthenticated: Boolean(token), login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
