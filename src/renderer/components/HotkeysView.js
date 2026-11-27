import { LitElement, html, css } from '../assets/lit-core-2.7.4.min.js';

const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta']);

const KEY_TO_ACCELERATOR = {
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    ' ': 'Space',
    Backslash: '\\',
    BracketLeft: '[',
    BracketRight: ']',
    Comma: ',',
    Period: '.',
    Slash: '/',
    Minus: '-',
    Equal: '=',
};

/**
 * Convert a KeyboardEvent into an Electron globalShortcut accelerator string,
 * or return null when only modifier keys were pressed.
 */
function eventToAccelerator(event) {
    if (MODIFIER_KEYS.has(event.key)) return null;

    const mods = [];
    if (event.ctrlKey || event.metaKey) mods.push('CommandOrControl');
    if (event.altKey) mods.push('Alt');
    if (event.shiftKey) mods.push('Shift');

    let keyPart = KEY_TO_ACCELERATOR[event.key] || KEY_TO_ACCELERATOR[event.code];
    if (!keyPart) {
        if (/^F\d{1,2}$/i.test(event.key)) {
            keyPart = event.key.toUpperCase();
        } else if (event.key.length === 1) {
            keyPart = event.key.toUpperCase();
        } else {
            keyPart = event.key;
        }
    }

    const isFunctionKey = /^F\d{1,2}$/.test(keyPart);
    if (mods.length === 0 && !isFunctionKey) {
        return { error: 'Include at least one modifier key (Ctrl, Alt, or Shift).' };
    }

    return { accelerator: [...mods, keyPart].join('+') };
}

/**
 * <hotkeys-view>
 * Step 4 Global Hotkey Settings UI:
 * - Lists all global shortcuts grouped by function
 * - Interactive shortcut capture and conflict/registration status display
 */
export class HotkeysView extends LitElement {
    static properties = {
        definitions: { type: Array },
        bindings: { type: Object },
        errors: { type: Object },
        recordingId: { type: String },
        statusMessage: { type: String },
        captureError: { type: String },
    };

    static styles = css`
        :host {
            display: block;
            color: #e5e7eb;
            font-size: 12.5px;
        }

        .panel {
            display: flex;
            flex-direction: column;
            gap: 12px;
        }

        .section {
            display: flex;
            flex-direction: column;
            gap: 8px;
            padding: 12px;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.035);
            border: 1px solid rgba(255, 255, 255, 0.08);
        }

        .section-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        .section-title {
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.7px;
            text-transform: uppercase;
            color: #9ca3af;
        }

        .row {
            display: flex;
            flex-direction: column;
            gap: 4px;
            padding: 7px 0;
            border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        }

        .row:last-child {
            border-bottom: none;
            padding-bottom: 0;
        }

        .row-main {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        .row-label {
            font-size: 12px;
            color: #f3f4f6;
        }

        .row-controls {
            display: flex;
            align-items: center;
            gap: 6px;
        }

        button.key-btn {
            min-width: 140px;
            padding: 5px 9px;
            border-radius: 7px;
            border: 1px solid rgba(255, 255, 255, 0.14);
            background: rgba(0, 0, 0, 0.35);
            color: #f9fafb;
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            font-size: 11.5px;
            cursor: pointer;
        }

        button.key-btn.recording {
            border-color: rgba(168, 85, 247, 0.85);
            background: rgba(168, 85, 247, 0.22);
            color: #e9d5ff;
        }

        button.key-btn.has-error {
            border-color: rgba(239, 68, 68, 0.65);
        }

        button.small-btn {
            padding: 5px 8px;
            border-radius: 7px;
            border: 1px solid rgba(255, 255, 255, 0.12);
            background: rgba(255, 255, 255, 0.06);
            color: #d1d5db;
            font-size: 11px;
            cursor: pointer;
        }

        button.small-btn:hover {
            background: rgba(255, 255, 255, 0.14);
            color: #ffffff;
        }

        .row-error {
            font-size: 11px;
            color: #fca5a5;
        }

        .notice {
            padding: 8px 10px;
            border-radius: 8px;
            font-size: 12px;
        }

        .notice.status {
            background: rgba(16, 185, 129, 0.14);
            border: 1px solid rgba(16, 185, 129, 0.35);
            color: #a7f3d0;
        }

        .notice.error {
            background: rgba(239, 68, 68, 0.15);
            border: 1px solid rgba(239, 68, 68, 0.45);
            color: #fecaca;
        }
    `;

