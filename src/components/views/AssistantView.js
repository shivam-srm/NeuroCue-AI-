import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';

const icons = {
    grip: 'M7 6h.1M7 12h.1M7 18h.1M13 6h.1M13 12h.1M13 18h.1',
    mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1M12 18v4',
    muted: 'M3 3l18 18M9 5a3 3 0 0 1 6 0v5M9 10v1a3 3 0 0 0 4 3M5 10v1a7 7 0 0 0 11 6M19 10v1l-.5 2M12 18v4',
    monitor: 'M4 4h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM12 17v4M8 21h8',
    camera: 'M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 0-8 0a4 4 0 1 0 8 0',
    analyze: 'M10 4l2.3 6.7L19 13l-6.7 2.3L10 22l-2.3-6.7L1 13l6.7-2.3zM19 2v6M16 5h6',
    ask: 'M5 4h14q2 0 2 2v9q0 2-2 2h-9l-6 4V6q0-2 1-2ZM8 9h9M8 13h5',
    reset: 'M4 11a8 8 0 1 1 2 7M4 5v6h6',
    settings: 'M3 7h8m4 0h6M3 17h3m4 0h11M15 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0M10 17a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
    up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6', left: 'M15 6l-6 6 6 6', right: 'M9 6l6 6-6 6',
    stop: 'M6 6h12v12H6z', close: 'M6 6l12 12M18 6L6 18',
    edit: 'M4 20l4-1L20 7l-4-4L4 15zM14 5l4 4',
    copy: 'M8 8h12v13H8zM4 16V4h11',
    send: 'M12 20V4m-7 7l7-7 7 7',
};

function icon(name, size = 16) {
    return html`<svg width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="${name === 'grip' ? 3 : 1.8}"
        fill="${name === 'stop' ? 'currentColor' : 'none'}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d=${icons[name]} />
    </svg>`;
}

