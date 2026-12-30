/* Northstar Trade — simulated market engine (random walk, demo only). */
"use strict";

const SYMBOLS = [
  { sym: "EUR/USD", start: 1.0842, digits: 5, vol: 0.00008 },
  { sym: "GBP/USD", start: 1.2689, digits: 5, vol: 0.00010 },
  { sym: "USD/JPY", start: 151.42, digits: 3, vol: 0.012 },
  { sym: "XAU/USD", start: 2318.5, digits: 2, vol: 0.45 },
  { sym: "BTC/USD", start: 64210, digits: 1, vol: 22 },
  { sym: "US30", start: 39215, digits: 1, vol: 9 },
];

const Market = {
  state: {},
  listeners: [],

  init() {
    const histLen = 120;
    SYMBOLS.forEach(({ sym, start, vol }) => {
      const series = [];
      let p = start;
      for (let i = 0; i < histLen; i++) {
        p += (Math.random() - 0.5) * vol * 6;
        series.push(p);
      }
      this.state[sym] = { price: p, series, vol };
    });
  },

  quote(sym) {
    const s = this.state[sym];
    const spread = s.vol * 3;
    return { bid: s.price - spread / 2, ask: s.price + spread / 2 };
  },

  changePct(sym) {
    const s = this.state[sym];
    const first = s.series[0];
    return ((s.price - first) / first) * 100;
  },

  tick() {
    Object.values(this.state).forEach(s => {
      s.price += (Math.random() - 0.5) * s.vol * 2;
      s.series.push(s.price);
      if (s.series.length > 300) s.series.shift();
    });
    this.listeners.forEach(fn => fn());
  },

  onChange(fn) { this.listeners.push(fn); },
};

Market.init();
setInterval(() => Market.tick(), 1500);
