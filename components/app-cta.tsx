"use client";
import { useEffect, useState } from "react";
import { Icon } from "./icons";
import { usePwa } from "./pwa-provider";
import { useToast } from "./toast";
import { getPushState, subscribePush, unsubscribePush, type PushState } from "@/lib/push-client";

export function PushToggle({ className = "" }: { className?: string }) {
  const toast = useToast();
  const [state, setState] = useState<PushState | "loading">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPushState().then(setState).catch(() => setState("unsupported"));
  }, []);

  const toggle = async () => {
    setBusy(true);
    try {
      if (state === "subscribed") {
        setState(await unsubscribePush());
        toast("Notificações desativadas neste dispositivo.", "info");
      } else {
        const s = await subscribePush();
        setState(s);
        if (s === "subscribed") toast("Pronto! Você vai receber as promoções da Prime Tech.");
        else if (s === "denied") toast("Permissão negada. Libere as notificações nas configurações do navegador.", "error");
      }
    } catch {
      toast("Não foi possível ativar as notificações agora.", "error");
    } finally {
      setBusy(false);
    }
  };

  if (state === "loading") return <div className={`skeleton h-[46px] w-56 rounded-xl ${className}`} />;
  if (state === "unsupported") return <p className={`text-sm text-subtle ${className}`}>Este navegador não suporta notificações.</p>;
  if (state === "unconfigured") return <p className={`text-sm text-subtle ${className}`}>Notificações ainda não configuradas pela loja.</p>;
  if (state === "ios-needs-install")
    return (
      <p className={`text-sm text-muted ${className}`}>
        No iPhone, instale o app (Compartilhar → <b>Adicionar à Tela de Início</b>) e abra por ele para ativar as notificações.
      </p>
    );
  if (state === "denied")
    return <p className={`text-sm text-brand-300 ${className}`}>Notificações bloqueadas. Libere nas configurações do navegador para este site.</p>;

  return (
    <button className={`btn ${state === "subscribed" ? "btn-ghost" : "btn-gold"} ${className}`} onClick={toggle} disabled={busy} aria-pressed={state === "subscribed"}>
      <Icon name="bell" size={18} />
      {state === "subscribed" ? "Notificações ativadas" : "Ativar notificações"}
    </button>
  );
}

export function InstallButton({ className = "" }: { className?: string }) {
  const { canInstall, installed, iosInstructions, install } = usePwa();
  const [showIos, setShowIos] = useState(false);
  if (installed) return null;
  if (canInstall)
    return (
      <button className={`btn btn-primary ${className}`} onClick={install}>
        <Icon name="download" size={18} /> Instalar app
      </button>
    );
  if (iosInstructions)
    return (
      <div className={className}>
        <button className="btn btn-primary" onClick={() => setShowIos((s) => !s)} aria-expanded={showIos}>
          <Icon name="download" size={18} /> Instalar no iPhone
        </button>
        {showIos && (
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Toque em <b>Compartilhar</b> na barra do Safari.</li>
            <li>Escolha <b>Adicionar à Tela de Início</b>.</li>
            <li>Toque em <b>Adicionar</b>.</li>
          </ol>
        )}
      </div>
    );
  return null;
}

export function AppCta() {
  return (
    <div className="card relative overflow-hidden p-6 md:p-10">
      <div aria-hidden className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-[radial-gradient(closest-side,rgb(194_18_28/.32),transparent)]" />
      <div className="relative grid items-center gap-6 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="eyebrow">App Prime Tech</p>
          <h2 className="section-title mt-2">
            Promoções direto <span className="text-brand-500">no seu celular</span>
          </h2>
          <p className="mt-3 max-w-lg text-muted">
            Instale o app na tela inicial e ative as notificações para ser o primeiro a saber das ofertas, novidades e avisos da loja.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 md:justify-end">
          <InstallButton />
          <PushToggle />
        </div>
      </div>
    </div>
  );
}
