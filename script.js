
/* ======================================================
   HAVEN — MAIN JAVASCRIPT
   Created by Ruquiya Arsheen
   Copyright © 2026 Ruquiya Arsheen
   ====================================================== */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const MOODS = {
  Happy: "😊",
  Okay: "🙂",
  Anxious: "😟",
  Sad: "😔",
  Angry: "😤"
};

const affirmations = [
  "You are allowed to grow at your own pace.",
  "You don't have to be perfect to be worthy.",
  "Small steps are still progress.",
  "You deserve the kindness you give to others.",
  "It is okay to rest. You are not falling behind.",
  "You have made it through difficult days before.",
  "You are allowed to begin again.",
  "Your feelings are valid, even when they are difficult.",
  "You do not need to have everything figured out today.",
  "There is beauty in becoming who you are."
];

let selectedHomeMood = "";
let selectedEntryMood = "";
let toastTimer;
let pinMode = "setup";
let signupMode = false;

const ACCOUNT_KEY = "haven-local-account";
const SESSION_KEY = "haven-local-session";

function hasElement(selector) {
  return Boolean($(selector));
}

function safeListen(selector, event, callback) {
  const element = $(selector);
  if (element) element.addEventListener(event, callback);
}

async function getData(key, fallback = []) {
  const value = await HavenStorage.get(key);
  return value === undefined ? fallback : value;
}

function todayKey() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function showToast(message) {
  const toast = $("#toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

/* ======================================================
   LOCAL LOGIN
   This is browser-only authentication, not cloud security.
====================================================== */

function getAccount() {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNT_KEY) || "null");
  } catch {
    return null;
  }
}

function getSession() {
  return localStorage.getItem(SESSION_KEY);
}

function showLogin(message = "") {
  const screen = $("#loginScreen");
  const app = $(".app");
  const lock = $("#lockscreen");

  if (screen) screen.hidden = false;
  if (app) app.hidden = true;
  if (lock) lock.hidden = true;

  if ($("#loginError")) {
    $("#loginError").textContent = message;
  }

  if ($("#loginPassword")) {
    $("#loginPassword").value = "";
  }
}

function showLoginMode(isSignup) {
  signupMode = isSignup;

  if ($("#loginHeading")) {
    $("#loginHeading").textContent = isSignup
      ? "Create your Haven ♡"
      : "Welcome back ♡";
  }

  if ($("#loginDescription")) {
    $("#loginDescription").textContent = isSignup
      ? "Create your own little space."
      : "Your little space is waiting for you.";
  }

  if ($("#loginSubmit")) {
    $("#loginSubmit").textContent = isSignup
      ? "Create account"
      : "Log in";
  }

  if ($("#showSignup")) {
    $("#showSignup").textContent = isSignup
      ? "Already have an account? Log in"
      : "Create an account";
  }

  if ($("#loginError")) {
    $("#loginError").textContent = "";
  }

  if ($("#loginPassword")) {
    $("#loginPassword").value = "";
    $("#loginPassword").autocomplete = isSignup
      ? "new-password"
      : "current-password";
  }
}

async function hashPassword(password, salt) {
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error(
      "Secure password hashing is unavailable. Please open Haven using its HTTPS GitHub Pages address."
    );
  }

  const encoder = new TextEncoder();

  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      iterations: 150000,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );

  return [...new Uint8Array(bits)]
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

function createSalt() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  return [...bytes]
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function handleLogin(event) {
  event.preventDefault();

  const email = ($("#loginEmail")?.value || "")
    .trim()
    .toLowerCase();

  const password = $("#loginPassword")?.value || "";
  const error = $("#loginError");

  if (!email || !password) {
    if (error) error.textContent = "Enter your email and password.";
    return;
  }

  try {
    const account = getAccount();

    if (signupMode) {
      if (account) {
        if (error) {
          error.textContent =
            "A local Haven account already exists in this browser. Please log in.";
        }
        return;
      }

      if (password.length < 8) {
        if (error) {
          error.textContent =
            "Please choose a password with at least 8 characters.";
        }
        return;
      }

      const salt = createSalt();
      const passwordHash = await hashPassword(password, salt);

      localStorage.setItem(ACCOUNT_KEY, JSON.stringify({
        email,
        salt,
        passwordHash,
        createdAt: new Date().toISOString()
      }));

      localStorage.setItem(SESSION_KEY, email);

      if (error) error.textContent = "";
      await enterApp();
      showToast("Your Haven account is ready ♡");
      return;
    }

    if (!account) {
      if (error) {
        error.textContent =
          "No local account found. Please create an account first.";
      }
      return;
    }

    if (email !== account.email) {
      if (error) error.textContent = "Email or password is incorrect.";
      return;
    }

    const attemptedHash = await hashPassword(password, account.salt);

    if (attemptedHash !== account.passwordHash) {
      if (error) error.textContent = "Email or password is incorrect.";
      return;
    }

    localStorage.setItem(SESSION_KEY, email);

    if (error) error.textContent = "";
    await enterApp();
    showToast("Welcome back to Haven ♡");

  } catch (err) {
    console.error("Haven login error:", err);
    if (error) error.textContent = err.message || "Unable to log in.";
  }
}

