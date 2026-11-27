const { ipcMain } = require('electron');
const storage = require('./storage');
const providerManager = require('../providers/manager');
const proxyProvider = require('../providers/proxy');
const groqProvider = require('../providers/groq');
const { HOTKEY_DEFINITIONS, DEFAULT_HOTKEYS, DEFAULT_PROFILES, buildSystemPrompt } = require('./defaults');
const hotkeys = require('./hotkeys');
const { captureCurrentScreen } = require('./screen');
const { selectAndParseResume } = require('./resume');
const { openMicrophonePrivacySettings } = require('./audio');
const history = require('./history');

/**
 * Register Step 2 storage IPC handlers.
 */
function registerStorageIpc(getWindow) {
    ipcMain.handle('storage:get-config', () => {
        return storage.getConfig();
    });

    ipcMain.handle('storage:set-config', (_event, partial) => {
        const updated = storage.setConfig(partial);
        const win = getWindow();
        if (win && !win.isDestroyed()) {
            if (typeof updated.opacity === 'number') {
                win.setOpacity(updated.opacity);
            }
            if (typeof updated.contentProtection === 'boolean') {
                win.setContentProtection(updated.contentProtection);
            }
        }
        if (partial && typeof partial === 'object' && partial.hotkeys) {
            hotkeys.applyHotkeys(updated.hotkeys, getWindow);
        }
        return updated;
    });

    ipcMain.handle('storage:set-api-key', (_event, provider, apiKey) => {
        return storage.setApiKey(provider, apiKey);
    });

    ipcMain.handle('storage:delete-all', () => {
        const result = storage.deleteAllData();
        const win = getWindow();
        if (win && !win.isDestroyed()) {
            win.setOpacity(storage.DEFAULT_CONFIG.opacity);
            win.setContentProtection(storage.DEFAULT_CONFIG.contentProtection);
        }
        hotkeys.setOverlayClickThrough(win, false);
        hotkeys.applyHotkeys(result.config.hotkeys, getWindow);
        return result;
    });
}

/**
 * Register Step 4 global hotkey & Customize profile helpers IPC handlers.
 */
function registerHotkeyIpc(getWindow) {
    ipcMain.handle('hotkeys:get-state', () => {
        const cfg = storage.getConfig();
        return {
            definitions: HOTKEY_DEFINITIONS,
            bindings: cfg.hotkeys,
            status: hotkeys.getHotkeyStatus(),
            clickThrough: hotkeys.getClickThrough(),
        };
    });

    ipcMain.handle('hotkeys:set-bindings', (_event, bindings) => {
        const updated = storage.setConfig({ hotkeys: bindings || {} });
        const status = hotkeys.applyHotkeys(updated.hotkeys, getWindow);
        return {
            definitions: HOTKEY_DEFINITIONS,
            bindings: updated.hotkeys,
            status,
            clickThrough: hotkeys.getClickThrough(),
        };
    });

    ipcMain.handle('hotkeys:reset-defaults', () => {
        const updated = storage.setConfig({ hotkeys: { ...DEFAULT_HOTKEYS } });
        const status = hotkeys.applyHotkeys(updated.hotkeys, getWindow);
        return {
            definitions: HOTKEY_DEFINITIONS,
            bindings: updated.hotkeys,
            status,
            clickThrough: hotkeys.getClickThrough(),
        };
    });

    ipcMain.handle('profiles:reset-default', (_event, profileId) => {
        if (!DEFAULT_PROFILES[profileId]) {
            return storage.getConfig();
        }
        return storage.setConfig({
            profiles: {
                [profileId]: { ...DEFAULT_PROFILES[profileId] },
            },
        });
    });
}

/**
 * Register Step 3 chat streaming & provider fallback IPC handlers.
 */
