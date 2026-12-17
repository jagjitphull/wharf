import { contextBridge, ipcRenderer, webFrame, webUtils } from "electron";
import { IPC } from "../shared/types";
import type { WharfApi } from "../shared/api";

function on(channel: string, cb: (...args: unknown[]) => void) {
  const listener = (_event: Electron.IpcRendererEvent, payload: unknown) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

// Interface size is real browser zoom (so menus, dialogs and every popup scale
// and position correctly, with nothing to counter-zoom). It is applied here,
// before the page's own scripts run, from the value the renderer stores, so
// there is no flash of default-size chrome on launch.
const UI_ZOOM_KEY = "wharf-ui-zoom";
const UI_ZOOM_RANGE = { min: 0.5, max: 2 };
function applyUiZoom(zoom: number): void {
  if (zoom >= UI_ZOOM_RANGE.min && zoom <= UI_ZOOM_RANGE.max) webFrame.setZoomFactor(zoom);
}
try {
  const stored = Number(localStorage.getItem(UI_ZOOM_KEY));
  if (stored) applyUiZoom(stored);
} catch {
  /* localStorage unavailable: stay at 100% */
}

const api: WharfApi = {
  hosts: {
    list: () => ipcRenderer.invoke(IPC.hosts.list),
    create: (input) => ipcRenderer.invoke(IPC.hosts.create, input),
    update: (id, input) => ipcRenderer.invoke(IPC.hosts.update, id, input),
    remove: (id) => ipcRenderer.invoke(IPC.hosts.remove, id),
    checkReachable: (hostname, port) => ipcRenderer.invoke(IPC.hosts.checkReachable, hostname, port),
    setPinned: (id, pinned) => ipcRenderer.invoke(IPC.hosts.setPinned, id, pinned),
  },
  groups: {
    list: () => ipcRenderer.invoke(IPC.groups.list),
    create: (input) => ipcRenderer.invoke(IPC.groups.create, input),
    update: (id, input) => ipcRenderer.invoke(IPC.groups.update, id, input),
    remove: (id) => ipcRenderer.invoke(IPC.groups.remove, id),
  },
  ssh: {
    connect: (hostId, cols, rows) => ipcRenderer.invoke(IPC.ssh.connect, hostId, cols, rows),
    write: (sessionId, data) => ipcRenderer.send(IPC.ssh.write, sessionId, data),
    resize: (sessionId, cols, rows) => ipcRenderer.send(IPC.ssh.resize, sessionId, cols, rows),
    disconnect: (sessionId) => ipcRenderer.invoke(IPC.ssh.disconnect, sessionId),
    onData: (cb) => on(IPC.ssh.onData, cb as (...args: unknown[]) => void),
    onClosed: (cb) => on(IPC.ssh.onClosed, cb as (...args: unknown[]) => void),
    onReconnecting: (cb) => on(IPC.ssh.onReconnecting, cb as (...args: unknown[]) => void),
    onReconnected: (cb) => on(IPC.ssh.onReconnected, cb as (...args: unknown[]) => void),
    startLogging: (sessionId) => ipcRenderer.invoke(IPC.ssh.startLogging, sessionId),
    stopLogging: (sessionId) => ipcRenderer.invoke(IPC.ssh.stopLogging, sessionId),
  },
  localShell: {
    connect: (cols, rows) => ipcRenderer.invoke(IPC.localShell.connect, cols, rows),
  },
  sshConfig: {
    parse: () => ipcRenderer.invoke(IPC.sshConfig.parse),
    import: (aliases) => ipcRenderer.invoke(IPC.sshConfig.import, aliases),
  },
  sftp: {
    list: (hostId, remotePath) => ipcRenderer.invoke(IPC.sftp.list, hostId, remotePath),
    mkdir: (hostId, remotePath) => ipcRenderer.invoke(IPC.sftp.mkdir, hostId, remotePath),
    rmdir: (hostId, remotePath) => ipcRenderer.invoke(IPC.sftp.rmdir, hostId, remotePath),
    unlink: (hostId, remotePath) => ipcRenderer.invoke(IPC.sftp.unlink, hostId, remotePath),
    rename: (hostId, oldPath, newPath) => ipcRenderer.invoke(IPC.sftp.rename, hostId, oldPath, newPath),
    upload: (hostId, remoteDir) => ipcRenderer.invoke(IPC.sftp.upload, hostId, remoteDir),
    uploadPath: (hostId, localPath, remoteDir) => ipcRenderer.invoke(IPC.sftp.uploadPath, hostId, localPath, remoteDir),
    download: (hostId, remotePath) => ipcRenderer.invoke(IPC.sftp.download, hostId, remotePath),
    downloadToPath: (hostId, remotePath, localDir) => ipcRenderer.invoke(IPC.sftp.downloadToPath, hostId, remotePath, localDir),
    transferBetweenHosts: (sourceHostId, sourcePath, destHostId, destDir) =>
      ipcRenderer.invoke(IPC.sftp.transferBetweenHosts, sourceHostId, sourcePath, destHostId, destDir),
    onProgress: (cb) => on(IPC.sftp.onProgress, cb as (...args: unknown[]) => void),
    search: (hostId, rootPath, query) => ipcRenderer.invoke(IPC.sftp.search, hostId, rootPath, query),
    readFile: (hostId, remotePath) => ipcRenderer.invoke(IPC.sftp.readFile, hostId, remotePath),
    writeFile: (hostId, remotePath, content) => ipcRenderer.invoke(IPC.sftp.writeFile, hostId, remotePath, content),
  },
  localFs: {
    list: (dirPath) => ipcRenderer.invoke(IPC.localFs.list, dirPath),
    mkdir: (dirPath) => ipcRenderer.invoke(IPC.localFs.mkdir, dirPath),
    rmdir: (dirPath) => ipcRenderer.invoke(IPC.localFs.rmdir, dirPath),
    unlink: (filePath) => ipcRenderer.invoke(IPC.localFs.unlink, filePath),
    rename: (oldPath, newPath) => ipcRenderer.invoke(IPC.localFs.rename, oldPath, newPath),
    homeDir: () => ipcRenderer.invoke(IPC.localFs.homeDir),
  },
  tunnels: {
    list: () => ipcRenderer.invoke(IPC.tunnels.list),
    create: (input) => ipcRenderer.invoke(IPC.tunnels.create, input),
    remove: (tunnelId) => ipcRenderer.invoke(IPC.tunnels.remove, tunnelId),
    start: (tunnelId) => ipcRenderer.invoke(IPC.tunnels.start, tunnelId),
    stop: (tunnelId) => ipcRenderer.invoke(IPC.tunnels.stop, tunnelId),
    setAutoStart: (tunnelId, enabled) => ipcRenderer.invoke(IPC.tunnels.setAutoStart, tunnelId, enabled),
    statuses: () => ipcRenderer.invoke(IPC.tunnels.statuses),
    onState: (cb) => on(IPC.tunnels.onState, cb as (...args: unknown[]) => void),
  },
  window: {
    platform: process.platform,
    minimize: () => ipcRenderer.send(IPC.window.minimize),
    toggleMaximize: () => ipcRenderer.send(IPC.window.toggleMaximize),
    close: () => ipcRenderer.send(IPC.window.close),
    isMaximized: () => ipcRenderer.invoke(IPC.window.isMaximized),
    newWindow: () => ipcRenderer.send(IPC.window.newWindow),
    onMaximizedChange: (cb) => on(IPC.window.onMaximizedChange, cb as (...args: unknown[]) => void),
    reload: () => ipcRenderer.send(IPC.window.reload),
    setZoomFactor: (zoom) => applyUiZoom(zoom),
  },
  clipboard: {
    writeText: (text, selection) => ipcRenderer.send(IPC.clipboard.writeText, text, selection === true),
    readText: (selection) => ipcRenderer.invoke(IPC.clipboard.readText, selection === true),
  },
  shell: {
    openExternal: (url) => ipcRenderer.invoke(IPC.shell.openExternal, url),
    openLogsFolder: () => ipcRenderer.invoke(IPC.shell.openLogsFolder),
  },
  secrets: {
    status: () => ipcRenderer.invoke(IPC.secrets.status),
    setMasterPassword: (password) => ipcRenderer.invoke(IPC.secrets.setMasterPassword, password),
    changeMasterPassword: (current, next) => ipcRenderer.invoke(IPC.secrets.changeMasterPassword, current, next),
    removeMasterPassword: (password) => ipcRenderer.invoke(IPC.secrets.removeMasterPassword, password),
    unlock: (password) => ipcRenderer.invoke(IPC.secrets.unlock, password),
    lock: () => ipcRenderer.invoke(IPC.secrets.lock),
    getAutoLock: () => ipcRenderer.invoke(IPC.secrets.getAutoLock),
    setAutoLock: (minutes) => ipcRenderer.invoke(IPC.secrets.setAutoLock, minutes),
    reportActivity: () => ipcRenderer.send(IPC.secrets.activity),
    onLocked: (cb) => on(IPC.secrets.onLocked, cb as (...args: unknown[]) => void),
    onUnlocked: (cb) => on(IPC.secrets.onUnlocked, cb as (...args: unknown[]) => void),
    reset: () => ipcRenderer.invoke(IPC.secrets.reset),
  },
  update: {
    check: () => ipcRenderer.invoke(IPC.update.check),
    getVersion: () => ipcRenderer.invoke(IPC.update.getVersion),
    getAvailable: () => ipcRenderer.invoke(IPC.update.getAvailable),
    getAutoCheck: () => ipcRenderer.invoke(IPC.update.getAutoCheck),
    setAutoCheck: (enabled) => ipcRenderer.invoke(IPC.update.setAutoCheck, enabled),
    onAvailable: (cb) => on(IPC.update.onAvailable, cb as (...args: unknown[]) => void),
    canSelfUpdate: () => ipcRenderer.invoke(IPC.update.canSelfUpdate),
    selfUpdateState: () => ipcRenderer.invoke(IPC.update.selfUpdateState),
    downloadUpdate: () => ipcRenderer.invoke(IPC.update.downloadUpdate),
    installUpdate: () => ipcRenderer.invoke(IPC.update.installUpdate),
    onSelfUpdateState: (cb) => on(IPC.update.onSelfUpdateState, cb as (...args: unknown[]) => void),
  },
  backup: {
    export: (request) => ipcRenderer.invoke(IPC.backup.export, request),
    pick: () => ipcRenderer.invoke(IPC.backup.pick),
    apply: (token, options) => ipcRenderer.invoke(IPC.backup.apply, token, options),
  },
  sshKeys: {
    list: () => ipcRenderer.invoke(IPC.sshKeys.list),
    generate: (request) => ipcRenderer.invoke(IPC.sshKeys.generate, request),
    publicKey: (name) => ipcRenderer.invoke(IPC.sshKeys.publicKey, name),
    remove: (name) => ipcRenderer.invoke(IPC.sshKeys.remove, name),
    install: (name, hostId) => ipcRenderer.invoke(IPC.sshKeys.install, name, hostId),
  },
  snippets: {
    list: () => ipcRenderer.invoke(IPC.snippets.list),
    create: (input) => ipcRenderer.invoke(IPC.snippets.create, input),
    update: (id, input) => ipcRenderer.invoke(IPC.snippets.update, id, input),
    remove: (id) => ipcRenderer.invoke(IPC.snippets.remove, id),
  },
  workspaces: {
    list: () => ipcRenderer.invoke(IPC.workspaces.list),
    create: (input) => ipcRenderer.invoke(IPC.workspaces.create, input),
    remove: (id) => ipcRenderer.invoke(IPC.workspaces.remove, id),
  },
  session: {
    getLast: () => ipcRenderer.invoke(IPC.session.getLast),
    saveLast: (tabs) => ipcRenderer.invoke(IPC.session.saveLast, tabs),
    onFlushRequest: (cb) => on(IPC.session.flushRequest, cb as (...args: unknown[]) => void),
    flushed: () => ipcRenderer.send(IPC.session.flushed),
  },
  hostStats: {
    start: (sessionId) => ipcRenderer.send(IPC.hostStats.start, sessionId),
    stop: (sessionId) => ipcRenderer.send(IPC.hostStats.stop, sessionId),
    onUpdate: (cb) => on(IPC.hostStats.onUpdate, cb as (...args: unknown[]) => void),
  },
  commandHistory: {
    add: (input) => ipcRenderer.invoke(IPC.commandHistory.add, input),
    list: () => ipcRenderer.invoke(IPC.commandHistory.list),
    clear: () => ipcRenderer.invoke(IPC.commandHistory.clear),
    shellText: (input, command) => ipcRenderer.invoke(IPC.commandHistory.shellText, input, command),
    getSettings: () => ipcRenderer.invoke(IPC.commandHistory.getSettings),
    setSettings: (settings) => ipcRenderer.invoke(IPC.commandHistory.setSettings, settings),
  },
  transcripts: {
    list: () => ipcRenderer.invoke(IPC.transcripts.list),
    read: (id) => ipcRenderer.invoke(IPC.transcripts.read, id),
    search: (query) => ipcRenderer.invoke(IPC.transcripts.search, query),
    remove: (id) => ipcRenderer.invoke(IPC.transcripts.remove, id),
    clear: () => ipcRenderer.invoke(IPC.transcripts.clear),
    saveAs: (id) => ipcRenderer.invoke(IPC.transcripts.saveAs, id),
    getSettings: () => ipcRenderer.invoke(IPC.transcripts.getSettings),
    setSettings: (settings) => ipcRenderer.invoke(IPC.transcripts.setSettings, settings),
  },
  ai: {
    suggest: (request) => ipcRenderer.invoke(IPC.ai.suggest, request),
    getProvider: () => ipcRenderer.invoke(IPC.ai.getProvider),
    setProvider: (provider) => ipcRenderer.invoke(IPC.ai.setProvider, provider),
    hasApiKey: (provider) => ipcRenderer.invoke(IPC.ai.hasApiKey, provider),
    setApiKey: (provider, key) => ipcRenderer.invoke(IPC.ai.setApiKey, provider, key),
    clearApiKey: (provider) => ipcRenderer.invoke(IPC.ai.clearApiKey, provider),
    getProviderConfig: (provider) => ipcRenderer.invoke(IPC.ai.getProviderConfig, provider),
    setProviderConfig: (provider, config) => ipcRenderer.invoke(IPC.ai.setProviderConfig, provider, config),
    explainFailure: (request) => ipcRenderer.invoke(IPC.ai.explainFailure, request),
    generateCommand: (request) => ipcRenderer.invoke(IPC.ai.generateCommand, request),
  },
  commandBlocks: {
    getEnabled: () => ipcRenderer.invoke(IPC.commandBlocks.getEnabled),
    setEnabled: (enabled) => ipcRenderer.invoke(IPC.commandBlocks.setEnabled, enabled),
  },
  // No IPC round trip — webUtils.getPathForFile() is synchronous and safe to
  // call directly from preload's privileged context. Electron 32 removed the
  // old File.path field (https://www.electronjs.org/blog/electron-32-0),
  // this is the replacement; a File object passed from the renderer across
  // contextBridge works here (Electron special-cases File for exactly this).
  webUtils: {
    getPathForFile: (file) => webUtils.getPathForFile(file),
  },
};

contextBridge.exposeInMainWorld("wharf", api);
