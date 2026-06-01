const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

type TelegramUpdate = {
  update_id: number;
  message?: {
    text?: string;
    chat?: { id: number };
  };
};

function isConfigured() {
  return Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID);
}

async function telegramApi<T>(method: string, payload?: Record<string, unknown>): Promise<T> {
  if (!TELEGRAM_BOT_TOKEN) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured");
  }

  const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload ? JSON.stringify(payload) : undefined,
  });

  if (!res.ok) {
    throw new Error(`Telegram API ${method} failed with ${res.status}`);
  }

  const body = (await res.json()) as { ok: boolean; result: T; description?: string };
  if (!body.ok) throw new Error(body.description ?? `Telegram API ${method} error`);
  return body.result;
}

export async function sendApprovalRequest(runId: string, summary: string) {
  if (!isConfigured()) return;

  const text = [
    "DeFi collector run is due.",
    `Run ID: ${runId}`,
    summary,
    "Reply with one of:",
    `/approve ${runId}`,
    `/reject ${runId}`,
  ].join("\n");

  await telegramApi("sendMessage", {
    chat_id: TELEGRAM_CHAT_ID,
    text,
  });
}

export async function fetchApprovalUpdates(offset?: number) {
  if (!isConfigured()) {
    return { updates: [] as TelegramUpdate[], nextOffset: offset ?? 0 };
  }

  const updates = await telegramApi<TelegramUpdate[]>("getUpdates", {
    offset: offset ?? 0,
    timeout: 0,
    allowed_updates: ["message"],
  });

  const nextOffset = updates.length ? updates[updates.length - 1].update_id + 1 : offset ?? 0;
  return { updates, nextOffset };
}

export function parseApprovalCommand(text: string | undefined) {
  if (!text) return null;
  const approve = text.match(/^\/approve\s+([a-zA-Z0-9-]+)$/i);
  if (approve) return { action: "approve" as const, runId: approve[1] };

  const reject = text.match(/^\/reject\s+([a-zA-Z0-9-]+)$/i);
  if (reject) return { action: "reject" as const, runId: reject[1] };

  return null;
}

export function isTelegramConfigured() {
  return isConfigured();
}
