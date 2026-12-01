/*
 *        (\__/)
 *        (˶ᵔ ᵕ ᵔ˶)  < "Lunar Territory."
 *       / >[CRIMSON+]>   "Hands off, unless you're Miharin."
 */

// === [DIVISION START: LUNITE_HUMAN_CONFIG_AND_STATE] ===

const LUNITE_HUMAN_CURSOR_MAP = new WeakMap();

export const LUNITE_HUMAN_SPEED_PROFILES = {
  natural: {
    name: "natural",
    scale: 1.0,
    charMinMs: 42,
    charMaxMs: 112,
    punctuationPauseMinMs: 35,
    punctuationPauseMaxMs: 90,
    thinkPauseEveryChars: 18,
    thinkPauseMinMs: 130,
    thinkPauseMaxMs: 310,
    hoverMinMs: 85,
    hoverMaxMs: 210,
    clickHoldMinMs: 48,
    clickHoldMaxMs: 115,
    curveStepsMin: 14,
    curveStepsMax: 25,
    scrollStepsMin: 3,
    scrollStepsMax: 6,
    readPauseMinMs: 750,
    readPauseMaxMs: 1550,
    fieldPauseMinMs: 220,
    fieldPauseMaxMs: 560,
    batchCooldownMinMs: 1600,
    batchCooldownMaxMs: 3400,
  },
  brisk: {
    name: "brisk",
    scale: 0.48,
    charMinMs: 20,
    charMaxMs: 54,
    punctuationPauseMinMs: 16,
    punctuationPauseMaxMs: 42,
    thinkPauseEveryChars: 24,
    thinkPauseMinMs: 65,
    thinkPauseMaxMs: 150,
    hoverMinMs: 42,
    hoverMaxMs: 105,
    clickHoldMinMs: 28,
    clickHoldMaxMs: 65,
    curveStepsMin: 8,
    curveStepsMax: 14,
    scrollStepsMin: 2,
    scrollStepsMax: 4,
    readPauseMinMs: 350,
    readPauseMaxMs: 720,
    fieldPauseMinMs: 110,
    fieldPauseMaxMs: 260,
    batchCooldownMinMs: 750,
    batchCooldownMaxMs: 1500,
  },
  instant: {
    name: "instant",
    scale: 0,
    charMinMs: 0,
    charMaxMs: 0,
    punctuationPauseMinMs: 0,
    punctuationPauseMaxMs: 0,
    thinkPauseEveryChars: 9999,
    thinkPauseMinMs: 0,
    thinkPauseMaxMs: 0,
    hoverMinMs: 0,
    hoverMaxMs: 0,
    clickHoldMinMs: 10,
    clickHoldMaxMs: 20,
    curveStepsMin: 1,
    curveStepsMax: 2,
    scrollStepsMin: 1,
    scrollStepsMax: 1,
    readPauseMinMs: 0,
    readPauseMaxMs: 0,
    fieldPauseMinMs: 0,
    fieldPauseMaxMs: 0,
    batchCooldownMinMs: 0,
    batchCooldownMaxMs: 0,
  },
};

/*
 * Territory: luniteResolveHumanProfile — Resolves active human-behavior timing profile from settings or options.
 */
export function luniteResolveHumanProfile(options = {}) {
  if (options.humanBehavior === false) {
    return LUNITE_HUMAN_SPEED_PROFILES.instant;
  }
  const requested = String(options.humanSpeed || "natural").toLowerCase().trim();
  return LUNITE_HUMAN_SPEED_PROFILES[requested] || LUNITE_HUMAN_SPEED_PROFILES.natural;
}

/*
 * Territory: luniteRandomTriangular — Produces a natural bell-clustered random number between min and max.
 */
export function luniteRandomTriangular(min, max) {
  const lo = Number(min) || 0;
  const hi = Number(max) || 0;
  if (hi <= lo) return lo;
  const sample = (Math.random() + Math.random()) / 2;
  return lo + sample * (hi - lo);
}

/*
 * Territory: luniteHumanDelay — Pauses execution with human-like triangular timing variance.
 */
