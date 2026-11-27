const geminiProvider = require('./gemini');
const groqProvider = require('./groq');

const PROVIDERS = {
    gemini: geminiProvider,
    groq: groqProvider,
};

// Real model IDs exposed to the UI model selector.
const MODEL_CATALOG = [
    ...geminiProvider.MODELS.map((id) => ({ id, provider: 'gemini' })),
    ...groqProvider.MODELS.map((id) => ({ id, provider: 'groq' })),
];

const DEFAULT_MODEL = {
    provider: 'gemini',
    model: geminiProvider.DEFAULT_MODEL,
};

function getModels() {
    return MODEL_CATALOG.map((entry) => ({ ...entry }));
}

/**
 * Query configured providers for API-key-compatible live models, falling back
 * smoothly to the up-to-date static catalog for any provider without a key or on error.
 */
async function fetchAvailableModels(providerOptions = {}) {
    const [geminiList, groqList] = await Promise.all([
        geminiProvider.listAvailableModels(providerOptions.gemini).catch(() => [...geminiProvider.MODELS]),
        groqProvider.listAvailableModels(providerOptions.groq).catch(() => [...groqProvider.MODELS]),
    ]);

    return [
        ...geminiList.map((id) => ({ id, provider: 'gemini' })),
        ...groqList.map((id) => ({ id, provider: 'groq' })),
    ];
}

function resolveProviderForModel(model, explicitProvider) {
    if (explicitProvider && PROVIDERS[explicitProvider]) {
        return explicitProvider;
    }
    const match = MODEL_CATALOG.find((entry) => entry.id === model);
    return match ? match.provider : 'gemini';
}

function getFallbackTarget(primaryProvider, { hasImages = false } = {}) {
    const fallbackProvider = primaryProvider === 'gemini' ? 'groq' : 'gemini';
    const impl = PROVIDERS[fallbackProvider];
    const model = hasImages && impl.VISION_MODEL ? impl.VISION_MODEL : impl.DEFAULT_MODEL;
    return {
        provider: fallbackProvider,
        model,
    };
}

function resolveEffectiveModel(providerImpl, requestedModel, hasImages) {
    const candidate = requestedModel || providerImpl.DEFAULT_MODEL;
    if (hasImages && typeof providerImpl.isVisionModel === 'function' && !providerImpl.isVisionModel(candidate)) {
        return providerImpl.VISION_MODEL || candidate;
    }
    return candidate;
}

/**
 * Try the selected provider and automatically fall back to the other provider
 * if the primary provider fails before streaming completes.
 * Yields structured stream events: start | chunk | fallback | done.
 */
async function* streamChatWithFallback({
    provider,
    model,
    systemPrompt = '',
    messages = [],
    signal,
    providersMap = PROVIDERS,
    providerOptions = {},
} = {}) {
    const hasImages = Array.isArray(messages) && messages.some((m) => Array.isArray(m?.images) && m.images.length > 0);
    const primaryId = resolveProviderForModel(model, provider);
    const primaryImpl = providersMap[primaryId];
    const primaryModel = resolveEffectiveModel(primaryImpl, model, hasImages);
    const fallback = getFallbackTarget(primaryId, { hasImages });
    const fallbackImpl = providersMap[fallback.provider];

    let emittedAnyChunk = false;

    try {
        yield { type: 'start', provider: primaryId, model: primaryModel };

        for await (const chunk of primaryImpl.streamChat({
            model: primaryModel,
            systemPrompt,
            messages,
            signal,
            ...(providerOptions[primaryId] || {}),
        })) {
            emittedAnyChunk = true;
            yield { type: 'chunk', text: chunk };
        }

        if (!emittedAnyChunk) {
            throw new Error(`${primaryId} returned an empty response.`);
        }

        yield { type: 'done', provider: primaryId, model: primaryModel };
        return;
    } catch (primaryErr) {
        // Never fall back when the user explicitly aborted the request.
        if (signal?.aborted) {
            throw primaryErr;
        }

        const primaryReason = primaryErr?.message || `${primaryId} failed.`;
        yield {
            type: 'fallback',
            fromProvider: primaryId,
            toProvider: fallback.provider,
            toModel: fallback.model,
            reason: primaryReason,
            resetContent: emittedAnyChunk,
        };

        try {
            let fallbackChunks = 0;
            for await (const chunk of fallbackImpl.streamChat({
                model: fallback.model,
                systemPrompt,
                messages,
                signal,
                ...(providerOptions[fallback.provider] || {}),
            })) {
                fallbackChunks += 1;
                yield { type: 'chunk', text: chunk };
            }

            if (fallbackChunks === 0) {
                throw new Error(`${fallback.provider} returned an empty response.`);
            }

            yield { type: 'done', provider: fallback.provider, model: fallback.model };
        } catch (fallbackErr) {
            const fallbackReason = fallbackErr?.message || `${fallback.provider} failed.`;
            throw new Error(
                `${primaryId} failed (${primaryReason}); fallback ${fallback.provider} failed (${fallbackReason})`,
            );
        }
    }
}

module.exports = {
    PROVIDERS,
    MODEL_CATALOG,
    DEFAULT_MODEL,
    getModels,
    fetchAvailableModels,
    getFallbackTarget,
    resolveProviderForModel,
    streamChatWithFallback,
};
