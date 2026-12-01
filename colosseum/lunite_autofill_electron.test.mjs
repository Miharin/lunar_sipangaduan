/*
 *        (\__/)
 *        (˶ᵔ ᵕ ᵔ˶)  < "Lunar Territory."
 *       / >[CRIMSON+]>   "Hands off, unless you're Miharin."
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  luniteConfigureRuntime,
  luniteEnsureWritableDataFiles,
  luniteGetDataPath,
  lunitePrepareTicketPayload,
  luniteStartDocumentationServer,
} from "../documentation_it.mjs";
import {
  luniteClassifyPortalUrl,
  luniteBuildPortalScriptPayload,
} from "../electron/lunite_portal_autofill.mjs";

// === [DIVISION START: LUNITE_ELECTRON_DATA_DIR_TRIALS] ===

test("luniteEnsureWritableDataFiles seeds defaults into userData without overwriting existing settings", () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lunite-userdata-"));
  try {
    luniteEnsureWritableDataFiles(tempRoot);
    assert.ok(fs.existsSync(path.join(tempRoot, "lunar_settings.json")));
    assert.ok(fs.existsSync(path.join(tempRoot, "it_templates.json")));
    assert.ok(fs.existsSync(path.join(tempRoot, "portal_options.json")));

    // Write custom settings and ensure re-seeding preserves them
    const customSettingsPath = path.join(tempRoot, "lunar_settings.json");
    fs.writeFileSync(
      customSettingsPath,
      JSON.stringify({ activeProfile: "Teammate", portalUsername: "99999" }),
      "utf8",
    );

    luniteEnsureWritableDataFiles(tempRoot);
    const reloaded = JSON.parse(fs.readFileSync(customSettingsPath, "utf8"));
    assert.equal(reloaded.activeProfile, "Teammate");
    assert.equal(reloaded.portalUsername, "99999");

    luniteConfigureRuntime({ dataDir: tempRoot });
    assert.equal(luniteGetDataPath("lunar_settings.json"), path.resolve(tempRoot, "lunar_settings.json"));
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

// === [DIVISION END: LUNITE_ELECTRON_DATA_DIR_TRIALS] ===

// === [DIVISION START: LUNITE_AUTOFILL_PAYLOAD_AND_SERVER_TRIALS] ===

test("luniteClassifyPortalUrl and luniteBuildPortalScriptPayload normalize Auto-Fill state", () => {
  assert.equal(luniteClassifyPortalUrl("http://192.168.0.152/it/login"), "login");
  assert.equal(
    luniteClassifyPortalUrl("http://192.168.0.152/it/pangaduan/formulir_pengaduan"),
    "form",
  );
  assert.equal(luniteClassifyPortalUrl("http://192.168.0.152/it/Dashboard"), "dashboard");

  const donePayload = luniteBuildPortalScriptPayload({
    namaPengadu: "Bidan Ani",
    statusValue: "1",
    dilanjutkanValue: "01229",
  });
  assert.equal(donePayload.statusValue, "1");
  assert.equal(donePayload.dilanjutkanValue, "");

  const pendingPayload = luniteBuildPortalScriptPayload({
    namaPengadu: "Bidan Ani",
    statusValue: "2",
    dilanjutkanValue: "01229",
  });
  assert.equal(pendingPayload.statusValue, "2");
  assert.equal(pendingPayload.dilanjutkanValue, "01229");
});

test("lunitePrepareTicketPayload and /api/prepare-autofill work cleanly via Electron portalBridge without git repo", async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lunite-server-"));
  let renderedCalls = 0;

  const portalBridge = {
    renderHtmlToPng: async ({ outPath }) => {
      renderedCalls++;
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, Buffer.from("PNG_MOCK"));
      return outPath;
    },
    extractPortalOptions: async () => ({
      unitOptions: [{ value: "44", text: "Inst. Rekam Medik" }],
      jenisAduanOptions: [{ value: "4", text: "Perbaikan Aplikasi" }],
    }),
  };

  const { server, port } = await luniteStartDocumentationServer({
    port: 0,
    host: "127.0.0.1",
    dataDir: tempRoot,
    openBrowser: false,
    portalBridge,
  });

  try {
    const initRes = await fetch(`http://127.0.0.1:${port}/api/init`);
    assert.equal(initRes.status, 200);
    const initJson = await initRes.json();
    assert.ok(initJson.settings);
    assert.ok(Array.isArray(initJson.templates));

    const prepRes = await fetch(`http://127.0.0.1:${port}/api/prepare-autofill`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "programmer",
        namaPengadu: "Sigit",
        unitValue: "44",
        jenisAduanValue: "4",
        isiKomplain: "Perbaikan fitur auto-fill desktop",
        repoPath: "",
      }),
    });
    assert.equal(prepRes.status, 200);
    const prepJson = await prepRes.json();
    assert.equal(prepJson.success, true);
    assert.equal(renderedCalls, 1);
    assert.ok(fs.existsSync(prepJson.prepared.finalScreenshot));
    assert.ok(prepJson.prepared.cleanKomplainHtml.includes("Perbaikan fitur auto-fill desktop"));

    const directPrepared = await lunitePrepareTicketPayload(
      {
        role: "it_support",
        namaPengadu: "Unit IGD",
        unitValue: "10",
        jenisAduanValue: "1",
        isiKomplain: "Perbaikan printer thermal",
      },
      initJson.settings,
    );
    assert.equal(directPrepared.role, "it_support");
    assert.equal(directPrepared.unitValue, "10");
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

// === [DIVISION END: LUNITE_AUTOFILL_PAYLOAD_AND_SERVER_TRIALS] ===
