import type { RightClickAction } from "../../state/terminalPrefsStore";

export type RightClickOutcome = "menu" | "paste" | "copy";

/**
 * What a right-click does. Shift always gets the menu (the usual escape hatch from a one-click mode);
 * "copy-or-paste" copies when text is selected and pastes when nothing is (the Windows Terminal behaviour).
 * While a full-screen program has mouse reporting on (vim, tmux, htop…) the click belongs to it, so Wharf
 * leaves it alone, unless Shift is held, which is how every terminal lets you bypass that.
 */
export function rightClickOutcome(
  action: RightClickAction,
  opts: { hasSelection: boolean; shiftKey: boolean; appCapturesMouse: boolean },
): RightClickOutcome | "ignore" {
  if (opts.shiftKey) return "menu";
  if (opts.appCapturesMouse) return action === "menu" ? "menu" : "ignore";
  if (action === "paste") return "paste";
  if (action === "copy-or-paste") return opts.hasSelection ? "copy" : "paste";
  return "menu";
}

/** Whether a middle-click should paste: enabled, and not stolen by a program that reports the mouse (Shift overrides). */
export function middleClickPastes(opts: { enabled: boolean; shiftKey: boolean; appCapturesMouse: boolean }): boolean {
  return opts.enabled && (opts.shiftKey || !opts.appCapturesMouse);
}
