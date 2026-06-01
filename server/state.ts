import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { PilotState } from "./types";

const STATE_FILE = resolve(process.cwd(), "data", "pilot-state.json");

const defaultState: PilotState = {
  totalEstimatedInterestCollectedUsdc: 0,
  runs: [],
};

export function loadState(): PilotState {
  if (!existsSync(STATE_FILE)) {
    return defaultState;
  }

  const raw = readFileSync(STATE_FILE, "utf-8");
  return {
    ...defaultState,
    ...JSON.parse(raw),
  } as PilotState;
}

export function saveState(state: PilotState) {
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}
