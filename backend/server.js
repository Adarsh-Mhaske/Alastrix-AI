const crypto = require('crypto');
const express = require('express');
const providerManager = require('../src/providers/manager');

/**
 * Constant-time token comparison to avoid timing side channels.
 */
function tokensMatch(expected, actual) {
    if (typeof expected !== 'string' || typeof actual !== 'string') return false;
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(actual, 'utf8');
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

/**
 * Create the Express proxy app. Provider keys and auth token come exclusively
 * from environment variables (or explicit test config injection).
 */
function createProxyApp(options = {}) {
    const getAuthToken = () =>
        options.authToken !== undefined ? options.authToken : process.env.PROXY_AUTH_TOKEN || '';
    const getGeminiKey = () =>
        options.geminiApiKey !== undefined ? options.geminiApiKey : process.env.GEMINI_API_KEY || '';
    const getGroqKey = () =>
        options.groqApiKey !== undefined ? options.groqApiKey : process.env.GROQ_API_KEY || '';
    const geminiBaseUrl = options.geminiBaseUrl || process.env.GEMINI_BASE_URL;
    const groqEndpoint = options.groqEndpoint || process.env.GROQ_ENDPOINT;

    const app = express();
    app.use(express.json({ limit: '15mb' }));

    function requireBearerToken(req, res, next) {
        const expected = getAuthToken();
        if (!expected) {
            res.status(503).json({
                error: 'Proxy server is misconfigured: PROXY_AUTH_TOKEN is not set.',
            });
            return;
        }

        const header = req.headers.authorization || '';
        const match = /^Bearer\s+(.+)$/i.exec(header);
        const supplied = match ? match[1].trim() : '';

        if (!tokensMatch(expected, supplied)) {
            res.status(401).json({
                error: 'Unauthorized: invalid or missing proxy token.',
            });
            return;
        }

        next();
    }

    app.get('/health', (_req, res) => {
        res.json({ ok: true });
    });

    app.post('/chat', requireBearerToken, async (req, res) => {
        const { provider, model, systemPrompt, messages } = req.body || {};

        if (!Array.isArray(messages) || messages.length === 0) {
            res.status(400).json({ error: 'Request body must include non-empty messages array.' });
            return;
        }

        const controller = new AbortController();
        res.on('close', () => {
            if (!res.writableEnded) {
                controller.abort();
            }
        });

        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        const providerOptions = {
            gemini: {
                apiKey: getGeminiKey(),
                ...(geminiBaseUrl ? { baseUrl: geminiBaseUrl } : {}),
            },
            groq: {
                apiKey: getGroqKey(),
                ...(groqEndpoint ? { endpoint: groqEndpoint } : {}),
            },
        };

        try {
            for await (const ev of providerManager.streamChatWithFallback({
                provider,
                model,
                systemPrompt: typeof systemPrompt === 'string' ? systemPrompt : '',
                messages,
                signal: controller.signal,
                providerOptions,
            })) {
                if (controller.signal.aborted || res.writableEnded) break;
                res.write(`data: ${JSON.stringify(ev)}\n\n`);
            }
        } catch (err) {
            if (!controller.signal.aborted && !res.writableEnded) {
                res.write(`data: ${JSON.stringify({
                    type: 'error',
                    error: err?.message || 'Proxy upstream provider failure.',
                })}\n\n`);
            }
        } finally {
            if (!res.writableEnded) {
                res.end();
            }
        }
    });

    return app;
}

if (require.main === module) {
    const port = Number(process.env.PORT) || 3001;
    const app = createProxyApp();
    if (!process.env.PROXY_AUTH_TOKEN) {
        console.warn('[alastrix-backend] Warning: PROXY_AUTH_TOKEN is unset; /chat requests will reject with 503.');
    }
    app.listen(port, '127.0.0.1', () => {
        console.log(`[alastrix-backend] Proxy listening on http://127.0.0.1:${port}`);
    });
}

module.exports = {
    createProxyApp,
    tokensMatch,
};
