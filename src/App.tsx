import AppShell from "@/components/AppShell";
import ErrorBoundary from "@/components/ErrorBoundary";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ProfileProvider, useProfile } from "@/contexts/ProfileContext";
import { EnterCode, Login, SetPassword } from "@/pages/Entrar";
import NotFound from "@/pages/NotFound";
import PrimeiroPerfil from "@/pages/PrimeiroPerfil";
import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";

const Home = lazy(() => import("@/pages/Home"));
const Treino = lazy(() => import("@/pages/Treino"));
const Jejum = lazy(() => import("@/pages/Jejum"));
const Corpo = lazy(() => import("@/pages/Corpo"));
const Atividade = lazy(() => import("@/pages/Atividade"));
const Metas = lazy(() => import("@/pages/Metas"));
const Marmitas = lazy(() => import("@/pages/Marmitas"));
const Saude = lazy(() => import("@/pages/Saude"));
const Tratamento = lazy(() => import("@/pages/Tratamento"));
const Ajustes = lazy(() => import("@/pages/Ajustes"));

function Splash() {
  return <div className="flex min-h-dvh items-center justify-center" role="status" aria-label="Carregando"><img src="/brand/fyt-emblema.webp" alt="" className="brand-logo h-28 w-auto animate-pulse" /></div>;
}

function Private() {
  const { activeProfile, loading, error, retry } = useProfile();
  if (loading) return <Splash />;
  if (error) return <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center"><p role="alert">{error.message}</p><Button onClick={retry}>Tentar de novo</Button></div>;
  if (!activeProfile) return <PrimeiroPerfil />;
  // A chave reinicia as telas ao trocar de perfil, para um formulário nunca misturar pessoas.
  return <AppShell><Suspense fallback={<div className="page-container"><div className="h-52 animate-pulse rounded-3xl bg-muted" /></div>}><Switch key={activeProfile.id}>
    <Route path="/" component={Home} />
    <Route path="/treino" component={Treino} />
    <Route path="/jejum" component={Jejum} />
    <Route path="/corpo" component={Corpo} />
    <Route path="/atividade" component={Atividade} />
    <Route path="/metas" component={Metas} />
    <Route path="/marmitas" component={Marmitas} />
    <Route path="/saude" component={Saude} />
    <Route path="/tratamento" component={Tratamento} />
    <Route path="/ajustes" component={Ajustes} />
    <Route component={NotFound} />
  </Switch></Suspense></AppShell>;
}

function Gate() {
  const { user, loading, mustSetPassword, mustEnterCode } = useAuth();
  if (loading) return <Splash />;
  if (!user) return <Login />;
  if (mustEnterCode) return <EnterCode />;
  if (mustSetPassword) return <SetPassword />;
  return <ProfileProvider key={user.id}><Private /></ProfileProvider>;
}

export default function App() {
  return <ErrorBoundary><TooltipProvider><AuthProvider><Gate /></AuthProvider><Toaster richColors position="top-center" /></TooltipProvider></ErrorBoundary>;
}
