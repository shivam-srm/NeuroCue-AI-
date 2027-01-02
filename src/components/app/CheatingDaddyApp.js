import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { MainView } from '../views/MainView.js';
import { CustomizeView } from '../views/CustomizeView.js';
import { HelpView } from '../views/HelpView.js';
import { HistoryView } from '../views/HistoryView.js';
import { AssistantView } from '../views/AssistantView.js';
import { OnboardingView } from '../views/OnboardingView.js';
import { AICustomizeView } from '../views/AICustomizeView.js';
import { FeedbackView } from '../views/FeedbackView.js';

import { icon, responseFontSize } from '../views/dashboard.js';

export class CheatingDaddyApp extends LitElement {
    static styles = css`
        * {
            box-sizing: border-box;
            font-family: var(--font);
            margin: 0;
            padding: 0;
            cursor: default;
            user-select: none;
        }


        :host {
            display: block;
            width: 100%;
            height: 100vh;
            overflow: hidden;
            color: var(--text-primary);
        }

        .app-shell {
            --sidebar-width: clamp(190px, 22vw, 222px);
            --muted: color-mix(in srgb, var(--text-primary) 68%, var(--dashboard-bg));
            --text-muted: var(--muted);
            --text-secondary: color-mix(in srgb, var(--text-primary) 82%, var(--dashboard-bg));
            --bg-app: var(--dashboard-bg);
            --bg-surface: color-mix(in srgb, var(--bg-app) 96%, var(--text-primary));
            --bg-elevated: color-mix(in srgb, var(--bg-app) 92%, var(--text-primary));
            --bg-hover: color-mix(in srgb, var(--bg-app) 89%, var(--text-primary));
            --border: color-mix(in srgb, var(--text-primary) 11%, var(--bg-app));
            --border-strong: color-mix(in srgb, var(--text-primary) 25%, var(--bg-app));
            --accent: var(--dashboard-accent);
            --tint: color-mix(in srgb, var(--accent) 14%, var(--bg-app));
            --radius-md: 13px;
            --radius-sm: 8px;
            --space-lg: clamp(20px, 3.3vw, 40px);
            --font-size-xs: 12px;
            --font-size-xl: 25px;
            --font-size-md: 15px;
            --font: 'Segoe UI Variable', 'Segoe UI', system-ui, sans-serif;
            color-scheme: var(--dashboard-scheme);
            display: flex;
            height: 100%;
            border: 1px solid var(--border-strong);
            background: var(--bg-app);
            overflow: hidden;
            border-radius: 13px;
        }
        .sidebar {
            width: var(--sidebar-width);
            flex: none;
            background: color-mix(in srgb, var(--bg-app) 98%, var(--text-primary));
            border-right: 1px solid var(--border);
            padding: 0 12px 14px;
            display: flex;
            flex-direction: column;
            overflow: auto;
        }
        .sidebar-brand {
            display: flex;
            -webkit-app-region: drag;
            align-items: center;
            gap: 10px;
            padding: 21px 7px 27px;
        }
        .sidebar-brand img { border-radius: 10px; }
        h1 { font-size: 17px; letter-spacing: -.55px; font-weight: 660; white-space: nowrap; }
        nav { display: flex; flex-direction: column; gap: 5px; }
        button {
            border: 0;
            background: transparent;
            color: var(--text-secondary);
            font-size: 14px;
            font-weight: 500;
            display: inline-flex;
            align-items: center;
            gap: 12px;
            padding: 11px 13px;
            border-radius: 9px;
            cursor: pointer;
            transition: background 120ms, color 120ms;
        }
        button > * { pointer-events: none; }
        button:hover { background: var(--bg-hover); color: var(--text-primary); }
        button:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
        .nav-item.active { color: var(--accent); background: var(--tint); font-weight: 620; }
        .nav-item.active svg { stroke-width: 2.1; }
        .sidebar-footer { margin-top: auto; padding-top: 24px; display: grid; gap: 2px; }
        .version-text { border-top: 1px solid var(--border); padding: 15px 10px 2px; margin-top: 10px; }
        .version-text, .credit, .update-btn { color: var(--text-muted); font-size: 12px; }
        .credit, .update-btn { padding: 5px 10px; gap: 4px; }
        .credit:hover, .update-btn { color: var(--accent); }
        .content { flex: 1; min-width: 0; display: flex; flex-direction: column; }
        .top-drag-bar { display: flex; flex-shrink: 0; justify-content: flex-end; -webkit-app-region: drag; }
        .top-drag-bar button { -webkit-app-region: no-drag; padding: 8px 13px; border-radius: 0; color: var(--text-muted); }
        .top-drag-bar .close:hover { background: #cc3549; color: white; }
        .content-inner { flex: 1; min-height: 0; overflow: hidden; }
        @media (max-width: 740px) {
            .app-shell { --sidebar-width: 65px; }
            .sidebar { padding-inline: 9px; }
            .sidebar-brand { justify-content: center; }
            h1, .version-text, button span { display: none; }
            .sidebar button { justify-content: center; padding-inline: 0; width: 100%; }
        }
        @media (max-height: 498px) {
            .sidebar-brand { padding-block: 10px; }
            .sidebar-footer { padding-top: 6px; }
            .nav-item { padding-block: 7px; }
            .version-text, .credit { display: none; }
        }
                /* Onboarding fills everything */
        .fullscreen {
            position: fixed;
            inset: 0;
            z-index: 100;
            background: var(--bg-app);
        }

        ::-webkit-scrollbar {
            width: 6px;
            height: 6px;
        }

        ::-webkit-scrollbar-track {
            background: transparent;
        }

        ::-webkit-scrollbar-thumb {
            background: var(--border-strong);
            border-radius: 3px;
        }

        ::-webkit-scrollbar-thumb:hover {
            background: #444444;
        }
    `;

