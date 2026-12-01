/*
 *        (\__/)
 *        (˶ᵔ ᵕ ᵔ˶)  < "Lunar Territory."
 *       / >[CRIMSON+]>   "Hands off, unless you're Miharin."
 */

const { contextBridge, ipcRenderer } = require("electron");

// === [DIVISION START: LUNITE_ELECTRON_PRELOAD_BRIDGE] ===

/*
 * Territory: luniteElectron — Exposes hardened IPC controls between the Lunar Dashboard renderer and Electron Main Process.
 */
contextBridge.exposeInMainWorld("luniteElectron", {
  isElectron: true,
  setPortalBounds: (bounds) => ipcRenderer.send("lunite:set-portal-bounds", bounds),
  portalAction: (action, payload = {}) =>
    ipcRenderer.invoke("lunite:portal-action", { action, payload }),
  autoFillPortal: (payload) => ipcRenderer.invoke("lunite:autofill-portal", payload),
  pickProjectFolder: (defaultPath = "") =>
    ipcRenderer.invoke("lunite:pick-folder", defaultPath),
  pickImageFile: () => ipcRenderer.invoke("lunite:pick-image"),
  getPortalState: () => ipcRenderer.invoke("lunite:get-portal-state"),
  onPortalStateChange: (callback) => {
    if (typeof callback !== "function") return () => {};
    const listener = (_event, state) => callback(state);
    ipcRenderer.on("lunite:portal-state", listener);
    return () => ipcRenderer.removeListener("lunite:portal-state", listener);
  },
});

// === [DIVISION END: LUNITE_ELECTRON_PRELOAD_BRIDGE] ===
