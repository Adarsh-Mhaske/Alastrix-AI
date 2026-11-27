import { LitElement, html, css } from '../assets/lit-core-2.7.4.min.js';
import './SettingsView.js';
import './ChatView.js';
import './CustomizeView.js';
import './HotkeysView.js';
import './HistoryView.js';
import './QuickNotesOverlay.js';

/**
 * <app-shell>
 * Root overlay shell with a draggable dark glass header bar, a settings toggle
 * rendering <settings-view> or the empty body slot, and edge/corner resize handles.
 */
export class AppShell extends LitElement {
    static properties = {
        activeView: { type: String },
        notesOpen: { type: Boolean },
        clickThrough: { type: Boolean },
        recording: { type: Boolean },
        recordingMode: { type: String },
    };

    static styles = css`
        :host {
            display: block;
            width: 100%;
            height: 100%;
            box-sizing: border-box;
            color: #f3f4f6;
        }

        .glass-shell {
            position: relative;
            display: flex;
            flex-direction: column;
            width: 100%;
            height: 100%;
            box-sizing: border-box;
            border-radius: 14px;
            background: rgba(12, 14, 18, 0.78);
            backdrop-filter: blur(22px) saturate(160%);
            -webkit-backdrop-filter: blur(22px) saturate(160%);
            border: 1px solid rgba(255, 255, 255, 0.14);
            box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
            overflow: hidden;
        }

        /* Draggable top header bar */
        .header-bar {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            padding: 9px 12px;
            background: rgba(255, 255, 255, 0.03);
            border-bottom: 1px solid rgba(255, 255, 255, 0.09);
            -webkit-app-region: drag;
        }

        .brand {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 13px;
            font-weight: 600;
            letter-spacing: 0.2px;
            color: #ffffff;
        }

        .brand-logo {
            width: 20px;
            height: 20px;
            border-radius: 5px;
            object-fit: cover;
            flex-shrink: 0;
        }

        .header-actions {
            display: flex;
            align-items: center;
            gap: 6px;
            -webkit-app-region: no-drag;
        }

        .icon-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 26px;
            height: 26px;
            padding: 0;
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 7px;
            background: rgba(255, 255, 255, 0.05);
            color: #d1d5db;
            font-size: 13px;
            cursor: pointer;
            transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }

        .icon-btn:hover {
            background: rgba(255, 255, 255, 0.12);
            color: #ffffff;
            border-color: rgba(255, 255, 255, 0.22);
        }

        .icon-btn.active {
            background: rgba(168, 85, 247, 0.22);
            border-color: rgba(168, 85, 247, 0.55);
            color: #ffffff;
        }

        .nav-tab {
            height: 26px;
            padding: 0 8px;
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 7px;
            background: rgba(255, 255, 255, 0.05);
            color: #d1d5db;
            font-size: 11px;
            font-weight: 500;
            cursor: pointer;
            transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        }

        .nav-tab:hover {
            background: rgba(255, 255, 255, 0.12);
            color: #ffffff;
        }

        .nav-tab.active {
            background: rgba(168, 85, 247, 0.24);
            border-color: rgba(168, 85, 247, 0.6);
            color: #ffffff;
        }

        .clickthrough-pill {
            padding: 2px 7px;
            border-radius: 999px;
            background: rgba(245, 158, 11, 0.18);
            border: 1px solid rgba(245, 158, 11, 0.45);
            color: #fde68a;
            font-size: 10.5px;
            font-weight: 600;
        }

        .recording-pill {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 2px 8px;
            border-radius: 999px;
            background: rgba(239, 68, 68, 0.22);
            border: 1px solid rgba(239, 68, 68, 0.65);
            color: #fecaca;
            font-size: 10.5px;
            font-weight: 700;
            letter-spacing: 0.2px;
        }

        .recording-pill-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #ef4444;
            animation: rec-blink 1s infinite ease-in-out;
        }

        @keyframes rec-blink {
            0%, 100% { opacity: 0.35; }
            50% { opacity: 1; }
        }

        .icon-btn.close:hover {
            background: rgba(239, 68, 68, 0.28);
            border-color: rgba(239, 68, 68, 0.55);
            color: #fecaca;
        }

        /* Body area: hosts SettingsView or ChatView cleanly */
        .body-area {
            flex: 1;
            min-height: 0;
            display: flex;
            flex-direction: column;
            padding: 14px;
            overflow: auto;
        }

        .body-area > chat-view {
            flex: 1;
            min-height: 0;
        }

        /* Frameless transparent window resize handles */
        .resize-edge {
            position: absolute;
            z-index: 20;
            -webkit-app-region: no-drag;
        }

        .resize-right {
            top: 40px;
            right: 0;
            bottom: 14px;
            width: 6px;
            cursor: ew-resize;
        }

        .resize-bottom {
            left: 14px;
            right: 14px;
            bottom: 0;
            height: 6px;
            cursor: ns-resize;
        }

        .resize-corner {
            right: 0;
            bottom: 0;
            width: 14px;
            height: 14px;
            cursor: nwse-resize;
        }
    `;

