const { globalShortcut } = require('electron');
const { HOTKEY_DEFINITIONS } = require('./defaults');

const MOVE_STEP_PX = 32;

let clickThroughEnabled = false;
let lastStatus = {
    bindings: {},
    errors: {},
};

function getClickThrough() {
    return clickThroughEnabled;
}

function getHotkeyStatus() {
    return {
        bindings: { ...lastStatus.bindings },
        errors: { ...lastStatus.errors },
    };
}

function moveOverlayWindow(win, dx, dy) {
    if (!win || win.isDestroyed()) return;
    const [x, y] = win.getPosition();
    win.setPosition(Math.round(x + dx), Math.round(y + dy));
}

function toggleOverlayVisibility(win) {
    if (!win || win.isDestroyed()) return;
    if (win.isVisible()) {
        win.hide();
        return;
    }
    if (win.isMinimized()) {
        win.restore();
    }
    // Show without stealing focus from whichever external app the user is in.
    if (typeof win.showInactive === 'function') {
        win.showInactive();
    } else {
        win.show();
    }
}

function setOverlayClickThrough(win, nextValue) {
    clickThroughEnabled = Boolean(nextValue);
    if (win && !win.isDestroyed()) {
        win.setIgnoreMouseEvents(clickThroughEnabled, { forward: true });
        if (!win.webContents.isDestroyed()) {
            win.webContents.send('hotkey:click-through', { enabled: clickThroughEnabled });
        }
    }
    return clickThroughEnabled;
}

function sendRendererHotkeyAction(win, action) {
    if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
    win.webContents.send('hotkey:action', { action });
}

function createActionHandlers(getWindow) {
    return {
        toggleVisibility: () => toggleOverlayVisibility(getWindow()),
        toggleClickThrough: () => setOverlayClickThrough(getWindow(), !clickThroughEnabled),
        captureScreen: () => {
            const win = getWindow();
            if (win && !win.isDestroyed() && !win.isVisible()) {
                if (typeof win.showInactive === 'function') win.showInactive();
                else win.show();
            }
            sendRendererHotkeyAction(win, 'capture-screen');
        },
        moveUp: () => moveOverlayWindow(getWindow(), 0, -MOVE_STEP_PX),
        moveDown: () => moveOverlayWindow(getWindow(), 0, MOVE_STEP_PX),
        moveLeft: () => moveOverlayWindow(getWindow(), -MOVE_STEP_PX, 0),
        moveRight: () => moveOverlayWindow(getWindow(), MOVE_STEP_PX, 0),
        prevResponse: () => sendRendererHotkeyAction(getWindow(), 'prev-response'),
        nextResponse: () => sendRendererHotkeyAction(getWindow(), 'next-response'),
        scrollUp: () => sendRendererHotkeyAction(getWindow(), 'scroll-up'),
        scrollDown: () => sendRendererHotkeyAction(getWindow(), 'scroll-down'),
    };
}

/**
 * Unregister previous shortcuts and apply the configured global hotkeys.
 * Returns per-hotkey status so the Hotkey settings screen can surface conflicts.
 */
function applyHotkeys(hotkeysMap, getWindow) {
    globalShortcut.unregisterAll();

    const handlers = createActionHandlers(getWindow);
    const bindings = {};
    const errors = {};
    const seenAccelerators = new Map();

    for (const def of HOTKEY_DEFINITIONS) {
        const raw = hotkeysMap?.[def.id];
        const accelerator = typeof raw === 'string' ? raw.trim() : '';
        bindings[def.id] = accelerator;

        if (!accelerator) continue;

        const prevId = seenAccelerators.get(accelerator.toLowerCase());
        if (prevId) {
            errors[def.id] = `Duplicate shortcut (already assigned to ${prevId}).`;
            continue;
        }
        seenAccelerators.set(accelerator.toLowerCase(), def.label);

        try {
            const ok = globalShortcut.register(accelerator, handlers[def.id]);
            if (!ok) {
                errors[def.id] = `Shortcut "${accelerator}" is already claimed by the OS or another app.`;
            }
        } catch (err) {
            errors[def.id] = err?.message || `Invalid shortcut "${accelerator}".`;
        }
    }

    lastStatus = { bindings, errors };
    return getHotkeyStatus();
}

function unregisterAllHotkeys() {
    globalShortcut.unregisterAll();
}

module.exports = {
    MOVE_STEP_PX,
    applyHotkeys,
    unregisterAllHotkeys,
    getHotkeyStatus,
    getClickThrough,
    setOverlayClickThrough,
};
