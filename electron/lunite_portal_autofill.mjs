/*
 *        (\__/)
 *        (˶ᵔ ᵕ ᵔ˶)  < "Lunar Territory."
 *       / >[CRIMSON+]>   "Hands off, unless you're Miharin."
 */

import fs from "fs";
import path from "path";

// === [DIVISION START: LUNITE_ELECTRON_PORTAL_HELPERS] ===

const LUNITE_DEFAULT_PORTAL_URL = "http://192.168.0.152/it/";

/*
 * Territory: luniteSleepMs — Resolves after a specified millisecond delay.
 */
function luniteSleepMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

/*
 * Territory: luniteClassifyPortalUrl — Classifies Si-Pangaduan route state from a URL string.
 */
export function luniteClassifyPortalUrl(rawUrl = "") {
  const normalized = String(rawUrl || "").toLowerCase();
  if (!normalized) return "unknown";
  if (normalized.includes("formulir_pengaduan")) return "form";
  if (normalized.includes("/login")) return "login";
  if (normalized.includes("/dashboard")) return "dashboard";
  return "portal";
}

/*
 * Territory: luniteBuildPortalScriptPayload — Normalizes prepared ticket fields into a serializable object for WebContents injection.
 */
export function luniteBuildPortalScriptPayload(prepared = {}) {
  return {
    namaPengadu: String(prepared.namaPengadu || ""),
    petugasValue: String(prepared.petugasValue || ""),
    unitValue: String(prepared.unitValue || "44"),
    jenisAduanValue: String(prepared.jenisAduanValue || "4"),
    statusValue: String(prepared.statusValue || "1") === "2" ? "2" : "1",
    dilanjutkanValue:
      String(prepared.statusValue || "1") === "2"
        ? String(prepared.dilanjutkanValue || "")
        : "",
    noRm: String(prepared.noRm || "-"),
    cleanKomplainHtml: String(prepared.cleanKomplainHtml || ""),
    rawIsiKomplain: String(prepared.rawIsiKomplain || ""),
    waktuPenerimaan: String(prepared.waktuPenerimaan || ""),
    waktuPenyelesaian: String(prepared.waktuPenyelesaian || ""),
  };
}

/*
 * Territory: luniteWaitForPageLoad — Waits until a WebContents finishes loading or reaches timeout.
 */
function luniteWaitForPageLoad(webContents, timeoutMs = 15000) {
  return new Promise((resolve) => {
    if (!webContents || webContents.isDestroyed()) {
      resolve(false);
      return;
    }
    if (!webContents.isLoadingMainFrame()) {
      resolve(true);
      return;
    }
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      webContents.removeListener("did-finish-load", onDone);
      webContents.removeListener("did-fail-load", onFail);
      resolve(ok);
    };
    const onDone = () => finish(true);
    const onFail = () => finish(false);
    const timer = setTimeout(() => finish(false), timeoutMs);
    webContents.once("did-finish-load", onDone);
    webContents.once("did-fail-load", onFail);
  });
}

/*
 * Territory: luniteWaitForSelector — Polls a WebContents DOM until the CSS selector exists and is ready.
 */
async function luniteWaitForSelector(webContents, selector, timeoutMs = 12000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    if (!webContents || webContents.isDestroyed()) return false;
    try {
      const found = await webContents.executeJavaScript(
        `Boolean(document.querySelector(${JSON.stringify(selector)}))`,
        true,
      );
      if (found) return true;
    } catch (_) {}
    await luniteSleepMs(180);
  }
  return false;
}

// === [DIVISION END: LUNITE_ELECTRON_PORTAL_HELPERS] ===

// === [DIVISION START: LUNITE_ELECTRON_CDP_AND_AUTH] ===

/*
 * Territory: luniteAttachFileViaDebugger — Sets a local file path onto an <input type="file"> using Chromium DevTools Protocol.
 */
