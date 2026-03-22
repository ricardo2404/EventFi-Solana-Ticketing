import { createContext, useContext, useState, ReactNode } from "react";

type User = {
  username: string;
  role: "cliente" | "organizador" | "admin";
};

interface AuthContextType {
  user: User | null;
  login: (username: string, role: User["role"]) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

// 🔥 AQUÍ ESTÁ LA MAGIA QUE QUITA LAS LÍNEAS ROJAS 🔥
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de un AuthProvider");
  }
  return context;
};

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);

  const login = (username: string, role: User["role"]) => {
    setUser({ username, role });
  };

  const logout = () => setUser(null);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}