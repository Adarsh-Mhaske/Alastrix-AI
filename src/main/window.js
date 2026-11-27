const { BrowserWindow, ipcMain, nativeImage } = require('electron');
const path = require('path');

const MIN_WIDTH = 360;
const MIN_HEIGHT = 260;
const MIN_OPACITY = 0.25;
const MAX_OPACITY = 1.0;

/**
 * Create the frameless, transparent, always-on-top overlay window.
 * Keeps contextIsolation enabled and nodeIntegration disabled per project rules.
 */
function createOverlayWindow(initialOpacity = 0.92, contentProtection = true) {
    const safeOpacity = Number.isFinite(Number(initialOpacity))
        ? Math.min(MAX_OPACITY, Math.max(MIN_OPACITY, Number(initialOpacity)))
        : 0.92;

    const iconFile = process.platform === 'win32' ? 'alastrix.ico' : 'alastrix.png';
    const appIcon = nativeImage.createFromPath(path.join(__dirname, '../../assets/icons', iconFile));

    const win = new BrowserWindow({
        width: 520,
        height: 460,
        minWidth: MIN_WIDTH,
        minHeight: MIN_HEIGHT,
        icon: appIcon.isEmpty() ? undefined : appIcon,
        frame: false,
        transparent: true,
        hasShadow: false,
        alwaysOnTop: true,
        resizable: true,
        backgroundColor: '#00000000',
        opacity: safeOpacity,
        webPreferences: {
            preload: path.join(__dirname, '../preload/preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    });

    // Exclude window from screenshots and screen-sharing (Windows WDA_EXCLUDEFROMCAPTURE / macOS sharingType).
    win.setContentProtection(Boolean(contentProtection));

    // Keep overlay visible above normal windows on desktop workspaces.
    win.setAlwaysOnTop(true, 'floating');
    win.loadFile(path.join(__dirname, '../renderer/index.html'));

    return win;
}

/**
 * Register Step 1 window-control IPC handlers (opacity, bounds, minimize, close).
 */
function registerWindowIpc(getWindow) {
    ipcMain.handle('window:minimize', () => {
        const win = getWindow();
        if (win && !win.isDestroyed()) {
            win.minimize();
        }
    });

    ipcMain.handle('window:close', () => {
        const win = getWindow();
        if (win && !win.isDestroyed()) {
            win.close();
        }
    });

    ipcMain.handle('window:set-opacity', (_event, value) => {
        const win = getWindow();
        if (!win || win.isDestroyed()) return null;
        const parsed = Number(value);
        if (!Number.isFinite(parsed)) return win.getOpacity();
        const clamped = Math.min(MAX_OPACITY, Math.max(MIN_OPACITY, parsed));
        win.setOpacity(clamped);
        return clamped;
    });

    ipcMain.handle('window:get-bounds', () => {
        const win = getWindow();
        if (!win || win.isDestroyed()) return null;
        return win.getBounds();
    });

    ipcMain.handle('window:set-bounds', (_event, bounds) => {
        const win = getWindow();
        if (!win || win.isDestroyed() || !bounds || typeof bounds !== 'object') return;
        const nextWidth = Math.max(MIN_WIDTH, Math.round(Number(bounds.width) || MIN_WIDTH));
        const nextHeight = Math.max(MIN_HEIGHT, Math.round(Number(bounds.height) || MIN_HEIGHT));
        const current = win.getBounds();
        win.setBounds({
            x: Number.isFinite(Number(bounds.x)) ? Math.round(Number(bounds.x)) : current.x,
            y: Number.isFinite(Number(bounds.y)) ? Math.round(Number(bounds.y)) : current.y,
            width: nextWidth,
            height: nextHeight,
        });
    });
}

module.exports = {
    createOverlayWindow,
    registerWindowIpc,
};
