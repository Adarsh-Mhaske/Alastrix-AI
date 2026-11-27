import { LitElement, html, css } from '../assets/lit-core-2.7.4.min.js';
import { renderMarkdown } from '../utils/markdown.js';
import { AudioCaptureController } from '../utils/audioCapture.js';

/**
 * <chat-view>
 * Step 3-5 Chat & Voice UI:
 * - Real model ID selector (Gemini + Groq) + active Customize profile selector
 * - Streaming markdown responses (Marked) with syntax-highlighted code blocks (Highlight.js)
 * - Mic + system audio capture, live transcript bar, and Groq Whisper STT
 */
const PROFILE_IDS = [
    'interview-practice',
    'sales',
    'meeting',
    'presentation',
    'negotiation',
];

const SCREEN_HELP_PROMPT = "Describe and help me with what's on this screen.";

export class ChatView extends LitElement {
    static properties = {
        models: { type: Array },
        selectedValue: { type: String },
        selectedProfile: { type: String },
        messages: { type: Array },
        focusedResponseIndex: { type: Number },
        inputText: { type: String },
        streaming: { type: Boolean },
        errorMessage: { type: String },
        recording: { type: Boolean },
        audioMode: { type: String },
        silenceTimeoutMs: { type: Number },
        liveTranscript: { type: String },
        transcribing: { type: Boolean },
        audioLevel: { type: Number },
        capturingScreen: { type: Boolean },
        screenIntervalEnabled: { type: Boolean },
        screenIntervalSec: { type: Number },
    };

