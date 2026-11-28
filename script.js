
/*
======================================================
HAVEN — MAIN JAVASCRIPT
Created by Ruquiya Arsheen
Copyright © 2026 Ruquiya Arsheen.
All rights reserved.
======================================================
*/


/* =====================================================
   1. GENERAL HELPERS
===================================================== */

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

const read = (key, fallback = []) => {
  try {
    return JSON.parse(
      localStorage.getItem('haven-' + key)
    ) ?? fallback;
  } catch {
    return fallback;
  }
};

const write = (key, value) => {
  try {
    localStorage.setItem(
      'haven-' + key,
      JSON.stringify(value)
    );
    return true;
  } catch {
    return false;
  }
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function toast(message) {
  const el = $('#toast');
  if (!el) return;

  el.textContent = message;
  el.classList.add('show');

  setTimeout(() => {
    el.classList.remove('show');
  }, 2200);
}


/* =====================================================
   2. PIN SECURITY
===================================================== */

const PIN_KEY = 'haven-pin-lock';
const PIN_ITERATIONS = 150000;
const AUTO_LOCK_TIME = 2 * 60 * 1000;

let pinUnlocked = false;
let pinScreen = null;
let lastActivity = Date.now();
let hiddenAt = null;

function randomSalt() {
  return crypto.getRandomValues(new Uint8Array(16));
}

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

function fromBase64(value) {
  return Uint8Array.from(
    atob(value),
    c => c.charCodeAt(0)
  );
}

async function hashPin(pin, salt) {
  if (!crypto.subtle) {
    throw new Error('Secure PIN storage is unavailable.');
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PIN_ITERATIONS,
      hash: 'SHA-256'
    },
    key,
    256
  );

  return toBase64(new Uint8Array(bits));
}

async function saveNewPin(pin) {
  const salt = randomSalt();
  const hash = await hashPin(pin, salt);

  localStorage.setItem(
    PIN_KEY,
    JSON.stringify({
      salt: toBase64(salt),
      hash
    })
  );
}

async function verifyPin(pin) {
  try {
    const saved = JSON.parse(
      localStorage.getItem(PIN_KEY)
    );

    if (!saved || !saved.salt || !saved.hash) {
      return false;
    }

    const salt = fromBase64(saved.salt);
    const hash = await hashPin(pin, salt);

    return hash === saved.hash;

  } catch (error) {
    console.error('PIN verification error:', error);
    return false;
  }
}


/* =====================================================
   3. PIN SCREEN DESIGN
===================================================== */

const pinStyle = document.createElement('style');

pinStyle.textContent = `
  #havenPinScreen {
    position: fixed;
    inset: 0;
    z-index: 999999;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: #f8efe7;
    font-family: inherit;
  }

  #havenPinScreen .pin-card {
    width: 100%;
    max-width: 370px;
    padding: 35px 26px;
    text-align: center;
    background: #fffaf5;
    border: 1px solid #eadbd0;
    border-radius: 24px;
    box-shadow: 0 12px 40px rgba(80,50,40,.09);
  }

  #havenPinScreen .pin-cloud {
    font-size: 44px;
    margin-bottom: 12px;
  }

  #havenPinScreen h2 {
    color: #765c61;
    margin: 8px 0;
    font-size: 25px;
  }

  #havenPinScreen p {
    color: #927d7c;
    font-size: 14px;
    line-height: 1.6;
  }

  #havenPinScreen input {
    display: block;
    width: 100%;
    box-sizing: border-box;
    margin: 22px 0 12px;
    padding: 15px;
    text-align: center;
    letter-spacing: 12px;
    font-size: 25px;
    border: 1px solid #dfc9c2;
    border-radius: 12px;
    background: white;
    color: #765c61;
    outline-color: #b88d9b;
  }

  #havenPinScreen button {
    width: 100%;
    padding: 14px;
    border: 0;
    border-radius: 12px;
    background: #a98291;
    color: white;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  #havenPinScreen button:disabled {
    opacity: .6;
    cursor: wait;
  }

  #havenPinError {
    min-height: 22px;
    color: #a34f58 !important;
    font-size: 13px;
  }

  #havenPinScreen .pin-credit {
    margin-top: 25px;
    font-size: 11px;
    color: #aa9690;
  }

  .haven-privacy-panel {
    margin-top: 28px;
    padding: 22px;
    border: 1px solid #eadbd0;
    border-radius: 18px;
    background: #fffaf5;
    color: #765c61;
  }

  .haven-privacy-panel h3 {
    margin-top: 0;
  }

  .haven-privacy-panel input {
    display: block;
    width: 100%;
    box-sizing: border-box;
    padding: 12px;
    margin: 9px 0;
    border: 1px solid #dfc9c2;
    border-radius: 10px;
    background: #fff;
    color: #765c61;
  }

  .haven-privacy-panel button {
    padding: 12px 16px;
    margin: 5px 5px 5px 0;
    border: 0;
    border-radius: 10px;
    background: #a98291;
    color: white;
    cursor: pointer;
    font: inherit;
  }

  .haven-privacy-panel .secondary {
    background: #eadbd0;
    color: #765c61;
  }

  .haven-privacy-panel .privacy-status {
    min-height: 20px;
    font-size: 13px;
    color: #765c61;
  }
`;

