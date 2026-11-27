const { iterateSseData, readHttpErrorMessage } = require('./sse');

function resolveApiKey(explicitKey, provider) {
    if (typeof explicitKey === 'string') {
        return explicitKey.trim();
    }
    const storage = require('../main/storage');
    return storage.getApiKey(provider);
}

const DEFAULT_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_MODELS_ENDPOINT = 'https://api.groq.com/openai/v1/models';
const DEFAULT_STT_ENDPOINT = 'https://api.groq.com/openai/v1/audio/transcriptions';
const DEFAULT_MODEL = 'openai/gpt-oss-120b';
const VISION_MODEL = 'qwen/qwen3.8-27b';
const WHISPER_MODEL = 'whisper-large-v3-turbo';

// Latest real Groq production model IDs only (no aliases).
const MODELS = [
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b',
    'qwen/qwen3.8-27b',
];

function isVisionModel(model) {
    return model === VISION_MODEL || /qwen3\.8|llama-4|vision/i.test(String(model || ''));
}

/**
 * Normalize { systemPrompt, messages } into OpenAI-compatible chat messages,
 * formatting attached screenshots as image_url content blocks.
 */
function toGroqMessages(systemPrompt, messages) {
    const out = [];
    if (systemPrompt && systemPrompt.trim()) {
        out.push({ role: 'system', content: systemPrompt.trim() });
    }
    for (const m of Array.isArray(messages) ? messages : []) {
        if (!m) continue;
        const role = m.role === 'assistant' ? 'assistant' : 'user';
        const hasImages = Array.isArray(m.images) && m.images.some((img) => img?.data);

        if (hasImages) {
            const contentParts = [];
            if (typeof m.content === 'string' && m.content.length > 0) {
                contentParts.push({ type: 'text', text: m.content });
            }
            for (const img of m.images) {
                if (img?.data) {
                    contentParts.push({
                        type: 'image_url',
                        image_url: {
                            url: `data:${img.mimeType || 'image/jpeg'};base64,${img.data}`,
                        },
                    });
                }
            }
            out.push({ role, content: contentParts });
        } else if (typeof m.content === 'string' && m.content.length > 0) {
            out.push({ role, content: m.content });
        }
    }
    return out;
}

/**
 * Stream chat completions from the Groq Chat Completions SSE API.
 * Returns an async iterator of text chunks.
 */
async function* streamChat({ model = DEFAULT_MODEL, systemPrompt = '', messages = [], apiKey, signal, endpoint = DEFAULT_ENDPOINT } = {}) {
    const resolvedKey = resolveApiKey(apiKey, 'groq');
    if (!resolvedKey) {
        throw new Error('Groq API key is not configured.');
    }

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resolvedKey}`,
        },
        body: JSON.stringify({
            model,
            messages: toGroqMessages(systemPrompt, messages),
            stream: true,
        }),
        signal,
    });

    if (!response.ok) {
        throw new Error(await readHttpErrorMessage(response, 'Groq'));
    }

    for await (const payload of iterateSseData(response.body)) {
        const parsed = JSON.parse(payload);
        if (parsed.error) {
            throw new Error(parsed.error.message || 'Groq streaming error.');
        }

        const delta = parsed?.choices?.[0]?.delta?.content;
        if (typeof delta === 'string' && delta.length > 0) {
            yield delta;
        }
    }
}

/**
 * Transcribe recorded speech audio using Groq Whisper.
 */
async function transcribeAudio({
    audioBuffer,
    mimeType = 'audio/wav',
    model = WHISPER_MODEL,
    language = '',
    apiKey,
    signal,
    endpoint = DEFAULT_STT_ENDPOINT,
} = {}) {
    const resolvedKey = resolveApiKey(apiKey, 'groq');
    if (!resolvedKey) {
        throw new Error('Groq API key is required for speech-to-text. Add it in Settings.');
    }

    const bytes = audioBuffer instanceof Uint8Array
        ? audioBuffer
        : Buffer.isBuffer(audioBuffer)
          ? audioBuffer
          : new Uint8Array(audioBuffer || 0);

    if (!bytes.byteLength) {
        return { text: '', model };
    }

    const form = new FormData();
    form.append('file', new Blob([bytes], { type: mimeType }), 'speech.wav');
    form.append('model', model);
    form.append('response_format', 'json');

    // Hint ISO-639-1 code for single-language settings; leave auto for Hinglish.
    if (language === 'English') form.append('language', 'en');
    else if (language === 'Hindi') form.append('language', 'hi');

    const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${resolvedKey}`,
        },
        body: form,
        signal,
    });

    if (!response.ok) {
        throw new Error(await readHttpErrorMessage(response, 'Groq Whisper'));
    }

    const data = await response.json();
    return {
        text: typeof data?.text === 'string' ? data.text.trim() : '',
        model,
    };
}

/**
 * Fetch active chat-capable model IDs available to the configured Groq API key.
 */
async function listAvailableModels({ apiKey, modelsEndpoint = DEFAULT_MODELS_ENDPOINT, signal } = {}) {
    const resolvedKey = resolveApiKey(apiKey, 'groq');
    if (!resolvedKey) return [...MODELS];

    const response = await fetch(modelsEndpoint, {
        method: 'GET',
        headers: { Authorization: `Bearer ${resolvedKey}` },
        signal,
    });
    if (!response.ok) {
        throw new Error(await readHttpErrorMessage(response, 'Groq Models'));
    }

    const data = await response.json();
    const ids = (Array.isArray(data?.data) ? data.data : [])
        .map((m) => String(m?.id || ''))
        .filter((id) => id && !/whisper|guard|tts|playai/i.test(id));

    return ids.length > 0 ? ids : [...MODELS];
}

module.exports = {
    PROVIDER_ID: 'groq',
    DEFAULT_MODEL,
    VISION_MODEL,
    WHISPER_MODEL,
    MODELS,
    isVisionModel,
    listAvailableModels,
    streamChat,
    transcribeAudio,
};
