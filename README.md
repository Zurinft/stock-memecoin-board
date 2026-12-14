# Stock-Paired Memecoin Board

**Live Solana board of memecoins that are priced in tokenized stocks (xStocks such as NVDAx, TSLAx, QQQx), built on CoinGecko onchain + RWA data.**

> This is a **separate, new project** built from Dec 10, 2026 for the CoinGecko × Superteam **Long Tail** hackathon, **Analytics, Data & Media** track.
> It is not part of, and shares no code history with, my earlier entry *Solana Token Radar Agent* (AI Agents track).

**Live demo: https://stock-memecoin-board.vercel.app**

**Data signals only, nfa.** No price predictions, no buy/sell calls, no made-up numbers. Everything on screen comes from a live API response.

## What it shows

On Solana, a growing number of new pools use a tokenized stock as the quote token instead of SOL or USDC. If you buy, you pay with NVDAx; when you sell, you get NVDAx back. This board tracks that niche:

- **Board** of every pool quoted in a tokenized stock, with filters for stock, liquidity, age, "memecoins only", ticker lookalikes and "liquidity pulled".
- **What memecoins are priced in**: new pools per quote stock in the last 24h.
- **Where they launch**: new pools per DEX / launchpad (Pump.fun, StonkFun, Raydium LaunchLab and more).
- **Ticker-lookalike flags**: base tokens that reuse the stock's own ticker (e.g. a token called NVDA quoted in NVDAx).
- **Liquidity-pulled timeline**: the latest liquidity removals from CoinGecko `liquidity_events`, with wallet, time and USD size.
- **Stock cards**: the tokenized-market price from CoinGecko RWA next to the price inside the pools, plus onchain mint facts (Token-2022, supply, freeze authority, extensions) from Solana RPC.
- **Token drawer**: pool stats, 72h hourly price (OHLCV), liquidity timeline, recent trades, and links to GeckoTerminal / Solscan.

## CoinGecko endpoints used

| Endpoint | Used for |
|---|---|
| `GET /onchain/pools/megafilter?networks=solana&quote_token_preset=rwa_stock` | Finding every Solana pool quoted in a tokenized stock (newest first, by volume, and per DEX) |
| `GET /onchain/networks/solana/pools/{pool}/liquidity_events` | Liquidity adds/removes for PumpSwap and Meteora DAMM v2 pools (the liquidity-pulled timeline) |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/hour` | 72h hourly price chart in the drawer |
| `GET /onchain/networks/solana/pools/{pool}/trades` | Recent trades and buy/sell stats in the drawer |
| `GET /rwas/markets?asset_type=stock\|etf\|commodity` | Tokenized-market price and 24h change for each quote stock |

Solana is used directly too: the server reads each quote stock's mint over Solana JSON-RPC (`getMultipleAccounts`) to show the token program, supply, mint/freeze authority and Token-2022 extensions.

## How it works

- `public/` is a static front end (no framework). `api/` holds Vercel serverless routes:
  - `/api/board` – the shared scan (one scan serves everyone; CDN-cached with `s-maxage=600`).
  - `/api/pool/:address` – drawer detail, only for pools already on the board.
  - `/api/status` – whether the server is configured.
- Per-IP rate limits on every route.
- The CoinGecko key lives only in the server environment (`COINGECKO_API_KEY`). It is sent only as a request header to CoinGecko and never reaches the browser, logs or the repo. `scripts/key-scan.py` checks tracked files before every push.
- **Safe mode** (on by default, `SAFE_MODE=0` to turn off) masks crude token names and symbols.
- "Memecoin" here means "the base token is not an issuer stock token" (name heuristic). The UI labels it that way.

## Run it locally

```bash
cp .env.example .env      # put your CoinGecko Pro key in COINGECKO_API_KEY
npm start                 # http://127.0.0.1:4188
npm run scan              # one scan to /tmp/smb/scan.json
```

Node 18+ and no dependencies are needed.

## Deploy

Import the repo on Vercel, set `COINGECKO_API_KEY` (and optionally `SAFE_MODE`), and deploy. The output directory is `public`; `api/` becomes serverless functions.

## Notes

- Liquidity events are only available for PumpSwap and Meteora DAMM v2 pools, from May 2026 onward. Other DEXes show "not available".
- The US-market pill uses regular session hours and does not account for holidays.
- Data: [CoinGecko API](https://www.coingecko.com/en/api) and Solana RPC.

**Data signals only, nfa.**

MIT License.
