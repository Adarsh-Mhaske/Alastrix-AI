/**
 * Shared Server-Sent Events (SSE) stream parser for provider HTTP responses.
 * Yields parsed data payloads from "data: ..." frames across arbitrary TCP/chunk splits.
 */
async function* iterateSseData(body) {
    if (!body || typeof body.getReader !== 'function') {
        throw new Error('Response body is not readable.');
    }

    const reader = body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split(/\r?\n/);
            // Keep incomplete trailing line buffered for the next read.
            buffer = lines.pop() ?? '';

            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line || line.startsWith(':')) continue;
                if (!line.startsWith('data:')) continue;

                const payload = line.slice(5).trim();
                if (!payload) continue;
                if (payload === '[DONE]') return;

                yield payload;
            }
        }

        const tail = (buffer + decoder.decode()).trim();
        if (tail.startsWith('data:')) {
            const payload = tail.slice(5).trim();
            if (payload && payload !== '[DONE]') {
                yield payload;
            }
        }
    } finally {
        reader.releaseLock();
    }
}

/**
 * Read a JSON or text error message from a failed HTTP response.
 */
async function readHttpErrorMessage(response, providerLabel) {
    let detail = '';
    try {
        const text = await response.text();
        if (text) {
            try {
                const parsed = JSON.parse(text);
                detail = parsed?.error?.message || parsed?.message || text;
            } catch {
                detail = text;
            }
        }
    } catch {
        // Ignore secondary body read failures.
    }
    const suffix = detail ? `: ${detail.slice(0, 300)}` : '';
    return `${providerLabel} request failed (${response.status})${suffix}`;
}

module.exports = {
    iterateSseData,
    readHttpErrorMessage,
};