    static styles = css`
        :host {
            display: flex;
            flex-direction: column;
            height: 100%;
            min-height: 0;
            color: #e5e7eb;
            font-size: 13px;
        }

        :host([hidden]) {
            display: none;
        }

        .toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding-bottom: 10px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .model-picker {
            display: flex;
            align-items: center;
            gap: 6px;
            flex: 1;
            min-width: 0;
        }

        .model-label {
            font-size: 11px;
            font-weight: 600;
            color: #9ca3af;
            text-transform: uppercase;
            letter-spacing: 0.6px;
        }

        select {
            flex: 1;
            min-width: 0;
            padding: 5px 8px;
            border-radius: 7px;
            border: 1px solid rgba(255, 255, 255, 0.12);
            background: rgba(0, 0, 0, 0.35);
            color: #f9fafb;
            font-size: 12px;
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            outline: none;
        }

        select:focus {
            border-color: rgba(168, 85, 247, 0.7);
        }

        select option,
        select optgroup {
            background: #111318;
            color: #f9fafb;
        }

        .clear-btn {
            padding: 5px 9px;
            border-radius: 7px;
            border: 1px solid rgba(255, 255, 255, 0.12);
            background: rgba(255, 255, 255, 0.06);
            color: #d1d5db;
            font-size: 11.5px;
            cursor: pointer;
        }

        .clear-btn:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.14);
            color: #ffffff;
        }

        .clear-btn:disabled {
            opacity: 0.45;
            cursor: not-allowed;
        }

        .messages {
            flex: 1;
            min-height: 0;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            gap: 10px;
            padding: 10px 2px;
            user-select: text;
        }

        .empty-state {
            margin: auto;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 12px;
            text-align: center;
            color: #9ca3af;
            font-size: 12.5px;
            line-height: 1.5;
            max-width: 300px;
        }

        .empty-logo {
            width: 170px;
            height: auto;
            border-radius: 10px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
        }

        .msg {
            display: flex;
            flex-direction: column;
            gap: 5px;
            padding: 9px 11px;
            border-radius: 10px;
            border: 1px solid rgba(255, 255, 255, 0.08);
            background: rgba(255, 255, 255, 0.035);
        }

        .msg.user {
            background: rgba(168, 85, 247, 0.13);
            border-color: rgba(168, 85, 247, 0.32);
        }

        .msg-meta {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            font-size: 11px;
            color: #9ca3af;
        }

        .msg-role {
            font-weight: 600;
            color: #d1d5db;
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        }

        .fallback-badge {
            padding: 4px 8px;
            border-radius: 6px;
            background: rgba(245, 158, 11, 0.14);
            border: 1px solid rgba(245, 158, 11, 0.38);
            color: #fde68a;
            font-size: 11px;
            line-height: 1.35;
        }

        .msg-user-text {
            white-space: pre-wrap;
            word-break: break-word;
            line-height: 1.45;
            color: #f3f4f6;
        }

        .markdown-body {
            line-height: 1.5;
            word-break: break-word;
            color: #e5e7eb;
        }

        .markdown-body > *:first-child {
            margin-top: 0;
        }

        .markdown-body > *:last-child {
            margin-bottom: 0;
        }

        .markdown-body p {
            margin: 0.45em 0;
        }

        .markdown-body pre {
            margin: 0.6em 0;
            border-radius: 8px;
            overflow-x: auto;
            border: 1px solid rgba(255, 255, 255, 0.1);
            background: #0d1117;
        }

        .markdown-body code {
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            font-size: 12px;
        }

        .markdown-body :not(pre) > code {
            padding: 1px 5px;
            border-radius: 4px;
            background: rgba(255, 255, 255, 0.09);
            color: #f9a8d4;
        }

        .markdown-body ul,
        .markdown-body ol {
            margin: 0.4em 0;
            padding-left: 18px;
        }

        .markdown-body blockquote {
            margin: 0.45em 0;
            padding: 2px 10px;
            border-left: 3px solid rgba(168, 85, 247, 0.6);
            color: #cbd5e1;
        }

        .markdown-body a {
            color: #c084fc;
        }

        .streaming-dot {
            display: inline-block;
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #a855f7;
            animation: pulse 0.9s infinite ease-in-out;
        }

        @keyframes pulse {
            0%, 100% { opacity: 0.35; }
            50% { opacity: 1; }
        }

        .error-banner {
            margin-bottom: 8px;
            padding: 8px 10px;
            border-radius: 8px;
            background: rgba(239, 68, 68, 0.16);
            border: 1px solid rgba(239, 68, 68, 0.45);
            color: #fecaca;
            font-size: 12px;
            word-break: break-word;
        }

        .msg.focused-response {
            border-color: rgba(168, 85, 247, 0.78);
            box-shadow: 0 0 0 1px rgba(168, 85, 247, 0.4);
        }

        .profile-select {
            max-width: 145px;
            flex: 0 0 auto;
        }

        .composer {
            display: flex;
            gap: 8px;
            padding-top: 8px;
            border-top: 1px solid rgba(255, 255, 255, 0.08);
        }

        textarea {
            flex: 1;
            min-height: 40px;
            max-height: 110px;
            resize: none;
            padding: 8px 10px;
            border-radius: 9px;
            border: 1px solid rgba(255, 255, 255, 0.14);
            background: rgba(0, 0, 0, 0.35);
            color: #ffffff;
            font-family: inherit;
            font-size: 12.5px;
            line-height: 1.4;
            outline: none;
        }

        textarea:focus {
            border-color: rgba(168, 85, 247, 0.7);
        }

        .send-btn {
            align-self: flex-end;
            height: 40px;
            padding: 0 14px;
            border-radius: 9px;
            border: 1px solid rgba(168, 85, 247, 0.6);
            background: rgba(168, 85, 247, 0.28);
            color: #ffffff;
            font-size: 12.5px;
            font-weight: 600;
            cursor: pointer;
        }

        .send-btn:hover:not(:disabled) {
            background: rgba(168, 85, 247, 0.44);
        }

        .send-btn.stop {
            border-color: rgba(239, 68, 68, 0.55);
            background: rgba(239, 68, 68, 0.24);
            color: #fecaca;
        }

        .send-btn:disabled {
            opacity: 0.45;
            cursor: not-allowed;
        }

        .rec-btn {
            align-self: flex-end;
            height: 40px;
            padding: 0 11px;
            border-radius: 9px;
            border: 1px solid rgba(255, 255, 255, 0.16);
            background: rgba(255, 255, 255, 0.06);
            color: #e5e7eb;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            white-space: nowrap;
        }

        .rec-btn:hover {
            background: rgba(255, 255, 255, 0.14);
        }

        .rec-btn.active {
            border-color: rgba(239, 68, 68, 0.7);
            background: rgba(239, 68, 68, 0.24);
            color: #fecaca;
        }

        .transcript-bar {
            display: flex;
            flex-direction: column;
            gap: 4px;
            margin-bottom: 8px;
            padding: 8px 10px;
            border-radius: 9px;
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .transcript-bar.recording {
            border-color: rgba(239, 68, 68, 0.5);
            background: rgba(239, 68, 68, 0.08);
        }

        .transcript-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            font-size: 11px;
            color: #9ca3af;
        }

        .rec-status {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            font-weight: 600;
            color: #fca5a5;
        }

        .rec-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #ef4444;
            animation: pulse 0.9s infinite ease-in-out;
        }

        .transcript-text {
            font-size: 12px;
            line-height: 1.4;
            color: #f3f4f6;
            word-break: break-word;
            user-select: text;
        }

        .level-meter {
            width: 48px;
            height: 4px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.1);
            overflow: hidden;
        }

        .level-fill {
            height: 100%;
            background: #ef4444;
            transition: width 0.08s linear;
        }

        .auto-btn {
            padding: 5px 8px;
            border-radius: 7px;
            border: 1px solid rgba(255, 255, 255, 0.12);
            background: rgba(255, 255, 255, 0.05);
            color: #9ca3af;
            font-size: 11px;
            cursor: pointer;
            white-space: nowrap;
        }

        .auto-btn.active {
            background: rgba(16, 185, 129, 0.2);
            border-color: rgba(16, 185, 129, 0.55);
            color: #a7f3d0;
        }

        .screen-thumb {
            margin-top: 6px;
            max-width: 180px;
            max-height: 105px;
            border-radius: 6px;
            border: 1px solid rgba(255, 255, 255, 0.16);
            object-fit: cover;
        }
    `;

