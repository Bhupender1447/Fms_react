const DATABASE = 'ifm-secure-recorder-v1';
const DATA_STORE = 'encrypted-data';
const KEY_STORE = 'keys';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB || !window.crypto?.subtle) {
      reject(new Error('Encrypted offline capture storage is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DATA_STORE)) request.result.createObjectStore(DATA_STORE);
      if (!request.result.objectStoreNames.contains(KEY_STORE)) request.result.createObjectStore(KEY_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Encrypted offline capture storage could not be opened. Existing records were preserved.'));
  });
}

async function keyFor(db, id) {
  const existing = await transaction(db, KEY_STORE, 'readonly', store => store.get(id));
  if (existing) return existing;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await transaction(db, KEY_STORE, 'readwrite', store => store.put(key, id));
  return key;
}

function transaction(db, storeName, mode, action) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = action(tx.objectStore(storeName));
    let result;
    if (request) request.onsuccess = () => { result = request.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(new Error('Encrypted offline capture storage operation failed.'));
    tx.onabort = () => reject(new Error('Encrypted offline capture storage operation was aborted.'));
  });
}

const legacyKey = id => `ifm.native-eld.queue:${id}`;
const encryptedKey = id => `queue:${id}`;

export async function readEncryptedQueue(id) {
  const db = await openDatabase();
  try {
    const saved = await transaction(db, DATA_STORE, 'readonly', store => store.get(encryptedKey(id)));
    if (saved) {
      const key = await keyFor(db, id);
      const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(saved.iv) }, key, new Uint8Array(saved.ciphertext));
      const rows = JSON.parse(new TextDecoder().decode(plaintext));
      if (!Array.isArray(rows)) throw new Error('Encrypted pending capture storage is invalid. Existing records were preserved.');
      return rows;
    }
    const legacyText = localStorage.getItem(legacyKey(id));
    if (!legacyText) return [];
    const legacy = JSON.parse(legacyText);
    if (!Array.isArray(legacy)) throw new Error('Legacy pending capture storage could not be migrated. Existing records were preserved.');
    await writeEncryptedQueue(id, legacy);
    localStorage.removeItem(legacyKey(id));
    return legacy;
  } finally {
    db.close();
  }
}

export async function writeEncryptedQueue(id, rows) {
  if (!Array.isArray(rows)) throw new Error('Pending capture records must be an array.');
  const db = await openDatabase();
  try {
    const key = await keyFor(db, id);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(rows))));
    await transaction(db, DATA_STORE, 'readwrite', store => store.put({ version: 1, iv: [...iv], ciphertext: [...ciphertext] }, encryptedKey(id)));
    window.dispatchEvent(new CustomEvent('ifm-recorder-queue-changed', { detail: { id: String(id) } }));
  } finally {
    db.close();
  }
}
