import Link from "next/link";
import { LogoMark } from "@/components/logo";

export default function NotFound() {
  return (
    <div className="container-pt grid min-h-[60vh] place-items-center text-center">
      <div>
        <LogoMark size={64} className="mx-auto" />
        <p className="display mt-6 text-7xl font-bold text-brand-500">404</p>
        <h1 className="mt-2 text-2xl font-bold">Página não encontrada</h1>
        <p className="mt-2 text-muted">O conteúdo que você procura não existe ou foi removido.</p>
        <Link href="/catalogo" className="btn btn-primary mt-6">
          Ver catálogo
        </Link>
      </div>
    </div>
  );
}
