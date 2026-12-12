import { env } from "cloudflare:workers";

/**
 * Sends a plain-text email through Cloudflare Email Routing's send_email binding (ADMISSIONS_MAIL),
 * to the address set on the Desk (or ADMISSIONS_TO), from ADMISSIONS_FROM. Nothing is stored on the site.
 * Returns false when the binding is not set up yet, so the page can show the phone fallback.
 */
export async function sendMail(subject: string, text: string, replyTo?: string, toOverride?: string | null): Promise<boolean> {
  const e = env as any;
  const binding = e.ADMISSIONS_MAIL as { send(m: unknown): Promise<void> } | undefined;
  const to = (toOverride || e.ADMISSIONS_TO) as string | undefined;
  const from = e.ADMISSIONS_FROM as string | undefined;
  if (!binding || !to || !from) return false;
  const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const id = `<${crypto.randomUUID()}@${from.split("@")[1] ?? "islahicenter.org"}>`;
  const raw = [
    `From: JIIC website <${from}>`,
    `To: ${to}`,
    ...(replyTo ? [`Reply-To: ${replyTo}`] : []),
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    `Message-ID: ${id}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    (b64(text).match(/.{1,76}/g) ?? []).join("\r\n"),
  ].join("\r\n");
  try {
    const { EmailMessage } = await import("cloudflare:email");
    await binding.send(new EmailMessage(from, to, raw));
    return true;
  } catch (err) {
    console.error("admission mail failed", err);
    return false;
  }
}
