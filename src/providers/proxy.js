const { iterateSseData, readHttpErrorMessage } = require('./sse');

/**
 * Stream chat completions from the backend Express proxy (POST /chat)
 * using the user's safeStorage-protected proxy bearer token.
 */
async function* streamChatViaProxy({
    proxyUrl,
    token,
    provider,
    model,
    systemPrompt = '',
    messages = [],
    signal,
} = {}) {
    const base = typeof proxyUrl === 'string' ? proxyUrl.trim().replace(/\/+$/, '') : '';
    if (!base) {
        throw new Error('Proxy URL is not configured.');
    }

    const authToken = typeof token === 'string' ? token.trim() : '';
    if (!authToken) {
        throw new Error('Proxy auth token is not configured.');
    }

    const response = await fetch(`${base}/chat`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
            provider,
            model,
            systemPrompt,
            messages,
        }),
        signal,
    });

    if (!response.ok) {
        throw new Error(await readHttpErrorMessage(response, 'Proxy'));
    }

    for await (const payload of iterateSseData(response.body)) {
        const ev = JSON.parse(payload);
        if (ev?.type === 'error') {
            throw new Error(ev.error || 'Proxy streaming error.');
        }
        yield ev;
    }
}

module.exports = {
    streamChatViaProxy,
};
