import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { alwaysInMenu, navigation } from "@/lib/navigation";
import { forgetSkipped } from "@/tutorial/engine";
import { restartTutorial, setHidden, setTutorialOn, usePrefs } from "@/tutorial/store";
import { RotateCcw } from "lucide-react";
import { useLocation } from "wouter";

/** Esconder tira só do menu: não apaga dados, e os atalhos entre telas continuam abrindo. */
export function MenuPicker() {
  const { hidden } = usePrefs().menu;
  return <Card data-tour="ajustes-menu"><CardHeader><CardTitle>Funções no menu</CardTitle></CardHeader><CardContent className="space-y-3">
    <p className="text-sm text-muted-foreground">Desmarque o que não usa. A função some do menu, mas nada é apagado: é só marcar para voltar.</p>
    <div className="grid grid-cols-2 gap-2">{navigation.filter(item => !alwaysInMenu.includes(item.path)).map(item => <label key={item.path} className="flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium"><Checkbox checked={!hidden.includes(item.path)} onCheckedChange={value => setHidden(item.path, value !== true)} />{item.label}</label>)}</div>
  </CardContent></Card>;
}

export function TutorialSettings() {
  const { off } = usePrefs().tutorial;
  const [, navigate] = useLocation();
  return <Card data-tour="ajustes-tutorial"><CardHeader><CardTitle>Explicações das telas</CardTitle></CardHeader><CardContent className="space-y-4">
    <label className="flex items-center justify-between gap-3 text-sm"><span>Mostrar os balões no primeiro acesso de cada tela</span><Switch checked={!off} onCheckedChange={setTutorialOn} /></label>
    <Button variant="outline" className="w-full" onClick={() => { forgetSkipped(); restartTutorial(); navigate("/"); }}><RotateCcw className="h-4 w-4" /> Ver todas de novo</Button>
  </CardContent></Card>;
}
