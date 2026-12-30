import { api } from "@/lib/api";
import { disablePush } from "@/lib/push";
import { needsPassword, supabase } from "@/lib/supabase";
import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

type AuthValue = { user: User | null; loading: boolean; mustSetPassword: boolean; mustEnterCode: boolean; passwordSaved: () => void; signOut: () => Promise<void>; signOutEverywhere: () => Promise<void> };
const AuthContext = createContext<AuthValue | null>(null);

/** A conta tem duas etapas e esta sessão só passou pela senha. O banco também recusa os dados até o código ser aceito. */
function codeMissing(session: Session | null) {
  if (!session?.user.factors?.some(factor => factor.status === "verified")) return false;
  const claims = JSON.parse(atob(session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { aal?: string };
  return claims.aal !== "aal2";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const client = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mustSetPassword, setMustSetPassword] = useState(needsPassword);
  const [mustEnterCode, setMustEnterCode] = useState(false);
  const userId = useRef<string | null>(null);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      const next = session?.user ?? null;
      // Trocou de conta ou saiu: nada do usuário anterior pode continuar na memória.
      if (userId.current !== (next?.id ?? null)) client.clear();
      userId.current = next?.id ?? null;
      if (event === "PASSWORD_RECOVERY") setMustSetPassword(true);
      setUser(next);
      setMustEnterCode(codeMissing(session));
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  const value = useMemo<AuthValue>(() => ({
    user, loading, mustSetPassword, mustEnterCode,
    passwordSaved: () => setMustSetPassword(false),
    signOut: async () => { await disablePush().catch(() => undefined); await supabase.auth.signOut({ scope: "local" }); },
    signOutEverywhere: async () => {
      await disablePush().catch(() => undefined);
      await api.push.removeAll();
      const { error } = await supabase.auth.signOut({ scope: "global" });
      if (error) throw new Error("Não foi possível sair dos aparelhos. Verifique a internet e tente de novo.");
    },
  }), [user, loading, mustSetPassword, mustEnterCode]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return context;
}
