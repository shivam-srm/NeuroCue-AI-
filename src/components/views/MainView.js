import { html, css, svg, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { unifiedPageStyles } from './sharedPageStyles.js';
import { icon, profiles, audioInputs, languages } from './dashboard.js';

// Inline vector artwork scales with the window and has no idle animation loop.
const waves = html`<svg class="waves" viewBox="0 0 680 190" preserveAspectRatio="none" aria-hidden="true">
    <defs>
        <linearGradient id="spectrum">
            <stop offset="0%" stop-color="#5679ff" stop-opacity="0"/>
            <stop offset="28%" stop-color="#5c6cff"/>
            <stop offset="57%" stop-color="#8a83ff"/>
            <stop offset="82%" stop-color="#2bdfff"/>
            <stop offset="100%" stop-color="#3bffc4"/>
        </linearGradient>
        <pattern id="grid" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r=".75" fill="#a1dfff" opacity=".22"/></pattern>
    </defs>
    <rect width="425" height="190" x="255" fill="url(#grid)"/>
    <g stroke="url(#spectrum)" fill="none" stroke-width="1.25">
        ${Array.from({ length: 38 }, (_, i) => svg`<path opacity=${.36 + .44 * Math.cos(i / 12) ** 2}
            d=${`M200 ${135 + i} C300 ${185 - i * 2.8} 335 ${-55 + i * 3.3} 440 ${96 + i * 1.6}
                S555 ${-58 + i * 3} 632 ${55 + i * 2.5} S726 ${112 + i} 790 20`}/>`)}
        ${Array.from({ length: 23 }, (_, i) => svg`<path opacity=".32"
            d=${`M190 105 Q300 ${62 + i * 5} 410 ${125 - i * 2.6} T550 ${124 - i * 1.1} T690 ${70 + i * 4}`}/>`)}
    </g>
</svg>`;

function isNvidiaApi(value) {
    return URL.canParse(value) && new URL(value).origin === 'https://integrate.api.nvidia.com';
}

function changedProvider(previous, next) {
    if (!previous || previous === next) return false;
    return !(isNvidiaApi(previous) && isNvidiaApi(next));
}

const LOCAL_LLM_PRESETS = [
    { value: 'unsloth/Qwen3.5-0.8B-GGUF:Q4_K_M', label: 'Qwen 3.5 0.8B Q4 — 0.74 GB · Fastest' },
    { value: 'unsloth/Qwen3.5-0.8B-GGUF:Q8_0', label: 'Qwen 3.5 0.8B Q8 — 1.02 GB' },
    { value: 'unsloth/Qwen3.5-2B-GGUF:Q4_K_M', label: 'Qwen 3.5 2B Q4 — 1.95 GB' },
    { value: 'unsloth/Qwen3.5-2B-GGUF:Q8_0', label: 'Qwen 3.5 2B Q8 — 2.68 GB' },
    { value: 'unsloth/Qwen3.5-4B-GGUF:Q4_K_M', label: 'Qwen 3.5 4B Q4 — 3.42 GB · Recommended' },
    { value: 'unsloth/Qwen3.5-4B-GGUF:Q8_0', label: 'Qwen 3.5 4B Q8 — 5.16 GB' },
    { value: 'unsloth/Qwen3.5-9B-GGUF:Q4_K_M', label: 'Qwen 3.5 9B Q4 — 6.60 GB' },
    { value: 'unsloth/Qwen3.5-9B-GGUF:Q8_0', label: 'Qwen 3.5 9B Q8 — 10.45 GB' },
    { value: 'unsloth/Qwen3.5-27B-GGUF:Q4_K_M', label: 'Qwen 3.5 27B Q4 — 17.67 GB' },
    { value: 'unsloth/Qwen3.5-35B-A3B-GGUF:Q4_K_M', label: 'Qwen 3.5 35B-A3B Q4 — 22.92 GB · Largest' },
];

export class MainView extends LitElement {
    static styles = [unifiedPageStyles, css`
        :host { display: block; height: 100%; }
        .unified-wrap { max-width: 960px; gap: 21px; }
        .unified-wrap.edit { gap: 15px; }
        .page-head, .section-head, .group-title, .row, .profile-name, .tag, .plain, .config-tabs, .download-controls {
            display: flex; align-items: center; gap: 8px;
        }
        .page-head, .section-head, .download-controls { justify-content: space-between; }
        .page-title { margin: 0; }
        button, summary, select { cursor: pointer; }
        button { border: none; background: none; color: inherit; font-size: 13px; }
        button > *, summary * { pointer-events: none; }
        .plain {
            padding: 8px 13px; font-weight: 560; border-radius: 9px; border: 1px solid var(--border-strong);
            background: var(--bg-surface); line-height: 18px;
        }
        .plain:hover, .row:hover, .row:focus-within { background: var(--bg-elevated); }
        .hero {
            position: relative; isolation: isolate; border-radius: 18px; overflow: hidden;
            background: radial-gradient(ellipse at 77% 45%, #26347b, transparent 65%), linear-gradient(116deg,#182449,#111a39 58%, #111e4a);
            box-shadow: inset 0 0 0 1px #a5c4ff30;
            padding: clamp(20px, 4.3vh, 35px) clamp(22px, 3.2vw, 38px);
            color: #fafbff; color-scheme: dark;
        }
        .waves { position: absolute; inset: 0; width: 100%; height: 100%; z-index: -1; }
        .eyebrow { font-weight: 650; font-size: 11px; letter-spacing: 1.5px; color: #b8c8f9; text-transform: uppercase; }
        .profile-name { position: relative; width: fit-content; max-width: 86%; margin: 4px 0 20px; font-size: clamp(23px,3.25vw,34px);
            line-height: 1.2; letter-spacing: -.8px; font-weight: 640; text-shadow: 0 1px 10px #0e1635; }
        .profile-name svg { opacity: .8; }
        .profile-name:focus-within, .profile-name:hover { color: #c7ddff; }
        .start-button {
            position: relative; display: inline-flex; align-items: center; gap: 9px; overflow: hidden;
            background: #f5f9ff; color: #13204a; font-size: 14px; font-weight: 650; padding: 12px 15px;
            border-radius: 10px; box-shadow: 0 4px 18px #050b213b; transition: background .15s ease;
        }
        .start-button:hover { background: #dae9ff; }
        .start-button:disabled, button:disabled { opacity: .7; cursor: not-allowed; }
        .start-button kbd { font-size: 11px; font-weight: 600; line-height: 18px; padding: 0 6px; color: #38486c;
            border-radius: 5px; background: #e2e9f6; margin-left: 8px; }
        .start-button progress { position:absolute; bottom:0; left:0; width:100%; height:4px; }
        .download-controls { font-size: 12px; margin-top: 10px; flex-wrap: wrap; }
        .setup-title { margin: 0; font-size: 16px; font-weight: 610; letter-spacing: -.25px; }
        .section-head { margin-bottom: 11px; }
        .mode-link, .link { color: var(--accent); display: inline-flex; align-items: center; gap: 6px; cursor: pointer; font-size: 13px; }
        .mode-link:hover, .link:hover, .download-cancel:hover { text-decoration: underline; }
        .rows { border: 1px solid var(--border); background: var(--bg-surface); border-radius: 14px; overflow: hidden; }
        .row { width:100%; text-align:left; padding: 10px 17px; min-height: clamp(50px, 8.7vh, 68px);
            position: relative; font-size: 13px; gap: 12px; cursor: pointer; }
        .row + .row { border-top: 1px solid var(--border); }
        .row > svg:last-child { color: var(--text-muted); }
        .row .tile { display: grid; place-items: center; width: 32px; height: 32px; flex: none; border-radius: 9px;
            color: var(--tile); background: color-mix(in srgb, var(--tile) 11%, var(--bg-surface)); }
        .row:nth-child(1) { --tile: light-dark(#5d49c1,#b5a4ff); }
        .row:nth-child(2) { --tile: light-dark(#00796e,#50dbc3); }
        .row:nth-child(3) { --tile: light-dark(#1262bf,#74baff); }
        .row:nth-child(4) { --tile: light-dark(#aa580b,#ffbf77); }
        .row:nth-child(5) { --tile: light-dark(#b22868,#f69ac7); }
        .row-label { color: var(--text-primary); font-weight: 540; white-space: nowrap; font-size: 14px; }
        .row-value { margin-left: auto; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: var(--text-secondary); }
        .row > svg, .profile-name > svg { flex: none; }
        select.native-select { position:absolute; inset:0; width:100%; height:100%; opacity:0; padding:0; }
        .row:focus-within, .profile-name:focus-within { outline:2px solid var(--accent); outline-offset:-2px; }
        .tag { color: light-dark(#096453,#6ce4c6); font-size:11px; padding: 3px 8px; border-radius: 6px;
            background: light-dark(#0cb89a21,#2ae0bc14); font-weight: 600; }
        .edit .page-head { position: sticky; top: -1px; padding: 5px 0 12px; margin-bottom:-12px; z-index:2; background:var(--bg-app); }
        .edit .group-title { font-size: 21px; font-weight: 620; letter-spacing: -.4px; }
        .edit .primary { color: white; background:#425ada; border-color:#5975ff; }
        .edit .primary:hover { background: #3c4ec5; }
        .edit .form-group { gap:6px; flex-direction:column; align-items:stretch; }
        .edit .form-label { font-weight:550; }
        .edit .provider { flex-direction:row; align-items:center; }
        .config-body { display:grid; gap:12px; }
        .config-body[hidden] { display:none; }
        .config-tabs { gap: 4px; background:var(--bg-surface); border-radius: 10px; padding:4px; border: 1px solid var(--border); }
        .config-tabs button { flex:1; font-weight:550; padding:9px 5px; border-radius:7px; color:var(--text-muted); }
        .config-tabs button:hover { background:var(--bg-hover); }
        .config-tabs button[aria-pressed=true] { color: var(--accent); background:var(--tint); }
        .form-hint, .config-summary-description { color:var(--text-muted); font-size:12px; line-height:1.5; overflow-wrap:anywhere; }
        .form-hint.verified { color:light-dark(#087465,#72ddc6); }
        .config-note { background: var(--tint); border-radius:10px; padding: 12px 16px; font-size:13px; line-height:1.5; }
        [role=alert] { color: light-dark(#912335,#ffacb4); background: #ed344814; padding:10px 13px; border-radius:8px; font-size:13px; }
        .config-section { border: 1px solid var(--border); border-radius: 12px; background:var(--bg-surface); }
        .config-summary, .config-checkbox, .whisper-label-row { display:flex; align-items:center; gap:10px; }
        .config-summary { justify-content:space-between; padding:15px; list-style:none; }
        .config-summary-text, .config-checkbox-text { display:grid; gap:4px; }
        .config-summary-title { font-weight:600; font-size:14px; }
        .config-chevron { width:16px; height:16px; }
        details[open] .config-chevron { transform:rotate(180deg); }
        .config-content { display:grid; gap:15px; padding: 0 15px 15px; }
        .edit input:not([type=checkbox]), .edit select {
            font-size: 14px; width:100%; min-width:0; color:var(--text-primary); border:1px solid var(--border-strong); border-radius:9px;
            padding:10px 12px; background:var(--bg-surface); cursor:text; user-select:text;
        }
        .edit .form-group.provider select { width:min(230px,68%); }
        .edit select { cursor:pointer; }
        .edit input.error { border-color:var(--danger); }
        .edit input:focus, .edit select:focus { outline:2px solid var(--accent); outline-offset:0; }
        .help-btn { color:var(--text-muted); display:flex; }
        .help-btn:hover { color:var(--text-primary); }
        @media (max-height: 620px) {
            .unified-wrap { gap:14px; }
            .hero { padding-block:17px; }
            .row { min-height:44px; padding-block:7px; }
            .profile-name { margin-bottom:14px; }
            .unified-wrap.edit, .config-body { gap:10px; }
            .edit input:not([type=checkbox]), .edit select { padding-block:7px; }
        }
        @media (max-width: 760px) {
            .row { gap:8px; padding-inline:12px; }
            .row-value { max-width:44%; }
            .row-label { font-size:13px; }
        }

        .help-dialog-backdrop {
            position: fixed;
            inset: 0;
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: var(--space-lg);
            background: rgba(0, 0, 0, 0.62);
        }

        .help-dialog {
            width: min(680px, 100%);
            max-height: calc(100vh - 48px);
            display: flex;
            flex-direction: column;
            gap: var(--space-md);
            padding: var(--space-lg);
            overflow: hidden;
            background: var(--bg-surface);
            border: 1px solid var(--border-strong);
            border-radius: var(--radius-lg);
            color: var(--text-primary);
        }

        .help-dialog-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: var(--space-md);
        }

        .help-dialog-title {
            font-size: var(--font-size-lg);
            font-weight: var(--font-weight-semibold);
        }

        /* ── Help content ── */

        .help-content {
            display: flex;
            flex-direction: column;
            gap: var(--space-md);
            overflow-y: auto;
        }

        .help-section {
            display: flex;
            flex-direction: column;
            gap: 4px;
        }

        .help-section-title {
            font-size: var(--font-size-xs);
            font-weight: var(--font-weight-semibold);
            color: var(--text-primary);
        }

        .help-section-text {
            font-size: var(--font-size-xs);
            color: var(--text-secondary);
            line-height: var(--line-height);
        }

        .help-code {
            font-family: var(--font-mono);
            font-size: 11px;
            background: var(--bg-hover);
            padding: 6px 8px;
            border-radius: var(--radius-sm);
            color: var(--text-primary);
            display: block;
        }

        .help-link {
            color: var(--accent);
            cursor: pointer;
            text-decoration: none;
        }

        .help-link:hover {
            text-decoration: underline;
        }

        .help-models {
            display: flex;
            flex-direction: column;
            gap: 2px;
        }

        .help-model {
            font-size: var(--font-size-xs);
            color: var(--text-secondary);
            display: flex;
            justify-content: space-between;
        }

        .help-model-name {
            font-family: var(--font-mono);
            font-size: 11px;
            color: var(--text-primary);
        }

        .help-divider {
            border: none;
            border-top: 1px solid var(--border);
            margin: 0;
        }

        .help-cloud-btn {
            background: #e8e8e8;
            color: #111111;
            border: none;
            padding: 10px var(--space-md);
            border-radius: var(--radius-sm);
            font-size: var(--font-size-sm);
            font-family: var(--font);
            font-weight: var(--font-weight-semibold);
            cursor: pointer;
            width: 100%;
            transition: opacity 0.15s;
        }

        .help-cloud-btn:hover {
            opacity: 0.9;
        }

        .help-warn {
            font-size: var(--font-size-xs);
            color: var(--warning);
            line-height: var(--line-height);
        }
    `];

    static properties = {
        _loaded: { state: true },
        _audioMode: { state: true },
        _editing: { state: true },
        _configTab: { state: true },
        selectedLanguage: { type: String },
        onLanguageChange: { type: Function },
        onCustomize: { type: Function },
        onStart: { type: Function },
        onExternalLink: { type: Function },
        selectedProfile: { type: String },
        onProfileChange: { type: Function },
        isInitializing: { type: Boolean },
        whisperDownloading: { type: Boolean },
        downloadProgress: { type: Object },
        onCancelDownload: { type: Function },
        // Internal state
        _mode: { state: true },
        _token: { state: true },
        _geminiKey: { state: true },
        _groqKey: { state: true },
        _customApi: { state: true },
        _asr: { state: true },
        _openRouterKey: { state: true },
        _openRouterModel: { state: true },
        _connectionError: { state: true },
        _connecting: { state: true },
        _openaiKey: { state: true },
        _geminiLiveModel: { state: true },
        _groqModel: { state: true },
        _groqImageModel: { state: true },
        _disableGroqThinking: { state: true },
        _tokenError: { state: true },
        _keyError: { state: true },
        // Local AI state
        _localLlmModel: { state: true },
        _useCustomLocalLlmModel: { state: true },
        _whisperModel: { state: true },
        _showLocalHelp: { state: true },
    };

    constructor() {
        super();
        this.onStart = () => {};
        this.onExternalLink = () => {};
        this.selectedProfile = 'interview';
        this.onProfileChange = () => {};
        this.isInitializing = false;
        this.whisperDownloading = false;
        this.downloadProgress = { active: false, label: '', percentage: null };
        this.onCancelDownload = () => {};

        this._mode = 'byok';
        this.selectedLanguage = 'en-US';
        this._audioMode = 'speaker_only';
        this._token = '';
        this._geminiKey = '';
        this._groqKey = '';
        this._asr = {};
        this._customApi = {
            transcriptionMode: 'cloud',
            baseUrl: '', model: '', apiKey: '',
            visionBaseUrl: '', visionModel: '', visionApiKey: '',
            transcriptionModel: '', transcriptionBaseUrl: '', transcriptionApiKey: '',
        };
        this._openRouterKey = '';
        this._openRouterModel = '';
        this._connectionError = '';
        this._connecting = false;
        this._openaiKey = '';
        this._geminiLiveModel = 'gemini-3.1-flash-live-preview';
        this._groqModel = 'qwen/qwen3.6-27b';
        this._groqImageModel = 'qwen/qwen3.6-27b';
        this._disableGroqThinking = true;
        this._tokenError = false;
        this._keyError = false;
        this._showLocalHelp = false;
        this._localLlmModel = 'unsloth/Qwen3.5-4B-GGUF:Q4_K_M';
        this._useCustomLocalLlmModel = false;
        this._whisperModel = 'tiny.en';

        this.boundKeydownHandler = this._handleKeydown.bind(this);
        this._loadFromStorage();
    }

    async _loadFromStorage() {
        try {
            const [config, prefs, creds] = await Promise.all([
                cheatingDaddy.storage.getConfig(),
                cheatingDaddy.storage.getPreferences(),
                cheatingDaddy.storage.getCredentials().catch(() => ({})),
            ]);

            const storedMode = prefs.providerMode || 'byok';
            this._mode = ['byok', 'openrouter', 'custom-api', 'local'].includes(storedMode) ? storedMode : 'byok';

            if (storedMode !== this._mode) {
                await cheatingDaddy.storage.updatePreference('providerMode', this._mode);
            }

            // Load keys
            this._token = creds.cloudToken || '';
            this._customApi = { ...this._customApi, ...creds.customApi };
            this._audioMode = prefs.audioMode || 'speaker_only';
            this._asr = { supported: false };
            if (cheatingDaddy.tinyAsrState) {
                this._asr = { checking: true };
                cheatingDaddy.tinyAsrState()
                    .then(state => { this._asr = state; })
                    .catch(() => { this._asr = { supported: false }; });
            }
            this._openRouterKey = creds.openRouterApiKey || '';
            this._openRouterModel = config.openRouterModel || '';
            this._geminiKey = (await cheatingDaddy.storage.getApiKey().catch(() => '')) || '';
            this._groqKey = (await cheatingDaddy.storage.getGroqApiKey().catch(() => '')) || '';
            this._openaiKey = creds.openaiKey || '';
            this._geminiLiveModel = config.geminiLiveModel || 'gemini-3.1-flash-live-preview';
            this._groqModel = config.groqModel || 'qwen/qwen3.6-27b';
            this._groqImageModel = config.groqImageModel || 'qwen/qwen3.6-27b';
            this._disableGroqThinking = config.disableGroqThinking === true;

            // Load local AI settings
            this._localLlmModel = prefs.localLlmModel || 'unsloth/Qwen3.5-4B-GGUF:Q4_K_M';
            this._useCustomLocalLlmModel = !LOCAL_LLM_PRESETS.some(preset => preset.value === this._localLlmModel);
            this._whisperModel = prefs.whisperModel || 'tiny.en';

            this.requestUpdate();
        } catch (e) {
            console.error('Error loading MainView storage:', e);
            this._connectionError = 'Could not load preferences. Reopen Home to try again.';
        } finally {
            this._loaded = true;
        }
    }

    connectedCallback() {
        super.connectedCallback();
        document.addEventListener('keydown', this.boundKeydownHandler);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        document.removeEventListener('keydown', this.boundKeydownHandler);
    }

    _handleKeydown(e) {
        if (e.key === 'Escape' && this._showLocalHelp) {
            this._closeLocalHelp();
            return;
        }

        if (this._editing && e.key === 'Escape') {
            this.closeSetup();
            return;
        }
        const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
        if ((isMac ? e.metaKey : e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            if (!e.repeat) this.handleStart();
        }
    }

    // ── Persistence ──

    _selectMode(mode) {
        if (this._connecting) return;
        this._connectionError = '';
        this._mode = mode;
        this._configTab = 'Response';
        this._tokenError = false;
        this._keyError = false;
    }

    async _saveToken(val) {
        this._token = val;
        this._tokenError = false;
        try {
            const creds = await cheatingDaddy.storage.getCredentials().catch(() => ({}));
            await cheatingDaddy.storage.setCredentials({ ...creds, cloudToken: val });
        } catch (e) {}
        this.requestUpdate();
    }

    async _saveGeminiKey(val) {
        this._geminiKey = val;
        this._keyError = false;
        await cheatingDaddy.storage.setApiKey(val);
        this.requestUpdate();
    }

    async _saveGroqKey(val) {
        this._groqKey = val;
        await cheatingDaddy.storage.setGroqApiKey(val);
        this.requestUpdate();
    }

    async _saveGeminiLiveModel(val) {
        this._geminiLiveModel = val;
        await cheatingDaddy.storage.updateConfig('geminiLiveModel', val);
        this.requestUpdate();
    }

    async _saveGroqModel(val) {
        this._groqModel = val;
        await cheatingDaddy.storage.updateConfig('groqModel', val);
        this.requestUpdate();
    }

    async _saveGroqImageModel(val) {
        this._groqImageModel = val;
        await cheatingDaddy.storage.updateConfig('groqImageModel', val);
        this.requestUpdate();
    }

    async _saveDisableGroqThinking(disabled) {
        this._disableGroqThinking = disabled;
        await cheatingDaddy.storage.updateConfig('disableGroqThinking', disabled);
        this.requestUpdate();
    }

    async _saveOpenaiKey(val) {
        this._openaiKey = val;
        try {
            const creds = await cheatingDaddy.storage.getCredentials().catch(() => ({}));
            await cheatingDaddy.storage.setCredentials({ ...creds, openaiKey: val });
        } catch (e) {}
        this.requestUpdate();
    }

    async _saveLocalLlmModel(val) {
        this._localLlmModel = val;
        await cheatingDaddy.storage.updatePreference('localLlmModel', val);
        this.requestUpdate();
    }

    async _selectLocalLlmModel(value) {
        if (value === 'custom') {
            this._useCustomLocalLlmModel = true;
            this.requestUpdate();
            return;
        }

        this._useCustomLocalLlmModel = false;
        await this._saveLocalLlmModel(value);
    }

    async _saveWhisperModel(val) {
        this._whisperModel = val;
        await cheatingDaddy.storage.updatePreference('whisperModel', val);
        this.requestUpdate();
    }

    _handleProfileChange(e) {
        this.onProfileChange(e.target.value);
    }

    _openLocalHelp() {
        this._showLocalHelp = true;
    }

    _closeLocalHelp() {
        this._showLocalHelp = false;
    }

    _handleHelpDialogClick(e) {
        e.stopPropagation();
    }

    // ── Start ──

    // The OS shortcut and the focused window both use the current Home action.
    handleStart() {
        if (!this._loaded || this._editing || this._showLocalHelp || this._connecting) return;
        this.shadowRoot.querySelector('.start-button')?.click();
    }

    async _startSession() {
        if (this._connecting || this._editing || this.isInitializing || this.downloadProgress.active) return;
        this._connecting = true;
        this._connectionError = '';
        try {
            this._connectionError = (await this.onStart()) || '';
        } catch (error) {
            this._connectionError = error.message || 'Could not start the session.';
        } finally {
            this._connecting = false;
        }
    }

    triggerApiKeyError() {
        this._keyError = this._mode !== 'local';
        this.requestUpdate();
        setTimeout(() => {
            this._tokenError = false;
            this._keyError = false;
            this.requestUpdate();
        }, 2000);
    }

    // ── Render helpers ──

    _renderStartButton(checkingSpeech, incompatibleLanguage) {
        const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
        const isDownloading = this._mode === 'local' && this.downloadProgress.active;
        const percentage = this.downloadProgress.percentage;
        const hasPercentage = Number.isFinite(percentage);

        return html`
            <button class="start-button" ?disabled=${this.isInitializing || isDownloading || this._connecting || checkingSpeech || incompatibleLanguage} @click=${this._startSession}>
                ${isDownloading ? html`<progress max="100" .value=${hasPercentage ? percentage : 0}></progress>` :
                    html`<svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 2a1 1 0 0 1 1.55-.83l9 6a1 1 0 0 1 0 1.66l-9 6A1 1 0 0 1 3 14Z"/></svg>`}
                ${isDownloading ? (hasPercentage ? percentage + '%' : 'Preparing…') : checkingSpeech ? 'Checking speech…' : this._connecting ? 'Connecting…' : 'Start Session'}
                ${isDownloading ? '' : html`<kbd>${isMac ? '⌘' : 'Ctrl'} + Enter</kbd>`}
            </button>
            ${isDownloading ? html`<div class="download-controls"><span>Downloading ${this.downloadProgress.label || 'Local AI files'}</span>
                <button class="download-cancel" @click=${this.onCancelDownload}>Cancel</button></div>` : ''}
        `;
    }

    _renderConfigChevron() {
        return html`
            <svg class="config-chevron" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="m5 7.5 5 5 5-5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
        `;
    }

    _renderByokMode() {
        return html`
            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">Transcription</span>
                        <span class="config-summary-description">Gemini Live connection</span>
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <label class="form-label">Gemini API Key</label>
                        <input
                            type="password"
                            placeholder="Required"
                            .value=${this._geminiKey}
                            @input=${e => this._saveGeminiKey(e.target.value)}
                            class=${this._keyError ? 'error' : ''}
                        />
                        <div class="form-hint">
                            <span class="link" @click=${() => this.onExternalLink('https://aistudio.google.com/apikey')}>Get Gemini key</span>
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Gemini Live Model</label>
                        <input type="text" .value=${this._geminiLiveModel} @input=${e => this._saveGeminiLiveModel(e.target.value)} />
                    </div>
                </div>
            </details>

            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">AI responses</span>
                        <span class="config-summary-description">Groq key and response model</span>
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <label class="form-label">Groq API Key</label>
                        <input type="password" placeholder="Optional" .value=${this._groqKey} @input=${e => this._saveGroqKey(e.target.value)} />
                        <div class="form-hint">
                            <span class="link" @click=${() => this.onExternalLink('https://console.groq.com/keys')}>Get Groq key</span>
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label">Groq Model</label>
                        <input type="text" .value=${this._groqModel} @input=${e => this._saveGroqModel(e.target.value)} />
                    </div>

                    <div class="form-group">
                        <label class="form-label">Groq Image Model</label>
                        <input type="text" .value=${this._groqImageModel} @input=${e => this._saveGroqImageModel(e.target.value)} />
                    </div>

                    <label class="config-checkbox">
                        <input
                            type="checkbox"
                            .checked=${this._disableGroqThinking}
                            @change=${e => this._saveDisableGroqThinking(e.target.checked)}
                        />
                        <span class="config-checkbox-text">
                            <span class="config-summary-title">Disable thinking</span>
                            <span class="config-summary-description">Faster responses with less internal reasoning</span>
                        </span>
                    </label>

                    <div class="config-note">
                        If the Groq API key is empty, Gemini Live is used for answers instead. Its answer quality may be lower.
                    </div>
                </div>
            </details>

        `;
    }

    _renderOpenRouterMode() {
        return html`
            <div class="form-group">
                <label class="form-label" for="openrouter-key">OpenRouter API Key</label>
                <input id="openrouter-key" type="password" placeholder="Required" .value=${this._openRouterKey} ?disabled=${this._connecting}
                    @input=${event => {
                        this._openRouterKey = event.target.value;
                        this._connectionError = '';
                        cheatingDaddy.storage.setCredentials({ openRouterApiKey: this._openRouterKey.trim() });
                    }} />
                <div class="form-hint">
                    <span class="link" @click=${() => this.onExternalLink('https://openrouter.ai/settings/keys')}>Get OpenRouter key</span>
                </div>
            </div>
            <div class="form-group">
                <label class="form-label" for="openrouter-model">Response model</label>
                <input id="openrouter-model" type="text" .value=${this._openRouterModel} ?disabled=${this._connecting}
                    @input=${event => {
                        this._openRouterModel = event.target.value;
                        this._connectionError = '';
                        cheatingDaddy.storage.updateConfig('openRouterModel', this._openRouterModel.trim());
                    }} />
                <div class="form-hint">Choose a vision model to include screenshots. Speech is transcribed with Whisper through OpenRouter.</div>
            </div>
        `;
    }

    _updateCustomApi(field, value) {
        const next = { ...this._customApi, [field]: value };
        if (changedProvider(this._customApi.baseUrl, next.baseUrl)) next.apiKey = '';
        const previousVisionUrl = this._customApi.visionBaseUrl || this._customApi.baseUrl;
        if (changedProvider(previousVisionUrl, next.visionBaseUrl || next.baseUrl)) next.visionApiKey = '';
        if (field === 'transcriptionBaseUrl' && this._customApi.transcriptionBaseUrl && this._customApi.transcriptionBaseUrl !== value) {
            next.transcriptionApiKey = '';
        }
        this._customApi = next;
        this._connectionError = '';
    }

    async _downloadAsr() {
        this._asr = { supported: true, busy: true };
        this._connectionError = '';
        try {
            this._asr = await cheatingDaddy.installTinyAsr();
        } catch (error) {
            this._asr = { supported: true, error: error.message };
        }
    }

    _renderCustomApiMode() {
        const nvidia = isNvidiaApi(this._customApi.baseUrl);
        const mode = this._customApi.transcriptionMode;
        return html`
            <div class="config-body" ?hidden=${this._configTab !== 'Response'}>
            <div class="form-group">
                <label class="form-label" for="custom-url">API base URL</label>
                <input id="custom-url" type="url" placeholder="http://localhost:1234/v1" .value=${this._customApi.baseUrl}
                    @input=${e => this._updateCustomApi('baseUrl', e.target.value)} ?disabled=${this._connecting} />
            </div>
            <div class="form-group">
                <label class="form-label" for="custom-key">${nvidia ? 'NVIDIA API key' : 'API key'}</label>
                <input id="custom-key" type="password" autocomplete="off" placeholder=${nvidia ? 'Required' : 'Optional'} .value=${this._customApi.apiKey}
                    @input=${e => this._updateCustomApi('apiKey', e.target.value)} ?disabled=${this._connecting} />
                ${nvidia ? html`<div class="form-hint"><button class="mode-link" @click=${() => this.onExternalLink('https://build.nvidia.com/')}>
                    Get an NVIDIA API key
                </button></div>` : ''}
            </div>
            <div class="form-group">
                <label class="form-label" for="custom-model">Response model ID</label>
                <input id="custom-model" type="text" placeholder="Model ID from your server" .value=${this._customApi.model}
                    @input=${e => this._updateCustomApi('model', e.target.value)} ?disabled=${this._connecting} />
            </div>
            </div>
            <div class="config-body" ?hidden=${this._configTab !== 'Screen'}>
                    <div class="form-group">
                        <label class="form-label" for="vision-url">Screen analysis API base URL</label>
                        <input id="vision-url" type="url" placeholder="Use response API" .value=${this._customApi.visionBaseUrl}
                            @input=${e => this._updateCustomApi('visionBaseUrl', e.target.value)} ?disabled=${this._connecting} />
                        <div class="form-hint">Use an OpenAI-compatible vision API. For screen analysis alone, fill in only this section.</div>
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="vision-key">Screen analysis API key</label>
                        <input id="vision-key" type="password" autocomplete="off" .value=${this._customApi.visionApiKey}
                            placeholder=${this._customApi.visionBaseUrl ? 'Optional for keyless providers' : 'Use response API key'}
                            @input=${e => this._updateCustomApi('visionApiKey', e.target.value)} ?disabled=${this._connecting} />
                    </div>
                    <div class="form-group">
                        <label class="form-label" for="custom-vision-model">Screen analysis model ID</label>
                        <input id="custom-vision-model" type="text" .value=${this._customApi.visionModel}
                            placeholder=${this._customApi.visionBaseUrl ? 'Required for a separate API' : 'Use response model'}
                            @input=${e => this._updateCustomApi('visionModel', e.target.value)} ?disabled=${this._connecting} />
                    </div>
            </div>
            <div class="config-body" ?hidden=${this._configTab !== 'Speech'}>
            <div class="form-group">
                <label class="form-label" for="speech-engine">Speech recognition</label>
                <select id="speech-engine" .value=${mode} ?disabled=${this._connecting || this._asr.busy}
                    @change=${e => this._updateCustomApi('transcriptionMode', e.target.value)}>
                    <option value="cloud">Cloud · configured API</option>
                    <option value="hybrid" ?disabled=${this._asr.supported === false}>Hybrid · TinyASR + cloud backup</option>
                    <option value="tinyasr" ?disabled=${this._asr.supported === false}>TinyASR · local transcription only</option>
                </select>
                ${mode !== 'cloud' ? html`
                    <div class="form-hint">${mode === 'hybrid'
                        ? 'English audio stays on this PC unless TinyASR fails. Your backup API then receives audio until the session ends.'
                        : 'English audio stays on this PC, even if TinyASR fails.'}
                        Transcripts go to your response API.</div>
                    <div class="form-hint ${this._asr.installed ? 'verified' : ''}" role="status">${this._asr.installed
                        ? this._asr.bundled ? '✓ English included and verified · TinyASR + Silero VAD' : '✓ English model verified · TinyASR + Silero VAD'
                        : this._asr.checking ? 'Checking English speech files…'
                        : this._asr.supported === false ? 'Requires Windows x64.'
                        : this._asr.busy ? 'Downloading and verifying English speech files…'
                        : html`<button type="button" class="mode-link" @click=${this._downloadAsr} ?disabled=${this._connecting}>
                            Repair English speech files (up to 34 MiB)</button>`}</div>
                    ${this._asr.error ? html`<div role="alert">${this._asr.error}</div>` : ''}
                ` : ''}
            </div>
            ${mode === 'tinyasr' ? '' : html`
            <div class="form-group">
                <label class="form-label" for="custom-transcription">${mode === 'hybrid' ? 'Backup model ID' : 'Transcription model ID'}</label>
                <input id="custom-transcription" type="text" placeholder=${mode === 'hybrid' ? 'whisper-large-v3-turbo' : 'Optional'} .value=${this._customApi.transcriptionModel}
                    @input=${e => this._updateCustomApi('transcriptionModel', e.target.value)} ?disabled=${this._connecting} />
                ${mode === 'cloud' ? html`<div class="form-hint">For Groq, use whisper-large-v3-turbo. Leave the model blank to turn voice off.</div>` : ''}
            </div>
            <div class="form-group">
                <label class="form-label" for="transcription-url">${mode === 'hybrid' ? 'Backup' : 'Transcription'} API base URL</label>
                <input id="transcription-url" type="url" placeholder="https://api.groq.com/openai/v1" .value=${this._customApi.transcriptionBaseUrl}
                    @change=${e => this._updateCustomApi('transcriptionBaseUrl', e.target.value)} ?disabled=${this._connecting} />
                ${mode === 'cloud' ? html`<div class="form-hint">Leave blank to use the response API and its key for transcription.</div>` : ''}
            </div>
            <div class="form-group">
                <label class="form-label" for="transcription-key">${mode === 'hybrid' ? 'Backup' : 'Transcription'} API key</label>
                <input id="transcription-key" type="password" placeholder="Paste your Groq or other transcription key"
                    .value=${this._customApi.transcriptionApiKey} ?disabled=${this._connecting}
                    @input=${e => this._updateCustomApi('transcriptionApiKey', e.target.value)} />
            </div>
            `}
            </div>
        `;
    }

    _renderLocalMode() {
        return html`
            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">Language model</span>
                        <span class="config-summary-description">Local GGUF model</span>
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <label class="form-label" for="local-model">Model</label>
                        <select id="local-model"
                            .value=${this._useCustomLocalLlmModel ? 'custom' : this._localLlmModel}
                            @change=${event => this._selectLocalLlmModel(event.target.value)}
                        >
                            ${LOCAL_LLM_PRESETS.map(preset => html`<option value=${preset.value}
                                ?selected=${!this._useCustomLocalLlmModel && preset.value === this._localLlmModel}>${preset.label}</option>`)}
                            <option value="custom" ?selected=${this._useCustomLocalLlmModel}>Custom Hugging Face model or local GGUF…</option>
                        </select>
                        ${
                            this._useCustomLocalLlmModel
                                ? html`
                                      <input
                                          type="text"
                                          placeholder="owner/repository:quant or /absolute/model.gguf"
                                          .value=${this._localLlmModel}
                                          @input=${event => this._saveLocalLlmModel(event.target.value)}
                                      />
                                  `
                                : ''
                        }
                        <div class="form-hint">Sizes include the vision model. Q4 uses less memory; Q8 preserves more quality.</div>
                    </div>
                </div>
            </details>

            <details class="config-section">
                <summary class="config-summary">
                    <span class="config-summary-text">
                        <span class="config-summary-title">Transcription</span>
                        <span class="config-summary-description">Whisper speech-to-text model</span>
                    </span>
                    ${this._renderConfigChevron()}
                </summary>
                <div class="config-content">
                    <div class="form-group">
                        <div class="whisper-label-row">
                            <label class="form-label">Whisper Model</label>
                            ${this.whisperDownloading ? html`<div class="whisper-spinner"></div>` : ''}
                        </div>
                        <select .value=${this._whisperModel} @change=${e => this._saveWhisperModel(e.target.value)}>
                            <option value="tiny.en" ?selected=${this._whisperModel === 'tiny.en'}>Tiny English (75 MB, fastest)</option>
                            <option value="base.en" ?selected=${this._whisperModel === 'base.en'}>Base English (142 MB)</option>
                            <option value="small.en" ?selected=${this._whisperModel === 'small.en'}>Small English (466 MB, most accurate)</option>
                        </select>
                        <div class="form-hint">${this.whisperDownloading ? 'Downloading model...' : 'Downloaded automatically on first use'}</div>
                    </div>
                </div>
            </details>

        `;
    }

    _openSetup(tab = 'Response') {
        if (this._connecting || this.downloadProgress.active) return;
        this._savedMode = this._mode;
        this._savedApi = this._customApi;
        this._connectionError = '';
        this._configTab = tab;
        this._editing = true;
        this.updateComplete.then(() => this.shadowRoot.querySelector('.unified-page')?.scrollTo(0, 0));
    }

    closeSetup() {
        if (!this._editing || this._connecting) return;
        this._showLocalHelp = false;
        this._customApi = this._savedApi;
        this._mode = this._savedMode;
        this._connectionError = '';
        this._editing = false;
    }

    async _finishSetup() {
        if (this._connecting || this._asr.busy) return;
        this._connecting = true;
        try {
            if (this._mode === 'custom-api') {
                if (isNvidiaApi(this._customApi.baseUrl)) {
                    this._updateCustomApi('model', this._customApi.model.trim().toLowerCase());
                }
                const result = await cheatingDaddy.storage.setCredentials({ customApi: this._customApi });
                if (!result.success) throw new Error('Could not save connection settings.');
                this._savedApi = this._customApi;
            } else {
                this._customApi = this._savedApi;
            }
            if (this._mode !== this._savedMode) {
                const result = await cheatingDaddy.storage.updatePreference('providerMode', this._mode);
                if (!result.success) throw new Error('Could not save provider.');
            }
            this._connectionError = '';
            this._editing = false;
        } catch (error) {
            this._connectionError = error.message || 'Could not save connection settings.';
        } finally {
            this._connecting = false;
        }
    }

    _renderSetup() {
        const custom = this._mode === 'custom-api';
        const local = this._mode === 'local';
        const providers = { 'custom-api': 'Custom API', byok: 'Gemini & Groq', openrouter: 'OpenRouter', local: 'Local AI' };
        return html`
            <div class="page-head">
                <button class="group-title" @click=${this.closeSetup} title="Back to Home" aria-label="Back to Home">${icon('back', 20)} AI connection</button>
                <button class="plain primary" @click=${this._finishSetup} ?disabled=${this._asr.busy || this._connecting}>
                    ${icon('check', 16)} ${custom ? 'Save' : 'Done'}
                </button>
            </div>
            ${this._connectionError ? html`<div role="alert">${this._connectionError}</div>` : ''}
            <div class="form-group provider">
                <div class="group-title">
                    <label class="form-label" for="provider">Provider</label>
                    ${local ? html`<button class="help-btn" @click=${this._openLocalHelp} aria-label="Local AI help">${icon('help')}</button>` : ''}
                </div>
                <select id="provider" .value=${this._mode} ?disabled=${this._connecting || this._asr.busy}
                    @change=${e => this._selectMode(e.target.value)}>
                    ${Object.entries(providers).map(([key, label]) => html`<option value=${key} ?selected=${key === this._mode}>${label}</option>`)}
                </select>
            </div>
            ${custom ? html`<div class="config-tabs" role="group" aria-label="API settings">
                ${['Response', 'Speech', 'Screen'].map(tab => html`
                    <button aria-pressed=${this._configTab === tab} @click=${() => { this._configTab = tab; }}>${tab}</button>`)}
            </div>${this._renderCustomApiMode()}` : ''}
            ${this._mode === 'byok' ? this._renderByokMode() : ''}
            ${this._mode === 'openrouter' ? this._renderOpenRouterMode() : ''}
            ${local ? this._renderLocalMode() : ''}
        `;
    }

    _select(label, choices, value, handler) {
        return html`<select class="native-select" aria-label=${label} @change=${handler} ?disabled=${this._connecting}
            .value=${value}>${choices.map(item => html`<option value=${item.value} ?selected=${value === item.value}>${item.name}</option>`)}</select>`;
    }

    _renderHome() {
        const api = this._customApi;
        const custom = this._mode === 'custom-api';
        const engine = custom ? api.transcriptionMode : 'cloud';
        const screenOnly = custom && engine === 'cloud' && api.visionBaseUrl.trim()
            && !api.baseUrl.trim() && !api.apiKey.trim() && !api.model.trim() && !api.transcriptionModel.trim();
        const needScreen = custom && api.visionBaseUrl.trim() && !api.visionModel.trim();
        const route = {
            'custom-api': [screenOnly ? 'Screen only' : api.model, api.transcriptionModel.trim() || 'Off'],
            openrouter: [this._openRouterModel, 'Whisper via OpenRouter'],
            byok: [this._groqKey ? this._groqModel : this._geminiLiveModel, 'Gemini Live'],
            local: [this._localLlmModel, 'Whisper · ' + this._whisperModel],
        }[this._mode];
        const model = route[0]?.trim().split('/').pop().replace(/^nemotron-([\d.]+)-lightning-30b-a3b$/i, 'Nemotron $1 Lightning 30B A3B');
        const missing = !model || (this._mode === 'byok' && !this._geminiKey.trim()) ||
            (custom && !screenOnly && (!api.baseUrl.trim() || (isNvidiaApi(api.baseUrl) && !api.apiKey.trim()))) ||
            (this._mode === 'openrouter' && !this._openRouterKey.trim());
        const checkingSpeech = engine !== 'cloud' && (this._asr.checking || this._asr.busy);
        const incompatibleLanguage = engine !== 'cloud' && !this.selectedLanguage.startsWith('en');
        const needSpeech = (engine !== 'cloud' && !checkingSpeech && !this._asr.installed) ||
            (engine === 'hybrid' && (!api.transcriptionModel.trim() || !api.transcriptionBaseUrl.trim())) ||
            (custom && engine !== 'tinyasr' && api.transcriptionApiKey.trim() && !api.transcriptionBaseUrl.trim());
        const speech = needSpeech ? 'Finish setup' : engine === 'cloud' ? route[1] : checkingSpeech ? 'Checking…' : 'TinyASR';
        const setupTab = missing ? 'Response' : needSpeech ? 'Speech' : needScreen ? 'Screen' : null;
        const lang = languages.find(l => l.value === this.selectedLanguage)?.name || this.selectedLanguage;
        const audio = audioInputs.find(a => a.value === this._audioMode)?.name;
        const label = (name, title) => html`<span class="tile">${icon(name)}</span><span class="row-label">${title}</span>`;
        const profile = profiles.find(p => p.value === this.selectedProfile)?.name || 'Job Interview';
        return html`
            <div class="page-head">
                <h2 class="page-title">Home</h2>
                <button class="plain" @click=${() => this._openSetup()}>${icon('customize', 16)} AI connection</button>
            </div>
            <section class="hero">
                ${waves}
                <div class="eyebrow">Session profile</div>
                <label class="profile-name">${profile} ${icon('down', 21)}
                    ${this._select('Session profile', profiles, this.selectedProfile, this._handleProfileChange)}
                </label>
                ${setupTab ? html`<button class="start-button" @click=${() => this._openSetup(setupTab)}>
                    ${missing ? 'Set up AI' : needSpeech ? 'Set up speech' : 'Set up screen'} ${icon('next', 16)}</button>`
                    : this._renderStartButton(checkingSpeech, incompatibleLanguage)}
            </section>
            ${this._connectionError ? html`<div role="alert">${this._connectionError}</div>` : ''}
            ${incompatibleLanguage ? html`<div role="alert">
                TinyASR needs English. Change the speech language below or select Cloud in Speech.</div>` : ''}
            <section>
                <div class="section-head">
                    <h3 class="setup-title">Session setup</h3>
                    <button class="mode-link" @click=${this.onCustomize}>${icon('pen', 15)} Edit instructions</button>
                </div>
                <div class="rows">
                    <button class="row" title=${route[0] || 'Choose a model'} @click=${() => this._openSetup()}>
                        ${label('model', 'Response model')}<span class="row-value">${missing ? 'Set up connection' : model}</span>${icon('next', 15)}
                    </button>
                    <button class="row" @click=${() => this._openSetup('Speech')}>
                        ${label('speech', 'Transcription')}<span class="row-value">${speech}</span>
                        ${engine !== 'cloud' ? html`<span class="tag">${engine === 'hybrid' ? 'Hybrid' : 'Local'}</span>` : ''}${icon('next', 15)}
                    </button>
                    <label class="row">${label('speaker', 'Audio source')}<span class="row-value">${audio}</span>${icon('down', 15)}
                        ${this._select('Audio source', audioInputs, this._audioMode, async e => {
                            const source = e.target.value;
                            const saved = await cheatingDaddy.storage.updatePreference('audioMode', source);
                            if (saved.success) this._audioMode = source;
                            else this._connectionError = 'Could not save audio source.';
                        })}
                    </label>
                    <label class="row">${label('globe', 'Speech language')}<span class="row-value">${lang}</span>${icon('down', 15)}
                        ${this._select('Speech language', languages, this.selectedLanguage, e => this.onLanguageChange(e.target.value))}
                    </label>
                    ${custom ? html`<button class="row" title=${api.visionModel || 'Screen analysis'} @click=${() => this._openSetup('Screen')}>
                        ${label('screen', 'Screen analysis')}
                        <span class="row-value">${needScreen ? 'Finish setup' : api.visionModel.trim().split('/').pop() || 'Use response model'}</span>
                        ${icon('next', 15)}
                    </button>` : ''}
                </div>
            </section>`;
    }

    render() {
        return html`<div class="unified-page"><div class="unified-wrap ${this._editing ? 'edit' : ''}">
            ${!this._loaded ? html`<div class="muted" role="status">Loading settings…</div>` : this._editing ? this._renderSetup() : this._renderHome()}
        </div></div>
        ${this._mode === 'local' && this._showLocalHelp ? this._renderLocalHelp(icon('close')) : ''}`;
    }

    _renderLocalHelp(closeIcon) {
        return html`
            <div class="help-dialog-backdrop" @click=${this._closeLocalHelp}>
                <section class="help-dialog" role="dialog" aria-modal="true" aria-labelledby="local-help-title" @click=${this._handleHelpDialogClick}>
                    <div class="help-dialog-header">
                        <div id="local-help-title" class="help-dialog-title">Local AI setup</div>
                        <button class="help-btn" @click=${this._closeLocalHelp} aria-label="Close Local AI help">${closeIcon}</button>
                    </div>

                    <div class="help-content">
                        <div class="help-section">
                            <div class="help-section-title">Native local AI</div>
                            <div class="help-section-text">
                                Cheatcode-Ai runs llama.cpp and whisper.cpp directly. Everything stays on your computer — no external AI service or
                                Ollama installation is required.
                            </div>
                        </div>

                        <div class="help-section">
                            <div class="help-section-title">Automatic setup</div>
                            <div class="help-section-text">
                                The correct native runners, selected Whisper model, and language model are downloaded and checksum-verified on first
                                use. They are stored in the app's config directory.
                            </div>
                        </div>

                        <div class="help-section">
                            <div class="help-section-title">Default model</div>
                            <div class="help-models">
                                <div class="help-model">
                                    <span class="help-model-name">Qwen3.5 4B Q4_K_M</span><span>About 2.7 GB — balanced local quality and speed</span>
                                </div>
                            </div>
                        </div>

                        <div class="help-section">
                            <div class="help-section-title">Whisper</div>
                            <div class="help-section-text">
                                The selected whisper.cpp model is downloaded automatically once and kept in the config directory.
                            </div>
                        </div>

                        <hr class="help-divider" />

                        <div class="help-section">
                            <div class="help-section-title">Computer hanging or slow?</div>
                            <div class="help-section-text">
                                Running models locally uses a lot of RAM and CPU. If your computer slows down or freezes, it's likely the LLM. Switch
                                to Gemini &amp; Groq to use a hosted provider.
                            </div>
                        </div>

                        <button
                            class="help-cloud-btn"
                            @click=${() => {
                                this._closeLocalHelp();
                                this._selectMode('byok');
                            }}
                        >
                            Switch to Gemini &amp; Groq
                        </button>
                    </div>
                </section>
            </div>
        `;
    }
}

customElements.define('main-view', MainView);
