const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const MAX_SESSIONS = 100;

function getSessionsPath() {
    return path.join(app.getPath('userData'), 'sessions.json');
}

function readSessionsFile() {
    const filePath = getSessionsPath();
    try {
        if (!fs.existsSync(filePath)) return [];
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeSessionsFile(sessions) {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(getSessionsPath(), JSON.stringify(sessions, null, 2), 'utf8');
}

function sanitizeMessage(msg) {
    if (!msg || typeof msg !== 'object') return null;
    const role = msg.role === 'assistant' ? 'assistant' : 'user';
    const content = typeof msg.content === 'string' ? msg.content : '';
    const hadScreenImage = Boolean(msg.hadScreenImage || (Array.isArray(msg.images) && msg.images.length > 0));

    return {
        id: typeof msg.id === 'string' ? msg.id : `m-${Date.now()}`,
        role,
        content,
        provider: typeof msg.provider === 'string' ? msg.provider : undefined,
        model: typeof msg.model === 'string' ? msg.model : undefined,
        fallbackNotice: typeof msg.fallbackNotice === 'string' ? msg.fallbackNotice : '',
        hadScreenImage,
    };
}

function deriveTitle(messages) {
    const firstUser = (messages || []).find((m) => m?.role === 'user' && m.content?.trim());
    if (!firstUser) return 'Untitled session';
    const line = firstUser.content.trim().replace(/\s+/g, ' ');
    return line.length > 64 ? `${line.slice(0, 61)}...` : line;
}

function listSessions() {
    return readSessionsFile()
        .slice()
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

function getSession(sessionId) {
    if (!sessionId) return null;
    return readSessionsFile().find((s) => s.id === sessionId) || null;
}

function saveSession(input) {
    if (!input || typeof input !== 'object' || typeof input.id !== 'string' || !input.id.trim()) {
        throw new Error('Session requires a valid id.');
    }

    const messages = (Array.isArray(input.messages) ? input.messages : [])
        .map(sanitizeMessage)
        .filter(Boolean);

    if (messages.length === 0) {
        return null;
    }

    const sessions = readSessionsFile();
    const existingIdx = sessions.findIndex((s) => s.id === input.id);
    const now = new Date().toISOString();
    const existing = existingIdx >= 0 ? sessions[existingIdx] : null;

    const record = {
        id: input.id.trim(),
        title: typeof input.title === 'string' && input.title.trim()
            ? input.title.trim()
            : deriveTitle(messages),
        profile: typeof input.profile === 'string' ? input.profile : existing?.profile || 'interview-practice',
        model: typeof input.model === 'string' ? input.model : existing?.model || 'gemini:gemini-4-hydrogen',
        createdAt: existing?.createdAt || input.createdAt || now,
        updatedAt: now,
        messages,
    };

    if (existingIdx >= 0) {
        sessions[existingIdx] = record;
    } else {
        sessions.unshift(record);
    }

    const trimmed = sessions
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
        .slice(0, MAX_SESSIONS);

    writeSessionsFile(trimmed);
    return record;
}

function deleteSession(sessionId) {
    const filtered = readSessionsFile().filter((s) => s.id !== sessionId);
    writeSessionsFile(filtered);
    return filtered.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

function clearAllSessions() {
    const filePath = getSessionsPath();
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
    }
}

module.exports = {
    getSessionsPath,
    listSessions,
    getSession,
    saveSession,
    deleteSession,
    clearAllSessions,
};
