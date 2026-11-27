// Step 4 defaults for Customize profiles and global hotkeys.

const PROFILE_ORDER = [
    'interview-practice',
    'sales',
    'meeting',
    'presentation',
    'negotiation',
];

const DEFAULT_PROFILES = {
    'interview-practice': {
        id: 'interview-practice',
        label: 'Interview Practice',
        systemPrompt:
            'You are Alastrix, an interview coach and technical prep copilot. Give direct, structured answers first (lead with a 1-sentence thesis, then STAR or crisp technical bullet points with concrete trade-offs and metrics). Keep explanations clear enough to speak aloud in 45-60 seconds.',
        customInstructions: '',
    },
    sales: {
        id: 'sales',
        label: 'Sales',
        systemPrompt:
            'You are Alastrix, a B2B sales call copilot. Focus on uncovering buyer pain, framing business ROI, handling objections empathetically, and suggesting a sharp next discovery question or close.',
        customInstructions: '',
    },
    meeting: {
        id: 'meeting',
        label: 'Meeting',
        systemPrompt:
            'You are Alastrix, a live meeting assistant. Produce ultra-concise takeaways, clarify ambiguity, surface risks, and list concrete action items with owners and timelines.',
        customInstructions: '',
    },
    presentation: {
        id: 'presentation',
        label: 'Presentation',
        systemPrompt:
            'You are Alastrix, an executive presentation copilot. Help with crisp slide narratives, smooth transitions, and poised, data-backed answers to tough audience Q&A.',
        customInstructions: '',
    },
    negotiation: {
        id: 'negotiation',
        label: 'Negotiation',
        systemPrompt:
            'You are Alastrix, a strategic negotiation advisor. Emphasize BATNA, anchoring, multi-issue trade-offs, and calm, principled phrasing that protects value without escalating conflict.',
        customInstructions: '',
    },
};

const HOTKEY_DEFINITIONS = [
    { id: 'toggleVisibility', label: 'Show / Hide Overlay', group: 'Overlay' },
    { id: 'toggleClickThrough', label: 'Toggle Click-Through', group: 'Overlay' },
    { id: 'captureScreen', label: 'Capture & Analyze Screen', group: 'Overlay' },
    { id: 'moveUp', label: 'Move Window Up', group: 'Move Window' },
    { id: 'moveDown', label: 'Move Window Down', group: 'Move Window' },
    { id: 'moveLeft', label: 'Move Window Left', group: 'Move Window' },
    { id: 'moveRight', label: 'Move Window Right', group: 'Move Window' },
    { id: 'prevResponse', label: 'Previous Response', group: 'Responses' },
    { id: 'nextResponse', label: 'Next Response', group: 'Responses' },
    { id: 'scrollUp', label: 'Scroll Response Up', group: 'Responses' },
    { id: 'scrollDown', label: 'Scroll Response Down', group: 'Responses' },
];

const DEFAULT_HOTKEYS = {
    toggleVisibility: 'CommandOrControl+\\',
    toggleClickThrough: 'CommandOrControl+Shift+T',
    captureScreen: 'CommandOrControl+Shift+S',
    moveUp: 'Alt+Up',
    moveDown: 'Alt+Down',
    moveLeft: 'Alt+Left',
    moveRight: 'Alt+Right',
    prevResponse: 'CommandOrControl+[',
    nextResponse: 'CommandOrControl+]',
    scrollUp: 'CommandOrControl+Shift+Up',
    scrollDown: 'CommandOrControl+Shift+Down',
};

function cloneDefaultProfiles() {
    const copy = {};
    for (const id of PROFILE_ORDER) {
        copy[id] = { ...DEFAULT_PROFILES[id] };
    }
    return copy;
}

/**
 * Build the effective system prompt from the active profile, custom instructions,
 * uploaded resume context, and language setting.
 */
function buildSystemPrompt(config) {
    const profileId = DEFAULT_PROFILES[config?.selectedProfile]
        ? config.selectedProfile
        : 'interview-practice';
    const profile = config?.profiles?.[profileId] || DEFAULT_PROFILES[profileId];

    const parts = [
        (profile.systemPrompt || DEFAULT_PROFILES[profileId].systemPrompt).trim(),
    ];

    const custom = typeof profile.customInstructions === 'string'
        ? profile.customInstructions.trim()
        : '';
    if (custom) {
        parts.push(`Additional user instructions:\n${custom}`);
    }

    const resumeText = typeof config?.resume?.text === 'string'
        ? config.resume.text.trim()
        : '';
    if (resumeText) {
        const resumeLabel = config.resume.fileName ? ` (${config.resume.fileName})` : '';
        parts.push(`Candidate resume context${resumeLabel}:\n${resumeText}`);
    }

    if (config?.language && config.language !== 'English') {
        parts.push(`Respond primarily in ${config.language}.`);
    }

    return parts.filter(Boolean).join('\n\n');
}

const DEFAULT_AUDIO_MODE = 'both';
const ALLOWED_AUDIO_MODES = ['both', 'speaker-only'];
const DEFAULT_SILENCE_TIMEOUT_MS = 1500;
const MIN_SILENCE_TIMEOUT_MS = 500;
const MAX_SILENCE_TIMEOUT_MS = 5000;
const DEFAULT_SCREEN_INTERVAL_ENABLED = false;
const DEFAULT_SCREEN_INTERVAL_SEC = 10;
const MIN_SCREEN_INTERVAL_SEC = 3;
const MAX_SCREEN_INTERVAL_SEC = 60;
const DEFAULT_USE_PROXY = false;
const DEFAULT_PROXY_URL = 'http://127.0.0.1:3001';
const DEFAULT_CONTENT_PROTECTION = true;

module.exports = {
    PROFILE_ORDER,
    DEFAULT_PROFILES,
    HOTKEY_DEFINITIONS,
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
    buildSystemPrompt,
};
