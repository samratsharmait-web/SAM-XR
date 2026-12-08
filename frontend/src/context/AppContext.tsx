import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { api, post, setToken } from "../services/api";
import type { User } from "../services/types";
type State = {
  user: User | null;
  loading: boolean;
  setUser: (u: User | null) => void;
  signIn: (type: string, body: unknown) => Promise<void>;
  logout: () => Promise<void>;
  theme: string;
  toggleTheme: () => void;
  notify: (message: string) => void;
};
const Context = createContext<State>(null!);
export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(true),
    [theme, setTheme] = useState(localStorage.getItem("nail.theme") || "dark"),
    [toast, setToast] = useState("");
  useEffect(() => {
    if (sessionStorage.getItem("nail.session"))
      api<User>("/auth/profile")
        .then(setUser)
        .catch((e) => setToast(e.message))
        .finally(() => setLoading(false));
    else setLoading(false);
    const expired = () => {
      setUser(null);
      setToast("Your session ended. Sign in again to save your work.");
    };
    window.addEventListener("nail:session-expired", expired);
    return () => window.removeEventListener("nail:session-expired", expired);
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("nail.theme", theme);
  }, [theme]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 5000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  async function signIn(type: string, body: unknown) {
    const r = await post<{ access_token: string; user: User }>(
      `/auth/${type}`,
      body,
    );
    setToken(r.access_token);
    setUser(r.user);
  }
  async function logout() {
    try {
      await post("/auth/logout", {});
    } finally {
      setToken(null);
      setUser(null);
    }
  }
  return (
    <Context.Provider
      value={{
        user,
        loading,
        setUser,
        signIn,
        logout,
        theme,
        toggleTheme: () => setTheme(theme === "dark" ? "light" : "dark"),
        notify: setToast,
      }}
    >
      {children}
      {toast && (
        <div className="toast" role="status">
          {toast}
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            ×
          </button>
        </div>
      )}
    </Context.Provider>
  );
}
export const useApp = () => useContext(Context);
