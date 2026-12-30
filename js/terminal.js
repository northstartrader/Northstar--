/* Northstar Trade — terminal UI: watchlist, chart, orders, positions. */
"use strict";

const ACCOUNT_KEY = "nst_account_v1";
const STORE_KEY = "nst_store_v1";

function acctLoad() {
  const def = { balance: 10000, positions: [], history: [], nextId: 1 };
  try { return JSON.parse(localStorage.getItem(ACCOUNT_KEY)) ?? def; }
  catch { return def; }
}
function acctSave(a) { localStorage.setItem(ACCOUNT_KEY, JSON.stringify(a)); }
function storeLoad() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) ?? {}; } catch { return {}; } }

const $ = (id) => document.getElementById(id);
let activeSymbol = "EUR/USD";
let acct = acctLoad();

function fmt(n, digits) {
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function pipValue(sym, lots) {
  const meta = SYMBOLS.find(s => s.sym === sym);
  return meta.vol * 10000 * lots * 10; // rough demo P/L scale
}

/* ---------- Watchlist ---------- */
function renderWatch() {
  const tbody = $("watch-table tbody");
  tbody.innerHTML = "";
  SYMBOLS.forEach(({ sym, digits }) => {
    const { bid } = Market.quote(sym);
    const chg = Market.changePct(sym);
    const tr = document.createElement("tr");
    tr.className = sym === activeSymbol ? "active-sym" : "";
    tr.innerHTML = `<td>${sym}</td><td>${fmt(bid, digits)}</td><td>${fmt(Market.quote(sym).ask, digits)}</td>
      <td class="${chg >= 0 ? "pos" : "neg"}">${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%</td>`;
    tr.addEventListener("click", () => { activeSymbol = sym; syncSymbol(); });
    tbody.appendChild(tr);
  });
}

/* ---------- Chart ---------- */
function drawChart() {
  const canvas = $("chart");
  const ctx = canvas.getContext("2d");
  const s = Market.state[activeSymbol];
  const data = s.series.slice(-120);
  const w = canvas.width, h = canvas.height, pad = 24;
  const min = Math.min(...data), max = Math.max(...data);
  const rng = (max - min) || 1;
  ctx.clearRect(0, 0, w, h);
  // grid
  ctx.strokeStyle = "#1b2230"; ctx.fillStyle = "#5b6880";
  ctx.font = "11px monospace";
  for (let i = 0; i <= 4; i++) {
    const y = pad + i * (h - 2 * pad) / 4;
    ctx.beginPath(); ctx.moveTo(pad, y); ctx.lineTo(w - pad, y); ctx.stroke();
    ctx.fillText(fmt(max - i * rng / 4, sDigits()), 4, y + 4);
  }
  // line
  const up = data[data.length - 1] >= data[0];
  ctx.strokeStyle = up ? "#26a69a" : "#ef5350";
  ctx.lineWidth = 2;
  ctx.beginPath();
  data.forEach((p, i) => {
    const x = pad + i * (w - 2 * pad) / (data.length - 1);
    const y = h - pad - ((p - min) / rng) * (h - 2 * pad);
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  });
  ctx.stroke();
}

function sDigits() { return SYMBOLS.find(s => s.sym === activeSymbol).digits; }

/* ---------- Orders / positions ---------- */
function openPosition(side) {
  const lots = parseFloat($("order-volume").value);
  const err = $("order-error");
  err.textContent = "";
  if (!(lots > 0)) { err.textContent = "Enter a valid volume."; return; }
  const { ask, bid } = Market.quote(activeSymbol);
  const entry = side === "buy" ? ask : bid;
  acct.positions.push({ id: acct.nextId++, symbol: activeSymbol, side, lots, entry, openedAt: Date.now() });
  acctSave(acct);
  renderPositions();
}

function closePosition(id) {
  const pos = acct.positions.find(p => p.id === id);
  if (!pos) return;
  const { ask, bid } = Market.quote(pos.symbol);
  const exit = pos.side === "buy" ? bid : ask;
  const dir = pos.side === "buy" ? 1 : -1;
  const pl = dir * (exit - pos.entry) * pLScale(pos.symbol, pos.lots);
  acct.balance += pl;
  acct.history.push({ ...pos, exit, closedAt: Date.now(), pl });
  acct.positions = acct.positions.filter(p => p.id !== id);
  acctSave(acct);
  renderPositions(); renderHistory(); updateChip();
}

function unrealized(p) {
  const { ask, bid } = Market.quote(p.symbol);
  const cur = p.side === "buy" ? bid : ask;
  const dir = p.side === "buy" ? 1 : -1;
  return dir * (cur - p.entry) * pLScale(p.symbol, p.lots);
}

/* contract size 100k FX / 100 oz gold / 1 BTC / 1 idx point; per-1.0-price-move P/L */
function pLScale(sym, lots) {
  switch (sym) {
    case "XAU/USD": return 100 * lots;
    case "BTC/USD": return 1 * lots;
    case "US30": return 1 * lots;
    default: return 100000 * lots; // FX pairs
  }
}

function renderPositions() {
  const tbody = $("positions-table tbody");
  tbody.innerHTML = "";
  $("positions-empty").hidden = acct.positions.length > 0;
  acct.positions.forEach(p => {
    const pl = unrealized(p);
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${p.id}</td><td>${p.symbol}</td><td class="${p.side === "buy" ? "pos" : "neg"}">${p.side.toUpperCase()}</td>
      <td>${p.lots}</td><td>${fmt(p.entry, sDigitsOf(p.symbol))}</td><td>${fmt(p.side === "buy" ? Market.quote(p.symbol).bid : Market.quote(p.symbol).ask, sDigitsOf(p.symbol))}</td>
      <td class="${pl >= 0 ? "pos" : "neg"}">${pl >= 0 ? "+" : ""}$${pl.toFixed(2)}</td>
      <td><button class="btn close" data-id="${p.id}">Close</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll(".close").forEach(b => b.addEventListener("click", () => closePosition(Number(b.dataset.id))));
}

function sDigitsOf(sym) { return SYMBOLS.find(s => s.sym === sym).digits; }

function renderHistory() {
  const tbody = $("history-table tbody");
  tbody.innerHTML = "";
  $("history-empty").hidden = acct.history.length > 0;
  [...acct.history].reverse().forEach(h => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${h.id}</td><td>${h.symbol}</td><td class="${h.side === "buy" ? "pos" : "neg"}">${h.side.toUpperCase()}</td>
      <td>${h.lots}</td><td>${fmt(h.entry, sDigitsOf(h.symbol))}</td><td>${fmt(h.exit, sDigitsOf(h.symbol))}</td>
      <td class="${h.pl >= 0 ? "pos" : "neg"}">${h.pl >= 0 ? "+" : ""}$${h.pl.toFixed(2)}</td>`;
    tbody.appendChild(tr);
  });
}

function updateChip() { $("acct-chip").textContent = `Demo · $${acct.balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}`; }

/* ---------- Symbol sync ---------- */
function syncSymbol() {
  $("chart-symbol").textContent = activeSymbol;
  $("order-symbol").value = activeSymbol;
  renderWatch();
}

function renderQuote() {
  const { bid, ask } = Market.quote(activeSymbol);
  const d = sDigits();
  $("quote-bid").textContent = fmt(bid, d);
  $("quote-ask").textContent = fmt(ask, d);
  $("chart-price").textContent = fmt((bid + ask) / 2, d);
}

/* ---------- Init ---------- */
document.addEventListener("DOMContentLoaded", () => {
  if (!NST_SESSION()) { location.href = "index.html"; return; }

  const sel = $("order-symbol");
  SYMBOLS.forEach(({ sym }) => {
    const o = document.createElement("option");
    o.value = sym; o.textContent = sym;
    sel.appendChild(o);
  });
  sel.addEventListener("change", () => { activeSymbol = sel.value; syncSymbol(); });

  $("btn-buy").addEventListener("click", () => openPosition("buy"));
  $("btn-sell").addEventListener("click", () => openPosition("sell"));

  document.querySelectorAll(".navbtn[data-view]").forEach(b => b.addEventListener("click", () => {
    document.querySelectorAll(".navbtn").forEach(x => x.classList.remove("active"));
    document.querySelectorAll(".view").forEach(x => x.classList.remove("active"));
    b.classList.add("active");
    $("view-" + b.dataset.view).classList.add("active");
  }));

  $("logout-btn").addEventListener("click", () => {
    localStorage.removeItem("nst_session_v1");
    location.href = "index.html";
  });

  updateChip(); renderPositions(); renderHistory(); syncSymbol();

  Market.onChange(() => { renderWatch(); drawChart(); renderQuote(); renderPositions(); });
  Market.onChange(() => {});
  renderQuote(); drawChart();
});

function NST_SESSION() {
  try {
    const s = JSON.parse(localStorage.getItem("nst_session_v1"));
    if (!s) return false;
    if (Date.now() - s.issuedAt > 30 * 60 * 1000) { localStorage.removeItem("nst_session_v1"); return false; }
    return true;
  } catch { return false; }
}
