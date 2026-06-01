import { useEffect, useMemo, useState } from "react";
import { ConnectButton, useCurrentAccount } from "@mysten/dapp-kit";
import "./App.css";
import {
  fetchPositions,
  fetchSnapshot,
  runCollector,
  saveProfile,
  updateSettings,
  type CollectorSettings,
} from "./lib/api";

type Snapshot = Awaited<ReturnType<typeof fetchSnapshot>>;

const defaultSettings: CollectorSettings = {
  frequencyHours: 48,
  swapTokenSymbol: "USDC",
  swapVenue: "Bluefin",
};

function formatCountdown(ms: number | null) {
  if (ms === null) return "-";
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return `${hours}h ${minutes}m ${seconds}s`;
}

function App() {
  const account = useCurrentAccount();
  const walletAddress = account?.address;

  const [settings, setSettings] = useState<CollectorSettings>(defaultSettings);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [positions, setPositions] = useState<any[]>([]);
  const [status, setStatus] = useState("Connect Slush wallet to start lean mode");
  const [countdownMs, setCountdownMs] = useState<number | null>(null);

  async function refreshSnapshot() {
    const data = await fetchSnapshot();
    setSnapshot(data);
    setCountdownMs(data.countdownMs);
  }

  useEffect(() => {
    const id = setInterval(() => {
      setCountdownMs((prev) => (prev === null ? null : Math.max(0, prev - 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    refreshSnapshot().catch((error) => setStatus(error.message));
  }, []);

  useEffect(() => {
    if (!walletAddress) return;

    setStatus("Connected. Checking Suilend Matrixdock-related positions...");
    fetchPositions(walletAddress)
      .then((found) => {
        setPositions(found);
        setStatus(`Found ${found.length} obligation(s). Activate lean bot when ready.`);
      })
      .catch((error) => setStatus(`Could not load positions: ${error.message}`));
  }, [walletAddress]);

  async function onActivate() {
    if (!walletAddress) return;
    setStatus("Activating lean bot profile...");

    try {
      await saveProfile({ walletAddress, targetCoinSymbol: "USDC", settings });
      await refreshSnapshot();
      setStatus("Lean bot activated.");
    } catch (error) {
      setStatus((error as Error).message);
    }
  }

  async function onSaveFrequency() {
    setStatus("Updating frequency...");
    try {
      await updateSettings(settings);
      await refreshSnapshot();
      setStatus("Frequency updated.");
    } catch (error) {
      setStatus((error as Error).message);
    }
  }

  async function onRunNow() {
    setStatus("Running due-check now...");
    try {
      await runCollector("live");
      await refreshSnapshot();
      setStatus("Run queued. Check Telegram for approve/reject prompt.");
    } catch (error) {
      setStatus((error as Error).message);
    }
  }

  const profile = snapshot?.state?.profile;
  const hasConnectedProfile = useMemo(
    () => !!profile && !!walletAddress && profile.walletAddress === walletAddress,
    [profile, walletAddress],
  );

  return (
    <main className="app">
      <section className="card">
        <div className="headerRow">
          <div>
            <h1>Matrixdock Claim Bot (Pilot)</h1>
            <p className="muted">Lean mode: Suilend Matrixdock Gold - Claim Rewards - swap to USDC.</p>
          </div>
          <ConnectButton />
        </div>
        <p className="mono">Connected wallet: {walletAddress ?? "Not connected"}</p>
      </section>

      <section className="card">
        <h2>Bot target action</h2>
        <ol>
          <li>Open `suilend.fi`</li>
          <li>Connect Slush wallet</li>
          <li>Under Matrixdock Gold Market, click Claim Rewards</li>
          <li>Ensure "swap to USDC" is enabled</li>
          <li>Wait for your wallet signature confirmation</li>
        </ol>
      </section>

      <section className="card">
        <h2>Detected obligations</h2>
        {walletAddress ? (
          positions.length > 0 ? (
            <p>{positions.length} obligation(s) detected for this wallet.</p>
          ) : (
            <p className="muted">No obligations detected yet. If this is unexpected, refresh and reconnect.</p>
          )
        ) : (
          <p className="muted">Connect wallet first.</p>
        )}
      </section>

      <section className="card">
        <h2>Schedule</h2>
        <div className="grid">
          <label>
            Reward collection frequency (hours)
            <input
              type="number"
              min={1}
              value={settings.frequencyHours}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, frequencyHours: Number(e.target.value) || 48 }))
              }
            />
          </label>
          <label>
            Swap token
            <input value={settings.swapTokenSymbol} readOnly />
          </label>
          <label>
            Swap venue
            <input value={settings.swapVenue} readOnly />
          </label>
        </div>
        <div className="row">
          <button onClick={onActivate} disabled={!walletAddress}>
            Activate bot
          </button>
          <button onClick={onSaveFrequency} className="secondary" disabled={!hasConnectedProfile}>
            Save frequency
          </button>
          <button onClick={onRunNow} className="secondary" disabled={!hasConnectedProfile}>
            Run now
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Next collection countdown</h2>
        <p className="countdown">{formatCountdown(countdownMs)}</p>
        <p className="muted">Next run at: {profile?.nextCollectionAtIso ?? "-"}</p>
      </section>

      <section className="card">
        <h2>Run status</h2>
        <p>Status: {status}</p>
        <p>Last run status: {snapshot?.state?.lastRun?.status ?? "-"}</p>
        <p>Telegram approval configured: {snapshot?.telegramConfigured ? "Yes" : "No"}</p>
        {snapshot?.state?.lastRun?.notes?.length ? (
          <ul>
            {snapshot.state.lastRun.notes.map((note: string) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="card warning">
        <h2>Safety</h2>
        <ul>
          <li>No private keys are stored here.</li>
          <li>Telegram approval gates each due run before wallet-signing stage.</li>
          <li>Final transaction still requires explicit wallet signature.</li>
        </ul>
      </section>
    </main>
  );
}

export default App;
