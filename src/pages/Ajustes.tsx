import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { useProfile } from "@/contexts/ProfileContext";
import { PasswordForm } from "@/pages/Entrar";
import { SignOutEverywhere, TwoStep } from "@/components/Seguranca";
import ThemePicker from "@/components/ThemePicker";
import ImportBackup from "@/components/ImportBackup";
import { MenuPicker, TutorialSettings } from "@/components/Telas";
import { useAuth } from "@/contexts/AuthContext";
import { localDateKey } from "@shared/dates";
import { api } from "@/lib/api";
import { Download, Save, Trash2, UserRoundCog } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export default function Ajustes() {
  const { activeProfile, profiles } = useProfile();
  const { user } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [form, setForm] = useState({ name: "", birthDate: "", heightCm: "", initialWeightKg: "", experience: "beginner", shoulderPainLeft: 0, shoulderPainRight: 0, hasDiabetes: false, hasHypertension: false, hasShoulderBursitis: false, medicalClearance: false, fastingProfessionalClearance: false, medications: "", notes: "" });
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const update = api.profiles.update.useMutation({ onSuccess: () => { toast.success("Perfil atualizado."); }, onError: error => { toast.error(error.message); } });
  const deleteAll = api.profiles.deleteAll.useMutation({ onSuccess: () => { window.location.assign("/"); }, onError: error => { toast.error(error.message); } });

  useEffect(() => {
    if (!activeProfile) return;
    setForm({ name: activeProfile.name, birthDate: activeProfile.birthDate ?? "", heightCm: String(activeProfile.heightCm ?? ""), initialWeightKg: String(activeProfile.initialWeightKg ?? ""), experience: activeProfile.experience, shoulderPainLeft: activeProfile.shoulderPainLeft, shoulderPainRight: activeProfile.shoulderPainRight, hasDiabetes: activeProfile.hasDiabetes, hasHypertension: activeProfile.hasHypertension, hasShoulderBursitis: activeProfile.hasShoulderBursitis, medicalClearance: activeProfile.medicalClearance, fastingProfessionalClearance: activeProfile.fastingProfessionalClearance, medications: activeProfile.medications ?? "", notes: activeProfile.notes ?? "" });
  }, [activeProfile]);

  if (!activeProfile) return null;
  const saveProfile = () => update.mutate({ profileId: activeProfile.id, name: form.name, birthDate: form.birthDate || null, heightCm: form.heightCm ? Number(form.heightCm) : null, initialWeightKg: form.initialWeightKg ? Number(form.initialWeightKg) : null, experience: form.experience as "beginner" | "intermediate" | "advanced", shoulderPainLeft: form.shoulderPainLeft, shoulderPainRight: form.shoulderPainRight, hasDiabetes: form.hasDiabetes, hasHypertension: form.hasHypertension, hasShoulderBursitis: form.hasShoulderBursitis, medicalClearance: form.medicalClearance, fastingProfessionalClearance: form.fastingProfessionalClearance, medications: form.medications || null, notes: form.notes || null });
  const exportData = async () => {
    setExporting(true);
    const data = await api.profiles.exportAll().catch((error: Error) => { toast.error(error.message); }).finally(() => setExporting(false));
    if (!data) return;
    const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = `fyt-backup-${localDateKey()}.json`; anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Backup exportado para este dispositivo.");
  };

  return <div className="page-container space-y-7"><div><p className="eyebrow">Ajustes e privacidade</p><h2 className="text-3xl font-extrabold">Seu perfil, suas regras, seus dados</h2><p className="mt-2 max-w-3xl text-muted-foreground">Os dados ficam na sua conta e aparecem em qualquer aparelho em que você entrar.</p></div>
    <div className="grid gap-6 xl:grid-cols-[1fr_0.7fr]"><Card className="shadow-soft"><CardHeader><div className="flex items-center gap-2"><UserRoundCog className="h-5 w-5 text-primary" /><CardTitle>Perfil de {activeProfile.name}</CardTitle></div></CardHeader><CardContent className="space-y-5"><div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="profile-settings-name">Nome</Label><Input id="profile-settings-name" value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} /></div><div><Label htmlFor="profile-settings-birthdate">Data de nascimento</Label><Input id="profile-settings-birthdate" type="date" value={form.birthDate} onChange={event => setForm(current => ({ ...current, birthDate: event.target.value }))} /></div><div><Label htmlFor="profile-settings-height">Altura (cm)</Label><Input id="profile-settings-height" inputMode="decimal" value={form.heightCm} onChange={event => setForm(current => ({ ...current, heightCm: event.target.value }))} /></div><div><Label htmlFor="profile-settings-weight">Peso inicial (kg)</Label><Input id="profile-settings-weight" inputMode="decimal" value={form.initialWeightKg} onChange={event => setForm(current => ({ ...current, initialWeightKg: event.target.value }))} /></div><div className="sm:col-span-2"><Label htmlFor="profile-settings-experience">Experiência em musculação</Label><Select value={form.experience} onValueChange={value => setForm(current => ({ ...current, experience: value }))}><SelectTrigger id="profile-settings-experience"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="beginner">Iniciante / retorno</SelectItem><SelectItem value="intermediate">Intermediário</SelectItem><SelectItem value="advanced">Avançado</SelectItem></SelectContent></Select></div></div><div data-tour="ajustes-saude" className="space-y-5"><div className="grid gap-4 sm:grid-cols-2"><PainSlider label="Dor no ombro esquerdo" value={form.shoulderPainLeft} onChange={value => setForm(current => ({ ...current, shoulderPainLeft: value }))} /><PainSlider label="Dor no ombro direito" value={form.shoulderPainRight} onChange={value => setForm(current => ({ ...current, shoulderPainRight: value }))} /></div><div className="grid gap-3 sm:grid-cols-2">{[["hasDiabetes", "Diabetes"], ["hasHypertension", "Hipertensão"], ["hasShoulderBursitis", "Bursite nos ombros"], ["medicalClearance", "Liberado para musculação"], ["fastingProfessionalClearance", "Liberação específica para jejum>14h"]].map(([key, label]) => <label key={key} className="flex items-start gap-3 rounded-2xl border p-4 text-sm"><Checkbox checked={Boolean(form[key as keyof typeof form])} onCheckedChange={value => setForm(current => ({ ...current, [key]: value === true }))} /><span>{label}</span></label>)}</div></div><div><Label htmlFor="profile-settings-medications">Medicamentos atuais</Label><Textarea id="profile-settings-medications" value={form.medications} onChange={event => setForm(current => ({ ...current, medications: event.target.value }))} placeholder="Confira sempre se a lista continua atual" /></div><div><Label htmlFor="profile-settings-notes">Observações do perfil</Label><Textarea id="profile-settings-notes" value={form.notes} onChange={event => setForm(current => ({ ...current, notes: event.target.value }))} /></div><Button data-tour="ajustes-salvar" className="w-full" size="lg" onClick={saveProfile} disabled={update.isPending}><Save className="h-4 w-4" /> Salvar perfil</Button></CardContent></Card>
      <div className="space-y-5"><Card><CardHeader><CardTitle>Aparência</CardTitle></CardHeader><CardContent className="space-y-3"><ThemePicker name="tema-ajustes" /><p className="text-sm text-muted-foreground">Vale só para este aparelho. “Auto” acompanha o modo claro ou escuro do sistema.</p></CardContent></Card><MenuPicker /><TutorialSettings /><Card data-tour="ajustes-conta"><CardHeader><CardTitle>Conta</CardTitle></CardHeader><CardContent className="space-y-4"><p className="break-all text-sm text-muted-foreground">Você entrou como <strong className="text-foreground">{user?.email}</strong>.</p><details><summary className="cursor-pointer text-sm font-semibold text-primary">Trocar senha</summary><div className="mt-4"><PasswordForm askCurrent action="Salvar nova senha" onSaved={() => {}} /></div></details><TwoStep /><SignOutEverywhere /></CardContent></Card><Card className="shadow-soft"><CardHeader><CardTitle>Perfis familiares</CardTitle></CardHeader><CardContent><p className="mb-4 text-sm text-muted-foreground">{profiles.length} perfil(is) na sua conta. Use “Novo perfil” no menu para adicionar familiares sem misturar históricos.</p><div className="space-y-2">{profiles.map(profile => <div key={profile.id} className="flex items-center justify-between rounded-xl bg-muted/45 p-3"><span className="font-semibold">{profile.name}</span>{profile.id === activeProfile.id && <Badge>Ativo</Badge>}</div>)}</div></CardContent></Card><Card data-tour="ajustes-copia"><CardHeader><CardTitle>Portabilidade</CardTitle></CardHeader><CardContent className="space-y-3"><p className="text-sm leading-relaxed text-muted-foreground">O arquivo inclui perfis, medidas, atividades, metas, treinos com séries e sintomas, jejuns, marmitas e histórico de saúde. Os PDFs dos exames não entram no arquivo: guarde os originais. Importar o mesmo arquivo de novo não duplica nada.</p><Button variant="outline" className="w-full" onClick={exportData} disabled={exporting}><Download className="h-4 w-4" /> {exporting ? "Preparando…" : "Exportar todos os dados"}</Button><ImportBackup className="w-full" /></CardContent></Card><Card className="border-destructive/25"><CardHeader><CardTitle className="text-destructive">Zona de risco</CardTitle></CardHeader><CardContent><p className="mb-4 text-sm text-muted-foreground">A exclusão remove todos os perfis e históricos da sua conta. O login continua existindo. Não pode ser desfeita sem backup.</p><Button variant="destructive" className="w-full" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Excluir todos os dados</Button></CardContent></Card></div>
    </div>
    <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}><DialogContent><DialogHeader><DialogTitle>Excluir todos os dados?</DialogTitle></DialogHeader><Alert variant="destructive"><Trash2 className="h-4 w-4" /><AlertTitle>Ação irreversível</AlertTitle><AlertDescription>Exporte um backup antes de continuar. Digite APAGAR para confirmar.</AlertDescription></Alert><Input value={deleteConfirmation} onChange={event => setDeleteConfirmation(event.target.value)} placeholder="APAGAR" /><Button variant="destructive" disabled={deleteConfirmation !== "APAGAR" || deleteAll.isPending} onClick={() => deleteAll.mutate()}>Excluir definitivamente</Button></DialogContent></Dialog>
  </div>;
}

function PainSlider({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) { return <div className="rounded-2xl border p-4"><div className="mb-3 flex justify-between text-sm"><Label>{label}</Label><strong>{value}/10</strong></div><Slider aria-label={label} aria-valuetext={`${value} de 10`} value={[value]} onValueChange={values => onChange(values[0] ?? 0)} max={10} step={1} /></div>; }