    constructor() {
        super();
        this.models = [];
        this.selectedValue = 'gemini:gemini-4-hydrogen';
        this.selectedProfile = 'interview-practice';
        this.messages = [];
        this.focusedResponseIndex = -1;
        this.inputText = '';
        this.streaming = false;
        this.errorMessage = '';
        this.recording = false;
        this.audioMode = 'both';
        this.silenceTimeoutMs = 1500;
        this.liveTranscript = '';
        this.transcribing = false;
        this.audioLevel = 0;
        this.capturingScreen = false;
        this.screenIntervalEnabled = false;
        this.screenIntervalSec = 10;
        this.sessionId = this._newSessionId();
        this._activeRequestId = null;
        this._unsubscribeStream = null;
        this._unsubscribeHotkey = null;
        this._capture = null;
        this._liveInFlight = false;
        this._queuedQuestions = [];
        this._screenIntervalTimer = null;
        this._onOpenSession = (e) => {
            const sess = e?.detail;
            if (sess) this._loadSavedSession(sess);
        };
        this._onKeysUpdated = () => {
            this._loadModels();
        };
        this._onConfigUpdated = (e) => {
            const cfg = e?.detail;
            if (!cfg) return;
            if (cfg.selectedProfile) this.selectedProfile = cfg.selectedProfile;
            if (cfg.audioMode) this.audioMode = cfg.audioMode;
            if (Number.isFinite(Number(cfg.silenceTimeoutMs))) {
                this.silenceTimeoutMs = Number(cfg.silenceTimeoutMs);
            }
            if (typeof cfg.screenIntervalEnabled === 'boolean') {
                this.screenIntervalEnabled = cfg.screenIntervalEnabled;
            }
            if (Number.isFinite(Number(cfg.screenIntervalSec))) {
                this.screenIntervalSec = Number(cfg.screenIntervalSec);
            }
            this._syncScreenIntervalTimer();
            this._capture?.updateSettings({
                audioMode: this.audioMode,
                silenceTimeoutMs: this.silenceTimeoutMs,
            });
        };
    }

