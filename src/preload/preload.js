const { contextBridge, ipcRenderer } = require('electron');

// Expose a minimal, explicitly scoped API to the isolated renderer.
contextBridge.exposeInMainWorld('alastrix', {
    // Window controls (Step 1)
    minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
    closeWindow: () => ipcRenderer.invoke('window:close'),
    setOpacity: (value) => ipcRenderer.invoke('window:set-opacity', value),
    getBounds: () => ipcRenderer.invoke('window:get-bounds'),
    setBounds: (bounds) => ipcRenderer.invoke('window:set-bounds', bounds),

    // Encrypted config & API key storage (Step 2)
    getConfig: () => ipcRenderer.invoke('storage:get-config'),
    setConfig: (partial) => ipcRenderer.invoke('storage:set-config', partial),
    setApiKey: (provider, apiKey) => ipcRenderer.invoke('storage:set-api-key', provider, apiKey),
    deleteAllData: () => ipcRenderer.invoke('storage:delete-all'),

    // Streaming chat & providers (Step 3)
    getModels: () => ipcRenderer.invoke('chat:list-models'),
    startChatStream: (requestId, payload) => ipcRenderer.invoke('chat:start-stream', requestId, payload),
    abortChatStream: (requestId) => ipcRenderer.invoke('chat:abort-stream', requestId),
    onChatStreamEvent: (callback) => {
        if (typeof callback !== 'function') return () => {};
        const handler = (_event, data) => callback(data);
        ipcRenderer.on('chat:stream-event', handler);
        return () => ipcRenderer.removeListener('chat:stream-event', handler);
    },

    // Customize profiles & global hotkeys (Step 4)
    resetProfile: (profileId) => ipcRenderer.invoke('profiles:reset-default', profileId),
    getHotkeyState: () => ipcRenderer.invoke('hotkeys:get-state'),
    setHotkeys: (bindings) => ipcRenderer.invoke('hotkeys:set-bindings', bindings),
    resetHotkeys: () => ipcRenderer.invoke('hotkeys:reset-defaults'),
    onHotkeyAction: (callback) => {
        if (typeof callback !== 'function') return () => {};
        const handler = (_event, data) => callback(data);
        ipcRenderer.on('hotkey:action', handler);
        return () => ipcRenderer.removeListener('hotkey:action', handler);
    },
    onClickThroughChange: (callback) => {
        if (typeof callback !== 'function') return () => {};
        const handler = (_event, data) => callback(data);
        ipcRenderer.on('hotkey:click-through', handler);
        return () => ipcRenderer.removeListener('hotkey:click-through', handler);
    },

    // Audio STT transcription & OS privacy shortcut (Step 5)
    transcribeAudio: (audioBytes, options) => ipcRenderer.invoke('stt:transcribe', audioBytes, options),
    openMicSettings: () => ipcRenderer.invoke('audio:open-mic-settings'),

    // Screen capture (Step 6)
    captureScreen: () => ipcRenderer.invoke('screen:capture'),

    // Resume upload & session history (Step 7)
    uploadResume: () => ipcRenderer.invoke('resume:upload'),
    clearResume: () => ipcRenderer.invoke('resume:clear'),
    listSessions: () => ipcRenderer.invoke('history:list'),
    getSession: (sessionId) => ipcRenderer.invoke('history:get', sessionId),
    saveSession: (session) => ipcRenderer.invoke('history:save', session),
    deleteSession: (sessionId) => ipcRenderer.invoke('history:delete', sessionId),
});
