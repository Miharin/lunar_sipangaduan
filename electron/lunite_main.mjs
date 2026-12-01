/*
 *        (\__/)
 *        (˶ᵔ ᵕ ᵔ˶)  < "Lunar Territory."
 *       / >[CRIMSON+]>   "Hands off, unless you're Miharin."
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { app, BrowserWindow, WebContentsView, ipcMain, dialog, shell } from "electron";
import {
  luniteStartDocumentationServer,
  luniteGetDataPath,
} from "../documentation_it.mjs";
import {
  luniteClassifyPortalUrl,
  luniteAutoFillOnWebContents,
  luniteRenderDiffCardOffscreen,
  luniteExtractOptionsViaWindow,
} from "./lunite_portal_autofill.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// === [DIVISION START: LUNITE_ELECTRON_STATE] ===

const LUNITE_PORTAL_PARTITION = "persist:sipangaduan";
let luniteMainWindow = null;
let lunitePortalView = null;
let luniteHttpServer = null;
let luniteServerPort = 3721;
let lunitePortalBounds = { x: 0, y: 0, width: 0, height: 0, visible: false };

/*
 * Territory: luniteReadActivePortalUrl — Resolves configured Si-Pangaduan URL from writable userData settings.
 */
function luniteReadActivePortalUrl() {
  try {
    const settingsPath = luniteGetDataPath("lunar_settings.json");
    if (fs.existsSync(settingsPath)) {
      const parsed = JSON.parse(fs.readFileSync(settingsPath, "utf8"));
      if (parsed && parsed.portalUrl) return parsed.portalUrl;
    }
  } catch (_) {}
  return "http://192.168.0.152/it/";
}

/*
 * Territory: luniteBuildPortalStateSnapshot — Builds current navigation and route metadata for the Dashboard toolbar.
 */
function luniteBuildPortalStateSnapshot() {
  if (!lunitePortalView || lunitePortalView.webContents.isDestroyed()) {
    return {
      ready: false,
      url: luniteReadActivePortalUrl(),
      title: "Si-Pangaduan",
      routeKind: "unknown",
      isLoading: false,
      canGoBack: false,
    };
  }
  const wc = lunitePortalView.webContents;
  const currentUrl = wc.getURL() || luniteReadActivePortalUrl();
  return {
    ready: true,
    url: currentUrl,
    title: wc.getTitle() || "Si-Pangaduan",
    routeKind: luniteClassifyPortalUrl(currentUrl),
    isLoading: wc.isLoadingMainFrame(),
    canGoBack: wc.navigationHistory ? wc.navigationHistory.canGoBack() : false,
  };
}

/*
 * Territory: luniteBroadcastPortalState — Emits current portal navigation state to the Dashboard renderer.
 */
function luniteBroadcastPortalState() {
  if (!luniteMainWindow || luniteMainWindow.isDestroyed()) return;
  luniteMainWindow.webContents.send("lunite:portal-state", luniteBuildPortalStateSnapshot());
}

/*
 * Territory: luniteApplyPortalBounds — Updates the embedded WebContentsView geometry and visibility cleanly.
 */
function luniteApplyPortalBounds(bounds = lunitePortalBounds) {
  let x = Math.max(0, Math.round(Number(bounds.x) || 0));
  let y = Math.max(0, Math.round(Number(bounds.y) || 0));
  let width = Math.max(0, Math.round(Number(bounds.width) || 0));
  let height = Math.max(0, Math.round(Number(bounds.height) || 0));

  if (luniteMainWindow && !luniteMainWindow.isDestroyed()) {
    const [cw, ch] = luniteMainWindow.getContentSize();
    x = Math.min(x, cw);
    y = Math.min(y, ch);
    width = Math.max(0, Math.min(width, cw - x));
    height = Math.max(0, Math.min(height, ch - y));
  }

  lunitePortalBounds = {
    x,
    y,
    width,
    height,
    visible: Boolean(bounds.visible && width > 20 && height > 20),
  };

  if (!lunitePortalView || lunitePortalView.webContents.isDestroyed()) return;
  lunitePortalView.setVisible(lunitePortalBounds.visible);
  if (lunitePortalBounds.visible) {
    lunitePortalView.setBounds({
      x: lunitePortalBounds.x,
      y: lunitePortalBounds.y,
      width: lunitePortalBounds.width,
      height: lunitePortalBounds.height,
    });
  }
}

// === [DIVISION END: LUNITE_ELECTRON_STATE] ===

// === [DIVISION START: LUNITE_ELECTRON_WINDOWS_AND_IPC] ===

/*
 * Territory: luniteCreateMainWorkspace — Boots the main BrowserWindow and embedded Si-Pangaduan WebContentsView.
 */