function setupLogin() {
  safeListen("#loginForm", "submit", handleLogin);

  safeListen("#showSignup", "click", () => {
    showLoginMode(!signupMode);
  });

  safeListen("#forgotPassword", "click", () => {
    if ($("#loginError")) {
      $("#loginError").textContent =
        "This local account has no email-based password recovery. Keep your password safe. Your existing journal data is not deleted.";
    }
  });

  safeListen("#logoutBtn", "click", logout);

  const account = getAccount();
  const session = getSession();

  if (account && session === account.email) {
    enterApp();
  } else {
    showLogin();
    showLoginMode(false);
  }
}

async function enterApp() {
  const screen = $("#loginScreen");
  const app = $(".app");

  if (screen) screen.hidden = true;
  if (app) app.hidden = false;

  await renderEntries();
  await renderBoard();
  await renderReview();

  checkPinAfterLogin();
}

function logout() {
  localStorage.removeItem(SESSION_KEY);

  if ($("#lockscreen")) $("#lockscreen").hidden = true;

  showLogin();
  showLoginMode(false);
  showToast("You have logged out.");
}

/* ======================================================
   NAVIGATION
====================================================== */

function go(viewName) {
  const target = document.getElementById(viewName);
  if (!target || !target.classList.contains("view")) return;

  $$(".view").forEach(view => {
    view.classList.toggle("active", view.id === viewName);
  });

  $$(".nav-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.view === viewName
    );
  });

  if (viewName === "journal") renderEntries();
  if (viewName === "moodboard") renderBoard();
  if (viewName === "review") renderReview();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setupNavigation() {
  $$(".nav-btn").forEach(button => {
    button.addEventListener("click", () => go(button.dataset.view));
  });

  $$("[data-goto]").forEach(button => {
    button.addEventListener("click", () => go(button.dataset.goto));
  });
}

/* ======================================================
   MOODS
====================================================== */

function setupMood() {
  $$("#moodPicker .mood-choice").forEach(button => {
    button.addEventListener("click", () => {
      selectedHomeMood = button.dataset.mood;

      $$("#moodPicker .mood-choice").forEach(item => {
        item.classList.toggle(
          "selected",
          item.dataset.mood === selectedHomeMood
        );
      });

      if ($("#moodResult")) {
        $("#moodResult").textContent =
          `${MOODS[selectedHomeMood]} ${selectedHomeMood} selected.`;
      }
    });
  });

  $$("#entryMoodPicker .mood-choice").forEach(button => {
    button.addEventListener("click", () => {
      selectedEntryMood = button.dataset.mood;

      $$("#entryMoodPicker .mood-choice").forEach(item => {
        item.classList.toggle(
          "selected",
          item.dataset.mood === selectedEntryMood
        );
      });
    });
  });

  safeListen("#saveMood", "click", saveMood);
}

async function saveMood() {
  if (!selectedHomeMood) {
    showToast("Choose a mood first ♡");
    return;
  }

  const moods = await getData("moods", []);

  moods.push({
    mood: selectedHomeMood,
    emoji: MOODS[selectedHomeMood],
    date: new Date().toISOString(),
    day: todayKey()
  });

  await HavenStorage.set("moods", moods);

  if ($("#moodResult")) {
    $("#moodResult").textContent =
      "Your check-in has been saved. Be gentle with yourself ♡";
  }

  selectedHomeMood = "";

  $$("#moodPicker .mood-choice").forEach(button => {
    button.classList.remove("selected");
  });

  showToast("Mood check-in saved ♡");
}

