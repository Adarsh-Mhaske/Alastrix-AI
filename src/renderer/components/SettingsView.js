import { LitElement, html, css } from '../assets/lit-core-2.7.4.min.js';

/**
 * <settings-view>
 * Step 2 Settings UI:
 * - Gemini & Groq API key inputs (encrypted via safeStorage in main process)
 * - Window opacity slider (persisted in config.json)
 * - Response language selector (English / Hindi / Hinglish)
 * - "Delete all data" button
 */
export class SettingsView extends LitElement {
    static properties = {
        config: { type: Object },
        geminiInput: { type: String },
        groqInput: { type: String },
        proxyTokenInput: { type: String },
        proxyUrlInput: { type: String },
        statusMessage: { type: String },
        errorMessage: { type: String },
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
            gap: 14px;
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

        .field {
            display: flex;
            flex-direction: column;
            gap: 5px;
        }

        .field-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        label {
            font-size: 12px;
            font-weight: 500;
            color: #d1d5db;
        }

        .badge {
            font-size: 11px;
            padding: 2px 7px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.06);
            color: #9ca3af;
            border: 1px solid rgba(255, 255, 255, 0.08);
        }

        .badge.saved {
            background: rgba(16, 185, 129, 0.14);
            color: #6ee7b7;
            border-color: rgba(16, 185, 129, 0.35);
        }

        .input-row {
            display: flex;
            gap: 6px;
        }

        input[type='password'],
        input[type='url'],
        select {
            flex: 1;
            min-width: 0;
            padding: 7px 10px;
            border-radius: 8px;
            border: 1px solid rgba(255, 255, 255, 0.12);
            background: rgba(0, 0, 0, 0.35);
            color: #ffffff;
            font-size: 12px;
            outline: none;
        }

        input[type='password']:focus,
        input[type='url']:focus,
        select:focus {
            border-color: rgba(168, 85, 247, 0.7);
        }

        select option {
            background: #111318;
            color: #ffffff;
        }

        .slider-row {
            display: flex;
            align-items: center;
            gap: 10px;
        }

        input[type='range'] {
            flex: 1;
            accent-color: #a855f7;
            cursor: pointer;
        }

        .opacity-value {
            min-width: 38px;
            text-align: right;
            font-variant-numeric: tabular-nums;
            font-weight: 600;
        }

        button {
            padding: 7px 11px;
            border-radius: 8px;
            border: 1px solid rgba(255, 255, 255, 0.14);
            background: rgba(255, 255, 255, 0.07);
            color: #f9fafb;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
            transition: background 0.15s ease, border-color 0.15s ease;
        }