async function luniteAttachFileViaDebugger(webContents, selector, filePath) {
  if (!filePath || !fs.existsSync(filePath)) return false;
  const resolvedPath = path.resolve(filePath);
  const dbg = webContents.debugger;
  let attachedHere = false;

  try {
    if (!dbg.isAttached()) {
      dbg.attach("1.3");
      attachedHere = true;
    }
    const { root } = await dbg.sendCommand("DOM.getDocument", { depth: -1 });
    const { nodeId } = await dbg.sendCommand("DOM.querySelector", {
      nodeId: root.nodeId,
      selector,
    });
    if (!nodeId) return false;

    await dbg.sendCommand("DOM.setFileInputFiles", {
      nodeId,
      files: [resolvedPath],
    });
    await webContents.executeJavaScript(
      `(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (el) el.dispatchEvent(new Event("change", { bubbles: true }));
      })()`,
      true,
    );
    return true;
  } finally {
    if (attachedHere && dbg.isAttached()) {
      try {
        dbg.detach();
      } catch (_) {}
    }
  }
}

/*
 * Territory: luniteNormalizeBasePortalUrl — Ensures the base portal URL always ends with a trailing slash.
 */
function luniteNormalizeBasePortalUrl(rawUrl = LUNITE_DEFAULT_PORTAL_URL) {
  const trimmed = String(rawUrl || LUNITE_DEFAULT_PORTAL_URL).trim() || LUNITE_DEFAULT_PORTAL_URL;
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

/*
 * Territory: luniteSafeLoadUrl — Loads a URL on WebContents safely without missing already-fired load events or failing on redirect aborts.
 */
async function luniteSafeLoadUrl(webContents, targetUrl, timeoutMs = 15000) {
  try {
    await Promise.race([
      webContents.loadURL(targetUrl),
      luniteSleepMs(timeoutMs),
    ]);
  } catch (err) {
    // Electron throws ERR_ABORTED (-3) when a server 302 redirect interrupts the initial URL load
    if (!err || (err.code !== "ERR_ABORTED" && !String(err.message || "").includes("ERR_ABORTED"))) {
      throw err;
    }
  }

  const deadline = Date.now() + Math.min(6000, timeoutMs);
  while (Date.now() < deadline && !webContents.isDestroyed() && webContents.isLoadingMainFrame()) {
    await luniteSleepMs(80);
  }
}

/*
 * Territory: luniteEnsureWebContentsAuthenticated — Navigates to Si-Pangaduan and logs in if the login screen is active.
 */
export async function luniteEnsureWebContentsAuthenticated(
  webContents,
  { portalUrl = LUNITE_DEFAULT_PORTAL_URL, portalUsername = "", portalPassword = "" } = {},
) {
  const basePortalUrl = luniteNormalizeBasePortalUrl(portalUrl);
  const currentUrl = webContents.getURL() || "";
  const baseOrigin = new URL(basePortalUrl).origin;

  if (!currentUrl.startsWith(baseOrigin)) {
    await luniteSafeLoadUrl(webContents, basePortalUrl, 15000);
  }

  const readAuthState = async () =>
    await webContents
      .executeJavaScript(
        `(() => {
          const userEl = document.querySelector("#username");
          const passEl = document.querySelector("#password");
          const isVisible = Boolean(userEl && userEl.offsetParent !== null);
          const errEl = document.querySelector(".swal2-html-container, .alert-danger, .error");
          return {
            url: window.location.href,
            hasLoginForm: Boolean(userEl && passEl && isVisible),
            hasFormField: Boolean(document.querySelector("#vb7a")),
            errorText: errEl ? errEl.textContent.trim() : "",
          };
        })()`,
        true,
      )
      .catch(() => ({
        url: webContents.getURL(),
        hasLoginForm: false,
        hasFormField: false,
        errorText: "",
      }));

  const authState = await readAuthState();
  const routeKind = luniteClassifyPortalUrl(authState.url);
  if (authState.hasFormField || (!authState.hasLoginForm && routeKind !== "login")) {
    return { skippedLogin: true, url: authState.url };
  }

  if (!portalUsername || !portalPassword) {
    throw new Error(
      "Portal meminta login. Isi Username & Password di ⚙️ Pengaturan atau login manual di panel Portal kanan.",
    );
  }

  await webContents.executeJavaScript(
    `(() => {
      const u = document.querySelector("#username");
      const p = document.querySelector("#password");
      const btn = document.querySelector("#btnLogin");
      const form = (btn && btn.form) || (u && u.form) || document.querySelector("form");
      if (u) {
        u.focus();
        u.value = ${JSON.stringify(String(portalUsername))};
        u.dispatchEvent(new Event("input", { bubbles: true }));
        u.dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (p) {
        p.focus();
        p.value = ${JSON.stringify(String(portalPassword))};
        p.dispatchEvent(new Event("input", { bubbles: true }));
        p.dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (btn) btn.click();
      else if (form) form.submit();
    })()`,
    true,
  );

  // Poll until navigation completes or URL leaves /login (no missed-event deadlocks)
  const deadline = Date.now() + 8000;
  await luniteSleepMs(250);
  while (Date.now() < deadline && !webContents.isDestroyed()) {
    if (!webContents.isLoadingMainFrame()) {
      const stateNow = await readAuthState();
      if (stateNow.errorText) break;
      if (!stateNow.hasLoginForm && luniteClassifyPortalUrl(stateNow.url) !== "login") {
        return { skippedLogin: false, url: stateNow.url };
      }
    }
    await luniteSleepMs(180);
  }

  const postState = await readAuthState();

  if (postState.hasLoginForm || luniteClassifyPortalUrl(postState.url) === "login") {
    const detail = postState.errorText ? ` (${postState.errorText})` : "";
    throw new Error(
      `Login Si-Pangaduan belum berhasil${detail}. Cek NIK & Password di ⚙️ Pengaturan, atau login manual langsung di panel Si-Pangaduan lalu klik Auto-Fill lagi.`,
    );
  }

  return { skippedLogin: false, url: postState.url };
}

// === [DIVISION END: LUNITE_ELECTRON_CDP_AND_AUTH] ===

// === [DIVISION START: LUNITE_ELECTRON_AUTOFILL_CORE] ===

/*
 * Territory: luniteAutoFillOnWebContents — Navigates to formulir_pengaduan, populates all fields and #filex, and stops at CAPTCHA/Simpan.
 */
export async function luniteAutoFillOnWebContents(
  webContents,
  { portalUrl = LUNITE_DEFAULT_PORTAL_URL, portalUsername = "", portalPassword = "", prepared = {} } = {},
) {
  if (!webContents || webContents.isDestroyed()) {
    throw new Error("Panel browser Si-Pangaduan tidak aktif.");
  }

  const basePortalUrl = luniteNormalizeBasePortalUrl(portalUrl);
  await luniteEnsureWebContentsAuthenticated(webContents, {
    portalUrl: basePortalUrl,
    portalUsername,
    portalPassword,
  });

  const formUrl = new URL("pangaduan/formulir_pengaduan", basePortalUrl).href;
  await luniteSafeLoadUrl(webContents, formUrl, 15000);

  const landedUrl = webContents.getURL() || "";
  if (luniteClassifyPortalUrl(landedUrl) === "login") {
    await luniteEnsureWebContentsAuthenticated(webContents, {
      portalUrl: basePortalUrl,
      portalUsername,
      portalPassword,
    });
    await luniteSafeLoadUrl(webContents, formUrl, 15000);
  }

  const formReady = await luniteWaitForSelector(webContents, "#vb7a", 8000);
  if (!formReady) {
    const currentAfterWait = webContents.getURL() || "";
    if (luniteClassifyPortalUrl(currentAfterWait) === "login") {
      throw new Error(
        "Sesi Si-Pangaduan meminta login. Periksa Username/Password di ⚙️ Pengaturan atau login manual di panel Portal kanan.",
      );
    }
    throw new Error(
      `Formulir Si-Pangaduan (#vb7a) tidak ditemukan di ${currentAfterWait || formUrl}. Pastikan portal dapat diakses dan Anda sudah login.`,
    );
  }

  await luniteSleepMs(300);
  const payload = luniteBuildPortalScriptPayload(prepared);

  const fillResult = await webContents.executeJavaScript(
    `(() => {
      const data = ${JSON.stringify(payload)};
      const setInputVal = (sel, val) => {
        const el = document.querySelector(sel);
        if (!el) return false;
        el.focus();
        el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      };

      const setSelectVal = (sel, val) => {
        const select = document.querySelector(sel);
        if (!select) return false;
        const needle = String(val ?? "");
        const opts = Array.from(select.options || []);
        const match =
          opts.find((o) => o.value === needle) ||
          opts.find((o) => o.text.toLowerCase().includes(needle.toLowerCase()));
        const finalVal = match ? match.value : needle;
        select.value = finalVal;
        if (window.$) {
          $(select).val(finalVal).trigger("change");
        } else {
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
        return true;
      };

      const setDatePicker = (sel, dateStr) => {
        if (!dateStr) return false;
        const el = window.$ ? $(sel) : null;
        const drp = el && el.data ? el.data("daterangepicker") : null;
        if (drp) {
          drp.setStartDate(dateStr);
          drp.setEndDate(dateStr);
          el.val(drp.startDate.format(drp.locale ? drp.locale.format : "YYYY-MM-DD  HH:mm"));
          drp.hide();
          el.trigger("change");
          return true;
        }
        return setInputVal(sel, dateStr);
      };

      setInputVal("#vb7a", data.namaPengadu);
      setSelectVal("#profesix", data.petugasValue);
      setSelectVal("#id_bagian_api", data.unitValue);

      const htmlContent = data.cleanKomplainHtml || data.rawIsiKomplain || "";
      if (window.$ && $("#summernote1").length && $.fn.summernote) {
        $("#summernote1").summernote("code", htmlContent);
        $("#summernote1").trigger("summernote.change", [htmlContent]);
      } else {
        const ed = document.querySelector(".note-editable");
        if (ed) {
          ed.innerHTML = htmlContent;
          ed.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }

      setSelectVal("#jenis_aduan", data.jenisAduanValue);
      setInputVal("#vb7b", data.noRm || "-");

      setSelectVal("#status", data.statusValue);
      if (typeof window.changeHiddenInput === "function") {
        try { window.changeHiddenInput(); } catch (_) {}
      }

      const profesiSel = document.getElementById("profesi");
      if (profesiSel) {
        if (data.statusValue === "2") {
          profesiSel.disabled = false;
          if (data.dilanjutkanValue) setSelectVal("#profesi", data.dilanjutkanValue);
        } else {
          profesiSel.value = "";
          profesiSel.disabled = true;
          if (window.$) $(profesiSel).val("").trigger("change");
          else profesiSel.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }

      setDatePicker("#reservation3", data.waktuPenerimaan);
      setDatePicker("#reservation31", data.waktuPenyelesaian);
      if (window.$) {
        try { $(".daterangepicker").hide(); } catch (_) {}
      }

      const captchaEl = document.getElementById("captcha_code");
      const saveBtn = document.getElementById("btn_save");
      const focusTarget = captchaEl || saveBtn;
      if (focusTarget) {
        focusTarget.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => {
          try { focusTarget.focus(); } catch (_) {}
        }, 180);
      }

      return {
        hasCaptcha: Boolean(captchaEl),
        url: window.location.href,
      };
    })()`,
    true,
  );

  let attachedFile = false;
  if (prepared.finalScreenshot && fs.existsSync(prepared.finalScreenshot)) {
    attachedFile = await luniteAttachFileViaDebugger(
      webContents,
      "#filex",
      prepared.finalScreenshot,
    );
  }

  return {
    success: true,
    attachedFile,
    hasCaptcha: Boolean(fillResult?.hasCaptcha),
    url: fillResult?.url || webContents.getURL(),
  };
}

// === [DIVISION END: LUNITE_ELECTRON_AUTOFILL_CORE] ===

// === [DIVISION START: LUNITE_ELECTRON_NATIVE_BRIDGE] ===

/*
 * Territory: luniteRenderDiffCardOffscreen — Renders an HTML diff card in an offscreen BrowserWindow and captures a cropped PNG.
 */
export async function luniteRenderDiffCardOffscreen(
  BrowserWindowClass,
  { html, outPath, selector = ".card", width = 1040, height = 700 } = {},
) {
  const win = new BrowserWindowClass({
    show: false,
    width,
    height,
    useContentSize: true,
    backgroundColor: "#0c0a10",
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
    },
  });

  try {
    await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    await luniteSleepMs(140);

    const rect = await win.webContents.executeJavaScript(
      `(() => {
        const el = document.querySelector(${JSON.stringify(selector)});
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          x: Math.max(0, Math.floor(r.left)),
          y: Math.max(0, Math.floor(r.top)),
          width: Math.max(100, Math.ceil(r.width)),
          height: Math.max(100, Math.ceil(r.height)),
        };
      })()`,
      true,
    );

    if (rect && rect.height + rect.y > height) {
      win.setContentSize(width, Math.min(4000, rect.height + rect.y + 40));
      await luniteSleepMs(80);
    }

    const image = rect
      ? await win.webContents.capturePage(rect)
      : await win.webContents.capturePage();
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, image.toPNG());
    return outPath;
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

/*
 * Territory: luniteExtractOptionsViaWindow — Harvests live select options from Si-Pangaduan using a hidden Electron BrowserWindow.
 */
export async function luniteExtractOptionsViaWindow(
  BrowserWindowClass,
  { portalUrl = LUNITE_DEFAULT_PORTAL_URL, username = "", password = "", partition = "persist:sipangaduan" } = {},
) {
  const win = new BrowserWindowClass({
    show: false,
    width: 1280,
    height: 800,
    webPreferences: {
      partition,
      contextIsolation: true,
      sandbox: true,
    },
  });

  try {
    const basePortalUrl = luniteNormalizeBasePortalUrl(portalUrl);
    await luniteEnsureWebContentsAuthenticated(win.webContents, {
      portalUrl: basePortalUrl,
      portalUsername: username,
      portalPassword: password,
    });

    const formUrl = new URL("pangaduan/formulir_pengaduan", basePortalUrl).href;
    await luniteSafeLoadUrl(win.webContents, formUrl, 15000);
    const ready = await luniteWaitForSelector(win.webContents, "#id_bagian_api", 10000);
    if (!ready) {
      throw new Error("Dropdown #id_bagian_api tidak ditemukan pada halaman formulir.");
    }

    await luniteSleepMs(250);
    return await win.webContents.executeJavaScript(
      `(() => {
        const getOptions = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return [];
          return Array.from(el.options)
            .map((o) => ({ value: o.value, text: o.text.trim() }))
            .filter((o) => o.value !== "");
        };
        return {
          unitOptions: getOptions("#id_bagian_api"),
          jenisAduanOptions: getOptions("#jenis_aduan"),
          petugasOptions: getOptions("#profesix"),
          dilanjutkanOptions: getOptions("#profesi"),
          statusOptions: getOptions("#status"),
        };
      })()`,
      true,
    );
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

// === [DIVISION END: LUNITE_ELECTRON_NATIVE_BRIDGE] ===
