const { app } = require('electron');
const { updateElectronApp, UpdateSourceType } = require('update-electron-app');

const DEFAULT_UPDATE_BASE_URL = `https://releases.alastrix.app/alastrix/${process.platform}/${process.arch}`;

/**
 * Configure signed HTTPS release feed auto-updates via update-electron-app.
 * Only executes update checks when packaged; validates HTTPS URL upfront.
 */
function initAutoUpdater() {
    const envFeed = typeof process.env.ALASTRIX_UPDATE_URL === 'string'
        ? process.env.ALASTRIX_UPDATE_URL.trim()
        : '';

    const baseUrl = envFeed && envFeed.startsWith('https://')
        ? envFeed.replace(/\/+$/, '')
        : DEFAULT_UPDATE_BASE_URL;

    try {
        return updateElectronApp({
            updateSource: {
                type: UpdateSourceType.StaticStorage,
                baseUrl,
            },
            updateInterval: '1 hour',
            notifyUser: true,
        });
    } catch (err) {
        if (app.isPackaged) {
            console.error('[updater] Failed to initialize auto-updater:', err?.message || err);
        }
        return null;
    }
}

module.exports = {
    DEFAULT_UPDATE_BASE_URL,
    initAutoUpdater,
};
