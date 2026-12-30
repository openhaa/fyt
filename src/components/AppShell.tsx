import ThemePicker from "@/components/ThemePicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import { alwaysInMenu, navigation } from "@/lib/navigation";
import { review, setRoute, watch } from "@/tutorial/engine";
import { closePrefs, openPrefs, usePrefs } from "@/tutorial/store";
import { CircleHelp, LogOut, Menu, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Link, useLocation } from "wouter";

function ProfileSelect() {
  const { profiles, activeProfile, setActiveProfileId } = useProfile();
  return <Select value={String(activeProfile?.id)} onValueChange={value => setActiveProfileId(Number(value))}>
    <SelectTrigger className="w-full font-semibold" aria-label="Perfil ativo"><SelectValue /></SelectTrigger>
    <SelectContent>{profiles.map(profile => <SelectItem key={profile.id} value={String(profile.id)}>{profile.name}</SelectItem>)}</SelectContent>
  </Select>;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { signOut, user } = useAuth();
  const { activeProfile, setActiveProfileId } = useProfile();
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [menu, setMenu] = useState(false);
  const createProfile = api.profiles.create.useMutation({
    onSuccess: profile => { setActiveProfileId(profile.id); setName(""); setCreating(false); },
    onError: error => toast.error(error.message),
  });
  const openCreate = () => { setMenu(false); setCreating(true); };
  const { hidden } = usePrefs().menu;
  // Telas escondidas em Ajustes saem só do menu: os dados ficam e os atalhos entre telas continuam abrindo.
  const shown = navigation.filter(item => alwaysInMenu.includes(item.path) || !hidden.includes(item.path)), bar = shown.slice(0, 4), rest = shown.slice(4);
  const inMenu = !bar.some(item => item.path === location);

  const userId = user!.id;
  useEffect(() => {
    void openPrefs(userId);
    const stop = watch();
    return () => { stop(); closePrefs(); };
  }, [userId]);
  useEffect(() => setRoute(location), [location]);

  return <div className="min-h-dvh">
    <aside className="print:hidden fixed inset-y-0 left-0 z-40 hidden w-64 flex-col overflow-y-auto border-r bg-sidebar lg:flex">
      <Link href="/" className="block px-5 py-6"><img src="/brand/fyt-horizontal.webp" alt="fyt" width={1000} height={573} className="brand-logo h-auto w-44" /></Link>
      <div data-tour="perfil" className="space-y-2 px-4 pb-5"><p className="eyebrow">Perfil ativo</p><ProfileSelect /></div>
      <nav data-tour="menu-lateral" aria-label="Principal" className="flex-1 space-y-1 px-3">
        {shown.map(item => <Link key={item.path} href={item.path} aria-current={location === item.path ? "page" : undefined} className={`nav-item ${location === item.path ? "nav-item-active" : ""}`}><item.icon className="h-[18px] w-[18px]" /><span>{item.label}</span></Link>)}
      </nav>
      <div className="space-y-2 p-4">
        <ThemePicker name="tema-menu" />
        <Button variant="outline" className="w-full justify-start" onClick={openCreate}><Plus className="h-4 w-4" /> Novo perfil</Button>
        <Button variant="ghost" className="w-full justify-start" onClick={() => void signOut()}><LogOut className="h-4 w-4" /> Sair</Button>
      </div>
    </aside>

    <div className="lg:pl-64 print:p-0">
      <header className="print:hidden app-header sticky top-0 z-30 flex items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-xl lg:px-8">
        <Link href="/" className="lg:hidden"><img src="/brand/fyt-emblema.webp" alt="fyt" className="brand-logo h-10 w-auto" /></Link>
        <div className="min-w-0"><p className="truncate text-xs font-semibold text-muted-foreground">Olá, {activeProfile?.name}</p><h1 className="text-lg font-bold leading-tight">{navigation.find(item => item.path === location)?.label ?? "fyt"}</h1></div>
        <Button variant="outline" size="sm" data-tour="como-usar" className="ml-auto h-9" onClick={review}><CircleHelp className="hidden sm:block" /> Como usar</Button>
      </header>
      <main className="p-4 pb-28 lg:p-8 print:p-0">{children}</main>
    </div>

    <nav data-tour="barra" aria-label="Principal" style={{ gridTemplateColumns: `repeat(${bar.length + 1}, minmax(0, 1fr))` }} className="print:hidden mobile-nav fixed inset-x-0 bottom-0 z-40 grid border-t bg-background/95 px-1 backdrop-blur-xl lg:hidden">
      {bar.map(item => <Link key={item.path} href={item.path} aria-current={location === item.path ? "page" : undefined} className={`mobile-nav-item ${location === item.path ? "text-emphasis" : "text-muted-foreground"}`}><item.icon className="h-5 w-5" /><span>{item.label}</span></Link>)}
      <button type="button" data-tour="mais" aria-haspopup="dialog" onClick={() => setMenu(true)} className={`mobile-nav-item ${inMenu ? "text-emphasis" : "text-muted-foreground"}`}><Menu className="h-5 w-5" /><span>Mais</span></button>
    </nav>

    <Dialog open={menu} onOpenChange={setMenu}><DialogContent guide="menu-mais">
      <DialogHeader><DialogTitle>Mais</DialogTitle><DialogDescription className="sr-only">Outras telas, perfis e saída da conta</DialogDescription></DialogHeader>
      {rest.length > 0 && <div data-tour="outras-telas" className="grid grid-cols-2 gap-2">{rest.map(item => <Link key={item.path} href={item.path} onClick={() => setMenu(false)} className={`flex items-center gap-3 rounded-xl border p-4 text-sm font-semibold ${location === item.path ? "border-emphasis" : ""}`}><item.icon className="h-5 w-5 text-highlight" />{item.label}</Link>)}</div>}
      <div data-tour="perfil" className="space-y-2"><Label>Perfil ativo</Label><ProfileSelect /></div>
      <div data-tour="aparencia" className="space-y-2"><p className="text-sm font-medium">Aparência</p><ThemePicker name="tema-mais" /></div>
      <div className="grid grid-cols-2 gap-2"><Button variant="outline" data-tour="novo-perfil" onClick={openCreate}><Plus className="h-4 w-4" /> Novo perfil</Button><Button variant="outline" onClick={() => void signOut()}><LogOut className="h-4 w-4" /> Sair</Button></div>
    </DialogContent></Dialog>

    <Dialog open={creating} onOpenChange={setCreating}><DialogContent guide="novo-perfil-form">
      <DialogHeader><DialogTitle>Criar perfil familiar</DialogTitle><DialogDescription>Cada perfil tem histórico separado, dentro da sua conta.</DialogDescription></DialogHeader>
      <form className="space-y-3" onSubmit={event => { event.preventDefault(); createProfile.mutate({ name: name.trim() }); }}>
        <Label htmlFor="profile-name">Nome</Label><Input id="profile-name" maxLength={120} value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: Maria" />
        <Button type="submit" className="w-full" disabled={!name.trim() || createProfile.isPending}>Criar perfil</Button>
      </form>
    </DialogContent></Dialog>
  </div>;
}