function splitResponse(response) {
    if (response?.question) return response;
    const text = response?.answer ?? response ?? '';
    const screen = text.match(/^\s*(?:#+\s*)?(?:\*\*)?Question on screen\s*:?\s*(?:\*\*)?\s*:?\s*([\s\S]*?)(?:\n\s*\n|\n(?=\*\*Interview Answer|#)|$)([\s\S]*)/i);
    return screen ? { question: screen[1].trim(), answer: screen[2].trim() } : { answer: text };
}

export class AssistantView extends LitElement {
    static styles = css`
        :host {
            --ink: #f2f5f9;
            --quiet: #a9b2c5;
            --line: rgba(203, 220, 255, .15);
            --peach: #ffb283;
            --mint: #7de2cb;
            display: block;
            color: var(--ink);
            font: 13px/1.5 var(--font);
            color-scheme: dark;
        }

        * { box-sizing: border-box; }
        .stack { display: grid; gap: 6px; padding: 2px; grid-template-columns: minmax(0, 1fr); }
        .toolbar, .panel {
            border: 1px solid var(--line);
            border-radius: 16px;
            background: rgb(17 22 33 / var(--panel-opacity, .9));
            box-shadow: inset 0 1px rgba(255,255,255,.035);
        }

        .toolbar {
            display: flex;
            align-items: center;
            padding: 8px 10px;
            gap: 5px;
            height: 52px;
            background: linear-gradient(110deg, #1c2332, #111520 75%);
            -webkit-app-region: drag;
            user-select: none;
        }

        button, input, select {
            -webkit-app-region: no-drag;
            font: inherit;
            color: inherit;
            outline-offset: 1px;
            accent-color: var(--peach);
        }
        button {
            display: inline-flex;
            gap: 6px;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            white-space: nowrap;
            background: transparent;
            border: 1px solid transparent;
            border-radius: 9px;
            color: #cbd3e1;
            height: 32px;
            padding: 0 9px;
            transition: background .15s ease, color .15s ease;
        }
        button:hover:enabled, button.active {
            color: white;
            background: #ffffff12;
            border-color: var(--line);
        }
        button:disabled { opacity: .45; cursor: default; }
        button:focus-visible, input:focus-visible { outline: 2px solid var(--mint); }
        svg { flex-shrink: 0; }
        .icon { width: 32px; padding: 0; }
        .light { color: var(--mint); }
        .primary, .primary:hover:enabled {
            color: #30180b;
            background: var(--peach);
            font-weight: 650;
            padding: 0 14px;
        }
        .primary:hover:enabled { background: #ffc39f; }
        .stop { color: #ffaca9; background: #ff857b12; }
        .stop:hover:enabled { background: #8c383d; }
        .divider { height: 18px; width: 1px; background: var(--line); margin: 0 4px; }
        .drag {
            display: flex;
            align-items: center;
            flex: 1;
            gap: 8px;
            min-width: 30px;
            color: var(--quiet);
            font: 12px var(--font-mono);
        }
        .grip { color: #8190a9; }
        .source-button { max-width: 156px; min-width: 64px; }
        .ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .panel { padding: 10px 15px; }
        .status, .actions, .preview, .ask, .settings, .pager {
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .status { min-height: 24px; font-size: 12px; color: var(--quiet); }
        .status .message { flex: 1; overflow-wrap: anywhere; }
        .wave { display: flex; height: 16px; align-items: center; gap: 2px; color: var(--mint); }
        .wave i { width: 2px; height: 5px; border-radius: 4px; background: currentColor; animation: pulse .95s ease-in-out infinite alternate; }
        .wave i:nth-child(2) { animation-delay: -.6s; }
        .wave i:nth-child(3) { animation-delay: -1s; }
        .wave i:nth-child(4) { animation-delay: -.3s; }
        @keyframes pulse { to { height: 15px; } }
        @media (prefers-reduced-motion: reduce) { .wave i { animation: none; } }
        .pager { gap: 3px; font-variant-numeric: tabular-nums; }
        .pager button { height: 24px; width: 26px; }
        .question {
            display: flex;
            align-items: flex-start;
            gap: 10px;
            color: var(--ink);
            font-size: var(--answer-size);
            font-weight: 550;
            line-height: 1.45;
            padding: 10px 1px 12px;
            max-height: 120px;
            overflow: auto;
            overflow-wrap: anywhere;
            user-select: text;
        }
        .question svg { color: var(--mint); margin-top: 3px; }
        .question span { flex: 1; white-space: pre-wrap; }
        .question button { height: 24px; color: var(--quiet); }
        .answer {
            border-radius: 12px;
            border: 1px solid var(--line);
            background: rgba(130,151,194,.075);
            margin: 4px -5px 0;
            overflow: hidden;
        }
        .response-container {
            max-height: var(--answer-height, 340px);
            overflow: auto;
            padding: 13px 16px;
            font-size: var(--answer-size);
            line-height: 1.58;
            color: var(--ink);
            user-select: text;
            overflow-wrap: anywhere;
        }
        .response-container > :first-child { margin-top: 0; }
        .response-container > :last-child { margin-bottom: 0; }
        .response-container p, .response-container ul, .response-container ol { margin: .55em 0; }
        .response-container :is(h1,h2,h3,h4,h5,h6) { margin: .8em 0 .2em; font-size: 1.08em; }
        .response-container strong, .response-container b { color: #ffcca9; font-weight: 650; }
        .response-container :is(ul,ol) { padding-left: 1.5em; }
        .response-container li { margin: .25em 0; }
        .response-container li::marker { color: var(--peach); }
        .response-container blockquote { margin: .5em 0; border-left: 2px solid var(--mint); padding-left: 1em; }
        .response-container code {
            font: .91em/1.55 var(--font-mono);
            color: #a4ecd9;
            background: #101521;
            padding: .15em .32em;
            border-radius: 4px;
        }
        .response-container pre { overflow-x: auto; background: #0b0f19; padding: 13px; border-radius: 8px; margin: .7em 0; }
        .response-container pre code { padding: 0; background: none; color: #e1e6f0; }
        .response-container table { border-collapse: collapse; width: 100%; }
        .response-container th, .response-container td { border: 1px solid var(--line); text-align: left; padding: 6px 10px; }
        .hljs-keyword, .hljs-literal { color: #ffb58a; }
        .hljs-title, .hljs-number { color: #aec6ff; }
        .hljs-string { color: #87ddc4; }
        .hljs-comment { color: var(--quiet); }
        .actions { padding: 4px 8px; border-top: 1px solid var(--line); gap: 1px; }
        .actions button { color: var(--quiet); height: 29px; font-size: 12px; }
        .actions button:first-child { margin-right: auto; color: var(--peach); }
        .preview { margin-top: 8px; padding: 8px; background: #ffffff09; border-radius: 10px; }
        .preview img { max-width: 160px; height: 64px; object-fit: contain; border-radius: 4px; }
        .preview .zoom { height: auto; padding: 0; cursor: zoom-in; }
        .preview.large .zoom { cursor: zoom-out; flex: 1; min-width: 0; }
        .preview.large img { max-width: 100%; height: auto; max-height: 325px; }
        .preview.large span { display: none; }
        .preview span { flex: 1; font-size: 12px; color: var(--quiet); }
        .ask, .settings { margin: 8px 0 2px; }
        .ask input { flex: 1; background: #080c147d; padding: 9px 12px; border: 1px solid var(--line); border-radius: 9px; }
        .settings { justify-content: space-between; }
        .settings label { display: flex; align-items: center; gap: 10px; font-size: 12px; }
        .settings input { width: 95px; }
        .source-list { display: grid; gap: 3px; margin-top: 6px; max-height: 220px; overflow: auto; }
        .source-list button { text-align: left; justify-content: flex-start; min-width: 0; }
        .source-list button.active { color: var(--mint); }
        .notice { color: #ffbcb2; overflow-wrap: anywhere; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-thumb { background: #ffffff35; border-radius: 6px; }
        @media (max-width: 700px) {
            .toolbar { gap: 2px; padding-inline: 7px; }
            .toolbar button { padding-inline: 7px; }
            .source-button { max-width: 145px; }
            .toolbar .optional, .grip { display: none; }
            .actions button { padding: 0 6px; }
        }
    `;

    static properties = {
        responses: { type: Array },
        currentResponseIndex: { type: Number },
        screenOnly: { type: Boolean },
        audioEnabled: { type: Boolean },
        status: { type: String },
        elapsed: { type: String },
        clickThrough: { type: Boolean },
        isAnalyzing: { state: true },
        captureWindow: { state: true },
        captureChoices: { state: true },
        collapsed: { state: true },
        paused: { state: true },
        tool: { state: true },
        snapshot: { state: true },
        zoomed: { state: true },
        notice: { state: true },
        copied: { state: true },
        fontSize: { state: true },
        opacity: { state: true },
    };

    constructor() {
        super();
        this.responses = [];
        this.currentResponseIndex = -1;
        this.status = '';
        this.tool = '';
        this.snapshot = '';
        this.paused = false;
        this.collapsed = false;
        this.isAnalyzing = false;
        this.captureWindow = null;
        this.ipc = window.require?.('electron').ipcRenderer;
        this.shortcuts = {
            'navigate-previous-response': () => this.navigate(-1),
            'navigate-next-response': () => this.navigate(1),
            'scroll-response-up': () => this.scrollAnswer(-1),
            'scroll-response-down': () => this.scrollAnswer(1),
        };
    }

    connectedCallback() {
        super.connectedCallback();
        for (const [channel, handler] of Object.entries(this.shortcuts)) this.ipc?.on(channel, handler);
    }

    disconnectedCallback() {
        this.sizeObserver?.disconnect();
        clearTimeout(this.copyTimer);
        for (const [channel, handler] of Object.entries(this.shortcuts)) this.ipc?.removeListener(channel, handler);
        super.disconnectedCallback();
    }

    firstUpdated() {
        this.fontSize = this.initialFontSize || 15;
        this.opacity = this.initialOpacity ?? 0.8;
        this.sizeObserver = new ResizeObserver(([entry]) => {
            const height = Math.ceil(entry.target.getBoundingClientRect().height);
            if (this.lastHeight === height) return;
            this.lastHeight = height;
            this.ipc?.send('live-panel-height', height);
        });
        this.sizeObserver.observe(this.shadowRoot.querySelector('.stack'));
    }

    willUpdate(changes) {
        if (changes.has('responses') && this.responses.length > (changes.get('responses')?.length || 0)) {
            this.collapsed = false;
            this.notice = '';
        }
        if (changes.has('currentResponseIndex')) this.copied = false;
        if (changes.has('snapshot')) this.zoomed = false;
    }

    updated(changes) {
        const container = this.shadowRoot.querySelector('#responseContainer');
        if (!container) return;
        const { answer } = this.current;
        if (this.renderedText === answer && container === this.lastContainer) return;
        this.lastContainer = container;
        this.renderedText = answer;
        if (changes.has('currentResponseIndex')) container.scrollTop = 0;
        try {
            const renderer = new window.marked.Renderer();
            // A shared screen can contain arbitrary HTML. Render it as text.
            renderer.html = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
            renderer.image = (_url, _title, text) => renderer.html(text);
            renderer.link = (_url, _title, text) => text;
            container.innerHTML = window.marked.parse(answer, { renderer, breaks: true, gfm: true });
            container.querySelectorAll('pre code').forEach(block => window.hljs?.highlightElement(block));
        } catch {
            container.textContent = answer;
        }
    }

    get current() {
        return splitResponse(this.responses[this.currentResponseIndex]);
    }

    navigate(delta) {
        const index = this.currentResponseIndex + delta;
        if (index < 0 || index >= this.responses.length) return;
        this.collapsed = false;
        this.dispatchEvent(new CustomEvent('response-index-changed', { detail: { index } }));
    }

    scrollAnswer(direction) {
        const container = this.shadowRoot.querySelector('#responseContainer');
        if (container) container.scrollBy(0, direction * container.clientHeight * 0.3);
    }

    toggleListening() {
        this.paused = !this.paused;
        this.ipc.send('pause-listening', this.paused);
    }

    async toggleTool(name, initialText = '') {
        this.collapsed = false;
        this.notice = '';
        this.tool = this.tool === name && !initialText ? '' : name;
        if (this.tool === 'windows') {
            this.captureChoices = null;
            try {
                this.captureChoices = await this.ipc.invoke('list-analysis-windows');
            } catch {
                this.captureChoices = [];
            }
        } else if (this.tool === 'ask') {
            await this.updateComplete;
            const input = this.shadowRoot.querySelector('#textInput');
            input.value = initialText;
            input.focus();
        }
    }

    selectWindow(source) {
        this.captureWindow = source;
        this.snapshot = '';
        this.tool = '';
    }

    async handleScreenAnswer(previewOnly = false) {
        if (this.isAnalyzing || this.tool === 'windows') return;
        this.collapsed = false;
        this.isAnalyzing = true;
        this.notice = '';
        this.tool = '';
        try {
            if (previewOnly) {
                this.snapshot = await window.previewScreenFrame(this.captureWindow?.id);
            } else {
                if (this.responses.length) this.navigate(this.responses.length - 1 - this.currentResponseIndex);
                if (await window.captureManualScreenshot(this.captureWindow?.id, this.snapshot)) this.snapshot = '';
            }
        } catch (error) {
            this.notice = error.message;
        } finally {
            this.isAnalyzing = false;
        }
    }

    async copyAnswer() {
        try {
            await navigator.clipboard.writeText(this.shadowRoot.querySelector('#responseContainer').innerText);
            this.copied = true;
            clearTimeout(this.copyTimer);
            this.copyTimer = setTimeout(() => { this.copied = false; }, 1800);
        } catch {
            this.notice = 'Copy failed. Select the answer text and copy it manually.';
        }
    }

    submitQuestion(event) {
        event.preventDefault();
        const value = this.shadowRoot.querySelector('#textInput').value.trim();
        if (value) {
            this.tool = '';
            this.onSendText(value);
        }
    }

    refine(instruction) {
        const { question, answer } = this.current;
        const subject = question || 'Previous answer beginning with “' + answer.slice(0, 100).trim() + '”';
        this.onSendText(instruction + '.\n' + subject);
    }

    clearPanel() {
        this.tool = '';
        this.notice = '';
        this.snapshot = '';
        this.collapsed = false;
        this.onClear();
    }

    get statusMessage() {
        if (this.clickThrough) return 'Click-through enabled';
        if (this.isAnalyzing && this.status.includes('Windows OCR')) return this.status;
        if (this.isAnalyzing) return 'Reading screen…';
        if (this.paused) return 'Listening paused';
        if (this.status && !/^(ready|listening|live|local ai live)[. …]*$/i.test(this.status)) return this.status;
        if (this.audioEnabled) return 'Listening for the next question';
        if (this.screenOnly) return 'Select the meeting window, then snap or analyze the shared screen.';
        return 'Ready for a question or screenshot';
    }

    renderToolbar() {
        const source = this.captureWindow?.name || 'Select window';
        const listening = this.paused ? 'Resume listening' : 'Pause listening';
        return html`
            <header class="toolbar">
                <div class="drag" title="Drag to move">
                    <span class="grip">${icon('grip', 18)}</span>
                    <span>${this.elapsed}</span>
                </div>
                ${this.audioEnabled ? html`
                    <button class="icon ${this.paused ? '' : 'light'}" title=${listening} aria-label=${listening}
                        @click=${this.toggleListening}>${icon(this.paused ? 'muted' : 'mic', 18)}</button>` : ''}
                <button class="source-button ${this.tool === 'windows' ? 'active' : ''}" title=${source}
                    ?disabled=${this.isAnalyzing} @click=${() => this.toggleTool('windows')}>
                    ${icon('monitor')}<span class="ellipsis">${source}</span>${icon('down', 12)}
                </button>
                <button @click=${() => this.handleScreenAnswer(true)} ?disabled=${this.isAnalyzing || this.tool === 'windows'}
                    title="Preview a new screenshot">${icon('camera')} Snap</button>
                <button class="primary" @click=${() => this.handleScreenAnswer()} ?disabled=${this.isAnalyzing || this.tool === 'windows'}
                    title=${this.snapshot ? 'Solve the saved screenshot' : 'Analyze Screen'}>
                    ${icon('analyze')} ${this.isAnalyzing ? 'Reading…' : this.snapshot ? 'Solve' : 'Analyze'}
                </button>
                <span class="divider"></span>
                ${this.screenOnly ? '' : html`
                    <button class="icon ${this.tool === 'ask' ? 'active' : ''}" @click=${() => this.toggleTool('ask')}
                        aria-label="Type a question" title="Type a question">${icon('ask')}</button>`}
                <button class="icon" title="Clear the panel" aria-label="Clear the panel" @click=${this.clearPanel}
                    ?disabled=${this.isAnalyzing || !(this.responses.length || this.snapshot || this.tool)}>${icon('reset')}</button>
                <button class="icon ${this.tool === 'settings' ? 'active' : ''}" title="Display settings" aria-label="Display settings"
                    @click=${() => this.toggleTool('settings')}>${icon('settings')}</button>
                <button class="icon" title=${this.collapsed ? 'Expand' : 'Collapse'} aria-label=${this.collapsed ? 'Expand' : 'Collapse'}
                    @click=${() => { this.collapsed = !this.collapsed; }}>${icon(this.collapsed ? 'down' : 'up')}</button>
                <button class="stop" @click=${this.onStop} title="End session" aria-label="End session">
                    ${icon('stop', 14)} <span class="optional">Stop</span>
                </button>
            </header>
        `;
    }

    renderTool() {
        if (this.tool === 'windows') {
            return html`<div class="source-list" aria-label="Choose the window showing the shared screen">
                <button class=${this.captureWindow ? '' : 'active'} @click=${() => this.selectWindow(null)}>${icon('monitor')} Session display</button>
                ${this.captureChoices === null ? 'Loading windows…' : this.captureChoices.length === 0
                    ? 'No windows found. Open the meeting and check screen recording access.'
                    : this.captureChoices.map(source => html`
                        <button class=${this.captureWindow?.id === source.id ? 'active' : ''}
                            @click=${() => this.selectWindow(source)}>${icon('monitor')} <span class="ellipsis">${source.name}</span></button>
                    `)}
            </div>`;
        }
        if (this.tool === 'ask') {
            return html`<form class="ask" @submit=${this.submitQuestion}>
                <input id="textInput" placeholder="Ask a question…" aria-label="Question" autocomplete="off" required />
                <button class="primary" type="submit">${icon('send')} Ask</button>
            </form>`;
        }
        if (this.tool === 'settings') {
            return html`<div class="settings">
                <label>Text ${this.fontSize}px
                    <input type="range" min="12" max="32" .value=${this.fontSize} @input=${e => { this.fontSize = e.target.valueAsNumber; }}/>
                </label>
                <label>Opacity ${Math.round(this.opacity * 100)}%
                    <input type="range" min="0" max="1" step=".01" .value=${this.opacity} @input=${e => { this.opacity = e.target.valueAsNumber; }}/>
                </label>
                <button @click=${this.onHide} title="Hide window">Hide</button>
            </div>`;
        }
        return '';
    }

    renderAnswer() {
        const { question, answer } = this.current;
        return html`
            ${this.responses[this.currentResponseIndex]?.screenTextOnly
                ? html`<div class="status">Windows OCR · Answer based on screen text only</div>` : ''}
            ${question ? html`<div class="question">
                ${icon('ask', 17)}<span>${question}</span>
                ${this.screenOnly ? '' : html`<button class="icon" aria-label="Edit question" title="Edit question"
                    @click=${() => this.toggleTool('ask', question)}>${icon('edit',14)}</button>`}
            </div>` : ''}
            ${answer ? html`<section class="answer" aria-label="Answer">
                <div class="response-container" id="responseContainer"></div>
                <div class="actions">
                    <button @click=${this.copyAnswer}>${icon('copy',14)} ${this.copied ? 'Copied' : 'Copy'}</button>
                    ${this.screenOnly ? '' : html`
                        <button @click=${() => this.refine('Give a fresh answer')}>${icon('reset',14)} Regenerate</button>
                        <button @click=${() => this.refine('Make the answer shorter')}>Shorter</button>
                        <button @click=${() => this.refine('Explain in simpler words')}>Simpler</button>
                        <button @click=${() => this.refine('Explain in more depth')}>Go deeper</button>
                    `}
                </div>
            </section>` : ''}
        `;
    }

    render() {
        const limit = Math.max(155, Math.min(360, window.screen.availHeight - 350));
        return html`<div class="stack"
            style="--answer-size: ${this.fontSize || 15}px; --panel-opacity: ${this.opacity ?? .88}; --answer-height: ${limit}px">
            ${this.renderToolbar()}
            ${this.collapsed ? '' : html`<main class="panel">
                <div class="status">
                    ${this.audioEnabled && !this.paused ? html`<span class="wave"><i></i><i></i><i></i><i></i></span>` : icon('monitor', 14)}
                    <span class="message" role="status">${this.statusMessage}</span>
                    ${this.responses.length > 1 ? html`<nav class="pager" aria-label="Answer history">
                        <button class="icon" aria-label="Previous answer" @click=${() => this.navigate(-1)}
                            ?disabled=${this.currentResponseIndex <= 0}>${icon('left')}</button>
                        ${this.currentResponseIndex + 1} / ${this.responses.length}
                        <button class="icon" aria-label="Next answer" @click=${() => this.navigate(1)}
                            ?disabled=${this.currentResponseIndex >= this.responses.length - 1}>${icon('right')}</button>
                    </nav>` : ''}
                </div>
                ${this.renderTool()}
                ${this.notice ? html`<div role="alert" class="notice">${this.notice}</div>` : ''}
                ${this.snapshot && !this.isAnalyzing ? html`<div class="preview ${this.zoomed ? 'large' : ''}">
                    <button class="zoom" aria-label="Toggle preview size" @click=${() => { this.zoomed = !this.zoomed; }}>
                        <img src="data:image/jpeg;base64,${this.snapshot}" alt="Captured screen" />
                    </button>
                    <span class="ellipsis">${this.captureWindow?.name || 'Session display'} · 1 screenshot</span>
                    <button class="icon" aria-label="Discard screenshot" ?disabled=${this.isAnalyzing}
                        @click=${() => { this.snapshot = ''; }}>${icon('close')}</button>
                </div>` : ''}
                ${this.tool === 'windows' || (this.snapshot && !this.isAnalyzing) ? '' : this.renderAnswer()}
            </main>`}
        </div>`;
    }
}

customElements.define('assistant-view', AssistantView);
