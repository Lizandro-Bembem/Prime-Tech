import "server-only";
import { sendNotification } from "web-push";
import { VAPID_PUBLIC_KEY } from "@/lib/env";
import { serverEnv } from "@/lib/server-env";

export const isPushConfigured = () => Boolean(VAPID_PUBLIC_KEY && serverEnv.vapidPrivateKey && serverEnv.vapidSubject);

export interface PushPayload {
  title: string;
  body: string;
  image?: string | null;
  url?: string | null;
  tag?: string;
}

export interface PushTarget {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export type PushOutcome = { id: string; ok: true } | { id: string; ok: false; gone: boolean; status?: number };

export async function sendPush(target: PushTarget, payload: PushPayload): Promise<PushOutcome> {
  try {
    await sendNotification(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      JSON.stringify(payload),
      {
        TTL: 60 * 60 * 12,
        urgency: "normal",
        vapidDetails: {
          subject: serverEnv.vapidSubject,
          publicKey: VAPID_PUBLIC_KEY,
          privateKey: serverEnv.vapidPrivateKey,
        },
      },
    );
    return { id: target.id, ok: true };
  } catch (e: unknown) {
    const status = (e as { statusCode?: number }).statusCode;
    // 404/410: inscrição expirada ou removida pelo navegador
    return { id: target.id, ok: false, gone: status === 404 || status === 410, status };
  }
}

/** Envia em lotes para não abrir conexões demais de uma vez. */
export async function sendPushBatch(targets: PushTarget[], payload: PushPayload, concurrency = 25): Promise<PushOutcome[]> {
  const out: PushOutcome[] = [];
  for (let i = 0; i < targets.length; i += concurrency) {
    const chunk = targets.slice(i, i + concurrency);
    out.push(...(await Promise.all(chunk.map((t) => sendPush(t, payload)))));
  }
  return out;
}