function luniteCreateMainWorkspace() {
  const iconPath = path.resolve(__dirname, "assets", "lunite_icon.png");
  luniteMainWindow = new BrowserWindow({
    width: 1560,
    height: 940,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: "#09080e",
    title: "Lunar Si-Pangaduan — Auto-Fill Workspace",
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.resolve(__dirname, "lunite_preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  lunitePortalView = new WebContentsView({
    webPreferences: {
      partition: LUNITE_PORTAL_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  lunitePortalView.setVisible(false);
  luniteMainWindow.contentView.addChildView(lunitePortalView);

  const portalWc = lunitePortalView.webContents;
  portalWc.on("did-start-loading", luniteBroadcastPortalState);
  portalWc.on("did-stop-loading", luniteBroadcastPortalState);
  portalWc.on("did-navigate", luniteBroadcastPortalState);
  portalWc.on("did-navigate-in-page", luniteBroadcastPortalState);
  portalWc.on("page-title-updated", luniteBroadcastPortalState);
  portalWc.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      portalWc.loadURL(url).catch(() => {});
    }
    return { action: "deny" };
  });

  luniteMainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: "deny" };
  });

  luniteMainWindow.on("resize", () => {
    luniteApplyPortalBounds(lunitePortalBounds);
  });

  luniteMainWindow.on("closed", () => {
    luniteMainWindow = null;
    lunitePortalView = null;
  });

  const initialPortalUrl = luniteReadActivePortalUrl();
  portalWc.loadURL(initialPortalUrl).catch(() => {});
  luniteMainWindow.loadURL(`http://127.0.0.1:${luniteServerPort}/`);
}

/*
 * Territory: luniteRegisterIpcHandlers — Registers all Electron IPC handlers for layout bounds, portal navigation, Auto-Fill, and native file dialogs.
 */
function luniteRegisterIpcHandlers() {
  ipcMain.on("lunite:set-portal-bounds", (_event, bounds) => {
    luniteApplyPortalBounds(bounds || {});
  });

  ipcMain.handle("lunite:get-portal-state", () => {
    return luniteBuildPortalStateSnapshot();
  });

  ipcMain.handle("lunite:portal-action", async (_event, { action, payload = {} } = {}) => {
    if (!lunitePortalView || lunitePortalView.webContents.isDestroyed()) {
      return { success: false, error: "Panel Si-Pangaduan belum siap." };
    }
    const wc = lunitePortalView.webContents;
    const basePortalUrl = payload.portalUrl || luniteReadActivePortalUrl();

    if (action === "reload") {
      wc.reload();
    } else if (action === "back") {
      if (wc.navigationHistory && wc.navigationHistory.canGoBack()) {
        wc.navigationHistory.goBack();
      }
    } else if (action === "open_form") {
      const formUrl = new URL("pangaduan/formulir_pengaduan", basePortalUrl).href;
      await wc.loadURL(formUrl);
    } else if (action === "open_home") {
      await wc.loadURL(basePortalUrl);
    } else if (action === "navigate" && payload.url) {
      await wc.loadURL(payload.url);
    }

    luniteBroadcastPortalState();
    return { success: true, state: luniteBuildPortalStateSnapshot() };
  });

  ipcMain.handle("lunite:autofill-portal", async (_event, payload = {}) => {
    if (!lunitePortalView || lunitePortalView.webContents.isDestroyed()) {
      throw new Error("Panel Si-Pangaduan belum siap.");
    }
    const result = await luniteAutoFillOnWebContents(lunitePortalView.webContents, payload);
    luniteBroadcastPortalState();
    return result;
  });

  ipcMain.handle("lunite:pick-folder", async (_event, defaultPath = "") => {
    const res = await dialog.showOpenDialog(luniteMainWindow, {
      title: "Pilih Folder Project Git",
      defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
      properties: ["openDirectory"],
    });
    if (res.canceled || !res.filePaths?.length) {
      return { canceled: true, path: "" };
    }
    return { canceled: false, path: res.filePaths[0] };
  });

  ipcMain.handle("lunite:pick-image", async () => {
    const res = await dialog.showOpenDialog(luniteMainWindow, {
      title: "Pilih Foto Bukti (PNG / JPG / WebP)",
      properties: ["openFile"],
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp", "bmp"] }],
    });
    if (res.canceled || !res.filePaths?.length) {
      return { canceled: true, path: "" };
    }
    const chosen = res.filePaths[0];
    const ext = path.extname(chosen).toLowerCase().replace(".", "") || "png";
    const mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
    const base64 = fs.readFileSync(chosen).toString("base64");
    return {
      canceled: false,
      path: chosen,
      fileName: path.basename(chosen),
      imageBase64: `data:${mime};base64,${base64}`,
    };
  });
}

// === [DIVISION END: LUNITE_ELECTRON_WINDOWS_AND_IPC] ===

// === [DIVISION START: LUNITE_ELECTRON_LIFECYCLE] ===

const luniteHasLock = app.requestSingleInstanceLock();
if (!luniteHasLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (luniteMainWindow) {
      if (luniteMainWindow.isMinimized()) luniteMainWindow.restore();
      luniteMainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    const userDataDir = app.getPath("userData");
    const portalBridge = {
      renderHtmlToPng: (opts) => luniteRenderDiffCardOffscreen(BrowserWindow, opts),
      extractPortalOptions: (opts) =>
        luniteExtractOptionsViaWindow(BrowserWindow, {
          ...opts,
          partition: LUNITE_PORTAL_PARTITION,
        }),
    };

    const started = await luniteStartDocumentationServer({
      port: 0,
      host: "127.0.0.1",
      dataDir: userDataDir,
      openBrowser: false,
      portalBridge,
    });
    luniteHttpServer = started.server;
    luniteServerPort = started.port;

    luniteRegisterIpcHandlers();
    luniteCreateMainWorkspace();
  });

  app.on("window-all-closed", () => {
    if (luniteHttpServer) {
      try {
        luniteHttpServer.close();
      } catch (_) {}
    }
    if (process.platform !== "darwin") {
      app.quit();
    }
  });
}

// === [DIVISION END: LUNITE_ELECTRON_LIFECYCLE] ===