    connectedCallback() {
        super.connectedCallback();
        this._loadModels();
        this._loadProfile();
        if (window.alastrix?.onChatStreamEvent) {
            this._unsubscribeStream = window.alastrix.onChatStreamEvent((ev) => {
                this._handleStreamEvent(ev);
            });
        }
        if (window.alastrix?.onHotkeyAction) {
            this._unsubscribeHotkey = window.alastrix.onHotkeyAction((ev) => {
                this._handleHotkeyAction(ev?.action);
            });
        }
        window.addEventListener('alastrix-config-updated', this._onConfigUpdated);
        window.addEventListener('alastrix-open-session', this._onOpenSession);
        window.addEventListener('alastrix-keys-updated', this._onKeysUpdated);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._stopRecording({ flushPending: false });
        this._clearScreenIntervalTimer();
        if (this._unsubscribeStream) {
            this._unsubscribeStream();
            this._unsubscribeStream = null;
        }
        if (this._unsubscribeHotkey) {
            this._unsubscribeHotkey();
            this._unsubscribeHotkey = null;
        }
        window.removeEventListener('alastrix-config-updated', this._onConfigUpdated);
        window.removeEventListener('alastrix-open-session', this._onOpenSession);
        window.removeEventListener('alastrix-keys-updated', this._onKeysUpdated);
    }

