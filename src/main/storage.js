const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');
const {
    PROFILE_ORDER,
    DEFAULT_PROFILES,
    DEFAULT_HOTKEYS,
    DEFAULT_AUDIO_MODE,
    ALLOWED_AUDIO_MODES,
    DEFAULT_SILENCE_TIMEOUT_MS,
    MIN_SILENCE_TIMEOUT_MS,
    MAX_SILENCE_TIMEOUT_MS,
    DEFAULT_SCREEN_INTERVAL_ENABLED,
    DEFAULT_SCREEN_INTERVAL_SEC,
    MIN_SCREEN_INTERVAL_SEC,
    MAX_SCREEN_INTERVAL_SEC,
    DEFAULT_USE_PROXY,
    DEFAULT_PROXY_URL,
    DEFAULT_CONTENT_PROTECTION,
    cloneDefaultProfiles,
} = require('./defaults');

const ALLOWED_PROVIDERS = new Set(['gemini', 'groq', 'proxy']);
const ALLOWED_LANGUAGES = new Set(['English', 'Hindi', 'Hinglish']);
const AUDIO_MODE_SET = new Set(ALLOWED_AUDIO_MODES);

const DEFAULT_CONFIG = {
    language: 'English',
    opacity: 0.92,
    contentProtection: DEFAULT_CONTENT_PROTECTION,
    audioMode: DEFAULT_AUDIO_MODE,
    silenceTimeoutMs: DEFAULT_SILENCE_TIMEOUT_MS,
    screenIntervalEnabled: DEFAULT_SCREEN_INTERVAL_ENABLED,
    screenIntervalSec: DEFAULT_SCREEN_INTERVAL_SEC,
    useProxy: DEFAULT_USE_PROXY,
    proxyUrl: DEFAULT_PROXY_URL,
    selectedProfile: 'interview-practice',
    profiles: cloneDefaultProfiles(),
    hotkeys: { ...DEFAULT_HOTKEYS },
    resume: { fileName: '', text: '', updatedAt: null },
    quickNotes: '',
};

function getConfigPath() {
    return path.join(app.getPath('userData'), 'config.json');
}

function getCredentialsPath() {
    return path.join(app.getPath('userData'), 'credentials.enc.json');
}

/**
 * Mask a secret so the renderer never holds raw API keys unnecessarily,
 * while still showing the user that a key persisted across restarts.
 */
