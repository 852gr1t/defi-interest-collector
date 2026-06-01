import { randomUUID } from "node:crypto";
import { z } from "zod";
import { loadState, saveState } from "./state";
import { fetchApprovalUpdates, isTelegramConfigured, parseApprovalCommand, sendApprovalRequest } from "./telegram";
import type { CollectionIntel, CollectorSettings, PilotPosition, PilotProfile, RunRecord } from "./types";

const settingsSchema = z.object({
  frequencyHours: z.number().min(1).max(24 * 30).default(48),
  swapTokenSymbol: z.string().min(2).default("USDC"),
  swapVenue: z.string().min(2).default("Bluefin"),
});

const profileSchema = z.object({
  walletAddress: z.string().startsWith("0x"),
  targetCoinSymbol: z.literal("USDC").default("USDC"),
  settings: settingsSchema,
});

function nextCollectionAt(frequencyHours: number, from = new Date()) {
  return new Date(from.getTime() + frequencyHours * 60 * 60 * 1000).toISOString();
}

function round(n: number, decimals = 4) {
  const m = 10 ** decimals;
  return Math.round(n * m) / m;
}

export async function discoverPositions(walletAddress: string): Promise<PilotPosition[]> {
  // Lean mode intentionally avoids fragile multi-SDK obligation discovery.
  // We track the intended action target directly.
  return [
    {
      id: `matrixdock-gold-${walletAddress.slice(2, 8)}`,
      label: "Suilend Matrixdock Gold Market",
      obligationId: "ui-target",
      depositCount: 0,
      borrowCount: 0,
      depositedValueUsd: 0,
      borrowedValueUsd: 0,
    },
  ];
}

export async function upsertProfile(input: unknown) {
  const parsed = profileSchema.parse(input);
  const state = loadState();

  const positions = await discoverPositions(parsed.walletAddress);

  const now = new Date().toISOString();
  const profile: PilotProfile = {
    ...parsed,
    positions,
    createdAtIso: state.profile?.createdAtIso ?? now,
    updatedAtIso: now,
    nextCollectionAtIso: state.profile?.nextCollectionAtIso ?? nextCollectionAt(parsed.settings.frequencyHours),
  };

  state.profile = profile;
  saveState(state);

  return profile;
}

export async function refreshPositions(walletAddress: string) {
  return discoverPositions(walletAddress);
}

export async function updateSettings(settingsInput: unknown) {
  const settings = settingsSchema.parse(settingsInput) as CollectorSettings;
  const state = loadState();
  if (!state.profile) throw new Error("No profile yet");

  state.profile.settings = settings;
  state.profile.updatedAtIso = new Date().toISOString();
  state.profile.nextCollectionAtIso = nextCollectionAt(settings.frequencyHours);
  saveState(state);
  return state.profile;
}

export async function getPilotSnapshot() {
  const state = loadState();
  if (!state.profile) {
    return { state, intel: [] as CollectionIntel[], wallet: null, countdownMs: null, telegramConfigured: isTelegramConfigured() };
  }

  const countdownMs = Math.max(0, new Date(state.profile.nextCollectionAtIso).getTime() - Date.now());

  return {
    state,
    intel: [] as CollectionIntel[],
    wallet: null,
    countdownMs,
    telegramConfigured: isTelegramConfigured(),
  };
}

function updateRunStatus(runId: string, status: RunRecord["status"], note: string) {
  const state = loadState();
  const run = state.runs.find((r) => r.id === runId);
  if (!run) return false;

  run.status = status;
  run.notes.push(note);

  if (state.lastRun?.id === runId) {
    state.lastRun = run;
  }

  saveState(state);
  return true;
}

export async function processTelegramApprovals() {
  const state = loadState();
  const { updates, nextOffset } = await fetchApprovalUpdates(state.telegramUpdateOffset);

  let processed = 0;
  for (const update of updates) {
    const parsed = parseApprovalCommand(update.message?.text);
    if (!parsed) continue;

    if (parsed.action === "approve") {
      const ok = updateRunStatus(
        parsed.runId,
        "manual_wallet_action_required",
        "Approved on Telegram. Proceed to wallet-signing step in UI automation.",
      );
      if (ok) processed += 1;
    }

    if (parsed.action === "reject") {
      const ok = updateRunStatus(parsed.runId, "rejected", "Rejected on Telegram. Run cancelled.");
      if (ok) processed += 1;
    }
  }

  state.telegramUpdateOffset = nextOffset;
  saveState(state);
  return { processed };
}

export async function runCollector(mode: "dry-run" | "live") {
  const state = loadState();

  if (!state.profile) {
    const blocked: RunRecord = {
      id: randomUUID(),
      createdAtIso: new Date().toISOString(),
      walletAddress: "",
      mode,
      status: "blocked",
      notes: ["No connected wallet profile configured"],
    };
    state.lastRun = blocked;
    state.runs.unshift(blocked);
    saveState(state);
    return blocked;
  }

  const due = Date.now() >= new Date(state.profile.nextCollectionAtIso).getTime();
  if (!due) {
    const skipped: RunRecord = {
      id: randomUUID(),
      createdAtIso: new Date().toISOString(),
      walletAddress: state.profile.walletAddress,
      mode,
      status: "skipped",
      notes: ["Not due yet based on configured frequency"],
    };
    state.lastRun = skipped;
    state.runs.unshift(skipped);
    saveState(state);
    return skipped;
  }

  state.totalEstimatedInterestCollectedUsdc += 0;
  state.profile.nextCollectionAtIso = nextCollectionAt(state.profile.settings.frequencyHours);

  const awaitingApproval: RunRecord = {
    id: randomUUID(),
    createdAtIso: new Date().toISOString(),
    walletAddress: state.profile.walletAddress,
    mode,
    status: "awaiting_telegram_approval",
    notes: [
      "Target action: Suilend Matrixdock Gold -> Claim Rewards -> swap to USDC.",
      `Swap target: ${state.profile.settings.swapTokenSymbol} via ${state.profile.settings.swapVenue}.`,
      "Pending Telegram approval command.",
    ],
  };

  state.lastRun = awaitingApproval;
  state.runs.unshift(awaitingApproval);
  state.runs = state.runs.slice(0, 50);
  saveState(state);

  if (isTelegramConfigured()) {
    await sendApprovalRequest(
      awaitingApproval.id,
      `Execute Matrixdock Gold claim now, with swap to ${state.profile.settings.swapTokenSymbol} via ${state.profile.settings.swapVenue}`,
    );
  } else {
    updateRunStatus(
      awaitingApproval.id,
      "manual_wallet_action_required",
      "Telegram not configured. Proceeding to manual wallet-signing state.",
    );
  }

  return loadState().lastRun as RunRecord;
}
