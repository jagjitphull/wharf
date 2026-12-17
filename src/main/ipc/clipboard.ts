import { clipboard, ipcMain } from "electron";
import { IPC } from "../../shared/types";

// Electron's clipboard module is Promise-based now (readText/writeText/etc.
// all return Promises, modeled on the W3C navigator.clipboard API) — used to
// be synchronous. ipcMain.on's writeText stays fire-and-forget (the renderer
// side already calls it via ipcRenderer.send, not invoke, so nothing's
// awaiting a result) but still needs to not leave the promise floating.
//
// The `selection` flag is the X11/Wayland "primary selection": selecting text in a Linux terminal
// fills it and middle-click pastes it, separately from Ctrl+C/Ctrl+V's clipboard. It doesn't exist
// elsewhere, so there the flag is ignored and the regular clipboard is used.
const primary = process.platform === "linux" ? clipboard.selection : undefined;

export function registerClipboardIpc(): void {
  ipcMain.on(IPC.clipboard.writeText, (_event, text: string, selection?: boolean) => {
    if (selection === true) {
      if (primary) void primary.writeText(text);
      return;
    }
    void clipboard.writeText(text);
  });

  ipcMain.handle(IPC.clipboard.readText, async (_event, selection?: boolean): Promise<string> => {
    if (selection === true && primary) {
      const text = await primary.readText();
      if (text) return text;
    }
    return clipboard.readText();
  });
}