    constructor() {
        super();
        this.activeView = 'chat';
        this.notesOpen = false;
        this.clickThrough = false;
        this.recording = false;
        this.recordingMode = 'both';
        this._resizeState = null;
        this._unsubscribeClickThrough = null;
        this._onRecordingChanged = (e) => {
            this.recording = Boolean(e?.detail?.recording);
            this.recordingMode = e?.detail?.audioMode || 'both';
        };
        this._onShowChat = () => {
            this.activeView = 'chat';
        };
        this._onOpenSession = () => {
            this.activeView = 'chat';
        };
        this._onPointerMove = this._handleResizeMove.bind(this);
        this._onPointerUp = this._handleResizeEnd.bind(this);
    }

    connectedCallback() {
        super.connectedCallback();
        if (window.alastrix?.getHotkeyState) {
            window.alastrix.getHotkeyState().then((state) => {
                this.clickThrough = Boolean(state?.clickThrough);
            });
        }
        if (window.alastrix?.onClickThroughChange) {
            this._unsubscribeClickThrough = window.alastrix.onClickThroughChange((ev) => {
                this.clickThrough = Boolean(ev?.enabled);
            });
        }
        window.addEventListener('alastrix-recording-changed', this._onRecordingChanged);
        window.addEventListener('alastrix-show-chat', this._onShowChat);
        window.addEventListener('alastrix-open-session', this._onOpenSession);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._cleanupResizeListeners();
        if (this._unsubscribeClickThrough) {
            this._unsubscribeClickThrough();
            this._unsubscribeClickThrough = null;
        }
        window.removeEventListener('alastrix-recording-changed', this._onRecordingChanged);
        window.removeEventListener('alastrix-show-chat', this._onShowChat);
        window.removeEventListener('alastrix-open-session', this._onOpenSession);
    }

    _toggleNotes() {
        this.notesOpen = !this.notesOpen;
    }

    _setView(view) {
        this.activeView = view;
    }

    async _startResize(direction, event) {
        if (event.button !== 0 || !window.alastrix?.getBounds) return;
        event.preventDefault();
        const bounds = await window.alastrix.getBounds();
        if (!bounds) return;

        this._resizeState = {
            direction,
            startX: event.screenX,
            startY: event.screenY,
            startWidth: bounds.width,
            startHeight: bounds.height,
            x: bounds.x,
            y: bounds.y,
        };

        window.addEventListener('pointermove', this._onPointerMove);
        window.addEventListener('pointerup', this._onPointerUp);
    }