document.head.appendChild(pinStyle);


/* =====================================================
   4. CREATE AND SHOW PIN SCREEN
===================================================== */

function showPinScreen() {

  if (pinScreen) return;

  pinUnlocked = false;

  pinScreen = document.createElement('div');
  pinScreen.id = 'havenPinScreen';

  pinScreen.innerHTML = `
    <div class="pin-card">

      <div class="pin-cloud">☁️</div>

      <h2 id="havenPinTitle">Welcome to Haven</h2>

      <p id="havenPinDescription">
        A little space just for you.
      </p>

      <form id="havenPinForm">

        <input
          id="havenPinInput"
          type="password"
          inputmode="numeric"
          pattern="[0-9]{4}"
          maxlength="4"
          minlength="4"
          placeholder="••••"
          autocomplete="off"
          aria-label="Four-digit PIN"
          required
        >

        <button id="havenPinButton" type="submit">
          Continue
        </button>

      </form>

      <p id="havenPinError" role="alert"></p>

      <div class="pin-credit">
        Created with care by Ruquiya Arsheen
      </div>

    </div>
  `;

  document.body.appendChild(pinScreen);

  const input = $('#havenPinInput');
  const form = $('#havenPinForm');
  const title = $('#havenPinTitle');
  const description = $('#havenPinDescription');
  const button = $('#havenPinButton');
  const error = $('#havenPinError');

  let step = localStorage.getItem(PIN_KEY)
    ? 'unlock'
    : 'create';

  let firstPin = '';

  function updateScreen() {

    if (step === 'unlock') {

      title.textContent = 'Welcome back';

      description.textContent =
        'Enter your PIN to unlock your Haven.';

      button.textContent = 'Unlock Haven';

    } else if (step === 'create') {

      title.textContent = 'Create your PIN';

      description.textContent =
        'Choose a four-digit PIN to keep your Haven private.';

      button.textContent = 'Continue';

    } else if (step === 'confirm') {

      title.textContent = 'Confirm your PIN';

      description.textContent =
        'Enter the same PIN once again.';

      button.textContent = 'Confirm PIN';
    }
  }

  updateScreen();
  input.focus();

  form.addEventListener('submit', async event => {

    event.preventDefault();

    const pin = input.value;

    if (!/^[0-9]{4}$/.test(pin)) {

      error.textContent =
        'Please enter exactly 4 digits.';

      input.value = '';
      return;
    }

    button.disabled = true;
    error.textContent = '';

    try {

      if (step === 'create') {

        firstPin = pin;
        step = 'confirm';

        updateScreen();

        input.value = '';
        input.focus();

        return;
      }

      if (step === 'confirm') {

        if (pin !== firstPin) {

          error.textContent =
            'PINs do not match. Please create your PIN again.';

          firstPin = '';
          step = 'create';

          updateScreen();

          input.value = '';
          input.focus();

          return;
        }

        await saveNewPin(pin);

        finishUnlock();
        return;
      }

      if (step === 'unlock') {

        const correct = await verifyPin(pin);

        if (!correct) {

          error.textContent =
            'Incorrect PIN. Please try again.';

          input.value = '';
          input.focus();

          return;
        }

        finishUnlock();
      }

    } catch (err) {

      console.error('Haven PIN error:', err);

      error.textContent =
        'Something went wrong. Please refresh and try again.';

    } finally {

      button.disabled = false;
    }
  });

  input.addEventListener('input', () => {

    input.value = input.value
      .replace(/\D/g, '')
      .slice(0, 4);

    error.textContent = '';
  });
}

