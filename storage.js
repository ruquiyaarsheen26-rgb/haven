
/* ======================================================
   HAVEN — INDEXEDDB STORAGE
   Copyright © 2026 Ruquiya Arsheen
   ====================================================== */

window.HavenStorage = (() => {
  const DB_NAME = "HavenDatabase";
  const DB_VERSION = 1;
  const STORE_NAME = "appData";

  const legacyKeys = ["entries", "moods", "tiles", "reflection"];
  let db;

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) {
        reject(new Error("IndexedDB is not supported."));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const database = request.result;

        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME, {
            keyPath: "key"
          });
        }
      };

      request.onsuccess = () => {
        db = request.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };

      request.onerror = () => reject(
        request.error || new Error("Could not open Haven storage.")
      );

      request.onblocked = () => {
        console.warn("Haven storage upgrade is blocked by another tab.");
      };
    });
  }

  function get(key) {
    return new Promise((resolve, reject) => {
      if (!db) {
        reject(new Error("Haven database is not initialized."));
        return;
      }

      const transaction = db.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(key);

      request.onsuccess = () => {
        resolve(request.result ? request.result.value : undefined);
      };

      request.onerror = () => reject(request.error);
    });
  }

  function set(key, value) {
    return new Promise((resolve, reject) => {
      if (!db) {
        reject(new Error("Haven database is not initialized."));
        return;
      }

      const transaction = db.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).put({
        key,
        value
      });

      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  function remove(key) {
    return new Promise((resolve, reject) => {
      if (!db) {
        reject(new Error("Haven database is not initialized."));
        return;
      }

      const transaction = db.transaction(STORE_NAME, "readwrite");

      transaction.objectStore(STORE_NAME).delete(key);

      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  async function migrateOldData() {
    for (const key of legacyKeys) {
      const existing = await get(key);

      if (existing !== undefined) continue;

      const oldValue = localStorage.getItem("haven-" + key);

      if (oldValue === null) continue;

      try {
        let parsed = JSON.parse(oldValue);

        if (key === "entries" && Array.isArray(parsed)) {
          parsed = parsed.map((entry, index) => ({
            ...entry,
            id: entry.id ?? Date.now() + index
          }));
        }

        if (key === "tiles" && Array.isArray(parsed)) {
          parsed = parsed.map((tile, index) => ({
            ...tile,
            id: tile.id ?? Date.now() + index
          }));
        }

        await set(key, parsed);
      } catch (error) {
        console.warn("Haven data migration failed:", key, error);
      }
    }
  }

  async function init() {
    await openDatabase();
    await migrateOldData();

    const tiles = await get("tiles");

    if (tiles === undefined) {
      await set("tiles", [
        {
          id: Date.now() + 1,
          text: "I can take things one step at a time.",
          emoji: "🌱",
          tag: "a gentle reminder"
        },
        {
          id: Date.now() + 2,
          text: "Make room for the things that make me feel like me.",
          emoji: "🌈",
          tag: "a little intention"
        },
        {
          id: Date.now() + 3,
          text: "Rest is part of the plan.",
          emoji: "☁️",
          tag: "a soft truth"
        }
      ]);
    }

    return true;
  }

  return { init, get, set, remove };
})();
