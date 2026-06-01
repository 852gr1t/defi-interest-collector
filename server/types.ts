export type PilotPosition = {
  id: string;
  label: string;
  obligationId: string;
  depositCount: number;
  borrowCount: number;
  depositedValueUsd: number;
  borrowedValueUsd: number;
};

export type CollectorSettings = {
  frequencyHours: number;
  swapTokenSymbol: string;
  swapVenue: string;
};

export type PilotProfile = {
  walletAddress: string;
  targetCoinSymbol: "USDC";
  positions: PilotPosition[];
  settings: CollectorSettings;
  createdAtIso: string;
  updatedAtIso: string;
  nextCollectionAtIso: string;
};

export type CollectionIntel = {
  positionId: string;
  positionLabel: string;
  depositedValueUsd: number;
  borrowedValueUsd: number;
  impliedAprPct: number;
  estimatedRewardDeep: number;
  estimatedRewardInSwapToken: number;
};

export type RunRecord = {
  id: string;
  createdAtIso: string;
  walletAddress: string;
  mode: "dry-run" | "live";
  status:
    | "scheduled"
    | "awaiting_telegram_approval"
    | "manual_wallet_action_required"
    | "rejected"
    | "skipped"
    | "blocked";
  notes: string[];
};

export type PilotState = {
  profile?: PilotProfile;
  totalEstimatedInterestCollectedUsdc: number;
  telegramUpdateOffset?: number;
  lastRun?: RunRecord;
  runs: RunRecord[];
};