function finishUnlock() {

  if (pinScreen) {
    pinScreen.remove();
    pinScreen = null;
  }

  pinUnlocked = true;
  lastActivity = Date.now();
  hiddenAt = null;

  console.log('Haven unlocked.');
}


/* =====================================================
   5. AUTO-LOCK
===================================================== */

function lockHaven() {

  if (!pinUnlocked) return;

  showPinScreen();

  const title = $('#havenPinTitle');
  const description = $('#havenPinDescription');

  if (title) {
    title.textContent = 'Haven is locked';
  }

  if (description) {
    description.textContent =
      'Enter your PIN to return to your private space.';
  }
}

function recordActivity() {

  if (!pinUnlocked) return;

  lastActivity = Date.now();
}

[
  'pointerdown',
  'keydown',
  'touchstart',
  'scroll'
].forEach(eventName => {

  document.addEventListener(
    eventName,
    recordActivity,
    { passive: true }
  );
});

setInterval(() => {

  if (
    pinUnlocked &&
    Date.now() - lastActivity >= AUTO_LOCK_TIME
  ) {
    lockHaven();
  }

}, 5000);

document.addEventListener('visibilitychange', () => {

  if (document.hidden) {

    hiddenAt = Date.now();

  } else if (hiddenAt !== null) {

    const awayTime = Date.now() - hiddenAt;

    hiddenAt = null;

    if (pinUnlocked && awayTime >= AUTO_LOCK_TIME) {
      lockHaven();
    }
  }
});


/* =====================================================
   6. INITIAL PIN SCREEN
===================================================== */

showPinScreen();


/* =====================================================
   7. DATE
===================================================== */

const today = new Date();

if ($('#today')) {

  $('#today').textContent =
    today.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
}


/* =====================================================
   8. NAVIGATION
===================================================== */