function registerChatIpc() {
    const activeStreams = new Map();

    ipcMain.handle('chat:list-models', async () => {
        const models = await providerManager.fetchAvailableModels();
        return {
            models,
            defaultModel: providerManager.DEFAULT_MODEL,
        };
    });

    ipcMain.handle('chat:abort-stream', (_event, requestId) => {
        const controller = activeStreams.get(requestId);
        if (!controller) return { ok: false };
        controller.abort();
        activeStreams.delete(requestId);
        return { ok: true };
    });

    ipcMain.handle('chat:start-stream', async (event, requestId, payload) => {
        if (!requestId || typeof requestId !== 'string') {
            throw new Error('Invalid requestId.');
        }

        const existing = activeStreams.get(requestId);
        if (existing) existing.abort();

        const controller = new AbortController();
        activeStreams.set(requestId, controller);

        const sender = event.sender;
        const sendEvent = (ev) => {
            if (!sender.isDestroyed()) {
                sender.send('chat:stream-event', { requestId, ...ev });
            }
        };

        sender.once('destroyed', () => {
            controller.abort();
            activeStreams.delete(requestId);
        });

        // Stream asynchronously so invoke resolves immediately while chunks flow over IPC.
        (async () => {
            try {
                const cfg = storage.getConfig();
                const systemPrompt = typeof payload?.systemPrompt === 'string' && payload.systemPrompt.trim()
                    ? payload.systemPrompt
                    : buildSystemPrompt(cfg);

                const stream = cfg.useProxy
                    ? proxyProvider.streamChatViaProxy({
                          proxyUrl: cfg.proxyUrl,
                          token: storage.getApiKey('proxy') || '',
                          provider: payload?.provider,
                          model: payload?.model,
                          systemPrompt,
                          messages: payload?.messages || [],
                          signal: controller.signal,
                      })
                    : providerManager.streamChatWithFallback({
                          provider: payload?.provider,
                          model: payload?.model,
                          systemPrompt,
                          messages: payload?.messages || [],
                          signal: controller.signal,
                      });

                for await (const ev of stream) {
                    sendEvent(ev);
                }
            } catch (err) {
                if (!controller.signal.aborted) {
                    sendEvent({
                        type: 'error',
                        error: err?.message || 'Streaming request failed.',
                    });
                }
            } finally {
                activeStreams.delete(requestId);
            }
        })();

        return { ok: true };
    });
}

/**
 * Register Step 5 speech-to-text (Groq Whisper) IPC handler.
 */
function registerAudioIpc() {
    ipcMain.handle('stt:transcribe', async (_event, audioBytes, options = {}) => {
        try {
            const cfg = storage.getConfig();
            const result = await groqProvider.transcribeAudio({
                audioBuffer: audioBytes,
                language: options?.language || cfg.language,
            });
            return { ok: true, ...result };
        } catch (err) {
            return {
                ok: false,
                error: err?.message || 'Speech transcription failed.',
            };
        }
    });

    ipcMain.handle('audio:open-mic-settings', async () => {
        await openMicrophonePrivacySettings();
        return { ok: true };
    });
}

/**
 * Register Step 6 desktopCapturer screen capture IPC handler.
 */
function registerScreenIpc(getWindow) {
    ipcMain.handle('screen:capture', async () => {
        try {
            const shot = await captureCurrentScreen(getWindow());
            return { ok: true, ...shot };
        } catch (err) {
            return {
                ok: false,
                error: err?.message || 'Screen capture failed.',
            };
        }
    });
}

/**
 * Register Step 7 resume upload & session history IPC handlers.
 */
function registerResumeIpc(getWindow) {
    ipcMain.handle('resume:upload', async () => {
        try {
            const res = await selectAndParseResume(getWindow());
            if (res.canceled) {
                return { ok: true, canceled: true, config: storage.getConfig() };
            }
            const updated = storage.setConfig({ resume: res.resume });
            return { ok: true, canceled: false, config: updated };
        } catch (err) {
            return {
                ok: false,
                error: err?.message || 'Failed to parse resume file.',
            };
        }
    });

    ipcMain.handle('resume:clear', () => {
        const updated = storage.setConfig({
            resume: { fileName: '', text: '', updatedAt: null },
        });
        return { ok: true, config: updated };
    });
}

function registerHistoryIpc() {
    ipcMain.handle('history:list', () => history.listSessions());
    ipcMain.handle('history:get', (_event, sessionId) => history.getSession(sessionId));
    ipcMain.handle('history:save', (_event, session) => history.saveSession(session));
    ipcMain.handle('history:delete', (_event, sessionId) => ({
        ok: true,
        sessions: history.deleteSession(sessionId),
    }));
}

module.exports = {
    registerStorageIpc,
    registerChatIpc,
    registerHotkeyIpc,
    registerAudioIpc,
    registerScreenIpc,
    registerResumeIpc,
    registerHistoryIpc,
};
