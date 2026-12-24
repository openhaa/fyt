import { Button } from "@/components/ui/button";
import { Link } from "wouter";

export default function NotFound() {
  return <div className="page-container flex min-h-[60vh] flex-col items-center justify-center text-center">
    <p className="text-6xl font-extrabold text-brand-yellow">404</p>
    <h2 className="mt-3 text-2xl font-bold">Página não encontrada</h2>
    <p className="mt-2 text-muted-foreground">O endereço mudou ou não existe.</p>
    <Button asChild className="mt-6"><Link href="/">Voltar ao início</Link></Button>
  </div>;
}