function maskKey(key) {
    if (!key || typeof key !== 'string') return '';
    if (key.length <= 8) return '••••';
    return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function cloneDefaultConfig() {
    return {
        language: DEFAULT_CONFIG.language,
        opacity: DEFAULT_CONFIG.opacity,
        contentProtection: DEFAULT_CONFIG.contentProtection,
        audioMode: DEFAULT_CONFIG.audioMode,
        silenceTimeoutMs: DEFAULT_CONFIG.silenceTimeoutMs,
        screenIntervalEnabled: DEFAULT_CONFIG.screenIntervalEnabled,
        screenIntervalSec: DEFAULT_CONFIG.screenIntervalSec,
        useProxy: DEFAULT_CONFIG.useProxy,
        proxyUrl: DEFAULT_CONFIG.proxyUrl,
        selectedProfile: DEFAULT_CONFIG.selectedProfile,
        profiles: cloneDefaultProfiles(),
        hotkeys: { ...DEFAULT_HOTKEYS },
        resume: { fileName: '', text: '', updatedAt: null },
        quickNotes: '',
    };
}

/**
 * Read non-secret settings from userData/config.json.
 */
function readRawConfig() {
    const configPath = getConfigPath();
    try {
        if (!fs.existsSync(configPath)) {
            return cloneDefaultConfig();
        }
        const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        return sanitizeConfig(parsed);
    } catch {
        return cloneDefaultConfig();
    }
}

function sanitizeConfig(input) {
    const next = cloneDefaultConfig();
    if (!input || typeof input !== 'object') return next;

    if (ALLOWED_LANGUAGES.has(input.language)) {
        next.language = input.language;
    }

    const op = Number(input.opacity);
    if (Number.isFinite(op)) {
        next.opacity = Math.min(1.0, Math.max(0.25, op));
    }

    if (typeof input.contentProtection === 'boolean') {
        next.contentProtection = input.contentProtection;
    }

    if (AUDIO_MODE_SET.has(input.audioMode)) {
        next.audioMode = input.audioMode;
    }

    const silenceMs = Number(input.silenceTimeoutMs);
    if (Number.isFinite(silenceMs)) {
        next.silenceTimeoutMs = Math.min(
            MAX_SILENCE_TIMEOUT_MS,
            Math.max(MIN_SILENCE_TIMEOUT_MS, Math.round(silenceMs)),
        );
    }

    if (typeof input.screenIntervalEnabled === 'boolean') {
        next.screenIntervalEnabled = input.screenIntervalEnabled;
    }

    const screenSec = Number(input.screenIntervalSec);
    if (Number.isFinite(screenSec)) {
        next.screenIntervalSec = Math.min(
            MAX_SCREEN_INTERVAL_SEC,
            Math.max(MIN_SCREEN_INTERVAL_SEC, Math.round(screenSec)),
        );
    }

    if (typeof input.useProxy === 'boolean') {
        next.useProxy = input.useProxy;
    }

    if (typeof input.proxyUrl === 'string') {
        const trimmedUrl = input.proxyUrl.trim().replace(/\/+$/, '');
        if (/^https?:\/\//i.test(trimmedUrl)) {
            next.proxyUrl = trimmedUrl;
        }
    }

    if (typeof input.selectedProfile === 'string' && DEFAULT_PROFILES[input.selectedProfile]) {
        next.selectedProfile = input.selectedProfile;
    }

    if (input.profiles && typeof input.profiles === 'object') {
        for (const id of PROFILE_ORDER) {
            const incoming = input.profiles[id];
            if (!incoming || typeof incoming !== 'object') continue;
            next.profiles[id] = {
                ...DEFAULT_PROFILES[id],
                systemPrompt: typeof incoming.systemPrompt === 'string'
                    ? incoming.systemPrompt
                    : DEFAULT_PROFILES[id].systemPrompt,
                customInstructions: typeof incoming.customInstructions === 'string'
                    ? incoming.customInstructions
                    : DEFAULT_PROFILES[id].customInstructions,
            };
        }
    }

    if (input.hotkeys && typeof input.hotkeys === 'object') {
        for (const key of Object.keys(DEFAULT_HOTKEYS)) {
            if (typeof input.hotkeys[key] === 'string') {
                next.hotkeys[key] = input.hotkeys[key].trim();
            }
        }
    }

    if (input.resume && typeof input.resume === 'object') {
        next.resume = {
            fileName: typeof input.resume.fileName === 'string' ? input.resume.fileName : '',
            text: typeof input.resume.text === 'string' ? input.resume.text : '',
            updatedAt: typeof input.resume.updatedAt === 'string' ? input.resume.updatedAt : null,
        };
    }

    if (typeof input.quickNotes === 'string') {
        next.quickNotes = input.quickNotes;
    }

    return next;
}

function writeRawConfig(config) {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(getConfigPath(), JSON.stringify(config, null, 2), 'utf8');
}

/**
 * Read the encrypted credentials map { gemini?: base64, groq?: base64 }.
 */
function readEncryptedMap() {
    const credPath = getCredentialsPath();
    try {
        if (!fs.existsSync(credPath)) return {};
        const parsed = JSON.parse(fs.readFileSync(credPath, 'utf8'));
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

function writeEncryptedMap(map) {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(getCredentialsPath(), JSON.stringify(map, null, 2), 'utf8');
}

/**
 * Decrypt a single provider API key for main-process usage or masked status.
 * Returns null if missing, or throws if safeStorage cannot decrypt.
 */
function getApiKey(provider) {
    if (!ALLOWED_PROVIDERS.has(provider)) {
        throw new Error(`Unsupported provider: ${provider}`);
    }
    const map = readEncryptedMap();
    const encoded = map[provider];
    if (!encoded) return null;

    if (!safeStorage.isEncryptionAvailable()) {
        throw new Error('OS encryption (safeStorage) is unavailable; cannot decrypt stored API key.');
    }

    const buffer = Buffer.from(encoded, 'base64');
    return safeStorage.decryptString(buffer);
}

/**
 * Return config plus non-secret key status (never sends raw keys to renderer).
 */
function getConfig() {
    const config = readRawConfig();
    const encryptionAvailable = safeStorage.isEncryptionAvailable();
    const map = readEncryptedMap();
    const apiKeys = {};
    let encryptionError = null;

    for (const provider of ALLOWED_PROVIDERS) {
        if (!map[provider]) {
            apiKeys[provider] = { configured: false, preview: '' };
            continue;
        }
        try {
            const plain = getApiKey(provider);
            apiKeys[provider] = {
                configured: Boolean(plain),
                preview: maskKey(plain),
            };
        } catch (err) {
            apiKeys[provider] = { configured: false, preview: '' };
            encryptionError = err.message;
        }
    }

    return {
        ...config,
        encryptionAvailable,
        encryptionError,
        apiKeys,
    };
}

/**
 * Merge and persist non-secret config fields in config.json.
 */
function setConfig(partial) {
    const current = readRawConfig();
    const incoming = partial && typeof partial === 'object' ? partial : {};

    // Deep-merge per-profile edits and hotkey edits without clobbering siblings.
    const mergedProfiles = { ...current.profiles };
    if (incoming.profiles && typeof incoming.profiles === 'object') {
        for (const id of PROFILE_ORDER) {
            if (incoming.profiles[id] && typeof incoming.profiles[id] === 'object') {
                mergedProfiles[id] = {
                    ...current.profiles[id],
                    ...incoming.profiles[id],
                };
            }
        }
    }

    const mergedHotkeys = {
        ...current.hotkeys,
        ...(incoming.hotkeys && typeof incoming.hotkeys === 'object' ? incoming.hotkeys : {}),
    };

    const merged = sanitizeConfig({
        ...current,
        ...incoming,
        profiles: mergedProfiles,
        hotkeys: mergedHotkeys,
    });
    writeRawConfig(merged);
    return getConfig();
}

/**
 * Encrypt and store an API key using safeStorage.
 * Hard rule: if safeStorage encryption is unavailable, refuse to save and error.
 */
function setApiKey(provider, apiKey) {
    if (!ALLOWED_PROVIDERS.has(provider)) {
        return { ok: false, error: `Unsupported provider: ${provider}` };
    }

    const trimmed = typeof apiKey === 'string' ? apiKey.trim() : '';

    // Allow clearing an existing key without writing plaintext.
    if (!trimmed) {
        const map = readEncryptedMap();
        delete map[provider];
        if (Object.keys(map).length === 0) {
            const credPath = getCredentialsPath();
            if (fs.existsSync(credPath)) fs.unlinkSync(credPath);
        } else {
            writeEncryptedMap(map);
        }
        return { ok: true, config: getConfig() };
    }

    if (!safeStorage.isEncryptionAvailable()) {
        return {
            ok: false,
            error: 'Encryption is not available (safeStorage unavailable). Refusing to save API key in plaintext.',
        };
    }

    const encryptedBase64 = safeStorage.encryptString(trimmed).toString('base64');
    const map = readEncryptedMap();
    map[provider] = encryptedBase64;
    writeEncryptedMap(map);

    return { ok: true, config: getConfig() };
}

/**
 * Remove all persisted config, encrypted credentials, and session history from userData.
 */
function deleteAllData() {
    const sessionsPath = path.join(app.getPath('userData'), 'sessions.json');
    for (const filePath of [getConfigPath(), getCredentialsPath(), sessionsPath]) {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }
    return { ok: true, config: getConfig() };
}

module.exports = {
    DEFAULT_CONFIG,
    getConfig,
    setConfig,
    setApiKey,
    getApiKey,
    deleteAllData,
    getConfigPath,
    getCredentialsPath,
};
