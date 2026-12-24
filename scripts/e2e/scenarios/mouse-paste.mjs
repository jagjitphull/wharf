export const name = "mouse-paste";

// Right-click and middle-click paste in the terminal (Settings → Terminal).
export async function run(t, start) {
  const app = await start();
  await app.until(() => app.q(".home"), 15_000);
  await app.newLocalShell();

  const pane = '.tab-pane-container[style*="flex"] .terminal-pane';
  // The main process writes the clipboard asynchronously, so give it a moment before anything reads it back.
  const clip = async (text, selection = false) => {
    await app.ev(`window.wharf.clipboard.writeText(${JSON.stringify(text)}, ${selection})`);
    await app.sleep(300);
  };
  const readClip = (selection = false) => app.ev(`window.wharf.clipboard.readText(${selection})`);
  const clearLine = async () => {
    await app.press("u", { ctrl: true });
    await app.sleep(200);
  };
  const menuOpen = () => app.q(".context-menu");
  const setSelect = (label, value) =>
    app.ev(
      `(() => { const row = [...document.querySelectorAll('.appearance-row')].find((r) => r.querySelector('.appearance-label')?.textContent === ${JSON.stringify(label)}); const sel = row.querySelector('select'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, ${JSON.stringify(value)}); sel.dispatchEvent(new Event('change', { bubbles: true })); })()`,
    );
  const backToTerminal = async () => {
    await app.click(".tab-strip .tab:not(.home-tab)");
    await app.sleep(400);
    await app.ev(`document.querySelector('.tab-pane-container[style*="flex"] .xterm-helper-textarea')?.focus()`);
  };
  const goToSettings = async () => {
    await app.rail("Settings");
    await app.until(() => app.q(".font-family-select"), 10_000);
  };

  // --- defaults: right-click opens the menu, middle-click pastes
  await app.mouseClick(pane, "right");
  await app.until(menuOpen, 3000, 50);
  t.ok("right-click opens the menu by default", !!(await menuOpen()));
  await app.sleep(400); // the menu listens for outside clicks from the next tick, which a slow render can push past a fast click
  // Click away to close it: in the pane's top-left corner, since the title bar is a window-drag region and
  // never receives clicks (and the menu itself opens at the pane's centre).
  const corner = await app.evJson(
    `(() => { const b = document.querySelector(${JSON.stringify(pane)}).getBoundingClientRect(); return { x: b.x + 6, y: b.y + 6 }; })()`,
  );
  await app.send("Input.dispatchMouseEvent", { type: "mousePressed", x: corner.x, y: corner.y, button: "left", clickCount: 1 });
  await app.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: corner.x, y: corner.y, button: "left", clickCount: 1 });
  await app.sleep(200);
  t.ok("…and clicking away closes it", !(await menuOpen()));
  await app.ev(`document.querySelector('.tab-pane-container[style*="flex"] .xterm-helper-textarea')?.focus()`);

  await clip("echo FROM_CLIPBOARD");
  await app.mouseClick(pane, "middle");
  await app.waitScreen(/echo FROM_CLIPBOARD/, 3000);
  t.ok(
    "middle-click pastes the clipboard, once",
    (await app.screen()).split("FROM_CLIPBOARD").length === 2,
    JSON.stringify(await app.screen()),
  );
  await clearLine();

  // The Linux primary selection (what selecting text fills) wins over the clipboard for a middle-click.
  await clip("echo FROM_PRIMARY", true);
  await app.mouseClick(pane, "middle");
  await app.waitScreen(/echo FROM_PRIMARY/, 5000);
  const screen = await app.screen();
  t.ok("…the primary selection first, when there is one", /echo FROM_PRIMARY/.test(screen) && !/FROM_CLIPBOARD/.test(screen));
  await clearLine();

  // --- Settings: right-click pastes
  await goToSettings();
  t.ok(
    "Settings offers the right-click and middle-click choices",
    JSON.stringify(
      await app.evJson(
        `[...document.querySelectorAll('.appearance-row .appearance-label')].map((l) => l.textContent).filter((l) => /click/.test(l))`,
      ),
    ) === '["Right-click","Middle-click"]',
  );
  await setSelect("Right-click", "paste");
  await app.sleep(200);
  await backToTerminal();
  await clip("echo RIGHT_PASTE");
  await app.mouseClick(pane, "right");
  await app.waitScreen(/echo RIGHT_PASTE/, 5000);
  t.ok("right-click pastes when that is chosen", /echo RIGHT_PASTE/.test(await app.screen()));
  t.ok("…and opens no menu", !(await menuOpen()));
  await clearLine();

  await app.mouseClick(pane, "right", 8); // Shift
  await app.until(menuOpen, 3000, 50);
  t.ok("Shift+right-click still opens the menu", !!(await menuOpen()));
  await app.clickText(".context-menu-item", "Select All");
  await app.sleep(300);

  // --- Copy the selection, or paste
  await goToSettings();
  await setSelect("Right-click", "copy-or-paste");
  await app.sleep(200);
  await backToTerminal();
  await app.mouseClick(pane, "right"); // the Select All above is still selected
  await app.sleep(400);
  t.ok("right-click copies a selection in copy-or-paste mode", /\S/.test(await readClip()) && !/RIGHT_PASTE/.test(await app.screen()));
  await clip("echo NOW_PASTE");
  await app.mouseClick(pane, "right"); // the selection was cleared by the copy
  await app.waitScreen(/echo NOW_PASTE/, 5000);
  t.ok("…and pastes when nothing is selected", /echo NOW_PASTE/.test(await app.screen()));
  await clearLine();

  // --- Middle-click paste off
  await goToSettings();
  await app.ev(
    `[...document.querySelectorAll('.appearance-row')].find((r) => r.querySelector('.appearance-label')?.textContent === 'Middle-click').querySelector('input[type="checkbox"]').click()`,
  );
  await app.sleep(200);
  await backToTerminal();
  await clip("echo SHOULD_NOT_PASTE");
  await clip("echo SHOULD_NOT_PASTE", true);
  await app.mouseClick(pane, "middle");
  await app.sleep(800);
  t.ok("middle-click does nothing once it is turned off", !/SHOULD_NOT_PASTE/.test(await app.screen()));
}
