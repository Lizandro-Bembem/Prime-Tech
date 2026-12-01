"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getBrowserClient } from "@/lib/supabase/client";

export interface CartItem {
  productId: string;
  quantity: number;
}

interface CartCtx {
  items: CartItem[];
  count: number;
  ready: boolean;
  add: (productId: string, qty?: number) => void;
  setQuantity: (productId: string, qty: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
}

const Ctx = createContext<CartCtx | null>(null);
const KEY = "pt-cart-v1";
const clamp = (n: number) => Math.max(1, Math.min(99, Math.floor(n)));

function readLocal(): CartItem[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as CartItem[]) : [];
    return Array.isArray(parsed) ? parsed.filter((i) => typeof i.productId === "string" && i.quantity > 0) : [];
  } catch {
    return [];
  }
}
function writeLocal(items: CartItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {
    /* armazenamento indisponível */
  }
}

/**
 * Carrinho: visitantes usam o armazenamento do navegador; clientes logados
 * têm o carrinho salvo no banco (RLS: cada um acessa só o próprio).
 */
export function CartProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const userRef = useRef(userId);
  userRef.current = userId;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const local = readLocal();
      const supabase = getBrowserClient();
      if (!userId || !supabase) {
        if (!cancelled) {
          setItems(local);
          setReady(true);
        }
        return;
      }
      const { data } = await supabase.from("cart_items").select("product_id, quantity").eq("user_id", userId);
      const merged = new Map<string, number>();
      for (const r of (data ?? []) as { product_id: string; quantity: number }[]) merged.set(r.product_id, r.quantity);
      if (local.length) {
        for (const i of local) merged.set(i.productId, clamp((merged.get(i.productId) ?? 0) + i.quantity));
        const rows = local.map((i) => ({ user_id: userId, product_id: i.productId, quantity: merged.get(i.productId)! }));
        const { error } = await supabase.from("cart_items").upsert(rows, { onConflict: "user_id,product_id" });
        if (error) {
          // Um produto que não existe mais faz o lote inteiro falhar: salva item por item
          // e descarta só os que o banco recusar, sem perder o resto do carrinho.
          const results = await Promise.all(rows.map((r) => supabase.from("cart_items").upsert(r, { onConflict: "user_id,product_id" })));
          results.forEach((res, idx) => {
            if (res.error) merged.delete(rows[idx].product_id);
          });
        }
        writeLocal([]);
      }
      if (!cancelled) {
        setItems([...merged].map(([productId, quantity]) => ({ productId, quantity })));
        setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const persist = useCallback((next: CartItem[], changed: CartItem[], removed: string[] = []) => {
    const supabase = getBrowserClient();
    const uid = userRef.current;
    if (!uid || !supabase) {
      writeLocal(next);
      return;
    }
    // As consultas do Supabase só executam quando o resultado é aguardado (.then)
    const report = ({ error }: { error: { message: string } | null }) => {
      if (error) console.error("[carrinho] falha ao sincronizar:", error.message);
    };
    if (changed.length)
      supabase
        .from("cart_items")
        .upsert(changed.map((i) => ({ user_id: uid, product_id: i.productId, quantity: i.quantity })), { onConflict: "user_id,product_id" })
        .then(report);
    if (removed.length) supabase.from("cart_items").delete().eq("user_id", uid).in("product_id", removed).then(report);
  }, []);

  const add = useCallback(
    (productId: string, qty = 1) =>
      setItems((cur) => {
        const existing = cur.find((i) => i.productId === productId);
        const item = { productId, quantity: clamp((existing?.quantity ?? 0) + qty) };
        const next = existing ? cur.map((i) => (i.productId === productId ? item : i)) : [...cur, item];
        persist(next, [item]);
        return next;
      }),
    [persist],
  );

  const setQuantity = useCallback(
    (productId: string, qty: number) =>
      setItems((cur) => {
        const item = { productId, quantity: clamp(qty) };
        const next = cur.map((i) => (i.productId === productId ? item : i));
        persist(next, [item]);
        return next;
      }),
    [persist],
  );

  const remove = useCallback(
    (productId: string) =>
      setItems((cur) => {
        const next = cur.filter((i) => i.productId !== productId);
        persist(next, [], [productId]);
        return next;
      }),
    [persist],
  );

  const clear = useCallback(
    () =>
      setItems((cur) => {
        persist([], [], cur.map((i) => i.productId));
        return [];
      }),
    [persist],
  );

  const value = useMemo<CartCtx>(
    () => ({ items, count: items.reduce((s, i) => s + i.quantity, 0), ready, add, setQuantity, remove, clear }),
    [items, ready, add, setQuantity, remove, clear],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCart fora do CartProvider");
  return c;
}