/* ======================================================
   AFFIRMATIONS
====================================================== */

function newAffirmation() {
  if ($("#affirmation")) {
    $("#affirmation").textContent =
      `“${randomItem(affirmations)}”`;
  }
}

/* ======================================================
   JOURNAL
====================================================== */

async function saveEntry() {
  const title = ($("#entryTitle")?.value || "").trim();
  const text = ($("#entryText")?.value || "").trim();

  if (!text) {
    showToast("Write a little something first ♡");
    $("#entryText")?.focus();
    return;
  }

  const entries = await getData("entries", []);

  entries.unshift({
    id: Date.now() + Math.random(),
    title: title || "A little thought",
    text,
    mood: selectedEntryMood,
    emoji: MOODS[selectedEntryMood] || "📖",
    date: new Date().toISOString()
  });

  await HavenStorage.set("entries", entries);

  $("#entryTitle").value = "";
  $("#entryText").value = "";
  selectedEntryMood = "";

  $$("#entryMoodPicker .mood-choice").forEach(button => {
    button.classList.remove("selected");
  });

  if ($("#journalStatus")) {
    $("#journalStatus").textContent = "Saved ♡";
  }

  await renderEntries();
  showToast("Your journal page is saved ♡");
}

async function renderEntries() {
  const list = $("#entriesList");
  if (!list) return;

  const entries = await getData("entries", []);
  list.replaceChildren();

  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent =
      "Your pages will appear here. Whenever you're ready, start with a thought. 🌷";
    list.appendChild(empty);
    return;
  }

  entries.forEach(entry => {
    const card = document.createElement("article");
    card.className = "entry-card";

    const top = document.createElement("div");
    top.className = "entry-top";

    const titleArea = document.createElement("div");

    const title = document.createElement("h4");
    title.className = "entry-title";
    title.textContent = entry.title || "A little thought";

    const date = document.createElement("small");
    date.className = "entry-date";
    date.textContent = formatDate(entry.date);

    titleArea.append(title, date);

    const remove = document.createElement("button");
    remove.className = "delete-button";
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteEntry(entry.id));

    top.append(titleArea, remove);

    const content = document.createElement("p");
    content.className = "entry-text";
    content.textContent = entry.text || "";

    card.append(top, content);

    if (entry.mood) {
      const mood = document.createElement("small");
      mood.className = "entry-mood";
      mood.textContent = `${MOODS[entry.mood] || ""} ${entry.mood}`;
      card.appendChild(mood);
    }

    list.appendChild(card);
  });
}

async function deleteEntry(id) {
  const entries = await getData("entries", []);

  await HavenStorage.set(
    "entries",
    entries.filter(entry => entry.id !== id)
  );

  await renderEntries();
  showToast("Journal page deleted.");
}

function setupJournalPrompts() {
  $$(".prompt").forEach(button => {
    if (button.tagName !== "BUTTON") return;

    button.addEventListener("click", () => {
      const field = $("#entryText");
      if (!field) return;

      const text = button.textContent.trim();
      field.value = field.value
        ? `${field.value}\n\n${text} `
        : `${text} `;

      field.focus();
    });
  });
}

/* ======================================================
   MOOD BOARD
====================================================== */

async function addTile(text, emoji = "🌷", tag = "a little reminder") {
  const cleanText = text.trim();

  if (!cleanText) {
    showToast("Write something for your board first.");
    return;
  }

  const tiles = await getData("tiles", []);

  tiles.unshift({
    id: Date.now() + Math.random(),
    text: cleanText,
    emoji,
    tag
  });

  await HavenStorage.set("tiles", tiles);

  if ($("#boardInput")) $("#boardInput").value = "";

  await renderBoard();
  showToast("Added to your mood board ♡");
}

async function renderBoard() {
  const board = $("#board");
  if (!board) return;

  const tiles = await getData("tiles", []);
  board.replaceChildren();

  if (!tiles.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent =
      "Your board is waiting for little pieces of inspiration. 🌱";
    board.appendChild(empty);
    return;
  }

  tiles.forEach(tile => {
    const card = document.createElement("article");
    card.className = "board-tile";

    const emoji = document.createElement("span");
    emoji.className = "tile-emoji";
    emoji.textContent = tile.emoji || "🌷";

    const text = document.createElement("p");
    text.textContent = tile.text || "";

    const tag = document.createElement("small");
    tag.textContent = tile.tag || "a little reminder";

    const remove = document.createElement("button");
    remove.className = "delete-button";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "Delete tile");
    remove.addEventListener("click", () => deleteTile(tile.id));

    card.append(emoji, text, tag, remove);
    board.appendChild(card);
  });
}

