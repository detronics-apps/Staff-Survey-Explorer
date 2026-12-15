// Link the project to a file in a Google Drive for Desktop folder (or OneDrive, or any folder).
// The page talks to no server: it writes one local file and Drive for Desktop syncs it.
// File System Access API, so Chrome or Edge on a computer only. The handle is kept in IndexedDB.
// Writes are conflict-safe: the file is read first, and if someone else changed it nothing is overwritten.
const DB = 'survey-explorer-drive', STORE = 'handles', KEY = 'project';
export const supported = typeof window !== 'undefined' && 'showSaveFilePicker' in window && 'indexedDB' in window;

const st = { handle: null, status: 'off', lastText: null, lastSaved: null, message: '' };
const subs = [];
let timer = null, suppress = false;
const emit = () => subs.forEach((fn) => { try { fn(); } catch {} });
export const subscribe = (fn) => subs.push(fn);
export const driveState = () => ({ ...st, name: st.handle?.name || '' });

function idb(mode, fn) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const tx = r.result.transaction(STORE, mode), q = fn(tx.objectStore(STORE)); tx.oncomplete = () => res(q?.result); tx.onerror = () => rej(tx.error); };
  });
}
const keep = (h) => idb('readwrite', (s) => (h ? s.put(h, KEY) : s.delete(KEY)));
const read = async () => (await st.handle.getFile()).text();
async function write(text) { const w = await st.handle.createWritable(); await w.write(text); await w.close(); st.lastText = text; st.lastSaved = new Date(); }
const fail = (e) => { st.status = 'error'; st.message = `The Drive file could not be reached (${e?.message || e}). Your work is still saved on this device.`; emit(); };
const opts = { types: [{ description: 'Survey project', accept: { 'application/json': ['.json'] } }] };

/** On start: pick up the linked file again. Permission usually has to be given again with a click. */
export async function restore() {
  if (!supported) return;
  try {
    const h = await idb('readonly', (s) => s.get(KEY));
    if (!h) return;
    st.handle = h;
    st.status = (await h.queryPermission({ mode: 'readwrite' })) === 'granted' ? 'linked' : 'needs-permission';
    if (st.status === 'linked') st.lastText = await read();
    emit();
    return st.status === 'linked' ? st.lastText : null;
  } catch (e) { fail(e); return null; }
}

/** The file and this device disagree: let the reader choose. */
export function markConflict() { st.status = 'conflict'; emit(); }

/** Give permission again (must run inside a click). Returns the file's text so the caller can load it. */
export async function reconnect() {
  try {
    if ((await st.handle.requestPermission({ mode: 'readwrite' })) !== 'granted') return null;
    st.status = 'linked'; st.lastText = await read(); emit();
    return st.lastText;
  } catch (e) { fail(e); return null; }
}

/** Create a new project file and write the current project into it. */
export async function create(suggestedName, text) {
  try {
    st.handle = await window.showSaveFilePicker({ suggestedName, ...opts });
    await write(text); await keep(st.handle); st.status = 'linked'; st.message = ''; emit();
    return true;
  } catch (e) { if (e?.name !== 'AbortError') fail(e); return false; }
}

/** Open an existing project file. Returns its text; the caller applies it. */
export async function open() {
  try {
    const [h] = await window.showOpenFilePicker(opts);
    const text = await (await h.getFile()).text();
    return { text, link: async () => { st.handle = h; st.lastText = text; st.status = 'linked'; st.message = ''; await keep(h); emit(); } };
  } catch (e) { if (e?.name !== 'AbortError') fail(e); return null; }
}

export async function disconnect() {
  clearTimeout(timer);
  st.handle = null; st.status = 'off'; st.lastText = null; st.lastSaved = null; st.message = '';
  try { await keep(null); } catch {}
  emit();
}

/** Every local save: write the project to the file a moment later, unless someone else changed it. */
export function scheduleWrite(getText) {
  if (suppress || st.status !== 'linked') return;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    try {
      const now = await read();
      if (st.lastText !== null && now !== st.lastText) { st.status = 'conflict'; emit(); return; }
      await write(getText()); emit();
    } catch (e) { fail(e); }
  }, 1200);
}

/** Back on the tab: has the file been changed elsewhere (another computer, a colleague)? */
export async function check() {
  if (st.status !== 'linked') return;
  try { if ((await read()) !== st.lastText) { st.status = 'conflict'; emit(); } } catch (e) { fail(e); }
}

/** Conflict: write this device's project over the file. */
export async function keepMine(text) { try { await write(text); st.status = 'linked'; emit(); } catch (e) { fail(e); } }
/** Conflict: take the file's version. Returns its text; the caller applies it without writing back. */
export async function loadTheirs() { try { const t = await read(); st.lastText = t; st.status = 'linked'; emit(); return t; } catch (e) { fail(e); return null; } }
/** Apply a loaded project without writing it straight back. */
export function quietly(fn) { suppress = true; try { fn(); } finally { suppress = false; } }
