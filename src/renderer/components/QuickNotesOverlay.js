import { LitElement, html, css } from '../assets/lit-core-2.7.4.min.js';

/**
 * <quick-notes-overlay>
 * Step 7 Quick Notes floating overlay rendered above active views inside <app-shell>,
 * persisting notes automatically to config.json.
 */
export class QuickNotesOverlay extends LitElement {
    static properties = {
        notes: { type: String },
        savedIndicator: { type: String },
    };

    static styles = css`
        :host {
            position: absolute;
            right: 14px;
            bottom: 14px;
            width: min(320px, calc(100% - 28px));
            height: min(260px, calc(100% - 68px));
            z-index: 30;
            display: flex;
            flex-direction: column;
            border-radius: 12px;
            background: rgba(17, 20, 27, 0.94);
            backdrop-filter: blur(18px);
            border: 1px solid rgba(168, 85, 247, 0.55);
            box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
            overflow: hidden;
            color: #e5e7eb;
        }

        .notes-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 8px 10px;
            background: rgba(168, 85, 247, 0.14);
            border-bottom: 1px solid rgba(255, 255, 255, 0.1);
            font-size: 12px;
            font-weight: 600;
        }

        .notes-status {
            font-size: 10.5px;
            font-weight: 500;
            color: #c4b5fd;
        }

        .notes-actions {
            display: flex;
            align-items: center;
            gap: 4px;
        }

        button {
            padding: 3px 7px;
            border-radius: 6px;
            border: 1px solid rgba(255, 255, 255, 0.14);
            background: rgba(255, 255, 255, 0.07);
            color: #f3f4f6;
            font-size: 11px;
            cursor: pointer;
        }

        button:hover {
            background: rgba(255, 255, 255, 0.16);
        }

        textarea {
            flex: 1;
            min-height: 0;
            width: 100%;
            box-sizing: border-box;
            padding: 10px;
            border: none;
            background: transparent;
            color: #f9fafb;
            font-family: inherit;
            font-size: 12.5px;
            line-height: 1.45;
            resize: none;
            outline: none;
            user-select: text;
        }
    `;

    constructor() {
        super();
        this.notes = '';
        this.savedIndicator = '';
        this._saveTimer = null;
        this._onConfigUpdated = (e) => {
            if (typeof e?.detail?.quickNotes === 'string' && e.detail.quickNotes !== this.notes) {
                this.notes = e.detail.quickNotes;
            }
        };
    }

    connectedCallback() {
        super.connectedCallback();
        this._loadNotes();
        window.addEventListener('alastrix-config-updated', this._onConfigUpdated);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        if (this._saveTimer) {
            clearTimeout(this._saveTimer);
            this._saveTimer = null;
            this._persistNotes();
        }
        window.removeEventListener('alastrix-config-updated', this._onConfigUpdated);
    }

    async _loadNotes() {
        if (!window.alastrix?.getConfig) return;
        const cfg = await window.alastrix.getConfig();
        if (typeof cfg?.quickNotes === 'string') {
            this.notes = cfg.quickNotes;
        }
    }

    _handleInput(event) {
        this.notes = event.target.value;
        this.savedIndicator = 'Saving...';
        if (this._saveTimer) clearTimeout(this._saveTimer);
        this._saveTimer = setTimeout(() => {
            this._saveTimer = null;
            this._persistNotes();
        }, 300);
    }

    async _persistNotes() {
        if (!window.alastrix?.setConfig) return;
        await window.alastrix.setConfig({ quickNotes: this.notes });
        this.savedIndicator = 'Saved';
    }

    async _clearNotes() {
        this.notes = '';
        await this._persistNotes();
    }

    _close() {
        this._persistNotes();
        this.dispatchEvent(new CustomEvent('close-notes', { bubbles: true, composed: true }));
    }

    render() {
        return html`
            <div class="notes-header">
                <div>
                    <span>Quick Notes</span>
                    ${this.savedIndicator
                        ? html` <span class="notes-status">· ${this.savedIndicator}</span>`
                        : ''}
                </div>
                <div class="notes-actions">
                    <button @click=${this._clearNotes}>Clear</button>
                    <button title="Close Quick Notes" @click=${this._close}>×</button>
                </div>
            </div>
            <textarea
                placeholder="Jot down talking points, names, numbers, or follow-ups..."
                .value=${this.notes}
                @input=${this._handleInput}
                @blur=${() => this._persistNotes()}
            ></textarea>
        `;
    }
}

customElements.define('quick-notes-overlay', QuickNotesOverlay);
