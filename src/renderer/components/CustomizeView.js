import { LitElement, html, css } from '../assets/lit-core-2.7.4.min.js';

const PROFILE_IDS = [
    'interview-practice',
    'sales',
    'meeting',
    'presentation',
    'negotiation',
];

/**
 * <customize-view>
 * Step 4 Customize UI:
 * - Select and edit profiles (interview-practice, sales, meeting, presentation, negotiation)
 * - Edit systemPrompt and customInstructions per profile, persisted in config.json
 */
export class CustomizeView extends LitElement {
    static properties = {
        config: { type: Object },
        editingProfileId: { type: String },
        systemPrompt: { type: String },
        customInstructions: { type: String },
        statusMessage: { type: String },
        busy: { type: Boolean },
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

        .section-title {
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.7px;
            text-transform: uppercase;
            color: #9ca3af;
        }

        .profile-grid {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
        }

        .profile-pill {
            padding: 6px 10px;
            border-radius: 8px;
            border: 1px solid rgba(255, 255, 255, 0.12);
            background: rgba(255, 255, 255, 0.05);
            color: #d1d5db;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
            transition: background 0.15s ease, border-color 0.15s ease;
        }

        .profile-pill:hover {
            background: rgba(255, 255, 255, 0.12);
            color: #ffffff;
        }

        .profile-pill.active {
            background: rgba(168, 85, 247, 0.28);
            border-color: rgba(168, 85, 247, 0.65);
            color: #ffffff;
        }

        .field {
            display: flex;
            flex-direction: column;
            gap: 5px;
        }

        label {
            font-size: 12px;
            font-weight: 500;
            color: #d1d5db;
        }

        textarea {
            width: 100%;
            box-sizing: border-box;
            padding: 8px 10px;
            border-radius: 8px;
            border: 1px solid rgba(255, 255, 255, 0.12);
            background: rgba(0, 0, 0, 0.35);
            color: #ffffff;
            font-family: inherit;
            font-size: 12px;
            line-height: 1.45;
            resize: vertical;
            outline: none;
        }

        textarea:focus {
            border-color: rgba(168, 85, 247, 0.7);
        }

        .actions {
            display: flex;
            justify-content: flex-end;
            gap: 8px;
        }

        button.btn {
            padding: 7px 12px;
            border-radius: 8px;
            border: 1px solid rgba(255, 255, 255, 0.14);
            background: rgba(255, 255, 255, 0.07);
            color: #f9fafb;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
        }

        button.btn:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.14);
        }

        button.btn.primary {
            background: rgba(168, 85, 247, 0.28);
            border-color: rgba(168, 85, 247, 0.6);
        }

        button.btn.primary:hover:not(:disabled) {
            background: rgba(168, 85, 247, 0.42);
        }

        button.btn:disabled {
            opacity: 0.45;
            cursor: not-allowed;
        }

        .notice {
            padding: 8px 10px;
            border-radius: 8px;
            font-size: 12px;
            background: rgba(16, 185, 129, 0.14);
            border: 1px solid rgba(16, 185, 129, 0.35);
            color: #a7f3d0;
        }

        .notice.error {
            background: rgba(239, 68, 68, 0.15);
            border-color: rgba(239, 68, 68, 0.45);
            color: #fecaca;
        }

        .resume-meta {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            font-size: 11.5px;
            color: #9ca3af;
        }

        .resume-preview {
            max-height: 95px;
            overflow: auto;
            padding: 8px 10px;
            border-radius: 8px;
            background: rgba(0, 0, 0, 0.3);
            border: 1px solid rgba(255, 255, 255, 0.08);
            font-size: 11.5px;
            line-height: 1.4;
            color: #d1d5db;
            white-space: pre-wrap;
            word-break: break-word;
            user-select: text;
        }
    `;

    constructor() {
        super();
        this.config = null;
        this.editingProfileId = 'interview-practice';
        this.systemPrompt = '';
        this.customInstructions = '';
        this.statusMessage = '';
        this.errorMessage = '';
        this.busy = false;
    }

    connectedCallback() {
        super.connectedCallback();
        this._loadConfig();
    }

    async _loadConfig() {
        if (!window.alastrix?.getConfig) return;
        const cfg = await window.alastrix.getConfig();
        this.config = cfg;
        this._syncDraftFromConfig(cfg.selectedProfile || 'interview-practice', cfg);
    }

    _syncDraftFromConfig(profileId, cfg = this.config) {
        const entry = cfg?.profiles?.[profileId];
        this.editingProfileId = profileId;
        this.systemPrompt = entry?.systemPrompt || '';
        this.customInstructions = entry?.customInstructions || '';
    }

    async _selectProfile(profileId) {
        if (!window.alastrix?.setConfig) return;
        this.statusMessage = '';
        const updated = await window.alastrix.setConfig({ selectedProfile: profileId });
        this.config = updated;
        this._syncDraftFromConfig(profileId, updated);
        this.statusMessage = `Active profile switched to "${profileId}".`;
        window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
    }

    async _saveProfile() {
        if (!window.alastrix?.setConfig) return;
        this.busy = true;
        this.statusMessage = '';
        try {
            const updated = await window.alastrix.setConfig({
                selectedProfile: this.editingProfileId,
                profiles: {
                    [this.editingProfileId]: {
                        systemPrompt: this.systemPrompt,
                        customInstructions: this.customInstructions,
                    },
                },
            });
            this.config = updated;
            this._syncDraftFromConfig(this.editingProfileId, updated);
            this.statusMessage = `Saved "${this.editingProfileId}" prompt and custom instructions.`;
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
        } finally {
            this.busy = false;
        }
    }

    async _resetProfile() {
        if (!window.alastrix?.resetProfile) return;
        this.busy = true;
        this.statusMessage = '';
        this.errorMessage = '';
        try {
            const updated = await window.alastrix.resetProfile(this.editingProfileId);
            this.config = updated;
            this._syncDraftFromConfig(this.editingProfileId, updated);
            this.statusMessage = `Reset "${this.editingProfileId}" to default prompt.`;
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
        } finally {
            this.busy = false;
        }
    }

    async _uploadResume() {
        if (!window.alastrix?.uploadResume) return;
        this.busy = true;
        this.statusMessage = '';
        this.errorMessage = '';
        try {
            const res = await window.alastrix.uploadResume();
            if (!res?.ok) {
                this.errorMessage = res?.error || 'Failed to upload resume.';
                return;
            }
            if (res.canceled) return;
            this.config = res.config;
            const fileName = res.config?.resume?.fileName || 'resume';
            this.statusMessage = `Uploaded "${fileName}" and injected into system prompt context.`;
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: res.config }));
        } finally {
            this.busy = false;
        }
    }

    async _clearResume() {
        if (!window.alastrix?.clearResume) return;
        this.busy = true;
        this.statusMessage = '';
        this.errorMessage = '';
        try {
            const res = await window.alastrix.clearResume();
            if (res?.config) {
                this.config = res.config;
                this.statusMessage = 'Cleared stored resume context.';
                window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: res.config }));
            }
        } finally {
            this.busy = false;
        }
    }

    render() {
        const resume = this.config?.resume || { fileName: '', text: '' };
        const hasResume = Boolean(resume.text && resume.text.trim());

        return html`
            <div class="panel">
                ${this.errorMessage ? html`<div class="notice error">${this.errorMessage}</div>` : ''}
                ${this.statusMessage ? html`<div class="notice">${this.statusMessage}</div>` : ''}

                <section class="section">
                    <div class="section-title">Resume Context (PDF / TXT / DOCX)</div>
                    <div class="resume-meta">
                        <span>
                            ${hasResume
                                ? `${resume.fileName || 'Resume'} (${resume.text.length} chars)`
                                : 'No resume uploaded'}
                        </span>
                        <div class="actions">
                            ${hasResume
                                ? html`
                                      <button class="btn" ?disabled=${this.busy} @click=${this._clearResume}>
                                          Clear
                                      </button>
                                  `
                                : ''}
                            <button class="btn primary" ?disabled=${this.busy} @click=${this._uploadResume}>
                                Upload Resume
                            </button>
                        </div>
                    </div>
                    ${hasResume ? html`<div class="resume-preview">${resume.text}</div>` : ''}
                </section>

                <section class="section">
                    <div class="section-title">Active Profile</div>
                    <div class="profile-grid">
                        ${PROFILE_IDS.map((id) => html`
                            <button
                                class="profile-pill ${this.editingProfileId === id ? 'active' : ''}"
                                @click=${() => this._selectProfile(id)}
                            >
                                ${id}
                            </button>
                        `)}
                    </div>
                </section>

                <section class="section">
                    <div class="section-title">Profile Prompt (${this.editingProfileId})</div>
                    <div class="field">
                        <label for="profile-system-prompt">System Prompt</label>
                        <textarea
                            id="profile-system-prompt"
                            rows="5"
                            .value=${this.systemPrompt}
                            @input=${(e) => {
                                this.systemPrompt = e.target.value;
                            }}
                        ></textarea>
                    </div>

                    <div class="field">
                        <label for="profile-custom-instructions">Custom Instructions</label>
                        <textarea
                            id="profile-custom-instructions"
                            rows="3"
                            placeholder="Optional context, role focus, product notes, or tone rules..."
                            .value=${this.customInstructions}
                            @input=${(e) => {
                                this.customInstructions = e.target.value;
                            }}
                        ></textarea>
                    </div>

                    <div class="actions">
                        <button class="btn" ?disabled=${this.busy} @click=${this._resetProfile}>
                            Reset Default
                        </button>
                        <button class="btn primary" ?disabled=${this.busy} @click=${this._saveProfile}>
                            Save Profile
                        </button>
                    </div>
                </section>
            </div>
        `;
    }
}

customElements.define('customize-view', CustomizeView);
