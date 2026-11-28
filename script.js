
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

const STARTER_TILES = [
  {
    text: "I can take things one step at a time.",
    emoji: "🌱",
    tag: "a gentle reminder"
  },
  {
    text: "Make room for the things that make me feel like me.",
    emoji: "🌈",
    tag: "a little intention"
  },
  {
    text: "Rest is part of the plan.",
    emoji: "☁️",
    tag: "a soft truth"
  }
];

// ---------- Storage helpers ----------

async function getData(key, fallback = []) {
  const value = await HavenStorage.get(key);
  return value === undefined ? fallback : value;
}

// ---------- General helpers ----------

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

// ---------- Navigation ----------

function go(viewName) {
  $$(".view").forEach((view) => {
    view.classList.toggle("active", view.id === viewName);
  });

  $$(".nav-btn").forEach((button) => {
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
  $$(".nav-btn").forEach((button) => {
    button.addEventListener("click", () => {
      go(button.dataset.view);
    });
  });

  $$("[data-goto]").forEach((button) => {
    button.addEventListener("click", () => {
      go(button.dataset.goto);
    });
  });
}

// ---------- Today's mood ----------

function setupMood() {
  $$("#moodPicker .mood-choice").forEach((button) => {
    button.addEventListener("click", () => {
      selectedHomeMood = button.dataset.mood;

      $$("#moodPicker .mood-choice").forEach((item) => {
        item.classList.toggle(
          "selected",
          item.dataset.mood === selectedHomeMood
        );
      });

      $("#moodResult").textContent =
        `${MOODS[selectedHomeMood]} ${selectedHomeMood} selected.`;
    });
  });

  $$("#entryMoodPicker .mood-choice").forEach((button) => {
    button.addEventListener("click", () => {
      selectedEntryMood = button.dataset.mood;

      $$("#entryMoodPicker .mood-choice").forEach((item) => {
        item.classList.toggle(
          "selected",
          item.dataset.mood === selectedEntryMood
        );
      });
    });
  });

  $("#saveMood").addEventListener("click", saveMood);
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

  $("#moodResult").textContent =
    "Your check-in has been saved. Be gentle with yourself ♡";

  selectedHomeMood = "";

  $$("#moodPicker .mood-choice").forEach((button) => {
    button.classList.remove("selected");
  });

  showToast("Mood check-in saved ♡");
}

// ---------- Affirmations ----------

function newAffirmation() {
  $("#affirmation").textContent =
    `“${randomItem(affirmations)}”`;
}

// ---------- Journal ----------

async function saveEntry() {
  const title = $("#entryTitle").value.trim();
  const text = $("#entryText").value.trim();

  if (!text) {
    showToast("Write a little something first ♡");
    $("#entryText").focus();
    return;
  }

  const entries = await getData("entries", []);

  entries.unshift({
    id: Date.now(),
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

  $$("#entryMoodPicker .mood-choice").forEach((button) => {
    button.classList.remove("selected");
  });

  $("#journalStatus").textContent = "Saved ♡";

  await renderEntries();
  showToast("Your journal page is saved ♡");
}

async function renderEntries() {
  const entries = await getData("entries", []);
  const list = $("#entriesList");

  if (!list) return;
  list.replaceChildren();

  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent =
      "Your pages will appear here. Whenever you're ready, start with a thought. 🌷";
    list.appendChild(empty);
    return;
  }

  entries.forEach((entry) => {
    const card = document.createElement("article");
    card.className = "entry-card";

    const top = document.createElement("div");
    top.className = "entry-top";

    const titleArea = document.createElement("div");
    const title = document.createElement("h4");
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
      mood.textContent =
        `${MOODS[entry.mood] || ""} ${entry.mood}`;
      card.appendChild(mood);
    }

    list.appendChild(card);
  });
}

async function deleteEntry(id) {
  const entries = await getData("entries", []);
  await HavenStorage.set(
    "entries",
    entries.filter((entry) => entry.id !== id)
  );

  await renderEntries();
  showToast("Journal page deleted.");
}

function setupJournalPrompts() {
  $$(".prompt").forEach((button) => {
    if (button.tagName !== "BUTTON") return;

    button.addEventListener("click", () => {
      const text = button.textContent.trim();
      const field = $("#entryText");

      if (field) {
        field.value = field.value
          ? `${field.value}\n\n${text} `
          : `${text} `;
        field.focus();
      }
    });
  });
}

// ---------- Mood board ----------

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
  $("#boardInput").value = "";

  await renderBoard();
  showToast("Added to your mood board ♡");
}

async function renderBoard() {
  const tiles = await getData("tiles", []);
  const board = $("#board");

  if (!board) return;
  board.replaceChildren();

  if (!tiles.length) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent =
      "Your board is waiting for little pieces of inspiration. 🌱";
    board.appendChild(empty);
    return;
  }

  tiles.forEach((tile) => {
    const card = document.createElement("article");
    card.className = "board-tile";

    const emoji = document.createElement("span");
    emoji.className = "tile-emoji";
    emoji.textContent = tile.emoji || "🌷";

    const text = document.createElement("p");
    text.textContent = tile.text;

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
    tiles.filter((tile) => tile.id !== id)
  );

  await renderBoard();
  showToast("Tile removed.");
}

function setupBoard() {
  $("#addTile").addEventListener("click", () => {
    addTile($("#boardInput").value);
  });

  $("#boardInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      addTile($("#boardInput").value);
    }
  });

  $$("[data-quick]").forEach((button) => {
    button.addEventListener("click", () => {
      addTile(button.dataset.quick, "💛", "a little reminder");
    });
  });
}