    _newSessionId() {
        return `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    }

    async _persistCurrentSession() {
        if (!window.alastrix?.saveSession || !Array.isArray(this.messages) || this.messages.length === 0) {
            return;
        }
        await window.alastrix.saveSession({
            id: this.sessionId,
            profile: this.selectedProfile,
            model: this.selectedValue,
            messages: this.messages,
        });
        window.dispatchEvent(new CustomEvent('alastrix-history-updated'));
    }

    _loadSavedSession(sess) {
        if (this.streaming) return;
        this.sessionId = sess.id || this._newSessionId();
        if (sess.profile) this.selectedProfile = sess.profile;
        if (sess.model) this.selectedValue = sess.model;
        this.messages = (Array.isArray(sess.messages) ? sess.messages : []).map((m) => ({
            ...m,
            streaming: false,
        }));
        const assistantCount = this.messages.filter((m) => m.role === 'assistant').length;
        this.focusedResponseIndex = assistantCount > 0 ? assistantCount - 1 : -1;
        this.errorMessage = '';
        this._scrollToBottom();
    }

    async _loadProfile() {
        if (!window.alastrix?.getConfig) return;
        const cfg = await window.alastrix.getConfig();
        if (cfg?.selectedProfile) this.selectedProfile = cfg.selectedProfile;
        if (cfg?.audioMode) this.audioMode = cfg.audioMode;
        if (Number.isFinite(Number(cfg?.silenceTimeoutMs))) {
            this.silenceTimeoutMs = Number(cfg.silenceTimeoutMs);
        }
        if (typeof cfg?.screenIntervalEnabled === 'boolean') {
            this.screenIntervalEnabled = cfg.screenIntervalEnabled;
        }
        if (Number.isFinite(Number(cfg?.screenIntervalSec))) {
            this.screenIntervalSec = Number(cfg.screenIntervalSec);
        }
        this._syncScreenIntervalTimer();
    }

    async _handleProfileChange(event) {
        const selectedProfile = event.target.value;
        this.selectedProfile = selectedProfile;
        if (!window.alastrix?.setConfig) return;
        const updated = await window.alastrix.setConfig({ selectedProfile });
        window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
    }

    _handleHotkeyAction(action) {
        if (!action) return;
        if (action === 'capture-screen') {
            this._captureAndAskScreen();
            return;
        }
        const box = this.renderRoot?.querySelector('.messages');

        if (action === 'scroll-up' && box) {
            box.scrollBy({ top: -140, behavior: 'smooth' });
            return;
        }
        if (action === 'scroll-down' && box) {
            box.scrollBy({ top: 140, behavior: 'smooth' });
            return;
        }

        const assistantMsgs = this.messages.filter((m) => m.role === 'assistant');
        if (!assistantMsgs.length) return;

        let idx = this.focusedResponseIndex;
        if (idx < 0 || idx >= assistantMsgs.length) {
            idx = assistantMsgs.length - 1;
        }

        if (action === 'prev-response') {
            idx = Math.max(0, idx - 1);
        } else if (action === 'next-response') {
            idx = Math.min(assistantMsgs.length - 1, idx + 1);
        } else {
            return;
        }

        this.focusedResponseIndex = idx;
        this.updateComplete.then(() => {
            const targetId = assistantMsgs[idx]?.id;
            const el = this.renderRoot?.querySelector(`[data-msg-id="${targetId}"]`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    }

    async _loadModels() {
        if (!window.alastrix?.getModels) return;
        const data = await window.alastrix.getModels();
        if (Array.isArray(data?.models) && data.models.length > 0) {
            this.models = data.models;
            const availableValues = new Set(data.models.map((m) => `${m.provider}:${m.id}`));
            if (!availableValues.has(this.selectedValue)) {
                if (data.defaultModel && availableValues.has(`${data.defaultModel.provider}:${data.defaultModel.model}`)) {
                    this.selectedValue = `${data.defaultModel.provider}:${data.defaultModel.model}`;
                } else {
                    const first = data.models[0];
                    this.selectedValue = `${first.provider}:${first.id}`;
                }
            }
        }
    }

    _getSelection() {
        const [provider, model] = String(this.selectedValue || 'gemini:gemini-4-hydrogen').split(':');
        return { provider, model };
    }

    _handleStreamEvent(ev) {
        if (!ev || ev.requestId !== this._activeRequestId) return;

        const next = [...this.messages];
        const idx = next.findIndex((m) => m.id === ev.requestId);
        if (idx === -1) return;

        const target = { ...next[idx] };

        if (ev.type === 'start') {
            target.provider = ev.provider;
            target.model = ev.model;
        } else if (ev.type === 'fallback') {
            target.fallbackNotice = `${ev.fromProvider} failed (${ev.reason}) → switched to ${ev.toProvider} (${ev.toModel})`;
            target.provider = ev.toProvider;
            target.model = ev.toModel;
            if (ev.resetContent) {
                target.content = '';
            }
        } else if (ev.type === 'chunk') {
            target.content += ev.text || '';
        } else if (ev.type === 'done') {
            target.streaming = false;
            target.provider = ev.provider || target.provider;
            target.model = ev.model || target.model;
            this.streaming = false;
            this._activeRequestId = null;
            next[idx] = target;
            this.messages = next;
            this._persistCurrentSession();
            this._drainQueuedQuestion();
            this._scrollToBottom();
            return;
        } else if (ev.type === 'error') {
            target.streaming = false;
            this.streaming = false;
            this._activeRequestId = null;
            this.errorMessage = ev.error || 'Chat request failed.';
            next[idx] = target;
            this.messages = next;
            this._persistCurrentSession();
            this._drainQueuedQuestion();
            this._scrollToBottom();
            return;
        }

        next[idx] = target;
        this.messages = next;
        this._scrollToBottom();
    }

    _scrollToBottom() {
        this.updateComplete.then(() => {
            const box = this.renderRoot?.querySelector('.messages');
            if (box) {
                box.scrollTop = box.scrollHeight;
            }
        });
    }

    _drainQueuedQuestion() {
        if (this.streaming || this._queuedQuestions.length === 0) return;
        const nextQuestion = this._queuedQuestions.shift();
        if (nextQuestion) {
            setTimeout(() => this._sendPrompt(nextQuestion), 0);
        }
    }

    async _toggleRecording() {
        if (this.recording) {
            this._stopRecording({ flushPending: true });
        } else {
            await this._startRecording();
        }
    }

    async _startRecording() {
        if (this.recording) return;
        this.errorMessage = '';
        await this._loadProfile();

        this._capture = new AudioCaptureController({
            audioMode: this.audioMode,
            silenceTimeoutMs: this.silenceTimeoutMs,
            onLiveAudio: (wav) => this._handleLiveAudio(wav),
            onFinalAudio: (wav) => this._handleFinalAudio(wav),
            onLevel: (rms) => {
                this.audioLevel = Math.min(100, Math.round(rms * 1400));
            },
            onError: (msg) => {
                this.errorMessage = msg;
            },
            onStateChange: ({ recording, audioMode }) => {
                this.recording = Boolean(recording);
                window.dispatchEvent(
                    new CustomEvent('alastrix-recording-changed', {
                        detail: { recording: Boolean(recording), audioMode },
                    }),
                );
            },
        });

        try {
            await this._capture.start();
        } catch (err) {
            this.errorMessage = err?.message || 'Unable to start audio capture.';
            this._stopRecording({ flushPending: false });
        }
    }

    _stopRecording({ flushPending = true } = {}) {
        if (this._capture) {
            this._capture.stop({ flushPending });
            this._capture = null;
        }
        this.audioLevel = 0;
        if (this.recording) {
            this.recording = false;
            window.dispatchEvent(
                new CustomEvent('alastrix-recording-changed', {
                    detail: { recording: false, audioMode: this.audioMode },
                }),
            );
        }
    }

    async _handleLiveAudio(wavBytes) {
        if (this._liveInFlight || !window.alastrix?.transcribeAudio) return;
        this._liveInFlight = true;
        try {
            const res = await window.alastrix.transcribeAudio(wavBytes);
            if (!res?.ok) {
                if (res?.error) this.errorMessage = res.error;
                return;
            }
            if (this.recording && res.text) {
                this.liveTranscript = res.text;
            }
        } finally {
            this._liveInFlight = false;
        }
    }

    async _handleFinalAudio(wavBytes) {
        if (!window.alastrix?.transcribeAudio) return;
        this.transcribing = true;
        try {
            const res = await window.alastrix.transcribeAudio(wavBytes);
            if (!res?.ok) {
                this.errorMessage = res?.error || 'Speech transcription failed.';
                return;
            }
            const transcript = (res.text || '').trim();
            if (!transcript) return;

            this.liveTranscript = transcript;
            if (this.streaming) {
                this._queuedQuestions.push(transcript);
            } else {
                await this._sendPrompt(transcript);
            }
        } finally {
            this.transcribing = false;
        }
    }

    _clearScreenIntervalTimer() {
        if (this._screenIntervalTimer) {
            clearInterval(this._screenIntervalTimer);
            this._screenIntervalTimer = null;
        }
    }

    _syncScreenIntervalTimer() {
        this._clearScreenIntervalTimer();
        if (!this.screenIntervalEnabled) return;
        const intervalMs = Math.max(3000, Number(this.screenIntervalSec || 10) * 1000);
        this._screenIntervalTimer = setInterval(() => {
            if (!this.streaming && !this.capturingScreen) {
                this._captureAndAskScreen();
            }
        }, intervalMs);
    }

    async _toggleScreenInterval() {
        const nextEnabled = !this.screenIntervalEnabled;
        this.screenIntervalEnabled = nextEnabled;
        this._syncScreenIntervalTimer();
        if (window.alastrix?.setConfig) {
            const updated = await window.alastrix.setConfig({ screenIntervalEnabled: nextEnabled });
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
        }
    }

    async _captureAndAskScreen() {
        if (this.capturingScreen || this.streaming || !window.alastrix?.captureScreen) return;
        this.capturingScreen = true;
        this.errorMessage = '';
        window.dispatchEvent(new CustomEvent('alastrix-show-chat'));

        try {
            const shot = await window.alastrix.captureScreen();
            if (!shot?.ok || !shot.base64) {
                this.errorMessage = shot?.error || 'Screen capture failed.';
                return;
            }

            await this._sendPrompt(SCREEN_HELP_PROMPT, [
                { mimeType: shot.mimeType || 'image/jpeg', data: shot.base64 },
            ]);
        } catch (err) {
            this.errorMessage = err?.message || 'Screen capture failed.';
        } finally {
            this.capturingScreen = false;
        }
    }

    async _sendPrompt(overrideText, images = null) {
        const isManual = typeof overrideText !== 'string';
        const text = (isManual ? this.inputText : overrideText).trim();
        if (!text || this.streaming || !window.alastrix?.startChatStream) return;

        const { provider, model } = this._getSelection();
        const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

        const history = this.messages
            .filter((m) => !m.streaming && m.content)
            .map((m) => ({ role: m.role, content: m.content }));

        const userMsg = {
            id: `u-${Date.now()}`,
            role: 'user',
            content: text,
            images: Array.isArray(images) ? images : null,
        };
        const assistantMsg = {
            id: requestId,
            role: 'assistant',
            provider,
            model,
            content: '',
            fallbackNotice: '',
            streaming: true,
        };

        this.errorMessage = '';
        if (isManual) this.inputText = '';
        this.streaming = true;
        this._activeRequestId = requestId;
        this.messages = [...this.messages, userMsg, assistantMsg];
        this.focusedResponseIndex = this.messages.filter((m) => m.role === 'assistant').length - 1;
        this._scrollToBottom();

        try {
            const nextTurn = { role: 'user', content: text };
            if (Array.isArray(images) && images.length > 0) {
                nextTurn.images = images;
            }
            await window.alastrix.startChatStream(requestId, {
                provider,
                model,
                messages: [...history, nextTurn],
            });
        } catch (err) {
            this.streaming = false;
            this._activeRequestId = null;
            this.errorMessage = err?.message || 'Failed to start chat stream.';
        }
    }

    async _abortStream() {
        if (!this._activeRequestId || !window.alastrix?.abortChatStream) return;
        const reqId = this._activeRequestId;
        await window.alastrix.abortChatStream(reqId);
        this.streaming = false;
        this._activeRequestId = null;
        this.messages = this.messages.map((m) =>
            m.id === reqId ? { ...m, streaming: false } : m,
        );
    }

    _clearMessages() {
        if (this.streaming) return;
        this.sessionId = this._newSessionId();
        this.messages = [];
        this.focusedResponseIndex = -1;
        this.errorMessage = '';
    }

    _handleKeyDown(event) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            this._sendPrompt();
        }
    }

    renderModelOptions() {
        const providers = ['gemini', 'groq'];
        return providers.map((prov) => {
            const group = this.models.filter((m) => m.provider === prov);
            if (!group.length) return '';
            return html`
                <optgroup label=${prov}>
                    ${group.map(
                        (m) => html`<option value="${m.provider}:${m.id}">${m.id}</option>`,
                    )}
                </optgroup>
            `;
        });
    }

    render() {
        const assistantMsgs = this.messages.filter((m) => m.role === 'assistant');
        const focusedAssistantId =
            this.focusedResponseIndex >= 0 && this.focusedResponseIndex < assistantMsgs.length
                ? assistantMsgs[this.focusedResponseIndex].id
                : null;

        return html`
            <link rel="stylesheet" href="./assets/highlight-github-dark.min.css" />

            <div class="toolbar">
                <div class="model-picker">
                    <span class="model-label">Model</span>
                    <select
                        aria-label="Model"
                        .value=${this.selectedValue}
                        ?disabled=${this.streaming}
                        @change=${(e) => {
                            this.selectedValue = e.target.value;
                        }}
                    >
                        ${this.renderModelOptions()}
                    </select>
                    <button
                        class="clear-btn"
                        title="Refresh API-key compatible models"
                        ?disabled=${this.streaming}
                        @click=${() => this._loadModels()}
                    >
                        ↻
                    </button>
                </div>
                <select
                    class="profile-select"
                    aria-label="Profile"
                    title="Active Customize profile"
                    .value=${this.selectedProfile}
                    ?disabled=${this.streaming}
                    @change=${this._handleProfileChange}
                >
                    ${PROFILE_IDS.map((id) => html`<option value=${id}>${id}</option>`)}
                </select>
                <button
                    class="auto-btn ${this.screenIntervalEnabled ? 'active' : ''}"
                    title="Toggle automatic interval screen capture (off by default)"
                    @click=${this._toggleScreenInterval}
                >
                    Auto ${this.screenIntervalEnabled ? `${this.screenIntervalSec}s` : 'Off'}
                </button>
                <button
                    class="clear-btn"
                    title="Start a new chat session (keeps saved history)"
                    ?disabled=${this.streaming || this.messages.length === 0}
                    @click=${this._clearMessages}
                >
                    New Chat
                </button>
            </div>

            <div class="messages">
                ${this.messages.length === 0
                    ? html`
                          <div class="empty-state">
                              <img class="empty-logo" src="./assets/alastrix-logo.png" alt="Alastrix" />
                              <div>
                                  Ask a question below. Add your Gemini and Groq keys in Settings (⚙) if you have not saved them yet.
                              </div>
                          </div>
                      `
                    : this.messages.map((msg) =>
                          msg.role === 'user'
                              ? html`
                                    <div class="msg user" data-msg-id=${msg.id}>
                                        <div class="msg-meta">
                                            <span class="msg-role">You</span>
                                        </div>
                                        <div class="msg-user-text">${msg.content}</div>
                                        ${Array.isArray(msg.images) && msg.images[0]?.data
                                            ? html`
                                                  <img
                                                      class="screen-thumb"
                                                      alt="Captured screen"
                                                      src="data:${msg.images[0].mimeType || 'image/jpeg'};base64,${msg.images[0].data}"
                                                  />
                                              `
                                            : ''}
                                    </div>
                                `
                              : html`
                                    <div
                                        class="msg assistant ${msg.id === focusedAssistantId ? 'focused-response' : ''}"
                                        data-msg-id=${msg.id}
                                    >
                                        <div class="msg-meta">
                                            <span class="msg-role">${msg.provider} · ${msg.model}</span>
                                            ${msg.streaming ? html`<span class="streaming-dot"></span>` : ''}
                                        </div>
                                        ${msg.fallbackNotice
                                            ? html`<div class="fallback-badge">${msg.fallbackNotice}</div>`
                                            : ''}
                                        <div
                                            class="markdown-body"
                                            .innerHTML=${msg.content
                                                ? renderMarkdown(msg.content)
                                                : msg.streaming
                                                  ? '<em>Thinking…</em>'
                                                  : ''}
                                        ></div>
                                    </div>
                                `,
                      )}
            </div>

            ${this.recording || this.liveTranscript || this.transcribing
                ? html`
                      <div class="transcript-bar ${this.recording ? 'recording' : ''}">
                          <div class="transcript-header">
                              <span class="rec-status">
                                  ${this.recording
                                      ? html`<span class="rec-dot"></span> Recording (${this.audioMode})`
                                      : this.transcribing
                                        ? 'Transcribing...'
                                        : 'Last Transcript'}
                              </span>
                              ${this.recording
                                  ? html`
                                        <div class="level-meter">
                                            <div class="level-fill" style="width: ${this.audioLevel}%"></div>
                                        </div>
                                    `
                                  : ''}
                          </div>
                          <div class="transcript-text">
                              ${this.liveTranscript || 'Listening for speech…'}
                          </div>
                      </div>
                  `
                : ''}

            ${this.errorMessage
                ? html`
                      <div class="error-banner">
                          <span>${this.errorMessage}</span>
                          ${/permission denied/i.test(this.errorMessage)
                              ? html`
                                    <button
                                        class="clear-btn"
                                        style="margin-left: 8px;"
                                        @click=${() => window.alastrix?.openMicSettings()}
                                    >
                                        Open Mic Settings
                                    </button>
                                `
                              : ''}
                      </div>
                  `
                : ''}

            <div class="composer">
                <button
                    class="rec-btn ${this.recording ? 'active' : ''}"
                    title="Toggle mic and system audio capture"
                    @click=${this._toggleRecording}
                >
                    ${this.recording ? 'Stop Rec' : 'Listen'}
                </button>
                <button
                    class="rec-btn"
                    title="Capture current screen and ask AI"
                    ?disabled=${this.streaming || this.capturingScreen}
                    @click=${this._captureAndAskScreen}
                >
                    ${this.capturingScreen ? 'Capturing…' : 'Screen'}
                </button>
                <textarea
                    placeholder="Ask anything… (Enter to send, Shift+Enter for new line)"
                    .value=${this.inputText}
                    ?disabled=${this.streaming}
                    @input=${(e) => {
                        this.inputText = e.target.value;
                    }}
                    @keydown=${this._handleKeyDown}
                ></textarea>
                ${this.streaming
                    ? html`<button class="send-btn stop" @click=${this._abortStream}>Stop</button>`
                    : html`
                          <button
                              class="send-btn"
                              ?disabled=${!this.inputText.trim()}
                              @click=${() => this._sendPrompt()}
                          >
                              Send
                          </button>
                      `}
            </div>
        `;
    }
}

customElements.define('chat-view', ChatView);
