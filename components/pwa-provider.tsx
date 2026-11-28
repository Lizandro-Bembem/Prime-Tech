"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useToast } from "./toast";
import { isIOS, isStandalone, syncPushSubscription } from "@/lib/push-client";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PwaCtx {
  canInstall: boolean;
  installed: boolean;
  iosInstructions: boolean;
  install: () => Promise<void>;
}

const Ctx = createContext<PwaCtx>({ canInstall: false, installed: false, iosInstructions: false, install: async () => {} });

/**
 * Registra o service worker, avisa quando há nova versão (estratégia de
 * atualização controlada pelo usuário), gerencia a instalação do app e
 * evita zoom acidental por pinça somente no app instalado.
 */
export function PwaProvider({ children, userId }: { children: ReactNode; userId: string | null }) {
  const toast = useToast();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIOS() && !isStandalone());

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      toast("App instalado! Procure a Prime Tech na sua tela inicial.");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // Bloqueia apenas o gesto de pinça no modo app (iOS/Android standalone)
    const blockGesture = (e: Event) => {
      if (isStandalone()) e.preventDefault();
    };
    const blockPinch = (e: TouchEvent) => {
      if (isStandalone() && e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener("gesturestart", blockGesture, { passive: false });
    document.addEventListener("touchmove", blockPinch, { passive: false });

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      document.removeEventListener("gesturestart", blockGesture);
      document.removeEventListener("touchmove", blockPinch);
    };
  }, [toast]);

  // Service worker + atualização
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    // Recarrega apenas quando o usuário pediu a atualização (não na primeira instalação)
    let updateRequested = false;
    let refreshing = false;
    const onControllerChange = () => {
      if (!updateRequested || refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const promptUpdate = (worker: ServiceWorker) =>
      toast("Nova versão do app disponível.", "info", {
        label: "Atualizar",
        onClick: () => {
          updateRequested = true;
          worker.postMessage({ type: "SKIP_WAITING" });
        },
      });

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const nw = reg.installing;
          nw?.addEventListener("statechange", () => {
            if (nw.state === "installed" && navigator.serviceWorker.controller) promptUpdate(nw);
          });
        });
        // Verifica atualizações ao voltar para o app e a cada hora
        const check = () => reg.update().catch(() => {});
        document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
        setInterval(check, 60 * 60 * 1000);
      })
      .catch((e) => console.warn("[sw] falha no registro", e));

    return () => navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
  }, [toast]);

  // Vincula a inscrição push à conta após login
  useEffect(() => {
    if (userId) void syncPushSubscription();
  }, [userId]);

  const install = useCallback(async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  }, [deferred]);

  return (
    <Ctx.Provider value={{ canInstall: !!deferred && !installed, installed, iosInstructions: ios && !installed, install }}>
      {children}
    </Ctx.Provider>
  );
}

export const usePwa = () => useContext(Ctx);