export async function luniteHumanDelay(page, minMs, maxMs, profile = LUNITE_HUMAN_SPEED_PROFILES.natural) {
  if (!page || page.isClosed() || profile.scale === 0) return 0;
  const duration = Math.max(0, Math.round(luniteRandomTriangular(minMs, maxMs)));
  if (duration > 0) {
    await page.waitForTimeout(duration);
  }
  return duration;
}

/*
 * Territory: luniteGetCursorPosition — Retrieves or initializes the virtual mouse cursor position for a page.
 */
function luniteGetCursorPosition(page) {
  let pos = LUNITE_HUMAN_CURSOR_MAP.get(page);
  if (!pos) {
    pos = {
      x: Math.round(luniteRandomTriangular(220, 480)),
      y: Math.round(luniteRandomTriangular(180, 360)),
    };
    LUNITE_HUMAN_CURSOR_MAP.set(page, pos);
  }
  return pos;
}

// === [DIVISION END: LUNITE_HUMAN_CONFIG_AND_STATE] ===

// === [DIVISION START: LUNITE_STEALTH_FINGERPRINT] ===

/*
 * Territory: luniteGetStealthLaunchArgs — Returns Chromium launch arguments tuned to suppress automation flags.
 */
export function luniteGetStealthLaunchArgs(baseArgs = []) {
  const merged = new Set([
    ...baseArgs,
    "--disable-blink-features=AutomationControlled",
    "--no-first-run",
    "--no-default-browser-check",
  ]);
  return Array.from(merged);
}

/*
 * Territory: luniteGetStealthContextOptions — Builds realistic browser context options with locale, timezone, and subtle viewport jitter.
 */
export function luniteGetStealthContextOptions(baseOptions = {}) {
  const baseVp = baseOptions.viewport || { width: 1580, height: 960 };
  const jitterW = Math.round(luniteRandomTriangular(-18, 18));
  const jitterH = Math.round(luniteRandomTriangular(-14, 14));
  return {
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    deviceScaleFactor: 1.25,
    ...baseOptions,
    viewport: {
      width: Math.max(1280, baseVp.width + jitterW),
      height: Math.max(760, baseVp.height + jitterH),
    },
  };
}

/*
 * Territory: luniteApplyStealthInitScript — Normalizes webdriver and browser navigator properties on every new page.
 */
export async function luniteApplyStealthInitScript(context) {
  if (!context || typeof context.addInitScript !== "function") return;
  await context.addInitScript(() => {
    try {
      Object.defineProperty(navigator, "webdriver", {
        get: () => undefined,
        configurable: true,
      });
    } catch (_) {}

    try {
      if (!navigator.languages || navigator.languages.length === 0) {
        Object.defineProperty(navigator, "languages", {
          get: () => ["id-ID", "id", "en-US", "en"],
          configurable: true,
        });
      }
    } catch (_) {}

    try {
      if (!window.chrome) {
        window.chrome = { runtime: {} };
      } else if (!window.chrome.runtime) {
        window.chrome.runtime = {};
      }
    } catch (_) {}
  });
}

// === [DIVISION END: LUNITE_STEALTH_FINGERPRINT] ===

// === [DIVISION START: LUNITE_BEZIER_MOUSE_AND_SCROLL] ===

/*
 * Territory: luniteBuildBezierPath — Generates a smooth cubic Bezier cursor trajectory with ease-in-out pacing.
 */
export function luniteBuildBezierPath(startX, startY, endX, endY, steps = 18) {
  const totalSteps = Math.max(2, Math.round(steps));
  const dx = endX - startX;
  const dy = endY - startY;
  const distance = Math.hypot(dx, dy);
  const spread = Math.min(95, Math.max(12, distance * 0.22));

  const cp1x = startX + dx * 0.28 + luniteRandomTriangular(-spread, spread);
  const cp1y = startY + dy * 0.22 + luniteRandomTriangular(-spread, spread);
  const cp2x = startX + dx * 0.72 + luniteRandomTriangular(-spread * 0.7, spread * 0.7);
  const cp2y = startY + dy * 0.78 + luniteRandomTriangular(-spread * 0.7, spread * 0.7);

  const points = [];
  for (let i = 1; i <= totalSteps; i++) {
    const rawT = i / totalSteps;
    const t = rawT * rawT * (3 - 2 * rawT);
    const inv = 1 - t;
    const bx =
      inv * inv * inv * startX +
      3 * inv * inv * t * cp1x +
      3 * inv * t * t * cp2x +
      t * t * t * endX;
    const by =
      inv * inv * inv * startY +
      3 * inv * inv * t * cp1y +
      3 * inv * t * t * cp2y +
      t * t * t * endY;

    const jitter = i < totalSteps ? luniteRandomTriangular(-1.1, 1.1) : 0;
    points.push({
      x: Math.round(bx + jitter),
      y: Math.round(by + jitter),
    });
  }
  return points;
}