        button:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.14);
        }

        button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }

        button.primary {
            background: rgba(168, 85, 247, 0.25);
            border-color: rgba(168, 85, 247, 0.55);
        }

        button.primary:hover:not(:disabled) {
            background: rgba(168, 85, 247, 0.38);
        }

        button.danger {
            width: 100%;
            background: rgba(239, 68, 68, 0.16);
            border-color: rgba(239, 68, 68, 0.4);
            color: #fecaca;
        }

        button.danger:hover:not(:disabled) {
            background: rgba(239, 68, 68, 0.28);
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
        this.config = null;
        this.geminiInput = '';
        this.groqInput = '';
        this.proxyTokenInput = '';
        this.proxyUrlInput = 'http://127.0.0.1:3001';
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
        this.proxyUrlInput = cfg.proxyUrl || 'http://127.0.0.1:3001';
        if (cfg.encryptionError) {
            this.errorMessage = cfg.encryptionError;
        } else if (!cfg.encryptionAvailable) {
            this.errorMessage = 'OS encryption (safeStorage) is unavailable. API keys cannot be saved.';
        }
        this._notifyOpacity(cfg.opacity);
    }

    _notifyOpacity(opacity) {
        this.dispatchEvent(
            new CustomEvent('opacity-changed', {
                detail: { opacity },
                bubbles: true,
                composed: true,
            }),
        );
    }

    async _saveApiKey(provider) {
        const value = provider === 'gemini'
            ? this.geminiInput
            : provider === 'groq'
              ? this.groqInput
              : this.proxyTokenInput;
        this.busy = true;
        this.statusMessage = '';
        this.errorMessage = '';

        try {
            const res = await window.alastrix.setApiKey(provider, value);
            if (!res?.ok) {
                this.errorMessage = res?.error || `Failed to save ${provider} credential.`;
                return;
            }
            this.config = res.config;
            if (provider === 'gemini') this.geminiInput = '';
            if (provider === 'groq') this.groqInput = '';
            if (provider === 'proxy') this.proxyTokenInput = '';
            const label = { gemini: 'Gemini API key', groq: 'Groq API key', proxy: 'Proxy auth token' }[provider] || provider;
            this.statusMessage = value.trim()
                ? `${label} encrypted and saved.`
                : `${label} removed.`;
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: res.config }));
            window.dispatchEvent(new CustomEvent('alastrix-keys-updated'));
        } catch (err) {
            this.errorMessage = err?.message || 'Unexpected error saving credential.';
        } finally {
            this.busy = false;
        }
    }

    async _clearApiKey(provider) {
        if (provider === 'gemini') this.geminiInput = '';
        if (provider === 'groq') this.groqInput = '';
        if (provider === 'proxy') this.proxyTokenInput = '';
        await this._saveApiKey(provider);
    }

    async _handleProxyToggle(event) {
        const useProxy = Boolean(event.target.checked);
        const updated = await window.alastrix?.setConfig({ useProxy });
        if (updated) {
            this.config = updated;
            this.statusMessage = `Backend proxy ${updated.useProxy ? 'enabled' : 'disabled'}.`;
        }
    }

    async _saveProxyUrl() {
        const url = this.proxyUrlInput.trim();
        if (!/^https?:\/\//i.test(url)) {
            this.errorMessage = 'Proxy URL must start with http:// or https://';
            return;
        }
        this.errorMessage = '';
        const updated = await window.alastrix?.setConfig({ proxyUrl: url });
        if (updated) {
            this.config = updated;
            this.proxyUrlInput = updated.proxyUrl;
            this.statusMessage = `Proxy URL saved (${updated.proxyUrl}).`;
        }
    }

    async _handleLanguageChange(event) {
        const language = event.target.value;
        this.statusMessage = '';
        this.errorMessage = '';
        const updated = await window.alastrix.setConfig({ language });
        this.config = updated;
        this.statusMessage = `Language set to ${updated.language}.`;
        window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
    }

    async _handleAudioModeChange(event) {
        const audioMode = event.target.value;
        this.statusMessage = '';
        this.errorMessage = '';
        const updated = await window.alastrix.setConfig({ audioMode });
        this.config = updated;
        this.statusMessage = `Audio mode set to ${updated.audioMode}.`;
        window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
    }

    _handleSilenceInput(event) {
        const silenceTimeoutMs = parseInt(event.target.value, 10);
        this.config = { ...(this.config || {}), silenceTimeoutMs };
    }

    async _handleSilenceCommit(event) {
        const silenceTimeoutMs = parseInt(event.target.value, 10);
        const updated = await window.alastrix?.setConfig({ silenceTimeoutMs });
        if (updated) {
            this.config = updated;
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
        }
    }

    async _handleScreenIntervalToggle(event) {
        const screenIntervalEnabled = Boolean(event.target.checked);
        const updated = await window.alastrix?.setConfig({ screenIntervalEnabled });
        if (updated) {
            this.config = updated;
            this.statusMessage = `Screen interval mode ${updated.screenIntervalEnabled ? 'enabled' : 'disabled'}.`;
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
        }
    }

    _handleScreenIntervalInput(event) {
        const screenIntervalSec = parseInt(event.target.value, 10);
        this.config = { ...(this.config || {}), screenIntervalSec };
    }

    async _handleScreenIntervalCommit(event) {
        const screenIntervalSec = parseInt(event.target.value, 10);
        const updated = await window.alastrix?.setConfig({ screenIntervalSec });
        if (updated) {
            this.config = updated;
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: updated }));
        }
    }

    async _handleOpacityInput(event) {
        const opacity = parseFloat(event.target.value);
        this.config = { ...(this.config || {}), opacity };
        this._notifyOpacity(opacity);
        await window.alastrix?.setOpacity(opacity);
    }

    async _handleOpacityCommit(event) {
        const opacity = parseFloat(event.target.value);
        const updated = await window.alastrix?.setConfig({ opacity });
        if (updated) {
            this.config = updated;
        }
    }

    async _handleContentProtectionToggle(event) {
        const contentProtection = Boolean(event.target.checked);
        const updated = await window.alastrix?.setConfig({ contentProtection });
        if (updated) {
            this.config = updated;
            this.statusMessage = updated.contentProtection
                ? 'Overlay hidden from screenshots & screen sharing.'
                : 'Overlay visible in screenshots & screen sharing.';
        }
    }

    async _handleDeleteAll() {
        this.busy = true;
        this.statusMessage = '';
        this.errorMessage = '';
        try {
            const res = await window.alastrix.deleteAllData();
            this.config = res.config;
            this.geminiInput = '';
            this.groqInput = '';
            this._notifyOpacity(res.config.opacity);
            window.dispatchEvent(new CustomEvent('alastrix-config-updated', { detail: res.config }));
            this.statusMessage = 'All stored configuration and encrypted API keys deleted.';
        } catch (err) {
            this.errorMessage = err?.message || 'Failed to delete stored data.';
        } finally {
            this.busy = false;
        }
    }

    renderKeyField(provider, label, placeholder, inputValue) {
        const info = this.config?.apiKeys?.[provider] || { configured: false, preview: '' };
        return html`
            <div class="field">
                <div class="field-header">
                    <label for="${provider}-key">${label}</label>
                    <span class="badge ${info.configured ? 'saved' : ''}">
                        ${info.configured ? `Encrypted (${info.preview})` : 'Not set'}
                    </span>
                </div>
                <div class="input-row">
                    <input
                        id="${provider}-key"
                        type="password"
                        autocomplete="off"
                        placeholder=${info.configured ? 'Enter new key to replace' : placeholder}
                        .value=${inputValue}
                        @input=${(e) => {
                            if (provider === 'gemini') this.geminiInput = e.target.value;
                            else if (provider === 'groq') this.groqInput = e.target.value;
                            else this.proxyTokenInput = e.target.value;
                        }}
                    />
                    <button
                        class="primary"
                        ?disabled=${this.busy || !inputValue.trim()}
                        @click=${() => this._saveApiKey(provider)}
                    >
                        Save
                    </button>
                    ${info.configured
                        ? html`
                              <button
                                  ?disabled=${this.busy}
                                  @click=${() => this._clearApiKey(provider)}
                              >
                                  Clear
                              </button>
                          `
                        : ''}
                </div>
            </div>
        `;
    }

    render() {
        const opacity = this.config?.opacity ?? 0.92;
        const language = this.config?.language ?? 'English';
        const audioMode = this.config?.audioMode ?? 'both';
        const silenceTimeoutMs = this.config?.silenceTimeoutMs ?? 1500;
        const screenIntervalEnabled = Boolean(this.config?.screenIntervalEnabled);
        const screenIntervalSec = this.config?.screenIntervalSec ?? 10;
        const pct = Math.round(opacity * 100);
        const silenceSec = (silenceTimeoutMs / 1000).toFixed(2);

        return html`
            <div class="panel">
                ${this.errorMessage
                    ? html`<div class="notice error">${this.errorMessage}</div>`
                    : ''}
                ${this.statusMessage
                    ? html`<div class="notice status">${this.statusMessage}</div>`
                    : ''}

                <section class="section">
                    <div class="section-title">API Keys (safeStorage)</div>
                    ${this.renderKeyField('gemini', 'Gemini API Key', 'AIza...', this.geminiInput)}
                    ${this.renderKeyField('groq', 'Groq API Key', 'gsk_...', this.groqInput)}
                </section>

                <section class="section">
                    <div class="section-title">Backend Proxy</div>
                    <div class="field">
                        <div class="field-header">
                            <label for="use-proxy-toggle">Route Chat via Express Proxy</label>
                            <input
                                id="use-proxy-toggle"
                                type="checkbox"
                                .checked=${Boolean(this.config?.useProxy)}
                                @change=${this._handleProxyToggle}
                            />
                        </div>
                    </div>
                    <div class="field">
                        <label for="proxy-url-input">Proxy Server URL</label>
                        <div class="input-row">
                            <input
                                id="proxy-url-input"
                                type="url"
                                placeholder="http://127.0.0.1:3001"
                                .value=${this.proxyUrlInput}
                                @input=${(e) => {
                                    this.proxyUrlInput = e.target.value;
                                }}
                            />
                            <button class="primary" @click=${this._saveProxyUrl}>Save</button>
                        </div>
                    </div>
                    ${this.renderKeyField('proxy', 'Proxy Auth Token', 'Bearer token...', this.proxyTokenInput)}
                </section>

                <section class="section">
                    <div class="section-title">Preferences</div>
                    <div class="field">
                        <label for="language-select">Language</label>
                        <select
                            id="language-select"
                            .value=${language}
                            @change=${this._handleLanguageChange}
                        >
                            <option value="English">English</option>
                            <option value="Hindi">Hindi</option>
                            <option value="Hinglish">Hinglish</option>
                        </select>
                    </div>

                    <div class="field">
                        <div class="field-header">
                            <label for="content-protection-toggle">Hide from Screenshots &amp; Screen Share</label>
                            <input
                                id="content-protection-toggle"
                                type="checkbox"
                                .checked=${this.config?.contentProtection ?? true}
                                @change=${this._handleContentProtectionToggle}
                            />
                        </div>
                    </div>

                    <div class="field">
                        <label for="opacity-slider">Window Opacity</label>
                        <div class="slider-row">
                            <input
                                id="opacity-slider"
                                type="range"
                                min="0.25"
                                max="1"
                                step="0.01"
                                .value=${String(opacity)}
                                @input=${this._handleOpacityInput}
                                @change=${this._handleOpacityCommit}
                            />
                            <span class="opacity-value">${pct}%</span>
                        </div>
                    </div>

                    <div class="field">
                        <label for="audio-mode-select">Audio Mode</label>
                        <div class="input-row">
                            <select
                                id="audio-mode-select"
                                .value=${audioMode}
                                @change=${this._handleAudioModeChange}
                            >
                                <option value="both">Mic + System Audio (both)</option>
                                <option value="speaker-only">System Audio Only (speaker-only)</option>
                            </select>
                            <button
                                title="Open OS Microphone Privacy Settings"
                                @click=${() => window.alastrix?.openMicSettings()}
                            >
                                Mic Permissions
                            </button>
                        </div>
                    </div>

                    <div class="field">
                        <label for="silence-slider">Silence Timeout</label>
                        <div class="slider-row">
                            <input
                                id="silence-slider"
                                type="range"
                                min="500"
                                max="5000"
                                step="250"
                                .value=${String(silenceTimeoutMs)}
                                @input=${this._handleSilenceInput}
                                @change=${this._handleSilenceCommit}
                            />
                            <span class="opacity-value">${silenceSec}s</span>
                        </div>
                    </div>

                    <div class="field">
                        <div class="field-header">
                            <label for="screen-interval-toggle">Screen Interval Mode (Optional)</label>
                            <input
                                id="screen-interval-toggle"
                                type="checkbox"
                                .checked=${screenIntervalEnabled}
                                @change=${this._handleScreenIntervalToggle}
                            />
                        </div>
                        <div class="slider-row">
                            <input
                                id="screen-interval-slider"
                                type="range"
                                min="3"
                                max="60"
                                step="1"
                                ?disabled=${!screenIntervalEnabled}
                                .value=${String(screenIntervalSec)}
                                @input=${this._handleScreenIntervalInput}
                                @change=${this._handleScreenIntervalCommit}
                            />
                            <span class="opacity-value">${screenIntervalSec}s</span>
                        </div>
                    </div>
                </section>

                <section class="section">
                    <div class="section-title">Data Management</div>
                    <button
                        class="danger"
                        ?disabled=${this.busy}
                        @click=${this._handleDeleteAll}
                    >
                        Delete all data
                    </button>
                </section>
            </div>
        `;
    }
}

customElements.define('settings-view', SettingsView);