    _handleResizeMove(event) {
        if (!this._resizeState || !window.alastrix?.setBounds) return;
        const { direction, startX, startY, startWidth, startHeight, x, y } = this._resizeState;
        const dx = event.screenX - startX;
        const dy = event.screenY - startY;

        const nextWidth = direction.includes('e') ? startWidth + dx : startWidth;
        const nextHeight = direction.includes('s') ? startHeight + dy : startHeight;

        window.alastrix.setBounds({
            x,
            y,
            width: nextWidth,
            height: nextHeight,
        });
    }

    _handleResizeEnd() {
        this._resizeState = null;
        this._cleanupResizeListeners();
    }

    _cleanupResizeListeners() {
        window.removeEventListener('pointermove', this._onPointerMove);
        window.removeEventListener('pointerup', this._onPointerUp);
    }

    render() {
        return html`
            <div class="glass-shell">
                <header class="header-bar">
                    <div class="brand">
                        <img class="brand-logo" src="./assets/alastrix-icon.png" alt="Alastrix" />
                        <span>Alastrix</span>
                        ${this.recording
                            ? html`
                                  <span class="recording-pill" title="Audio capture active (${this.recordingMode})">
                                      <span class="recording-pill-dot"></span>
                                      Recording
                                  </span>
                              `
                            : ''}
                        ${this.clickThrough ? html`<span class="clickthrough-pill">Click-Through</span>` : ''}
                    </div>
                    <div class="header-actions">
                        <button
                            class="nav-tab ${this.activeView === 'chat' ? 'active' : ''}"
                            @click=${() => this._setView('chat')}
                        >
                            Chat
                        </button>
                        <button
                            class="nav-tab ${this.activeView === 'customize' ? 'active' : ''}"
                            @click=${() => this._setView('customize')}
                        >
                            Customize
                        </button>
                        <button
                            class="nav-tab ${this.activeView === 'history' ? 'active' : ''}"
                            @click=${() => this._setView('history')}
                        >
                            History
                        </button>
                        <button
                            class="nav-tab ${this.activeView === 'hotkeys' ? 'active' : ''}"
                            @click=${() => this._setView('hotkeys')}
                        >
                            Hotkeys
                        </button>
                        <button
                            class="nav-tab ${this.notesOpen ? 'active' : ''}"
                            title="Toggle Quick Notes overlay"
                            @click=${this._toggleNotes}
                        >
                            Notes
                        </button>
                        <button
                            class="icon-btn ${this.activeView === 'settings' ? 'active' : ''}"
                            title="Settings"
                            @click=${() => this._setView(this.activeView === 'settings' ? 'chat' : 'settings')}
                        >
                            ⚙
                        </button>
                        <button
                            class="icon-btn"
                            title="Minimize"
                            @click=${() => window.alastrix?.minimizeWindow()}
                        >
                            −
                        </button>
                        <button
                            class="icon-btn close"
                            title="Close"
                            @click=${() => window.alastrix?.closeWindow()}
                        >
                            ×
                        </button>
                    </div>
                </header>

                <main class="body-area">
                    <chat-view ?hidden=${this.activeView !== 'chat'}></chat-view>
                    ${this.activeView === 'customize' ? html`<customize-view></customize-view>` : ''}
                    ${this.activeView === 'history' ? html`<history-view></history-view>` : ''}
                    ${this.activeView === 'hotkeys' ? html`<hotkeys-view></hotkeys-view>` : ''}
                    ${this.activeView === 'settings' ? html`<settings-view></settings-view>` : ''}
                </main>

                ${this.notesOpen
                    ? html`<quick-notes-overlay @close-notes=${() => {
                          this.notesOpen = false;
                      }}></quick-notes-overlay>`
                    : ''}

                <div
                    class="resize-edge resize-right"
                    @pointerdown=${(e) => this._startResize('e', e)}
                ></div>
                <div
                    class="resize-edge resize-bottom"
                    @pointerdown=${(e) => this._startResize('s', e)}
                ></div>
                <div
                    class="resize-edge resize-corner"
                    @pointerdown=${(e) => this._startResize('se', e)}
                ></div>
            </div>
        `;
    }
}

customElements.define('app-shell', AppShell);
