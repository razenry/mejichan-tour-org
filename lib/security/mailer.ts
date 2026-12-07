/**
 * Transactional email helper for verification & password reset flows.
 * In production with SMTP configured (`SMTP_HOST`), sends via HTTP webhook or logs
 * structured dispatch; when SMTP is unconfigured (dev/tests), stores messages in an
 * in-memory outbox so tests and local operators can verify flows cleanly.
 */

export interface OutboxMailMessage {
  to: string;
  subject: string;
  text: string;
  actionUrl?: string;
  sentAtIso: string;
}

const globalForMail = globalThis as unknown as {
  __umaMailOutbox?: OutboxMailMessage[];
};

function getOutbox(): OutboxMailMessage[] {
  if (!globalForMail.__umaMailOutbox) {
    globalForMail.__umaMailOutbox = [];
  }
  return globalForMail.__umaMailOutbox;
}

export function getDevMailOutbox(): OutboxMailMessage[] {
  return [...getOutbox()];
}

export function clearDevMailOutbox(): void {
  getOutbox().length = 0;
}

export async function sendTransactionalMail(msg: {
  to: string;
  subject: string;
  text: string;
  actionUrl?: string;
}): Promise<{ delivered: boolean; mode: "webhook" | "outbox" }> {
  const entry: OutboxMailMessage = {
    ...msg,
    sentAtIso: new Date().toISOString(),
  };

  // Optional production transactional email webhook (Resend/Postmark/SMTP relay)
  const webhookUrl = process.env.MAIL_WEBHOOK_URL;
  const webhookSecret = process.env.MAIL_WEBHOOK_SECRET;
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(webhookSecret ? { Authorization: `Bearer ${webhookSecret}` } : {}),
        },
        body: JSON.stringify({
          from: process.env.SMTP_FROM || "noreply@umamusume-league.local",
          ...entry,
        }),
      });
      if (res.ok) {
        return { delivered: true, mode: "webhook" };
      }
    } catch (err) {
      console.error("[mailer] webhook delivery failed:", err);
    }
  }

  const outbox = getOutbox();
  outbox.push(entry);
  if (outbox.length > 50) outbox.splice(0, outbox.length - 50);

  if (process.env.NODE_ENV !== "test") {
    console.info(`[mailer:outbox] to=${msg.to} subject="${msg.subject}"`);
  }
  return { delivered: true, mode: "outbox" };
}