/*
 * Territory: luniteHumanMoveMouse — Moves the Playwright cursor along a Bezier trajectory from its last known position.
 */
export async function luniteHumanMoveMouse(page, targetX, targetY, profile = LUNITE_HUMAN_SPEED_PROFILES.natural) {
  if (!page || page.isClosed()) return;
  const current = luniteGetCursorPosition(page);

  if (profile.scale === 0) {
    await page.mouse.move(targetX, targetY);
    LUNITE_HUMAN_CURSOR_MAP.set(page, { x: targetX, y: targetY });
    return;
  }

  const dist = Math.hypot(targetX - current.x, targetY - current.y);
  const steps = Math.round(
    luniteRandomTriangular(profile.curveStepsMin, profile.curveStepsMax) +
      Math.min(10, dist / 140),
  );
  const path = luniteBuildBezierPath(current.x, current.y, targetX, targetY, steps);

  for (const pt of path) {
    if (page.isClosed()) break;
    await page.mouse.move(pt.x, pt.y);
    const stepMs = Math.round(luniteRandomTriangular(5, 14) * profile.scale);
    if (stepMs > 0) await page.waitForTimeout(stepMs);
  }
  LUNITE_HUMAN_CURSOR_MAP.set(page, { x: targetX, y: targetY });
}

/*
 * Territory: luniteHumanScrollIntoView — Smoothly scrolls an element into comfortable mid-viewport position using wheel steps.
 */
export async function luniteHumanScrollIntoView(page, locator, profile = LUNITE_HUMAN_SPEED_PROFILES.natural) {
  if (!page || page.isClosed()) return;
  try {
    const box = await locator.boundingBox();
    const vp = page.viewportSize() || { width: 1580, height: 960 };

    if (!box) {
      await locator.scrollIntoViewIfNeeded().catch(() => {});
      return;
    }

    const comfortTop = 90;
    const comfortBottom = vp.height - 110;
    if (box.y >= comfortTop && box.y + box.height <= comfortBottom) {
      return;
    }

    const desiredCenterY = vp.height * luniteRandomTriangular(0.36, 0.56);
    const deltaY = box.y + box.height / 2 - desiredCenterY;
    if (Math.abs(deltaY) < 24) return;

    const steps =
      profile.scale === 0
        ? 1
        : Math.max(1, Math.round(luniteRandomTriangular(profile.scrollStepsMin, profile.scrollStepsMax)));
    const chunk = deltaY / steps;

    for (let i = 0; i < steps; i++) {
      if (page.isClosed()) break;
      await page.mouse.wheel(0, Math.round(chunk));
      if (profile.scale > 0) {
        await luniteHumanDelay(page, 45 * profile.scale, 110 * profile.scale, profile);
      }
    }
    await luniteHumanDelay(page, 90 * profile.scale, 210 * profile.scale, profile);
  } catch (_) {
    await locator.scrollIntoViewIfNeeded().catch(() => {});
  }
}

/*
 * Territory: luniteHumanClick — Scrolls to locator, moves mouse to a randomized interior point, hovers, and clicks with hold jitter.
 */
