import { describe, expect, it } from "vitest";
import { middleClickPastes, rightClickOutcome } from "./mouseActions";

const base = { hasSelection: false, shiftKey: false, appCapturesMouse: false };

describe("rightClickOutcome", () => {
  it("opens the menu by default", () => {
    expect(rightClickOutcome("menu", base)).toBe("menu");
    expect(rightClickOutcome("menu", { ...base, hasSelection: true })).toBe("menu");
  });

  it("pastes in paste mode, selection or not", () => {
    expect(rightClickOutcome("paste", base)).toBe("paste");
    expect(rightClickOutcome("paste", { ...base, hasSelection: true })).toBe("paste");
  });

  it("copies a selection, else pastes, in copy-or-paste mode", () => {
    expect(rightClickOutcome("copy-or-paste", { ...base, hasSelection: true })).toBe("copy");
    expect(rightClickOutcome("copy-or-paste", base)).toBe("paste");
  });

  it("always opens the menu with Shift held", () => {
    expect(rightClickOutcome("paste", { ...base, shiftKey: true })).toBe("menu");
    expect(rightClickOutcome("copy-or-paste", { ...base, shiftKey: true, hasSelection: true })).toBe("menu");
  });

  it("leaves the click to a program that reports the mouse, except for the menu mode", () => {
    expect(rightClickOutcome("paste", { ...base, appCapturesMouse: true })).toBe("ignore");
    expect(rightClickOutcome("copy-or-paste", { ...base, appCapturesMouse: true })).toBe("ignore");
    expect(rightClickOutcome("menu", { ...base, appCapturesMouse: true })).toBe("menu");
    expect(rightClickOutcome("paste", { ...base, appCapturesMouse: true, shiftKey: true })).toBe("menu");
  });
});

describe("middleClickPastes", () => {
  it("follows the setting", () => {
    expect(middleClickPastes({ enabled: true, shiftKey: false, appCapturesMouse: false })).toBe(true);
    expect(middleClickPastes({ enabled: false, shiftKey: false, appCapturesMouse: false })).toBe(false);
  });

  it("yields to a program that reports the mouse unless Shift is held", () => {
    expect(middleClickPastes({ enabled: true, shiftKey: false, appCapturesMouse: true })).toBe(false);
    expect(middleClickPastes({ enabled: true, shiftKey: true, appCapturesMouse: true })).toBe(true);
  });
});
