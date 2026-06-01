# Matrixdock Claim Bot (Pilot)

Lean bot for one job only:

1. Open Suilend
2. Connect Slush wallet
3. Claim rewards in Matrixdock Gold Market
4. Ensure swap-to-USDC is enabled
5. Sign transaction in wallet

## What you configure

- Frequency only (default `48` hours)
- Swap target is fixed to `USDC`
- Swap venue default is `Bluefin`

## Security model

- No seed phrase/private key storage.
- Cron schedules due runs.
- Telegram approval gate per due run (`/approve <runId>` or `/reject <runId>`).
- Final on-chain transaction still needs wallet signature.

## Local setup

```bash
npm install
cp .env.example .env
npm run dev
```

Use HTTPS local URL from Vite for Slush wallet connect.

## Telegram setup

In `.env`:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHAT_ID`

Then message your bot once and use `getUpdates` to find chat ID.