    static properties = {
        currentView: { type: String },
        statusText: { type: String },
        startTime: { type: Number },
        isRecording: { type: Boolean },
        sessionActive: { type: Boolean },
        selectedProfile: { type: String },
        selectedLanguage: { type: String },
        responses: { type: Array },
        currentResponseIndex: { type: Number },
        selectedScreenshotInterval: { type: String },
        selectedImageQuality: { type: String },
        layoutMode: { type: String },
        _viewInstances: { type: Object, state: true },
        _isClickThrough: { state: true },
        _awaitingNewResponse: { state: true },
        _storageLoaded: { state: true },
        _updateAvailable: { state: true },
        _whisperDownloading: { state: true },
        _localAiDownloadProgress: { state: true },
    };

    constructor() {
        super();
        this.currentView = 'main';
        this.statusText = '';
        this.startTime = null;
        this.isRecording = false;
        this.sessionActive = false;
        this.selectedProfile = 'interview';
        this.selectedLanguage = 'en-US';
        this.selectedScreenshotInterval = '5';
        this.selectedImageQuality = 'medium';
        this.layoutMode = 'normal';
        this.responses = [];
        this.currentResponseIndex = -1;
        this._viewInstances = new Map();
        this._isClickThrough = false;
        this._awaitingNewResponse = false;
        this._storageLoaded = false;
        this._timerInterval = null;
        this._updateAvailable = false;
        this._whisperDownloading = false;
        this._localAiDownloadProgress = { active: false, label: '', percentage: null };
        this._localVersion = '';

        this._loadFromStorage();
        this._checkForUpdates();
    }