// ---------- Weekly check-in ----------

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
  const entries = await getData("entries", []);
  const moods = await getData("moods", []);

  const weeklyEntries = entries.filter((item) =>
    withinLastSevenDays(item.date)
  );

  const weeklyMoods = moods.filter((item) =>
    withinLastSevenDays(item.date)
  );

  $("#weekEntries").textContent = weeklyEntries.length;
  $("#weekCheckins").textContent = weeklyMoods.length;

  const counts = {};

  weeklyMoods.forEach((item) => {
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

    const dayMoods = weeklyMoods.filter((item) => {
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
    bar.style.height =
      `${Math.min(dayMoods.length * 35, 100)}px`;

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

// ---------- Support ----------

function setupSupport() {
  $$("[data-support]").forEach((button) => {
    button.addEventListener("click", () => {
      $("#supportMessage").textContent = button.dataset.support;
    });
  });

  $("#supportSend").addEventListener("click", () => {
    const text = $("#supportInput").value.trim();

    if (!text) {
      showToast("Write a little about what's going on first.");
      $("#supportInput").focus();
      return;
    }

    $("#supportMessage").textContent =
      "Thank you for sharing that with Haven. Take a breath. You don't have to figure everything out at once. Try writing down one small thing you can do next, or consider talking to someone you trust. ♡";

    $("#supportInput").value = "";
  });
}

// ---------- PIN privacy ----------
// This is a convenience lock, not encryption.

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

  $("#lockscreen").hidden = false;
  $("#pinInput").value = "";
  $("#lockMsg").textContent = "";

  if (mode === "setup") {
    $("#lockTitle").textContent = "Create your private space";
    $("#lockText").textContent = "Choose a 4–6 digit PIN for Haven.";
    $("#pinBtn").textContent = "Set PIN";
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
  $("#lockscreen").hidden = true;
}

function setupPrivacy() {
  $("#lockToggle").addEventListener("click", () => {
    if (hasPin()) {
      showLock("unlock");
    } else {
      showLock("setup");
    }
  });

  $("#removePin").addEventListener("click", () => {
    showLock("remove");
    $("#lockTitle").textContent = "Remove your PIN";
    $("#lockText").textContent = "Enter your current PIN to remove it.";
    $("#pinBtn").textContent = "Remove PIN";
  });

  $("#pinBtn").addEventListener("click", () => {
    const pin = $("#pinInput").value.trim();

    if (pinMode === "setup") {
      if (!/^\d{4,6}$/.test(pin)) {
        $("#lockMsg").textContent =
          "Please enter 4–6 digits.";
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

  $("#pinCancel").addEventListener("click", hideLock);

  if (hasPin() && sessionStorage.getItem("haven-unlocked") !== "yes") {
    showLock("unlock");
  }

  updatePinButtons();
}

function updatePinButtons() {
  const enabled = hasPin();
  $("#lockToggle").textContent = enabled ? "🔒 Unlock" : "🔒 Set PIN";
  $("#removePin").hidden = !enabled;
}

// ---------- Buttons ----------

function setupButtons() {
  $("#saveEntry").addEventListener("click", saveEntry);
}

// ---------- Start Haven ----------

async function startHaven() {
  try {
    await HavenStorage.init();

    $("#today").textContent = new Date().toLocaleDateString(
      undefined,
      { weekday: "short", day: "numeric", month: "short" }
    );

    setupNavigation();
    setupMood();
    setupBoard();
    setupSupport();
    setupPrivacy();
    setupJournalPrompts();
    setupButtons();

    newAffirmation();

    await renderEntries();
    await renderBoard();
    await renderReview();

  } catch (error) {
    console.error("Haven could not start:", error);

    document.body.innerHTML = `
      <main style="max-width:600px;margin:80px auto;padding:25px;text-align:center;font-family:sans-serif;color:#503b4a">
        <h1>Haven couldn't open its storage.</h1>
        <p>Please use a supported browser and make sure site storage is enabled.</p>
        <p>Check the browser console for more details.</p>
      </main>
    `;
  }
}

document.addEventListener("DOMContentLoaded", startHaven);
