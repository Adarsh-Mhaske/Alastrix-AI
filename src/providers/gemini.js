const { iterateSseData, readHttpErrorMessage } = require('./sse');

function resolveApiKey(explicitKey, provider) {
    if (typeof explicitKey === 'string') {
        return explicitKey.trim();
    }
    const storage = require('../main/storage');
    return storage.getApiKey(provider);
}

const DEFAULT_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODEL = 'gemini-4-hydrogen';

// Latest real Gemini API model IDs compatible with standard Gemini API keys (no aliases).
const MODELS = [
    'gemini-4-hydrogen',
    'gemini-4-argon',
    'gemini-4-neon',
    'gemini-4-carbon',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
];

/**
 * Normalize { role, content, images } chat messages into Gemini Content entries.
 */
function toGeminiContents(messages) {
    const out = [];
    for (const m of Array.isArray(messages) ? messages : []) {
        if (!m) continue;
        const parts = [];
        if (typeof m.content === 'string' && m.content.length > 0) {
            parts.push({ text: m.content });
        }
        if (Array.isArray(m.images)) {
            for (const img of m.images) {
                if (img?.data) {
                    parts.push({
                        inlineData: {
                            mimeType: img.mimeType || 'image/jpeg',
                            data: img.data,
                        },
                    });
                }
            }
        }
        if (parts.length > 0) {
            out.push({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts,
            });
        }
    }
    return out;
}

function isVisionModel() {
    return true;
}

/**
 * Stream chat completions from the Gemini REST API.
 * Returns an async iterator of text chunks.
 */
async function* streamChat({ model = DEFAULT_MODEL, systemPrompt = '', messages = [], apiKey, signal, baseUrl = DEFAULT_BASE_URL } = {}) {
    const resolvedKey = resolveApiKey(apiKey, 'gemini');
    if (!resolvedKey) {
        throw new Error('Gemini API key is not configured.');
    }

    const url = `${baseUrl}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
    const body = {
        contents: toGeminiContents(messages),
    };
    if (systemPrompt && systemPrompt.trim()) {
        body.systemInstruction = { parts: [{ text: systemPrompt.trim() }] };
    }

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': resolvedKey,
        },
        body: JSON.stringify(body),
        signal,
    });

    if (!response.ok) {
        throw new Error(await readHttpErrorMessage(response, 'Gemini'));
    }

    for await (const payload of iterateSseData(response.body)) {
        const parsed = JSON.parse(payload);
        if (parsed.error) {
            throw new Error(parsed.error.message || 'Gemini streaming error.');
        }

        const parts = parsed?.candidates?.[0]?.content?.parts;
        if (!Array.isArray(parts)) continue;

        for (const part of parts) {
            if (typeof part?.text === 'string' && part.text.length > 0) {
                yield part.text;
            }
        }
    }
}

/**
 * Fetch real generateContent-capable model IDs available to the configured Gemini API key.
 */
async function listAvailableModels({ apiKey, baseUrl = DEFAULT_BASE_URL, signal } = {}) {
    const resolvedKey = resolveApiKey(apiKey, 'gemini');
    if (!resolvedKey) return [...MODELS];

    const response = await fetch(`${baseUrl}/models`, {
        method: 'GET',
        headers: { 'x-goog-api-key': resolvedKey },
        signal,
    });
    if (!response.ok) {
        throw new Error(await readHttpErrorMessage(response, 'Gemini Models'));
    }

    const data = await response.json();
    const ids = (Array.isArray(data?.models) ? data.models : [])
        .filter((m) => Array.isArray(m?.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => String(m.name || '').replace(/^models\//, ''))
        .filter((id) => id.startsWith('gemini-') && !/embedding|tts|imagen|veo/i.test(id));

    return ids.length > 0 ? ids : [...MODELS];
}

module.exports = {
    PROVIDER_ID: 'gemini',
    DEFAULT_MODEL,
    VISION_MODEL: DEFAULT_MODEL,
    MODELS,
    isVisionModel,
    listAvailableModels,
    streamChat,
};
