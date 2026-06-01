import "dotenv/config";
import cors from "cors";
import express from "express";
import cron from "node-cron";
import {
  getPilotSnapshot,
  processTelegramApprovals,
  refreshPositions,
  runCollector,
  updateSettings,
  upsertProfile,
} from "./pilotService";

const app = express();
const port = Number(process.env.API_PORT ?? 8787);
const cronExpr = process.env.CRON_SCHEDULE ?? "*/5 * * * *";
const cronMode = process.env.COLLECTOR_MODE === "live" ? "live" : "dry-run";

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, cronExpr, cronMode });
});

app.get("/api/pilot/snapshot", async (_req, res) => {
  const snapshot = await getPilotSnapshot();
  res.json(snapshot);
});

app.get("/api/pilot/positions/:walletAddress", async (req, res) => {
  try {
    const positions = await refreshPositions(req.params.walletAddress);
    res.json({ ok: true, positions });
  } catch (error) {
    res.status(400).json({ ok: false, error: (error as Error).message });
  }
});

app.post("/api/pilot/profile", async (req, res) => {
  try {
    const profile = await upsertProfile(req.body);
    res.json({ ok: true, profile });
  } catch (error) {
    res.status(400).json({ ok: false, error: (error as Error).message });
  }
});

app.post("/api/pilot/settings", async (req, res) => {
  try {
    const profile = await updateSettings(req.body);
    res.json({ ok: true, profile });
  } catch (error) {
    res.status(400).json({ ok: false, error: (error as Error).message });
  }
});

app.post("/api/pilot/run-once", async (req, res) => {
  const mode = req.body?.mode === "live" ? "live" : "dry-run";
  const result = await runCollector(mode);
  res.json({ ok: true, result });
});

cron.schedule(cronExpr, async () => {
  try {
    await runCollector(cronMode);
  } catch (error) {
    console.error("scheduled collector failed", error);
  }
});

cron.schedule("* * * * *", async () => {
  try {
    await processTelegramApprovals();
  } catch (error) {
    console.error("telegram approval poll failed", error);
  }
});

app.listen(port, () => {
  console.log(`pilot api listening on :${port} with ${cronMode} schedule ${cronExpr}`);
});
