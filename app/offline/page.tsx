import { LogoMark } from "@/components/logo";

export const metadata = { title: "Sem conexão", robots: { index: false } };
export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <div className="container-pt grid min-h-[70vh] place-items-center text-center">
      <div>
        <LogoMark size={72} className="mx-auto" />
        <h1 className="display mt-6 text-4xl">Você está offline</h1>
        <p className="mx-auto mt-3 max-w-sm text-muted">
          Verifique sua conexão com a internet. As páginas que você já visitou continuam disponíveis.
        </p>
        <a href="/" className="btn btn-primary mt-6">
          Tentar novamente
        </a>
      </div>
    </div>
  );
}
