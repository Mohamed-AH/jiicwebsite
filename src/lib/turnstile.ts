import { env } from "cloudflare:workers";

/** Turnstile is optional: with no keys set, forms work without it (set both before launch). */
export function turnstileSiteKey(): string | null {
  return ((env as any).TURNSTILE_SITE_KEY as string | undefined) || null;
}

export async function turnstileOk(form: FormData, ip: string | null): Promise<boolean> {
  const secret = (env as any).TURNSTILE_SECRET as string | undefined;
  if (!secret) return true;
  const token = String(form.get("cf-turnstile-response") ?? "");
  if (!token) return false;
  const body = new FormData();
  body.set("secret", secret);
  body.set("response", token);
  if (ip) body.set("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const j = (await r.json()) as { success?: boolean };
    return Boolean(j.success);
  } catch {
    return false;
  }
}
