const { app, BrowserWindow } = require('electron');
const { createOverlayWindow, registerWindowIpc } = require('./window');
const {
    registerStorageIpc,
    registerChatIpc,
    registerHotkeyIpc,
    registerAudioIpc,
    registerScreenIpc,
    registerResumeIpc,
    registerHistoryIpc,
} = require('./ipc');
const storage = require('./storage');
const hotkeys = require('./hotkeys');
const { setupAudioCaptureHandlers } = require('./audio');
const { initAutoUpdater } = require('./updater');

// Handle Squirrel.Windows install/uninstall shortcut events cleanly.
if (require('electron-squirrel-startup')) {
    app.quit();
}

let mainWindow = null;

function getMainWindow() {
    return mainWindow;
}

app.whenReady().then(() => {
    setupAudioCaptureHandlers();
    initAutoUpdater();
    registerWindowIpc(getMainWindow);
    registerStorageIpc(getMainWindow);
    registerChatIpc();
    registerHotkeyIpc(getMainWindow);
    registerAudioIpc();
    registerScreenIpc(getMainWindow);
    registerResumeIpc(getMainWindow);
    registerHistoryIpc();

    const initialConfig = storage.getConfig();
    mainWindow = createOverlayWindow(initialConfig.opacity, initialConfig.contentProtection);
    hotkeys.applyHotkeys(initialConfig.hotkeys, getMainWindow);

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            const cfg = storage.getConfig();
            mainWindow = createOverlayWindow(cfg.opacity, cfg.contentProtection);
        }
    });
});

app.on('will-quit', () => {
    hotkeys.unregisterAllHotkeys();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