async function deleteTile(id) {
  const tiles = await getData("tiles", []);

  await HavenStorage.set(
    "tiles",
    tiles.filter(tile => tile.id !== id)
  );

  await renderBoard();
  showToast("Tile removed.");
}

function setupBoard() {
  safeListen("#addTile", "click", () => {
    addTile($("#boardInput")?.value || "");
  });

  safeListen("#boardInput", "keydown", event => {
    if (event.key === "Enter") {
      event.preventDefault();
      addTile($("#boardInput").value);
    }
  });

  $$("[data-quick]").forEach(button => {
    button.addEventListener("click", () => {
      addTile(button.dataset.quick, "💛", "a little reminder");
    });
  });
}

/* ======================================================
   WEEKLY CHECK-IN
====================================================== */

function withinLastSevenDays(value) {
  const date = new Date(value);
  const start = new Date();

  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);

  return !Number.isNaN(date.getTime()) &&
    date >= start &&
    date <= new Date();
}

async function renderReview() {
  if (!$("#weekChart")) return;

  const entries = await getData("entries", []);
  const moods = await getData("moods", []);

  const weeklyEntries = entries.filter(item =>
    withinLastSevenDays(item.date)
  );

  const weeklyMoods = moods.filter(item =>
    withinLastSevenDays(item.date)
  );

  $("#weekEntries").textContent = weeklyEntries.length;
  $("#weekCheckins").textContent = weeklyMoods.length;

  const counts = {};

  weeklyMoods.forEach(item => {
    counts[item.mood] = (counts[item.mood] || 0) + 1;
  });

  const topMood = Object.keys(counts).sort(
    (a, b) => counts[b] - counts[a]
  )[0];

  $("#topMood").textContent = topMood || "—";

  const chart = $("#weekChart");
  chart.replaceChildren();

  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - i);

    const key = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");

    const dayMoods = weeklyMoods.filter(item => {
      const d = new Date(item.date);
      const itemKey = [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0")
      ].join("-");

      return (item.day || itemKey) === key;
    });

    const column = document.createElement("div");
    column.className = "chart-day";

    const emoji = document.createElement("span");
    emoji.textContent = dayMoods.length
      ? (dayMoods[dayMoods.length - 1].emoji || "♡")
      : "·";

    const wrap = document.createElement("div");
    wrap.className = "chart-bar-wrap";

    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = `${Math.min(dayMoods.length * 35, 100)}px`;

    wrap.appendChild(bar);

    const label = document.createElement("small");
    label.textContent = date.toLocaleDateString(undefined, {
      weekday: "short"
    });

    column.append(emoji, wrap, label);
    chart.appendChild(column);
  }

  $("#reviewText").textContent = weeklyMoods.length
    ? `You checked in ${weeklyMoods.length} time${weeklyMoods.length === 1 ? "" : "s"} this week. Your most frequent mood was ${topMood}. Take a moment to notice what you need next. 💛`
    : "Your week is yours to define. Check in a few times and your reflections will show up here.";
}

/* ======================================================
   SUPPORT
====================================================== */

function setupSupport() {
  $$("[data-support]").forEach(button => {
    button.addEventListener("click", () => {
      if ($("#supportMessage")) {
        $("#supportMessage").textContent = button.dataset.support;
      }
    });
  });

  safeListen("#supportSend", "click", () => {
    const text = ($("#supportInput")?.value || "").trim();

    if (!text) {
      showToast("Write a little about what's going on first.");
      $("#supportInput")?.focus();
      return;
    }

    $("#supportMessage").textContent =
      "Thank you for sharing that with Haven. Take a breath. You don't have to figure everything out at once. Try writing down one small thing you can do next, or consider talking to someone you trust. ♡";

    $("#supportInput").value = "";
  });
}

/* ======================================================
   PIN PRIVACY
   Convenience lock only. It does not encrypt journal data.
====================================================== */

function hashPin(pin) {
  let hash = 5381;

  for (let i = 0; i < pin.length; i++) {
    hash = ((hash << 5) + hash) ^ pin.charCodeAt(i);
  }

  return String(hash >>> 0);
}

