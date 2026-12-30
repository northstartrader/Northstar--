# Northstar Trade — Demo Trading Simulator

A MetaTrader-style **paper-trading simulator** built as a static site, ready for **GitHub Pages**.

> ⚠️ This is a **simulated demo environment**. No real money, no real broker, no real market data. Prices are random-walk simulated for practice only.

## Features
- Strict login page: SHA-256 hashed passwords (with per-user salt), 12+ char password policy with live rule checklist, common-password blocklist, 5-attempt lockout (5 min), 30-min idle session expiry
- MT-style dark terminal: market watch (6 symbols), live simulated chart, buy/sell order ticket
- Open positions with live P/L, one-click close, closed-trade history
- $10,000 demo account balance, persisted per device (localStorage)

## Run locally
```bash
# any static server works, e.g.
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploy on GitHub Pages
1. Push this repo to GitHub (already done if you're reading this there).
2. Repo → **Settings → Pages** → Source: **Deploy from a branch** → Branch: `main` / `(root)` → Save.
3. Your site goes live at `https://<your-username>.github.io/Northstar--/`.

## Structure
```
index.html      → strict sign-in / demo registration
terminal.html   → trading terminal (market, positions, history)
css/style.css   → dark MT-style theme
js/auth.js      → auth, password policy, lockout, sessions
js/market.js    → simulated price engine
js/terminal.js  → chart, orders, positions, history
```

## Disclaimer
Northstar Trade is an educational trading simulator. Nothing here is investment advice, and no funds are ever deposited, held, or traded.
