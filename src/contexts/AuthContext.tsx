import { disablePush } from "@/lib/push";
import { needsPassword, supabase } from "@/lib/supabase";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

type AuthValue = { user: User | null; loading: boolean; mustSetPassword: boolean; passwordSaved: () => void; signOut: () => Promise<void> };
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mustSetPassword, setMustSetPassword] = useState(needsPassword);
  const userId = useRef<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const next = session?.user ?? null;
      // Trocou de conta ou saiu: nada do usuário anterior pode continuar na memória.
      if (userId.current !== (next?.id ?? null)) client.clear();
      userId.current = next?.id ?? null;
      if (event === "PASSWORD_RECOVERY") setMustSetPassword(true);
      setUser(next);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  const value = useMemo<AuthValue>(() => ({
    user, loading, mustSetPassword,
    passwordSaved: () => setMustSetPassword(false),
    signOut: async () => { await disablePush().catch(() => undefined); await supabase.auth.signOut({ scope: "local" }); },
  }), [user, loading, mustSetPassword]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return context;
}