    async _checkForUpdates() {
        try {
            this._localVersion = await cheatingDaddy.getVersion();
            this.requestUpdate();

            const res = await fetch('https://raw.githubusercontent.com/shivam-srm/Cheatcode-Ai/refs/heads/main/package.json');
            if (!res.ok) return;
            const remote = await res.json();
            const remoteVersion = remote.version;

            const toNum = v => v.split('.').map(Number);
            const [rMaj, rMin, rPatch] = toNum(remoteVersion);
            const [lMaj, lMin, lPatch] = toNum(this._localVersion);

            if (rMaj > lMaj || (rMaj === lMaj && rMin > lMin) || (rMaj === lMaj && rMin === lMin && rPatch > lPatch)) {
                this._updateAvailable = true;
                this.requestUpdate();
            }
        } catch (e) {
            // silently ignore
        }
    }

    async _loadFromStorage() {
        try {
            const [config, prefs] = await Promise.all([cheatingDaddy.storage.getConfig(), cheatingDaddy.storage.getPreferences()]);

            this.currentView = config.onboarded ? 'main' : 'onboarding';
            this.selectedProfile = prefs.selectedProfile || 'interview';
            this.selectedLanguage = prefs.selectedLanguage || 'en-US';
            this.selectedScreenshotInterval = prefs.selectedScreenshotInterval || '5';
            this.selectedImageQuality = prefs.selectedImageQuality || 'medium';
            this.layoutMode = config.layout || 'normal';

            this._storageLoaded = true;
            this.requestUpdate();
        } catch (error) {
            console.error('Error loading from storage:', error);
            this._storageLoaded = true;
            this.requestUpdate();
        }
    }