function go(view) {

  $$('.view').forEach(v => {
    v.classList.toggle('active', v.id === view);
  });

  $$('.nav-btn').forEach(b => {
    b.classList.toggle(
      'active',
      b.dataset.view === view
    );
  });

  if (view === 'review') {
    renderReview();
  }

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

$$('.nav-btn').forEach(b => {

  b.addEventListener('click', () => {
    go(b.dataset.view);
  });
});

$$('[data-goto]').forEach(b => {

  b.addEventListener('click', () => {
    go(b.dataset.goto);
  });
});


/* =====================================================
   9. MOOD TRACKER
===================================================== */

let pickedHome = '';
let pickedEntry = '';

function setupMood(group, onPick) {

  $$(group + ' .mood-choice').forEach(btn => {

    btn.addEventListener('click', () => {

      $$(group + ' .mood-choice').forEach(x => {
        x.classList.remove('selected');
      });

      btn.classList.add('selected');

      onPick({
        mood: btn.dataset.mood,
        emoji: btn.dataset.emoji
      });
    });
  });
}

setupMood('#moodPicker', m => pickedHome = m);
setupMood('#entryMoodPicker', m => pickedEntry = m);


/* =====================================================
   10. AFFIRMATIONS
===================================================== */

const supportive = [
  '“You are allowed to grow at your own pace.”',
  '“Your feelings are visitors. You can listen without letting them define you.”',
  '“Small steps still move you forward.”',
  '“You deserve the same kindness you give your friends.”',
  '“You don’t have to earn rest.”'
];

if ($('#affirmation')) {

  $('#affirmation').textContent =
    supportive[
      Math.floor(Math.random() * supportive.length)
    ];
}


/* =====================================================
   11. SAVE MOOD
===================================================== */

if ($('#saveMood')) {

  $('#saveMood').addEventListener('click', () => {

    if (!pickedHome) {

      $('#moodResult').textContent =
        'Choose the mood that feels closest first 💛';

      return;
    }

    const logs = read('moods');

    logs.push({
      ...pickedHome,
      date: new Date().toISOString()
    });

    if (!write('moods', logs)) {

      toast('Could not save on this device.');
      return;
    }

    $('#moodResult').textContent =
      `${pickedHome.emoji} Check-in saved. Thanks for noticing how you feel.`;

    toast('Mood check-in saved ✨');

    renderReview();
  });
}


/* =====================================================
   12. JOURNAL
===================================================== */

function renderEntries() {

  const list = $('#entriesList');
  if (!list) return;

  const entries = read('entries');

  list.innerHTML = entries.length

    ? entries.slice().reverse().map((e, i) => `
      <article class="entry">

        <div class="entry-top">

          <span>
            <span class="entry-title">
              ${escapeHtml(e.title || 'A page from my journal')}
            </span>

            ${e.emoji ? ' · ' + escapeHtml(e.emoji) : ''}
          </span>

          <span>
            ${new Date(e.date).toLocaleDateString()}
          </span>

        </div>

        <p>${escapeHtml(e.text)}</p>

        <button
          class="prompt"
          style="margin-top:9px"
          data-delete="${entries.length - 1 - i}"
        >
          Delete this page
        </button>

      </article>
    `).join('')

    : `
      <div class="empty">
        No pages saved yet. Whenever you're ready,
        your journal is here. 🌷
      </div>
    `;

  $$('[data-delete]').forEach(b => {

    b.addEventListener('click', () => {

      if (confirm(
        'Delete this journal page from this device?'
      )) {

        const a = read('entries');

        a.splice(+b.dataset.delete, 1);

        write('entries', a);

        renderEntries();
        renderReview();
      }
    });
  });
}


if ($('#saveEntry')) {

  $('#saveEntry').addEventListener('click', () => {

    const text = $('#entryText').value.trim();

    if (!text) {

      $('#journalStatus').textContent =
        'Add a few words first—one word is enough.';

      return;
    }

    const entries = read('entries');

    entries.push({
      title: $('#entryTitle').value.trim(),
      text,
      mood: pickedEntry?.mood || '',
      emoji: pickedEntry?.emoji || '',
      date: new Date().toISOString()
    });

    if (!write('entries', entries)) {

      $('#journalStatus').textContent =
        'Could not save. Check your browser storage settings.';

      return;
    }

    $('#entryText').value = '';
    $('#entryTitle').value = '';

    pickedEntry = '';

    $$('#entryMoodPicker .mood-choice').forEach(x => {
      x.classList.remove('selected');
    });

    $('#journalStatus').textContent =
      'Saved on this device 💛';

    renderEntries();
    renderReview();

    toast('Your page is saved ✨');
  });
}


/* =====================================================
   13. JOURNAL PROMPTS
===================================================== */

$$('.prompt').forEach(b => {

  if (b.closest('.prompt-list')) {

    b.addEventListener('click', () => {

      if (b.tagName === 'BUTTON') {

        const area = $('#entryText');

        area.value +=
          (area.value ? '\n\n' : '') +
          b.textContent.trim() + ' ';

        area.focus();
      }
    });
  }
});


/* =====================================================
   14. MOOD BOARD
===================================================== */

const starterTiles = [
  {
    text: 'I can take things one step at a time.',
    emoji: '🌱',
    tag: 'a gentle reminder'
  },
  {
    text: 'Make room for the things that make me feel like me.',
    emoji: '🌈',
    tag: 'a little intention'
  },
  {
    text: 'Rest is part of the plan.',
    emoji: '☁️',
    tag: 'a soft truth'
  }
];

function renderBoard() {

  const board = $('#board');
  if (!board) return;

  const tiles = read('tiles', starterTiles);

  board.innerHTML = tiles.length

    ? tiles.map((t, i) => `
      <article class="tile">

        <button
          class="remove"
          aria-label="Remove tile"
          data-remove="${i}"
        >
          ×
        </button>

        <span class="tile-emoji">
          ${escapeHtml(t.emoji || '✦')}
        </span>

        <p>${escapeHtml(t.text)}</p>

        <small>
          ${escapeHtml(t.tag || 'a thought to keep')}
        </small>

      </article>
    `).join('')

    : `
      <div class="empty" style="grid-column:1/-1">
        Your board is waiting for a little inspiration ✨
      </div>
    `;

  $$('[data-remove]').forEach(b => {

    b.addEventListener('click', () => {

      const a = read('tiles', starterTiles);

      a.splice(+b.dataset.remove, 1);

      write('tiles', a);

      renderBoard();
    });
  });
}

function addTile(text, tag = 'a thought to keep') {

  if (!text.trim()) return;

  const tiles = read('tiles', starterTiles);

  tiles.unshift({
    text: text.trim(),

    emoji: ['🌷', '✨', '🌼', '🫶', '☀️'][
      Math.floor(Math.random() * 5)
    ],

    tag
  });

  if (write('tiles', tiles)) {

    renderBoard();

    toast('Added to your mood board ✦');
  }
}

if ($('#addTile')) {

  $('#addTile').addEventListener('click', () => {

    addTile($('#boardInput').value);

    $('#boardInput').value = '';
  });
}

if ($('#boardInput')) {

  $('#boardInput').addEventListener('keydown', e => {

    if (e.key === 'Enter') {
      $('#addTile').click();
    }
  });
}

$$('[data-quick]').forEach(b => {

  b.addEventListener('click', () => {

    addTile(
      b.dataset.quick,
      b.textContent.replace('＋', '').trim()
    );
  });
});


/* =====================================================
   15. WEEKLY CHECK-IN
===================================================== */

function renderReview() {

  if (!$('#weekEntries')) return;

  const now = new Date();
  const start = new Date(now);

  start.setDate(now.getDate() - 6);
  start.setHours(0, 0, 0, 0);

  const entries = read('entries').filter(
    e => new Date(e.date) >= start
  );

  const moods = read('moods').filter(
    e => new Date(e.date) >= start
  );

  $('#weekEntries').textContent = entries.length;
  $('#weekCheckins').textContent = moods.length;

  const counts = {};

  moods.forEach(x => {
    counts[x.mood] = (counts[x.mood] || 0) + 1;
  });

  const top = Object.keys(counts).sort(
    (a, b) => counts[b] - counts[a]
  )[0];

  $('#topMood').textContent = top
    ? (
        moods.find(m => m.mood === top)?.emoji +
        ' ' +
        top
      )
    : '—';

  const chart = $('#weekChart');

  if (chart) {

    chart.innerHTML = '';

    for (let i = 6; i >= 0; i--) {

      const d = new Date(now);

      d.setDate(now.getDate() - i);

      const key = d.toDateString();

      const day = moods.filter(
        m => new Date(m.date).toDateString() === key
      );

      const height = day.length
        ? Math.min(95, 24 + day.length * 20)
        : 7;

      const wrap = document.createElement('div');

      wrap.className = 'bar-wrap';

      wrap.innerHTML = `
        <div
          class="bar"
          style="height:${height}px"
          title="${
            day.length
              ? day.map(m => m.mood).join(', ')
              : 'No check-in'
          }"
        ></div>

        <span class="bar-label">
          ${d.toLocaleDateString(undefined, {
            weekday: 'short'
          })}
        </span>
      `;

      chart.appendChild(wrap);
    }
  }

  $('#reviewText').textContent = moods.length

    ? `You checked in ${moods.length} time${
        moods.length === 1 ? '' : 's'
      } this week${
        top ? `, and “${top}” showed up most` : ''
      }. Did anything feel lighter, stay the same, or need more support? Whatever your answer, it counts.`

    : 'Your week is yours to define. Check in a few times and your reflections will show up here.';
}


/* =====================================================
   16. SUPPORT SECTION
===================================================== */

$$('.support-prompts button').forEach(b => {

  b.addEventListener('click', () => {

    $('#supportMessage').innerHTML =
      '<p>' + escapeHtml(b.dataset.support) + '</p>';
  });
});

if ($('#supportSend')) {

  $('#supportSend').addEventListener('click', () => {

    const text = $('#supportInput').value.trim();

    if (!text) {

      $('#supportMessage').innerHTML = `
        <p>
          Take your time. You can choose a prompt above,
          write in your journal, or just pause and breathe. 💛
        </p>
      `;

      return;
    }

    $('#supportMessage').innerHTML = `
      <p>
        Thank you for trusting this space with that.
        It sounds important, and your feelings deserve care.
        What is one small next step that feels possible—
        taking a breath, writing down what you need,
        or telling someone you trust?
        You do not have to handle this by yourself. 💛
      </p>
    `;

    $('#supportInput').value = '';
  });
}


/* =====================================================
   17. PRIVACY AND DATA SETTINGS
===================================================== */

function createPrivacyPanel() {

  const supportMessage = $('#supportMessage');

  const supportView = supportMessage
    ? supportMessage.closest('.view')
    : null;

  if (!supportView) {
    console.error('Haven support section was not found.');
    return;
  }

  const panel = document.createElement('section');

  panel.className = 'haven-privacy-panel';

  panel.innerHTML = `
    <h3>☁️ Privacy & Your Data</h3>

    <p>
      Your Haven space belongs to you.
      Manage your PIN and keep a backup of your memories here.
    </p>

    <h4>Change your PIN</h4>

    <form id="havenChangePinForm">

      <input
        id="havenCurrentPin"
        type="password"
        inputmode="numeric"
        maxlength="4"
        placeholder="Current 4-digit PIN"
        autocomplete="off"
        required
      >

      <input
        id="havenNewPin"
        type="password"
        inputmode="numeric"
        maxlength="4"
        placeholder="New 4-digit PIN"
        autocomplete="off"
        required
      >

      <input
        id="havenConfirmPin"
        type="password"
        inputmode="numeric"
        maxlength="4"
        placeholder="Confirm new PIN"
        autocomplete="off"
        required
      >

      <button type="submit">Update PIN</button>

      <p id="havenPinChangeStatus" class="privacy-status"
        role="status"></p>

    </form>

    <hr>

    <h4>Backup your Haven</h4>

    <p>
      Download your journal, mood history and mood board
      to keep a personal copy.
    </p>

    <button type="button" id="havenExport">
      Download Backup
    </button>

    <hr>

    <h4>Restore your Haven</h4>

    <p>
      Restore a previous Haven backup.
      This replaces your current journal, moods and tiles.
    </p>

    <input
      type="file"
      id="havenRestoreFile"
      accept=".json,application/json"
    >

    <button type="button" id="havenRestore">
      Restore Backup
    </button>

    <p id="havenBackupStatus" class="privacy-status"
      role="status"></p>

    <hr>

    <p style="font-size:12px">
      Your backup does not include your PIN.
      Keep your backup file somewhere private.
    </p>
  `;

  supportView.appendChild(panel);

  /* CHANGE PIN */

  $('#havenChangePinForm').addEventListener(
    'submit',
    async event => {

      event.preventDefault();

      const current = $('#havenCurrentPin').value;
      const newPin = $('#havenNewPin').value;
      const confirmPin = $('#havenConfirmPin').value;
      const status = $('#havenPinChangeStatus');

      status.textContent = '';

      if (
        !/^[0-9]{4}$/.test(current) ||
        !/^[0-9]{4}$/.test(newPin) ||
        !/^[0-9]{4}$/.test(confirmPin)
      ) {

        status.textContent =
          'All PINs must contain exactly four digits.';

        return;
      }

      if (newPin === current) {

        status.textContent =
          'Your new PIN must be different from your current PIN.';

        return;
      }

      if (newPin !== confirmPin) {

        status.textContent =
          'The new PINs do not match.';

        return;
      }

      const button =
        $('#havenChangePinForm button[type="submit"]');

      button.disabled = true;

      try {

        if (!(await verifyPin(current))) {

          status.textContent =
            'Your current PIN is incorrect.';

          return;
        }

        await saveNewPin(newPin);

        status.textContent =
          'Your PIN has been changed successfully. 💗';

        $('#havenChangePinForm').reset();

        toast('PIN updated successfully.');

      } catch (error) {

        console.error(error);

        status.textContent =
          'Could not update your PIN. Please try again.';

      } finally {

        button.disabled = false;
      }
    }
  );


  /* EXPORT BACKUP */

  $('#havenExport').addEventListener('click', () => {

    try {

      const backup = {
        app: 'Haven',
        version: 1,
        createdAt: new Date().toISOString(),

        data: {
          moods: read('moods'),
          entries: read('entries'),
          tiles: read('tiles', starterTiles)
        }
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        { type: 'application/json' }
      );

      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');

      link.href = url;

      link.download =
        'haven-backup-' +
        new Date().toISOString().slice(0, 10) +
        '.json';

      document.body.appendChild(link);

      link.click();

      link.remove();

      URL.revokeObjectURL(url);

      $('#havenBackupStatus').textContent =
        'Your backup has been downloaded successfully.';

      toast('Haven backup downloaded ✨');

    } catch (error) {

      console.error(error);

      $('#havenBackupStatus').textContent =
        'Could not create your backup.';
    }
  });


  /* RESTORE BACKUP */

  $('#havenRestore').addEventListener('click', async () => {

    const file = $('#havenRestoreFile').files[0];

    const status = $('#havenBackupStatus');

    if (!file) {

      status.textContent =
        'Please select a Haven backup file first.';

      return;
    }

    if (!confirm(
      'Restoring will replace your current journal entries, mood history and mood board. Continue?'
    )) {
      return;
    }

    try {

      const content = await file.text();

      const backup = JSON.parse(content);

      if (
        backup.app !== 'Haven' ||
        !backup.data ||
        !Array.isArray(backup.data.entries) ||
        !Array.isArray(backup.data.moods) ||
        !Array.isArray(backup.data.tiles)
      ) {

        throw new Error('Invalid Haven backup file.');
      }

      const { entries, moods, tiles } = backup.data;

      const validEntries = entries.every(e =>
        e &&
        typeof e === 'object' &&
        typeof e.text === 'string' &&
        typeof e.date === 'string'
      );

      const validMoods = moods.every(m =>
        m &&
        typeof m === 'object' &&
        typeof m.mood === 'string' &&
        typeof m.date === 'string'
      );

      const validTiles = tiles.every(t =>
        t &&
        typeof t === 'object' &&
        typeof t.text === 'string'
      );

      if (!validEntries || !validMoods || !validTiles) {
        throw new Error('The backup contains invalid data.');
      }

      const oldData = {
        entries: localStorage.getItem('haven-entries'),
        moods: localStorage.getItem('haven-moods'),
        tiles: localStorage.getItem('haven-tiles')
      };

      try {

        if (!write('entries', entries)) {
          throw new Error('Could not restore journal entries.');
        }

        if (!write('moods', moods)) {
          throw new Error('Could not restore mood history.');
        }

        if (!write('tiles', tiles)) {
          throw new Error('Could not restore mood board.');
        }

      } catch (restoreError) {

        /* Attempt to return to the previous data. */

        Object.entries(oldData).forEach(([key, value]) => {

          if (value === null) {
            localStorage.removeItem('haven-' + key);
          } else {
            localStorage.setItem('haven-' + key, value);
          }
        });

        throw restoreError;
      }

      renderEntries();
      renderBoard();
      renderReview();

      status.textContent =
        'Your Haven backup has been restored successfully. 💗';

      $('#havenRestoreFile').value = '';

      toast('Haven data restored ✨');

    } catch (error) {

      console.error('Haven restore error:', error);

      status.textContent =
        'Unable to restore this file. Please select a valid Haven backup.';
    }
  });
}


/* =====================================================
   18. INITIALIZE SETTINGS AND APP
===================================================== */

createPrivacyPanel();

renderEntries();
renderBoard();
renderReview();


/* =====================================================
   19. PWA SERVICE WORKER REGISTRATION
===================================================== */

if ('serviceWorker' in navigator) {

  window.addEventListener('load', () => {

    navigator.serviceWorker.register('./service-worker.js')

      .then(registration => {

        console.log(
          'Haven service worker registered:',
          registration.scope
        );

      })

      .catch(error => {

        console.error(
          'Haven service worker registration failed:',
          error
        );

      });
  });
}


/*
======================================================
HAVEN — END OF MAIN JAVASCRIPT
Created by Ruquiya Arsheen
Copyright © 2026 Ruquiya Arsheen.
All rights reserved.
======================================================
*/
