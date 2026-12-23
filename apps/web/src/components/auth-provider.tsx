"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase/client";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  configured: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // Memory-only persistence means every fresh load starts signed out; render immediately with zero blocking splash screen.
  const [loading, setLoading] = useState(false);
  const configured = isFirebaseConfigured();

  useEffect(() => {
    if (!configured) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    try {
      const auth = getFirebaseAuth();
      unsubscribe = onAuthStateChanged(
        auth,
        (nextUser) => {
          if (!active) return;
          setUser(nextUser);
          setLoading(false);
        },
        () => {
          if (!active) return;
          setUser(null);
          setLoading(false);
        },
      );
    } catch {
      if (active) setLoading(false);
    }
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [configured]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    configured,
    signOut: async () => {
      if (configured) await firebaseSignOut(getFirebaseAuth());
      setUser(null);
    },
  }), [user, loading, configured]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAirbaseAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAirbaseAuth must be used inside AuthProvider.");
  return context;
}