function hasPin() {
  return Boolean(localStorage.getItem("haven-pin"));
}

function showLock(mode) {
  pinMode = mode;

  if (!$("#lockscreen")) return;

  $("#lockscreen").hidden = false;
  $("#pinInput").value = "";
  $("#lockMsg").textContent = "";

  if (mode === "setup") {
    $("#lockTitle").textContent = "Create your private space";
    $("#lockText").textContent = "Choose a 4–6 digit PIN for Haven.";
    $("#pinBtn").textContent = "Set PIN";
    $("#pinCancel").hidden = false;
  } else if (mode === "remove") {
    $("#lockTitle").textContent = "Remove your PIN";
    $("#lockText").textContent = "Enter your current PIN to remove it.";
    $("#pinBtn").textContent = "Remove PIN";
    $("#pinCancel").hidden = false;
  } else {
    $("#lockTitle").textContent = "Welcome back";
    $("#lockText").textContent = "Enter your PIN to open Haven.";
    $("#pinBtn").textContent = "Unlock";
    $("#pinCancel").hidden = true;
  }

  $("#pinInput").focus();
}

function hideLock() {
  if ($("#lockscreen")) $("#lockscreen").hidden = true;
}

function checkPinAfterLogin() {
  if (
    hasPin() &&
    sessionStorage.getItem("haven-unlocked") !== "yes"
  ) {
    showLock("unlock");
  }
}

function setupPrivacy() {
  safeListen("#lockToggle", "click", () => {
    showLock(hasPin() ? "unlock" : "setup");
  });

  safeListen("#removePin", "click", () => {
    showLock("remove");
  });

  safeListen("#pinCancel", "click", hideLock);

  safeListen("#pinInput", "keydown", event => {
    if (event.key === "Enter") {
      $("#pinBtn")?.click();
    }
  });

  safeListen("#pinBtn", "click", () => {
    const pin = ($("#pinInput")?.value || "").trim();

    if (pinMode === "setup") {
      if (!/^\d{4,6}$/.test(pin)) {
        $("#lockMsg").textContent = "Please enter 4–6 digits.";
        return;
      }

      localStorage.setItem("haven-pin", hashPin(pin));
      sessionStorage.setItem("haven-unlocked", "yes");
      hideLock();
      updatePinButtons();
      showToast("Your PIN has been set ♡");
      return;
    }

    const saved = localStorage.getItem("haven-pin");

    if (!pin || hashPin(pin) !== saved) {
      $("#lockMsg").textContent = "That PIN isn't correct. Try again.";
      return;
    }

    if (pinMode === "remove") {
      localStorage.removeItem("haven-pin");
      sessionStorage.removeItem("haven-unlocked");
      updatePinButtons();
      hideLock();
      showToast("PIN removed.");
      return;
    }

    sessionStorage.setItem("haven-unlocked", "yes");
    hideLock();
    showToast("Welcome back ♡");
  });

  updatePinButtons();
}

function updatePinButtons() {
  const enabled = hasPin();

  if ($("#lockToggle")) {
    $("#lockToggle").textContent =
      enabled ? "🔒 PIN enabled" : "🔒 Set PIN";
  }

  if ($("#removePin")) {
    $("#removePin").hidden = !enabled;
  }
}

/* ======================================================
   APP INITIALIZATION
====================================================== */

async function startHaven() {
  try {
    if (!window.HavenStorage) {
      throw new Error("storage.js did not load. Check its filename and script tag.");
    }

    await HavenStorage.init();

    if ($("#today")) {
      $("#today").textContent = new Date().toLocaleDateString(
        undefined,
        {
          weekday: "short",
          day: "numeric",
          month: "short"
        }
      );
    }

    setupLogin();
    setupNavigation();
    setupMood();
    setupBoard();
    setupSupport();
    setupPrivacy();
    setupJournalPrompts();

    safeListen("#saveEntry", "click", saveEntry);

    newAffirmation();

    await renderEntries();
    await renderBoard();
    await renderReview();

  } catch (error) {
    console.error("Haven could not start:", error);

    const message = document.createElement("p");
    message.textContent =
      "Haven couldn't open its storage. Please check that storage.js is loading correctly and site storage is enabled.";

    document.body.replaceChildren(message);
  }
}

document.addEventListener("DOMContentLoaded", startHaven);
