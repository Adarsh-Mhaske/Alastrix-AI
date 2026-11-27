/**
 * Escape raw HTML entities so untrusted markdown text cannot inject DOM elements.
 */
export function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function createSafeRenderer() {
    const markedGlobal = window.marked;
    const hljsGlobal = window.hljs;
    if (!markedGlobal) return null;

    const renderer = new markedGlobal.Renderer();

    // Prevent raw HTML pass-through inside model output.
    renderer.html = (rawHtml) => escapeHtml(rawHtml);

    // Block javascript:/data: links.
    renderer.link = (href, title, text) => {
        const rawHref = typeof href === 'string' ? href.trim() : '';
        const safeHref = /^https?:\/\//i.test(rawHref) ? escapeHtml(rawHref) : '#';
        const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
        return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer"${titleAttr}>${text}</a>`;
    };

    // Highlight code blocks with Highlight.js (v11.9.0).
    renderer.code = (code, infostring) => {
        const lang = (infostring || '').trim().split(/\s+/)[0];
        let highlighted = '';
        let resolvedLang = lang || 'plaintext';

        if (hljsGlobal) {
            if (lang && hljsGlobal.getLanguage(lang)) {
                highlighted = hljsGlobal.highlight(code, { language: lang, ignoreIllegals: true }).value;
            } else {
                const auto = hljsGlobal.highlightAuto(code);
                highlighted = auto.value;
                if (auto.language) resolvedLang = auto.language;
            }
        } else {
            highlighted = escapeHtml(code);
        }

        const safeLangClass = escapeHtml(resolvedLang);
        return `<pre><code class="hljs language-${safeLangClass}">${highlighted}</code></pre>`;
    };

    return renderer;
}

let cachedRenderer = null;

/**
 * Render markdown text into sanitized HTML with Highlight.js code blocks.
 */
export function renderMarkdown(markdownText) {
    const text = typeof markdownText === 'string' ? markdownText : '';
    if (!text) return '';

    const markedGlobal = window.marked;
    if (!markedGlobal) {
        return `<pre>${escapeHtml(text)}</pre>`;
    }

    if (!cachedRenderer) {
        cachedRenderer = createSafeRenderer();
    }

    return markedGlobal.parse(text, {
        renderer: cachedRenderer,
        gfm: true,
        breaks: true,
        mangle: false,
        headerIds: false,
    });
}
