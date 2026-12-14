// Sends one email through Brevo's REST API. Without BREVO_API_KEY, development
// prints the email to the server log; production refuses, so mail never vanishes.
export type Email = { to: string; subject: string; html: string; text: string; headers?: Record<string, string> };

export function emailConfigured(): boolean {
  return Boolean(process.env.BREVO_API_KEY && process.env.JOURNAL_EMAIL_FROM);
}

export async function sendEmail(m: Email): Promise<void> {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") throw new Error("email_not_configured");
    console.info(`[journal email, not sent: no BREVO_API_KEY]\nTo: ${m.to}\nSubject: ${m.subject}\n${m.text}\n`);
    return;
  }
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: process.env.JOURNAL_EMAIL_FROM, name: process.env.JOURNAL_EMAIL_FROM_NAME || "TONLE JOURNAL" },
      to: [{ email: m.to }],
      subject: m.subject,
      htmlContent: m.html,
      textContent: m.text,
      headers: m.headers
    }),
    signal: AbortSignal.timeout(15_000)
  });
  if (!res.ok) throw new Error(`brevo_${res.status}: ${(await res.text()).slice(0, 200)}`);
}