    constructor() {
        super();
        this.definitions = [];
        this.bindings = {};
        this.errors = {};
        this.recordingId = null;
        this.statusMessage = '';
        this.captureError = '';
        this._onWindowKeyDown = this._handleKeyDown.bind(this);
    }

    connectedCallback() {
        super.connectedCallback();
        this._loadState();
        window.addEventListener('keydown', this._onWindowKeyDown, true);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        window.removeEventListener('keydown', this._onWindowKeyDown, true);
    }

    async _loadState() {
        if (!window.alastrix?.getHotkeyState) return;
        const state = await window.alastrix.getHotkeyState();
        this._applyState(state);
    }

    _applyState(state) {
        if (!state) return;
        this.definitions = state.definitions || [];
        this.bindings = state.bindings || {};
        this.errors = state.status?.errors || {};
    }

    _startRecording(id) {
        this.captureError = '';
        this.statusMessage = '';
        this.recordingId = this.recordingId === id ? null : id;
    }

    async _handleKeyDown(event) {
        if (!this.recordingId) return;
        event.preventDefault();
        event.stopPropagation();

        if (event.key === 'Escape') {
            this.recordingId = null;
            this.captureError = '';
            return;
        }

        const parsed = eventToAccelerator(event);
        if (!parsed) return;
        if (parsed.error) {
            this.captureError = parsed.error;
            return;
        }

        const targetId = this.recordingId;
        this.recordingId = null;
        this.captureError = '';

        const nextBindings = {
            ...this.bindings,
            [targetId]: parsed.accelerator,
        };
        const state = await window.alastrix.setHotkeys(nextBindings);
        this._applyState(state);
        this.statusMessage = `Updated shortcut to "${parsed.accelerator}".`;
    }

    async _clearBinding(id) {
        this.recordingId = null;
        this.captureError = '';
        const nextBindings = {
            ...this.bindings,
            [id]: '',
        };
        const state = await window.alastrix.setHotkeys(nextBindings);
        this._applyState(state);
        this.statusMessage = 'Shortcut cleared.';
    }

    async _resetDefaults() {
        this.recordingId = null;
        this.captureError = '';
        const state = await window.alastrix.resetHotkeys();
        this._applyState(state);
        this.statusMessage = 'Restored default global hotkeys.';
    }

    render() {
        const groups = ['Overlay', 'Move Window', 'Responses'];

        return html`
            <div class="panel">
                ${this.captureError ? html`<div class="notice error">${this.captureError}</div>` : ''}
                ${this.statusMessage ? html`<div class="notice status">${this.statusMessage}</div>` : ''}

                <div class="section-header">
                    <span class="section-title">Global Hotkeys (Work When Other Apps Focused)</span>
                    <button class="small-btn" @click=${this._resetDefaults}>Reset Defaults</button>
                </div>

                ${groups.map((group) => {
                    const items = this.definitions.filter((d) => d.group === group);
                    if (!items.length) return '';
                    return html`
                        <section class="section">
                            <div class="section-title">${group}</div>
                            ${items.map((def) => {
                                const isRecording = this.recordingId === def.id;
                                const accel = this.bindings?.[def.id] || '';
                                const err = this.errors?.[def.id] || '';
                                return html`
                                    <div class="row">
                                        <div class="row-main">
                                            <span class="row-label">${def.label}</span>
                                            <div class="row-controls">
                                                <button
                                                    class="key-btn ${isRecording ? 'recording' : ''} ${err ? 'has-error' : ''}"
                                                    @click=${() => this._startRecording(def.id)}
                                                >
                                                    ${isRecording
                                                        ? 'Press keys (Esc cancel)...'
                                                        : accel || 'Unassigned'}
                                                </button>
                                                ${accel
                                                    ? html`<button class="small-btn" @click=${() => this._clearBinding(def.id)}>Clear</button>`
                                                    : ''}
                                            </div>
                                        </div>
                                        ${err ? html`<div class="row-error">${err}</div>` : ''}
                                    </div>
                                `;
                            })}
                        </section>
                    `;
                })}
            </div>
        `;
    }
}

customElements.define('hotkeys-view', HotkeysView);
