import { LitElement, html, css } from '../assets/lit-core-2.7.4.min.js';

/**
 * <history-view>
 * Step 7 Session History UI:
 * - Lists saved chat sessions (title, timestamp, profile, model, message count)
 * - Lets user reopen a previous session in <chat-view> or delete it
 */
export class HistoryView extends LitElement {
    static properties = {
        sessions: { type: Array },
        loading: { type: Boolean },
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
            gap: 10px;
        }

        .header-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        .title {
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.7px;
            text-transform: uppercase;
            color: #9ca3af;
        }

        .empty {
            padding: 24px 12px;
            text-align: center;
            color: #9ca3af;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(255, 255, 255, 0.07);
        }

        .card {
            display: flex;
            flex-direction: column;
            gap: 7px;
            padding: 11px 12px;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.035);
            border: 1px solid rgba(255, 255, 255, 0.08);
        }

        .card-title {
            font-size: 12.5px;
            font-weight: 600;
            color: #f3f4f6;
            word-break: break-word;
        }

        .card-meta {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            font-size: 11px;
            color: #9ca3af;
        }

        .card-actions {
            display: flex;
            justify-content: flex-end;
            gap: 6px;
        }

        button {
            padding: 5px 10px;
            border-radius: 7px;
            border: 1px solid rgba(255, 255, 255, 0.14);
            background: rgba(255, 255, 255, 0.07);
            color: #f3f4f6;
            font-size: 11.5px;
            font-weight: 500;
            cursor: pointer;
        }

        button:hover {
            background: rgba(255, 255, 255, 0.14);
        }

        button.primary {
            background: rgba(168, 85, 247, 0.28);
            border-color: rgba(168, 85, 247, 0.6);
        }

        button.danger {
            background: rgba(239, 68, 68, 0.16);
            border-color: rgba(239, 68, 68, 0.4);
            color: #fecaca;
        }
    `;

    constructor() {
        super();
        this.sessions = [];
        this.loading = false;
        this._onHistoryUpdated = () => this.refresh();
    }

    connectedCallback() {
        super.connectedCallback();
        this.refresh();
        window.addEventListener('alastrix-history-updated', this._onHistoryUpdated);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        window.removeEventListener('alastrix-history-updated', this._onHistoryUpdated);
    }

    async refresh() {
        if (!window.alastrix?.listSessions) return;
        this.loading = true;
        try {
            const list = await window.alastrix.listSessions();
            this.sessions = Array.isArray(list) ? list : [];
        } finally {
            this.loading = false;
        }
    }

    async _reopen(sessionId) {
        if (!window.alastrix?.getSession) return;
        const full = await window.alastrix.getSession(sessionId);
        if (!full) return;
        window.dispatchEvent(new CustomEvent('alastrix-open-session', { detail: full }));
    }

    async _delete(sessionId) {
        if (!window.alastrix?.deleteSession) return;
        const res = await window.alastrix.deleteSession(sessionId);
        if (Array.isArray(res?.sessions)) {
            this.sessions = res.sessions;
        }
    }

    _formatDate(iso) {
        if (!iso) return '';
        try {
            return new Date(iso).toLocaleString();
        } catch {
            return iso;
        }
    }

    render() {
        return html`
            <div class="panel">
                <div class="header-row">
                    <span class="title">Saved Sessions (${this.sessions.length})</span>
                    <button @click=${() => this.refresh()}>Refresh</button>
                </div>

                ${this.sessions.length === 0
                    ? html`<div class="empty">No saved sessions yet. Ask a question in Chat to create one.</div>`
                    : this.sessions.map(
                          (sess) => html`
                              <div class="card" data-session-id=${sess.id}>
                                  <div class="card-title">${sess.title || 'Untitled session'}</div>
                                  <div class="card-meta">
                                      <span>${sess.messages?.length || 0} messages</span>
                                      <span>${sess.profile || 'interview-practice'}</span>
                                      <span>${this._formatDate(sess.updatedAt)}</span>
                                  </div>
                                  <div class="card-actions">
                                      <button class="primary" @click=${() => this._reopen(sess.id)}>
                                          Reopen
                                      </button>
                                      <button class="danger" @click=${() => this._delete(sess.id)}>
                                          Delete
                                      </button>
                                  </div>
                              </div>
                          `,
                      )}
            </div>
        `;
    }
}

customElements.define('history-view', HistoryView);
