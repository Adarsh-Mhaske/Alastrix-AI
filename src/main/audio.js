const { desktopCapturer, session, shell } = require('electron');

/**
 * Configure system audio loopback capture and media permission handlers:
 * - Windows: WASAPI loopback via desktopCapturer screen source + audio: 'loopback'
 * - macOS: ScreenCaptureKit system audio via audio: 'loopback'
 */
function setupAudioCaptureHandlers() {
    const ses = session.defaultSession;
    const allowedPermissions = new Set(['media', 'audioCapture', 'display-capture']);

    ses.setPermissionCheckHandler((webContents, permission) => {
        const url = webContents?.getURL() || '';
        return url.startsWith('file://') && allowedPermissions.has(permission);
    });

    ses.setPermissionRequestHandler((webContents, permission, callback) => {
        const url = webContents?.getURL() || '';
        const isLocalRenderer = url.startsWith('file://');
        if (isLocalRenderer && allowedPermissions.has(permission)) {
            callback(true);
            return;
        }
        callback(false);
    });

    ses.setDisplayMediaRequestHandler(async (_request, callback) => {
        try {
            const sources = await desktopCapturer.getSources({ types: ['screen'] });
            const primaryScreen = sources[0];
            if (!primaryScreen) {
                callback({});
                return;
            }

            if (process.platform === 'win32' || process.platform === 'darwin') {
                // On Windows this provides WASAPI loopback; on macOS 13+ Electron uses ScreenCaptureKit.
                callback({ video: primaryScreen, audio: 'loopback' });
                return;
            }

            callback({ video: primaryScreen });
        } catch {
            callback({});
        }
    });
}

function openMicrophonePrivacySettings() {
    if (process.platform === 'win32') {
        return shell.openExternal('ms-settings:privacy-microphone');
    }
    if (process.platform === 'darwin') {
        return shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone');
    }
    return Promise.resolve();
}

module.exports = {
    setupAudioCaptureHandlers,
    openMicrophonePrivacySettings,
};
