import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { createContext, useContext, useMemo, useState } from "react";

type ProfileContextValue = { profiles: Profile[]; activeProfile: Profile | null; loading: boolean; error: Error | null; retry: () => void; setActiveProfileId: (id: number) => void };
const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const storageKey = `fyt-active-profile:${user?.id}`;
  const [activeId, setActiveId] = useState(() => Number(localStorage.getItem(storageKey)) || null);
  const { data, isLoading, error, refetch } = api.profiles.list.useQuery();

  const value = useMemo<ProfileContextValue>(() => {
    const profiles = data ?? [];
    return {
      profiles, error, loading: isLoading, retry: () => void refetch(),
      activeProfile: profiles.find(profile => profile.id === activeId) ?? profiles[0] ?? null,
      setActiveProfileId: id => { localStorage.setItem(storageKey, String(id)); setActiveId(id); },
    };
  }, [activeId, data, error, isLoading, refetch, storageKey]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error("useProfile deve ser usado dentro de ProfileProvider");
  return context;
}
