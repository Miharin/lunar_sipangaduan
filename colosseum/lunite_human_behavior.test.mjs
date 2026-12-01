/*
 *        (\__/)
 *        (˶ᵔ ᵕ ᵔ˶)  < "Lunar Territory."
 *       / >[CRIMSON+]>   "Hands off, unless you're Miharin."
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium } from "playwright-core";
import {
  LUNITE_HUMAN_SPEED_PROFILES,
  luniteResolveHumanProfile,
  luniteRandomTriangular,
  luniteBuildBezierPath,
  luniteGetStealthLaunchArgs,
  luniteGetStealthContextOptions,
  luniteApplyStealthInitScript,
  luniteHumanClick,
  luniteHumanType,
  luniteHumanFillSummernote,
  luniteHumanSelectOption,
  luniteHumanSetDateRangePicker,
} from "../lunite_human_behavior.mjs";
import { luniteClassifyPortalAuthUrl } from "../documentation_it.mjs";

// === [DIVISION START: LUNITE_UNIT_TESTS] ===

test("luniteResolveHumanProfile resolves natural, brisk, instant, and disabled modes", () => {
  assert.equal(luniteResolveHumanProfile({}).name, "natural");
  assert.equal(luniteResolveHumanProfile({ humanSpeed: "brisk" }).name, "brisk");
  assert.equal(luniteResolveHumanProfile({ humanSpeed: "instant" }).name, "instant");
  assert.equal(luniteResolveHumanProfile({ humanBehavior: false, humanSpeed: "natural" }).name, "instant");
  assert.equal(LUNITE_HUMAN_SPEED_PROFILES.natural.scale, 1.0);
});

test("luniteRandomTriangular stays within inclusive bounds", () => {
  for (let i = 0; i < 40; i++) {
    const val = luniteRandomTriangular(10, 50);
    assert.ok(val >= 10 && val <= 50, `Expected value between 10 and 50, got ${val}`);
  }
});

test("luniteBuildBezierPath generates smooth trajectory ending at target", () => {
  const path = luniteBuildBezierPath(100, 120, 620, 440, 16);
  assert.equal(path.length, 16);
  const last = path[path.length - 1];
  assert.equal(last.x, 620);
  assert.equal(last.y, 440);
});

test("luniteGetStealthLaunchArgs and luniteGetStealthContextOptions enforce stealth defaults", () => {
  const args = luniteGetStealthLaunchArgs(["--no-sandbox"]);
  assert.ok(args.includes("--disable-blink-features=AutomationControlled"));
  assert.ok(args.includes("--no-sandbox"));

  const ctx = luniteGetStealthContextOptions();
  assert.equal(ctx.locale, "id-ID");
  assert.equal(ctx.timezoneId, "Asia/Jakarta");
  assert.ok(ctx.viewport.width >= 1280);
  assert.ok(ctx.viewport.height >= 760);
});

test("luniteClassifyPortalAuthUrl distinguishes /login vs /Dashboard", () => {
  assert.equal(luniteClassifyPortalAuthUrl("http://192.168.0.152/it/login"), "login");
  assert.equal(luniteClassifyPortalAuthUrl("http://192.168.0.152/it/Login?next=x"), "login");
  assert.equal(luniteClassifyPortalAuthUrl("http://192.168.0.152/it/Dashboard"), "dashboard");
  assert.equal(luniteClassifyPortalAuthUrl("http://192.168.0.152/it/dashboard"), "dashboard");
  assert.equal(luniteClassifyPortalAuthUrl("http://192.168.0.152/it/"), "unknown");
});

// === [DIVISION END: LUNITE_UNIT_TESTS] ===

// === [DIVISION START: LUNITE_PLAYWRIGHT_MOCK_FORM_TRIAL] ===

test("Human behavior primitives populate mock Si-Pangaduan form and fire real events", async () => {
  const isWindows = process.platform === "win32";
  const browser = await chromium.launch({
    executablePath: isWindows
      ? undefined
      : fs.existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined,
    channel: isWindows ? "chrome" : undefined,
    headless: true,
    ignoreDefaultArgs: ["--enable-automation"],
    args: luniteGetStealthLaunchArgs(["--no-sandbox", "--disable-setuid-sandbox"]),
  });

  try {
    const context = await browser.newContext(luniteGetStealthContextOptions());
    await luniteApplyStealthInitScript(context);
    const page = await context.newPage();

    await page.setContent(`
      <!doctype html>
      <html>
        <body style="padding: 40px; font-family: sans-serif;">
          <input id="vb7a" type="text" value="Old Name" />
          <select id="id_bagian_api">
            <option value="">-- Pilih --</option>
            <option value="44">44 - Inst. Rekam Medik</option>
            <option value="145">145 - IT</option>
          </select>
          <div id="summernote1"></div>
          <div class="note-editable" contenteditable="true" style="min-height: 80px; border: 1px solid #ccc;"></div>
          <input id="reservation3" type="text" value="" />
          <button id="btn_save" type="button" onclick="window.__savedClicks = (window.__savedClicks || 0) + 1;">Simpan</button>
          <script>
            window.__events = [];
            document.getElementById("vb7a").addEventListener("input", () => window.__events.push("vb7a:input"));
            document.getElementById("id_bagian_api").addEventListener("change", () => window.__events.push("unit:change"));
            document.getElementById("reservation3").addEventListener("change", () => window.__events.push("drp:change"));
          </script>
        </body>
      </html>
    `);

    const webdriverVal = await page.evaluate(() => navigator.webdriver);
    assert.equal(webdriverVal, undefined);

    const brisk = luniteResolveHumanProfile({ humanSpeed: "brisk" });

    await luniteHumanType(page, "#vb7a", "Miharin", { profile: brisk });
    assert.equal(await page.locator("#vb7a").inputValue(), "Miharin");

    await luniteHumanSelectOption(page, "#id_bagian_api", "44", { profile: brisk });
    assert.equal(await page.locator("#id_bagian_api").inputValue(), "44");

    await luniteHumanFillSummernote(page, "<b>Perbaikan</b> modul selesai.", "Perbaikan modul selesai.", {
      profile: brisk,
    });
    const noteHtml = await page.locator(".note-editable").innerHTML();
    assert.ok(noteHtml.includes("Perbaikan"));

    await luniteHumanSetDateRangePicker(page, "#reservation3", "2026-11-25  15:10", {
      profile: brisk,
    });
    assert.equal(await page.locator("#reservation3").inputValue(), "2026-11-25  15:10");

    await luniteHumanClick(page, "#btn_save", { profile: brisk });
    const state = await page.evaluate(() => ({
      clicks: window.__savedClicks,
      events: window.__events,
    }));

    assert.equal(state.clicks, 1);
    assert.ok(state.events.includes("vb7a:input"));
    assert.ok(state.events.includes("unit:change"));
    assert.ok(state.events.includes("drp:change"));
  } finally {
    await browser.close();
  }
});

// === [DIVISION END: LUNITE_PLAYWRIGHT_MOCK_FORM_TRIAL] ===