export async function luniteHumanClick(page, target, options = {}) {
  const profile = options.profile || luniteResolveHumanProfile(options);
  const locator = typeof target === "string" ? page.locator(target).first() : target;

  await locator.waitFor({ state: "visible", timeout: options.timeout || 10000 }).catch(() => {});
  await luniteHumanScrollIntoView(page, locator, profile);

  const box = await locator.boundingBox().catch(() => null);
  if (!box || box.width < 2 || box.height < 2) {
    await locator.click({ force: Boolean(options.force) });
    return;
  }

  const targetX = Math.round(box.x + box.width * luniteRandomTriangular(0.24, 0.76));
  const targetY = Math.round(box.y + box.height * luniteRandomTriangular(0.26, 0.74));

  await luniteHumanMoveMouse(page, targetX, targetY, profile);
  await luniteHumanDelay(page, profile.hoverMinMs, profile.hoverMaxMs, profile);

  await page.mouse.down();
  const holdMs = Math.max(8, Math.round(luniteRandomTriangular(profile.clickHoldMinMs, profile.clickHoldMaxMs)));
  await page.waitForTimeout(holdMs);
  await page.mouse.up();
}

// === [DIVISION END: LUNITE_BEZIER_MOUSE_AND_SCROLL] ===

// === [DIVISION START: LUNITE_HUMAN_TYPING_AND_RICH_TEXT] ===

/*
 * Territory: luniteHumanType — Focuses a field naturally and types character-by-character with variable human WPM pacing.
 */
export async function luniteHumanType(page, target, text, options = {}) {
  const profile = options.profile || luniteResolveHumanProfile(options);
  const locator = typeof target === "string" ? page.locator(target).first() : target;
  const valueStr = String(text ?? "");

  if (!options.skipClick) {
    await luniteHumanClick(page, locator, { ...options, profile });
    await luniteHumanDelay(page, 75 * profile.scale, 180 * profile.scale, profile);
  }

  if (options.clearFirst !== false) {
    const existing = await locator.inputValue().catch(async () => (await locator.textContent().catch(() => "")) || "");
    if (existing && existing.length > 0) {
      await page.keyboard.press("Control+a");
      await luniteHumanDelay(page, 55 * profile.scale, 130 * profile.scale, profile);
      await page.keyboard.press("Backspace");
      await luniteHumanDelay(page, 65 * profile.scale, 150 * profile.scale, profile);
    }
  }

  if (profile.scale === 0) {
    await locator.fill(valueStr);
    return;
  }

  let nextThinkAt = Math.round(
    luniteRandomTriangular(profile.thinkPauseEveryChars * 0.7, profile.thinkPauseEveryChars * 1.35),
  );
  let charsSinceThink = 0;

  for (let i = 0; i < valueStr.length; i++) {
    if (page.isClosed()) break;
    const ch = valueStr[i];
    if (ch === "\n") {
      await page.keyboard.press("Enter");
    } else {
      await page.keyboard.type(ch);
    }

    let delay = luniteRandomTriangular(profile.charMinMs, profile.charMaxMs);
    if (" .,;:!?-/()".includes(ch)) {
      delay += luniteRandomTriangular(profile.punctuationPauseMinMs, profile.punctuationPauseMaxMs);
    }

    charsSinceThink++;
    if (charsSinceThink >= nextThinkAt && i < valueStr.length - 1) {
      delay += luniteRandomTriangular(profile.thinkPauseMinMs, profile.thinkPauseMaxMs);
      charsSinceThink = 0;
      nextThinkAt = Math.round(
        luniteRandomTriangular(profile.thinkPauseEveryChars * 0.7, profile.thinkPauseEveryChars * 1.35),
      );
    }

    await page.waitForTimeout(Math.max(5, Math.round(delay)));
  }
}

/*
 * Territory: luniteHumanFillSummernote — Clicks into Summernote editor, clears cleanly, and inserts content like a human pasting or typing notes.
 */
