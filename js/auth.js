/* Northstar Trade — client-side demo auth (localStorage, simulator only). */
"use strict";

const NST = {
  usersKey: "nst_users_v1",
  sessionKey: "nst_session_v1",
  lockKey: "nst_lock_v1",
  maxAttempts: 5,
  lockMs: 5 * 60 * 1000,
  sessionMs: 30 * 60 * 1000,

  load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  save(key, value) { localStorage.setItem(key, JSON.stringify(value)); },

  async hash(pw) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const material = new TextEncoder().encode(pw + "::" + [...salt].join(","));
    const digest = await crypto.subtle.digest("SHA-256", material);
    return { salt: [...salt].join(","), hash: [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("") };
  },

  // Strict password policy
  async validatePassword(pw) {
    const rules = {
      len: pw.length >= 12,
      upper: /[A-Z]/.test(pw),
      lower: /[a-z]/.test(pw),
      digit: /[0-9]/.test(pw),
      special: /[^A-Za-z0-9]/.test(pw),
      common: true,
    };
    // small common-password blocklist (no network needed on GitHub Pages)
    const common = ["password", "12345678", "qwerty", "letmein", "admin123", "trader123", "forex123", "welcome1", "iloveyou", "northstar"];
    const low = pw.toLowerCase();
    for (const c of common) { if (low.includes(c)) { rules.common = false; break; } }
    return rules;
  },

  isLocked() {
    const lock = this.load(this.lockKey, null);
    if (!lock) return 0;
    const remain = lock.until - Date.now();
    if (remain <= 0) { localStorage.removeItem(this.lockKey); return 0; }
    return remain;
  },

  registerLockFailure() {
    const lock = this.load(this.lockKey, { fails: 0, until: 0 });
    lock.fails += 1;
    if (lock.fails >= this.maxAttempts) {
      lock.until = Date.now() + this.lockMs;
      lock.fails = 0;
    }
    this.save(this.lockKey, lock);
    return lock;
  },

  session() {
    const s = this.load(this.sessionKey, null);
    if (!s) return null;
    if (Date.now() - s.issuedAt > this.sessionMs) { localStorage.removeItem(this.sessionKey); return null; }
    return s;
  },

  startSession(email, remember) {
    this.save(this.sessionKey, { email, issuedAt: Date.now(), remember: !!remember });
  },
};

document.addEventListener("DOMContentLoaded", () => {
  if (NST.session()) { location.href = "terminal.html"; return; }

  // tabs
  document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
    document.querySelectorAll(".panel").forEach(x => x.classList.remove("active"));
    t.classList.add("active");
    document.getElementById(t.dataset.tab === "login" ? "login-form" : "register-form").classList.add("active");
  }));

  // password visibility toggles
  document.querySelectorAll(".pw-toggle").forEach(btn => btn.addEventListener("click", () => {
    const el = document.getElementById(btn.dataset.target);
    el.type = el.type === "password" ? "text" : "password";
  }));

  // live password rules
  const regPw = document.getElementById("reg-password");
  regPw.addEventListener("input", async () => {
    const rules = await NST.validatePassword(regPw.value);
    document.querySelectorAll("#pw-rules li").forEach(li => li.classList.toggle("pass", !!rules[li.dataset.rule]));
  });

  // LOGIN
  document.getElementById("login-form").addEventListener("submit", e => {
    e.preventDefault();
    const errEl = document.getElementById("login-error");
    errEl.textContent = "";

    const remain = NST.isLocked();
    if (remain > 0) {
      errEl.textContent = `Too many failed attempts. Try again in ${Math.ceil(remain / 60000)} minute(s).`;
      return;
    }

    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const pw = document.getElementById("login-password").value;
    const users = NST.load(NST.usersKey, {});
    const rec = users[email];

    const finish = (ok) => {
      if (ok && rec) {
        NST.startSession(email, document.getElementById("login-remember").checked);
        location.href = "terminal.html";
      } else {
        const lock = NST.registerLockFailure();
        const box = document.getElementById("login-attempts");
        box.hidden = false;
        box.textContent = lock.until > 0
          ? `Account locked for this browser for ${Math.ceil(NST.lockMs / 60000)} minutes.`
          : `Invalid credentials. ${NST.maxAttempts - lock.fails} attempt(s) left before lockout.`;
      }
    };

    if (!rec) { finish(false); return; }
    NST.hash(pw).then(h => finish(h.hash === rec.hash && h.salt === rec.salt));
  });

  // REGISTER
  document.getElementById("register-form").addEventListener("submit", async e => {
    e.preventDefault();
    const errEl = document.getElementById("reg-error");
    errEl.textContent = "";

    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const pw = regPw.value;
    const confirm = document.getElementById("reg-confirm").value;
    const terms = document.getElementById("reg-terms").checked;

    if (!name || !email || !email.includes("@")) { errEl.textContent = "Enter a valid name and email."; return; }
    if (pw !== confirm) { errEl.textContent = "Passwords do not match."; return; }
    if (!terms) { errEl.textContent = "Please confirm you understand this is a simulator."; return; }

    const rules = await NST.validatePassword(pw);
    const failed = Object.entries(rules).filter(([, ok]) => !ok);
    if (failed.length) { errEl.textContent = "Password does not meet all the requirements below."; return; }

    const users = NST.load(NST.usersKey, {});
    if (users[email]) { errEl.textContent = "An account with this email already exists on this device."; return; }

    const cred = await NST.hash(pw);
    users[email] = { name, salt: cred.salt, hash: cred.hash, createdAt: Date.now() };
    NST.save(NST.usersKey, users);
    NST.startSession(email, false);
    location.href = "terminal.html";
  });
});
