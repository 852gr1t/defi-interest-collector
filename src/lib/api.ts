export type CollectorSettings = {
  frequencyHours: number;
  swapTokenSymbol: string;
  swapVenue: string;
};

export async function fetchSnapshot() {
  const res = await fetch("/api/pilot/snapshot");
  if (!res.ok) throw new Error("Failed to fetch snapshot");
  return res.json();
}

export async function fetchPositions(walletAddress: string) {
  const res = await fetch(`/api/pilot/positions/${walletAddress}`);
  const body = await res.json();
  if (!res.ok || !body.ok) throw new Error(body.error ?? "Failed to fetch positions");
  return body.positions;
}

export async function saveProfile(input: {
  walletAddress: string;
  targetCoinSymbol: "USDC";
  settings: CollectorSettings;
}) {
  const res = await fetch("/api/pilot/profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  if (!res.ok || !body.ok) throw new Error(body.error ?? "Failed to save profile");
  return body;
}

export async function updateSettings(input: CollectorSettings) {
  const res = await fetch("/api/pilot/settings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await res.json();
  if (!res.ok || !body.ok) throw new Error(body.error ?? "Failed to update settings");
  return body;
}

export async function runCollector(mode: "dry-run" | "live") {
  const res = await fetch("/api/pilot/run-once", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode }),
  });
  if (!res.ok) throw new Error("Failed to run collector");
  return res.json();
}