export async function luniteHumanFillSummernote(page, htmlText, plainText = "", options = {}) {
  const profile = options.profile || luniteResolveHumanProfile(options);
  const editable = page.locator(".note-editable").first();
  const hasEditable = (await editable.count()) > 0;

  if (hasEditable && (await editable.isVisible().catch(() => false))) {
    await luniteHumanClick(page, editable, { ...options, profile });
    await luniteHumanDelay(page, 90 * profile.scale, 210 * profile.scale, profile);

    await page.keyboard.press("Control+a");
    await luniteHumanDelay(page, 60 * profile.scale, 140 * profile.scale, profile);
    await page.keyboard.press("Backspace");
    await luniteHumanDelay(page, 120 * profile.scale, 280 * profile.scale, profile);

    const cleanPlain = String(plainText || "").trim();
    if (profile.scale > 0 && cleanPlain.length > 0 && cleanPlain.length <= 140) {
      // Short notes: type naturally line-by-line before syncing rich HTML formatting
      await luniteHumanType(page, editable, cleanPlain, {
        ...options,
        profile,
        clearFirst: false,
        skipClick: true,
      });
      await luniteHumanDelay(page, 140 * profile.scale, 300 * profile.scale, profile);
    } else if (profile.scale > 0) {
      // Long release notes: pause as if copying/pasting prepared notes into the editor
      await luniteHumanDelay(page, 220 * profile.scale, 520 * profile.scale, profile);
    }
  }

  await page.evaluate((html) => {
    if (window.$ && $("#summernote1").length && $.fn.summernote) {
      $("#summernote1").summernote("code", html);
      $("#summernote1").trigger("summernote.change", [html]);
    } else {
      const ed = document.querySelector(".note-editable");
      if (ed) {
        ed.innerHTML = html;
        ed.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  }, htmlText);
}

// === [DIVISION END: LUNITE_HUMAN_TYPING_AND_RICH_TEXT] ===

// === [DIVISION START: LUNITE_HUMAN_CONTROLS_AND_PICKERS] ===

/*
 * Territory: luniteResolveSelectOptionMeta — Resolves matching option value and display text inside a <select> element.
 */
async function luniteResolveSelectOptionMeta(page, selectSelector, targetValue) {
  return await page.evaluate(
    ({ sel, val }) => {
      const select = document.querySelector(sel);
      if (!select) return null;
      const needle = String(val ?? "");
      const opts = Array.from(select.options);
      const matchByVal = opts.find((o) => o.value === needle);
      const match =
        matchByVal ||
        opts.find((o) => o.text.toLowerCase().includes(needle.toLowerCase()));
      return {
        disabled: Boolean(select.disabled),
        resolvedValue: match ? match.value : needle,
        resolvedText: match ? match.text.trim() : "",
        hasSelect2: Boolean(
          (window.$ && $(select).data("select2")) ||
            (select.nextElementSibling &&
              select.nextElementSibling.classList &&
              select.nextElementSibling.classList.contains("select2-container")),
        ),
      };
    },
    { sel: selectSelector, val: targetValue },
  );
}

/*
 * Territory: luniteHumanSelectOption — Selects a dropdown option via Select2 UI click/search or native select click with DOM fallback.
 */
export async function luniteHumanSelectOption(page, selectSelector, targetValue, options = {}) {
  const profile = options.profile || luniteResolveHumanProfile(options);
  const meta = await luniteResolveSelectOptionMeta(page, selectSelector, targetValue);
  if (!meta) return;

  const finalVal = meta.resolvedValue;
  if (meta.disabled) {
    await page.evaluate(
      ({ sel, val }) => {
        const select = document.querySelector(sel);
        if (!select) return;
        select.value = val;
        if (window.$) $(select).val(val).trigger("change");
        else select.dispatchEvent(new Event("change", { bubbles: true }));
      },
      { sel: selectSelector, val: finalVal },
    );
    return;
  }

  let selectedVisually = false;

  if (meta.hasSelect2 && profile.scale > 0) {
    try {
      const s2Box = page.locator(`${selectSelector} + .select2-container .select2-selection`).first();
      if ((await s2Box.count()) > 0 && (await s2Box.isVisible())) {
        await luniteHumanClick(page, s2Box, { profile });
        await luniteHumanDelay(page, 180 * profile.scale, 380 * profile.scale, profile);

        const searchField = page.locator(".select2-container--open .select2-search__field").first();
        if ((await searchField.count()) > 0 && (await searchField.isVisible()) && meta.resolvedText) {
          const searchSnippet = meta.resolvedText.slice(0, Math.min(18, meta.resolvedText.length));
          await luniteHumanType(page, searchField, searchSnippet, {
            profile,
            clearFirst: false,
          });
          await luniteHumanDelay(page, 180 * profile.scale, 360 * profile.scale, profile);
        }

        const resultOption = page
          .locator(".select2-container--open .select2-results__option:not([aria-disabled='true']):not(.select2-results__message)")
          .filter({ hasText: meta.resolvedText || finalVal })
          .first();

        if ((await resultOption.count()) > 0 && (await resultOption.isVisible())) {
          await luniteHumanClick(page, resultOption, { profile });
          selectedVisually = true;
        } else {
          await page.keyboard.press("Escape").catch(() => {});
        }
      }
    } catch (_) {
      await page.keyboard.press("Escape").catch(() => {});
    }
  }

  if (!selectedVisually) {
    const selectLoc = page.locator(selectSelector).first();
    if ((await selectLoc.count()) > 0 && (await selectLoc.isVisible().catch(() => false))) {
      await luniteHumanClick(page, selectLoc, { profile });
      await luniteHumanDelay(page, 110 * profile.scale, 240 * profile.scale, profile);
      await selectLoc.selectOption(finalVal).catch(() => {});
    }
  }

  // Verify and ensure jQuery/portal listeners stay synchronized
  await page.evaluate(
    ({ sel, val }) => {
      const select = document.querySelector(sel);
      if (!select) return;
      if (select.value !== val) {
        select.value = val;
      }
      if (window.$) $(select).val(val).trigger("change");
      else select.dispatchEvent(new Event("change", { bubbles: true }));
    },
    { sel: selectSelector, val: finalVal },
  );
}

/*
 * Territory: luniteHumanSetDateRangePicker — Focuses DateRangePicker naturally, sets exact timestamp invariant, and applies/closes cleanly.
 */
export async function luniteHumanSetDateRangePicker(page, selector, dateStr, options = {}) {
  const profile = options.profile || luniteResolveHumanProfile(options);
  const inputLoc = page.locator(selector).first();

  if ((await inputLoc.count()) > 0 && (await inputLoc.isVisible().catch(() => false))) {
    await luniteHumanClick(page, inputLoc, { profile });
    await luniteHumanDelay(page, 160 * profile.scale, 340 * profile.scale, profile);
  }

  await page.evaluate(
    ({ sel, targetDate }) => {
      const el = window.$ ? $(sel) : null;
      const drp = el && el.data ? el.data("daterangepicker") : null;
      if (drp) {
        drp.setStartDate(targetDate);
        drp.setEndDate(targetDate);
        el.val(
          drp.startDate.format(
            drp.locale ? drp.locale.format : "YYYY-MM-DD  HH:mm",
          ),
        );
        el.trigger("change");
      } else {
        const raw = document.querySelector(sel);
        if (raw) {
          raw.value = targetDate;
          raw.dispatchEvent(new Event("input", { bubbles: true }));
          raw.dispatchEvent(new Event("change", { bubbles: true }));
        }
      }
    },
    { sel: selector, targetDate: dateStr },
  );

  const visibleApplyBtn = page.locator(".daterangepicker:visible .applyBtn").first();
  if (profile.scale > 0 && (await visibleApplyBtn.count()) > 0 && (await visibleApplyBtn.isVisible().catch(() => false))) {
    await luniteHumanDelay(page, 120 * profile.scale, 260 * profile.scale, profile);
    await luniteHumanClick(page, visibleApplyBtn, { profile }).catch(() => {});
  }

  await page.evaluate(
    ({ sel, targetDate }) => {
      if (window.$) {
        const el = $(sel);
        const drp = el.data("daterangepicker");
        if (drp) {
          drp.setStartDate(targetDate);
          drp.setEndDate(targetDate);
          el.val(
            drp.startDate.format(
              drp.locale ? drp.locale.format : "YYYY-MM-DD  HH:mm",
            ),
          );
          drp.hide();
          el.trigger("change");
        }
        $(".daterangepicker").hide();
      }
    },
    { sel: selector, targetDate: dateStr },
  );
}

// === [DIVISION END: LUNITE_HUMAN_CONTROLS_AND_PICKERS] ===