    connectedCallback() {
        super.connectedCallback();

        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.on('new-response', (_, response) => this.addNewResponse(response));
            ipcRenderer.on('update-response', (_, response) => this.updateCurrentResponse(response));
            ipcRenderer.on('update-status', (_, status) => this.setStatus(status));
            ipcRenderer.on('click-through-toggled', (_, isEnabled) => {
                this._isClickThrough = isEnabled;
            });
            ipcRenderer.on('reconnect-failed', (_, data) => this.addNewResponse(data.message));
            ipcRenderer.on('whisper-downloading', (_, downloading) => {
                this._whisperDownloading = downloading;
            });
            ipcRenderer.on('local-ai-download-progress', (_, progress) => {
                this._localAiDownloadProgress = progress;
            });
        }
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this._stopTimer();
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.removeAllListeners('new-response');
            ipcRenderer.removeAllListeners('update-response');
            ipcRenderer.removeAllListeners('update-status');
            ipcRenderer.removeAllListeners('click-through-toggled');
            ipcRenderer.removeAllListeners('reconnect-failed');
            ipcRenderer.removeAllListeners('whisper-downloading');
            ipcRenderer.removeAllListeners('local-ai-download-progress');
        }
    }

    // ── Timer ──

    _startTimer() {
        this._stopTimer();
        if (this.startTime) {
            this._timerInterval = setInterval(() => this.requestUpdate(), 1000);
        }
    }

    _stopTimer() {
        if (this._timerInterval) {
            clearInterval(this._timerInterval);
            this._timerInterval = null;
        }
    }

    getElapsedTime() {
        if (!this.startTime) return '0:00';
        const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
        const h = Math.floor(elapsed / 3600);
        const m = Math.floor((elapsed % 3600) / 60);
        const s = elapsed % 60;
        const pad = n => String(n).padStart(2, '0');
        if (h > 0) return `${h}:${pad(m)}:${pad(s)}`;
        return `${m}:${pad(s)}`;
    }

    // ── Status & Responses ──

    setStatus(text) {
        this.statusText = text;
    }

    addNewResponse(response) {
        const wasOnLatest = this.currentResponseIndex === this.responses.length - 1;
        this.responses = [...this.responses, response];
        if (wasOnLatest || this.currentResponseIndex === -1 || this._awaitingNewResponse) {
            this.currentResponseIndex = this.responses.length - 1;
        }
        this._awaitingNewResponse = false;
        this.requestUpdate();
    }

    updateCurrentResponse(response) {
        if (this.responses.length > 0) {
            this.responses = [...this.responses.slice(0, -1), response];
        } else {
            this.addNewResponse(response);
        }
        this.requestUpdate();
    }

    // ── Navigation ──

    navigate(view) {
        if (view === 'main' && this.currentView === 'main') this.shadowRoot.querySelector('main-view')?.closeSetup();
        this.currentView = view;
        this.requestUpdate();
    }

    async handleClose() {
        if (this.currentView === 'assistant') {
            cheatingDaddy.stopCapture();
            if (window.require) {
                const { ipcRenderer } = window.require('electron');
                await ipcRenderer.invoke('close-session');
            }
            this.sessionActive = false;
            this._stopTimer();
            this.currentView = 'main';
        } else {
            if (window.require) {
                const { ipcRenderer } = window.require('electron');
                await ipcRenderer.invoke('quit-application');
            }
        }
    }

    async _handleMinimize() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('window-minimize');
        }
    }

    async handleHideToggle() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('toggle-window-visibility');
        }
    }

    // ── Session start ──

    async handleStart() {
        const prefs = await cheatingDaddy.storage.getPreferences();
        const providerMode = prefs.providerMode === 'cloud' ? 'byok' : prefs.providerMode || 'byok';

        let audioEnabled = true;
        this.screenOnly = false;
        this.asrStatus = '';
        this.statusText = '';
        this._awaitingNewResponse = false;
        if (providerMode === 'cloud') {
            const creds = await cheatingDaddy.storage.getCredentials();
            if (!creds.cloudToken || creds.cloudToken.trim() === '') {
                const mainView = this.shadowRoot.querySelector('main-view');
                if (mainView && mainView.triggerApiKeyError) {
                    mainView.triggerApiKeyError();
                }
                return;
            }

            const success = await cheatingDaddy.initializeCloud(this.selectedProfile);
            if (!success) {
                const mainView = this.shadowRoot.querySelector('main-view');
                if (mainView && mainView.triggerApiKeyError) {
                    mainView.triggerApiKeyError();
                }
                return;
            }
        } else if (providerMode === 'openrouter' || providerMode === 'custom-api') {
            const result = providerMode === 'custom-api' ? await cheatingDaddy.initializeCustomApi() : await cheatingDaddy.initializeOpenRouter();
            if (!result.success) return result.error;
            audioEnabled = result.audioEnabled;
            this.screenOnly = result.screenOnly;
            this.asrStatus = result.asrStatus;
        } else if (providerMode === 'local') {
            const success = await cheatingDaddy.initializeLocal(this.selectedProfile);
            if (!success) return 'Local AI did not start. Check the selected models and retry the download if needed.';
        } else {
            const apiKey = await cheatingDaddy.storage.getApiKey();
            if (!apiKey || apiKey === '') {
                const mainView = this.shadowRoot.querySelector('main-view');
                if (mainView && mainView.triggerApiKeyError) {
                    mainView.triggerApiKeyError();
                }
                return;
            }

            if (!(await cheatingDaddy.initializeGemini(this.selectedProfile, this.selectedLanguage))) return 'Could not start Gemini. Check your API key and connection.';
        }

        this.isRecording = audioEnabled;
        this.sessionFontSize = responseFontSize(prefs.fontSize);
        this.sessionOpacity = prefs.backgroundTransparency ?? 0.8;
        cheatingDaddy.startCapture(this.selectedScreenshotInterval, this.selectedImageQuality, audioEnabled);
        this.responses = [];
        this.currentResponseIndex = -1;
        this.startTime = Date.now();
        this.sessionActive = true;
        this.currentView = 'assistant';
        this._startTimer();
    }

    async handleCancelLocalDownload() {
        await cheatingDaddy.cancelLocalInitialization();
    }

    async handleAPIKeyHelp() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('open-external', 'https://aistudio.google.com/apikey');
        }
    }

    async handleGroqAPIKeyHelp() {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('open-external', 'https://console.groq.com/keys');
        }
    }

    // ── Settings handlers ──

    async handleProfileChange(profile) {
        this.selectedProfile = profile;
        await cheatingDaddy.storage.updatePreference('selectedProfile', profile);
    }

    async handleLanguageChange(language) {
        this.selectedLanguage = language;
        await cheatingDaddy.storage.updatePreference('selectedLanguage', language);
    }

    async handleScreenshotIntervalChange(interval) {
        this.selectedScreenshotInterval = interval;
        await cheatingDaddy.storage.updatePreference('selectedScreenshotInterval', interval);
    }

    async handleImageQualityChange(quality) {
        this.selectedImageQuality = quality;
        await cheatingDaddy.storage.updatePreference('selectedImageQuality', quality);
    }

    async handleLayoutModeChange(layoutMode) {
        this.layoutMode = layoutMode;
        await cheatingDaddy.storage.updateConfig('layout', layoutMode);
        this.requestUpdate();
    }

    async handleExternalLinkClick(url) {
        if (window.require) {
            const { ipcRenderer } = window.require('electron');
            await ipcRenderer.invoke('open-external', url);
        }
    }

    async handleSendText(message) {
        this._awaitingNewResponse = true;
        const result = await window.cheatingDaddy.sendTextMessage(message);
        if (!result.success) {
            this._awaitingNewResponse = false;
            this.setStatus('Error sending message: ' + result.error);
        } else if (!result.text) {
            this.setStatus('Message sent...');
            this._awaitingNewResponse = true;
        }
    }

    handleResponseIndexChanged(e) {
        this.currentResponseIndex = e.detail.index;
        this.requestUpdate();
    }

    handleOnboardingComplete() {
        this.currentView = 'main';
    }

    updated(changedProperties) {
        super.updated(changedProperties);

        if (changedProperties.has('currentView') && window.require) {
            const { ipcRenderer } = window.require('electron');
            this.toggleAttribute('live', this._isLiveMode());
            document.body.style.background = this._isLiveMode() ? 'transparent' : '';
            ipcRenderer.send('view-changed', this.currentView);
        }
    }

    // ── Helpers ──

    _isLiveMode() {
        return this.currentView === 'assistant';
    }

    // ── Render ──

    renderCurrentView() {
        switch (this.currentView) {
            case 'onboarding':
                return html`
                    <onboarding-view .onComplete=${() => this.handleOnboardingComplete()} .onClose=${() => this.handleClose()}></onboarding-view>
                `;

            case 'main':
                return html`
                    <main-view
                        .selectedLanguage=${this.selectedLanguage}
                        .onLanguageChange=${language => this.handleLanguageChange(language)}
                        .onCustomize=${() => this.navigate('ai-customize')}
                        .selectedProfile=${this.selectedProfile}
                        .onProfileChange=${p => this.handleProfileChange(p)}
                        .onStart=${() => this.handleStart()}
                        .onExternalLink=${url => this.handleExternalLinkClick(url)}
                        .whisperDownloading=${this._whisperDownloading}
                        .downloadProgress=${this._localAiDownloadProgress}
                        .onCancelDownload=${() => this.handleCancelLocalDownload()}
                    ></main-view>
                `;

            case 'ai-customize':
                return html`
                    <ai-customize-view
                        .selectedProfile=${this.selectedProfile}
                        .onProfileChange=${p => this.handleProfileChange(p)}
                    ></ai-customize-view>
                `;

            case 'customize':
                return html`
                    <customize-view
                        .selectedProfile=${this.selectedProfile}
                        .selectedLanguage=${this.selectedLanguage}
                        .selectedScreenshotInterval=${this.selectedScreenshotInterval}
                        .selectedImageQuality=${this.selectedImageQuality}
                        .layoutMode=${this.layoutMode}
                        .onProfileChange=${p => this.handleProfileChange(p)}
                        .onLanguageChange=${l => this.handleLanguageChange(l)}
                        .onScreenshotIntervalChange=${i => this.handleScreenshotIntervalChange(i)}
                        .onImageQualityChange=${q => this.handleImageQualityChange(q)}
                        .onLayoutModeChange=${lm => this.handleLayoutModeChange(lm)}
                    ></customize-view>
                `;

            case 'feedback':
                return html`<feedback-view></feedback-view>`;

            case 'help':
                return html`<help-view .onExternalLinkClick=${url => this.handleExternalLinkClick(url)}></help-view>`;

            case 'history':
                return html`<history-view></history-view>`;

            case 'assistant':
                return html`
                    <assistant-view
                        .screenOnly=${this.screenOnly}
                        .asrStatus=${this.asrStatus}
                        .audioEnabled=${this.isRecording}
                        .elapsed=${this.getElapsedTime()}
                        .status=${this.statusText}
                        .clickThrough=${this._isClickThrough}
                        .initialFontSize=${this.sessionFontSize}
                        .initialOpacity=${this.sessionOpacity}
                        .onStop=${() => this.handleClose()}
                        .onHide=${() => this.handleHideToggle()}
                        .onClear=${() => {
                            this.responses = [];
                            this.currentResponseIndex = -1;
                        }}
                        .responses=${this.responses}
                        .currentResponseIndex=${this.currentResponseIndex}
                        .onSendText=${msg => this.handleSendText(msg)}
                        @response-index-changed=${this.handleResponseIndexChanged}
                    ></assistant-view>
                `;

            default:
                return html`<div>Unknown view: ${this.currentView}</div>`;
        }
    }

    renderSidebar() {
        const link = (id, label) => html`
            <button class="nav-item ${this.currentView === id ? 'active' : ''}"
                aria-current=${this.currentView === id ? 'page' : 'false'}
                @click=${() => this.navigate(id)} title=${label} aria-label=${label}>
                ${icon(id, 19)}<span>${label}</span>
            </button>`;
        return html`
            <aside class="sidebar">
                <div class="sidebar-brand"><img src="assets/logo.png" width="34" height="34" alt="" /><h1>Cheatcode-Ai</h1></div>
                <nav aria-label="Workspace">
                    ${link('main', 'Home')}
                    ${link('ai-customize', 'Customize AI')}
                    ${link('history', 'History')}
                    ${link('customize', 'Settings')}
                </nav>
                <div class="sidebar-footer">
                    ${link('help', 'Help')}
                    ${link('feedback', 'Feedback')}
                    ${this._updateAvailable ? html`<button class="update-btn" title="Update available"
                        @click=${() => this.handleExternalLinkClick('https://github.com/shivam-srm/Cheatcode-Ai/releases')}>
                        ${icon('external', 15)}<span>Update available</span></button>` : ''}
                    <div class="version-text">Cheatcode-Ai v${this._localVersion}</div>
                    <button class="credit" title="Shivam’s portfolio" @click=${() => this.handleExternalLinkClick('https://www.techwithshivam.in/')}>
                        <span>Developed by Shivam</span>${icon('external', 13)}
                    </button>
                </div>
            </aside>`;
    }

    render() {
        // Onboarding is fullscreen, no sidebar
        if (this.currentView === 'onboarding') {
            return html` <div class="fullscreen">${this.renderCurrentView()}</div> `;
        }

        if (this._isLiveMode()) return this.renderCurrentView();

        return html`
            <div class="app-shell">
                ${this.renderSidebar()}
                <div class="content">
                    <div class="top-drag-bar">
                        <button @click=${this._handleMinimize} title="Minimize" aria-label="Minimize">${icon('minimize', 16)}</button>
                        <button @click=${() => window.require('electron').ipcRenderer.invoke('window-toggle-size')} title="Maximize or restore" aria-label="Maximize or restore">${icon('expand', 15)}</button>
                        <button class="close" @click=${this.handleClose} title="Close" aria-label="Close">${icon('close', 17)}</button>
                    </div>
                    <div class="content-inner">${this.renderCurrentView()}</div>
                </div>
            </div>
        `;
    }
}

customElements.define('cheating-daddy-app', CheatingDaddyApp);
