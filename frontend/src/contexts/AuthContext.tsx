import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { getMe, login, register, User } from "@/services/api";

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  login: (user_id: string, password: string) => Promise<void>;
  register: (data: { user_id: string; email?: string; tier?: "basic" | "pro"; password: string }) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadUser = async () => {
      try {
        const u = await getMe();
        setUser(u);
      } catch {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };
    loadUser();
  }, []);

  const doLogin = async (user_id: string, password: string) => {
    const res = await login({ user_id, password });
    localStorage.setItem("mnl_token", res.access_token);
    setUser(res.user);
  };

  const doRegister = async (data: {
    user_id: string;
    email?: string;
    tier?: "basic" | "pro";
    password: string;
  }) => {
    const u = await register(data);
    localStorage.setItem("mnl_token", u.user_id);
    setUser(u);
  };

  const doLogout = () => {
    localStorage.removeItem("mnl_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login: doLogin, register: doRegister, logout: doLogout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
