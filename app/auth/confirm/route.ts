import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { emails, sendEmail } from "@/lib/email";

const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "invite", "magiclink", "email_change"];

/** Confirma links enviados por e-mail (cadastro e recuperação de senha). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const nextParam = searchParams.get("next") ?? "/conta";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/conta";

  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      if ((type === "signup" || type === "email") && data.user?.email) {
        const name = (data.user.user_metadata?.full_name as string) || (data.user.user_metadata?.username as string) || "";
        void sendEmail({ email: data.user.email, name }, "Bem-vindo(a) à Prime Tech!", emails.welcome(name || "cliente"));
        return NextResponse.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}bemvindo=1`, origin));
      }
      return NextResponse.redirect(new URL(next, origin));
    }
    console.warn("[auth/confirm]", type, error.status, error.code, error.message);
  }
  return NextResponse.redirect(new URL("/entrar?erro=link-invalido", origin));
}
