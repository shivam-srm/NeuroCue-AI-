import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { unifiedPageStyles } from './sharedPageStyles.js';
import { profiles, icon } from './dashboard.js';
import { extractResume } from './resumeImport.js';

const resumeLimit = 12000;

function enabledProfiles(ids) {
    return profiles.filter(p => ids.includes(p.value)).map(p => p.name).join(', ');
}

export class AICustomizeView extends LitElement {
    static styles = [
        unifiedPageStyles,
        css`
            .unified-wrap { gap: 17px; }
            h2, h3 { margin: 0; }
            h3, .title { font-size: 15px; font-weight: 600; }
            .intro { color:var(--text-muted); margin-top: 5px; font-size: 13px; }
            .options { display:grid; grid-template-columns:repeat(12, minmax(0, 1fr)); gap:9px; margin-top:10px; }
            .profile {
                grid-column:span 4; min-width:0;
                display:flex; align-items:center; gap:10px; text-align:left; font-size:13px; font-weight:530;
                min-height: 56px; padding: 10px 12px; background:var(--bg-surface); color:var(--text-secondary);
                border-radius:11px; border:1px solid var(--border); transition:background .15s;
            }
            .profile:nth-child(n+4) { grid-column:span 3; }
            .profile svg { color: var(--text-muted); }
            .profile:hover { background: var(--bg-elevated); }
            .profile[aria-pressed=true] { border-color:var(--accent); background:var(--tint); color:var(--text-primary); }
            .profile[aria-pressed=true] svg { color:var(--accent); }
            .check { display:flex; margin-left:auto; }
            .editor { display:flex; flex-direction:column; flex:1; gap:10px; }
            .title, .meta { display:flex; align-items:center; justify-content:space-between; gap: 10px; }
            .title span { font-weight:450; }
            .saved { display:flex; gap:5px; align-items:center; color:light-dark(#087465,#72ddc6); font-size:12px; }
            textarea.control { flex:1; min-height:128px; padding:14px; background:var(--bg-surface); border-radius:12px;
                font-size:14px; line-height:1.6; resize:none; }
            .meta { font-size:12px; color:var(--text-muted); }
            .meta span:last-child { white-space:nowrap; font-variant-numeric:tabular-nums; }
            #resume-open, .action, .resume-actions, .use, .source { display:flex; align-items:center; gap:9px; }
            #resume-open {
                gap:12px; padding:11px 14px; background:var(--bg-surface); border:1px solid var(--border); color:var(--text-primary);
                border-radius:12px; text-align:left; font-size:14px; font-weight:600; min-width:0;
            }
            #resume-open *, .action *, .use { cursor:pointer; }
            #resume-open:hover, .action:hover { background:var(--bg-elevated); border-color:var(--border-strong); }
            .symbol { display:grid; place-items:center; width:34px; height:34px; color:var(--accent); background:var(--tint); border-radius:9px; }
            .resume-summary { display:grid; gap:2px; flex:1; min-width:0; }
            #resume-name { font-size:14px; font-weight:600; color:inherit; }
            .resume-summary .form-help, .source .form-help { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:400; }
            .resume-link { display:flex; align-items:center; gap:6px; color:var(--accent); font-size:13px; white-space:nowrap; }
            #resume-editor {
                width:min(628px, 94vw); max-height:94vh; padding:0; border:1px solid var(--border-strong); border-radius:18px;
                background:var(--bg-app); color:var(--text-primary); box-shadow:0 20px 75px #0005;
                scrollbar-width:thin; scrollbar-color:var(--border-strong) transparent;
            }
            #resume-editor::backdrop { background:#060a1999; }
            .resume-form { padding:20px 22px 14px; display:grid; grid-template-columns:minmax(0,1fr); gap:12px; }
            .resume-form h3 { font-size:20px; letter-spacing:-.45px; }
            .resume-form .title { font-size:13px; }
            .source { padding:10px; border:1px dashed var(--border-strong); background:var(--bg-surface); border-radius:11px; }
            .action {
                font-weight:560; font-size:13px; padding:8px 13px; white-space:nowrap; color:var(--text-primary);
                background:var(--bg-surface); border:1px solid var(--border-strong); border-radius:8px;
            }
            .action:disabled { opacity:.55; cursor:not-allowed; }
            #resume-save { margin-left:2px; background:#425ada; border-color:#5975ff; color:white; }
            #resume-save:hover:enabled { background:#394dc1; }
            .resume-actions { justify-content:flex-end; flex-wrap:wrap; border-top:1px solid var(--border); padding-top:14px; }
            .resume-actions .remove { background:transparent; border-color:transparent; margin-right:auto; }
            .resume-actions .remove:hover { background:#e0536215; }
            .remove, #resume-error, .too-long { color:light-dark(#a6153a,#ffacb4); }
            .resume-form #resume-text { height:clamp(110px, 27vh, 320px); min-height:0; padding:10px 13px; margin-top:-5px; font-size:13px; }
            .use { width:fit-content; font-size:13px; font-weight:600; }
            #resume-use {
                cursor:pointer; appearance:none; width:33px; height:19px; padding:3px; margin:0;
                background:light-dark(#747c8e,#525c6f); border-radius:11px;
            }
            #resume-use:checked { background:#425ada; }
            #resume-use::before { content:''; display:block; width:13px; height:13px; border-radius:50%; background:white; }
            #resume-use:checked::before { transform:translateX(14px); }
            .privacy { line-height:1.5; }
            .privacy strong { color:var(--text-secondary); display:block; font-weight:550; }
            @media (max-height: 575px) {
                .unified-wrap { gap:12px; }
                .profile { min-height:46px; padding-block:6px; }
                .resume-form { padding:14px 17px; gap:9px; }
                #context { min-height:94px; }
            }
            @media (max-width: 1040px) {
                .profile { gap:7px; padding-inline:10px; }
                .profile[aria-pressed=true] > svg { display:none; }
                .check { order:-1; margin:0; width:19px; justify-content:center; }
            }
            @media (max-width: 890px) {
                .profile { gap:6px; padding-inline:8px; font-size:12px; }
                .profile span { min-width:0; overflow-wrap:anywhere; }
                .check { width:16px; flex-shrink:0; }
                .profile svg { width:16px; }
            }
        `,
    ];

    static properties = {
        selectedProfile: { type: String },
        onProfileChange: { type: Function },
        _context: { state: true },
        _status: { state: true },
        _resume: { state: true },
        _draft: { state: true },
        _resumeBusy: { state: true },
        _resumeError: { state: true },
        _confirmRemove: { state: true },
    };

    constructor() {
        super();
        this._loadFromStorage();
    }

    async _loadFromStorage() {
        try {
            const prefs = await cheatingDaddy.storage.getPreferences();
            this._context = prefs.customPrompt || '';
            const resume = prefs.resume;
            if (typeof resume?.text === 'string' && resume.text.trim()) {
                const ids = Array.isArray(resume.profiles) ? resume.profiles : [];
                this._resume = {
                    text: resume.text,
                    name: resume.name || 'Pasted resume',
                    profiles: profiles.filter(p => ids.includes(p.value)).map(p => p.value),
                };
            }
        } catch {
            this._status = 'Could not load instructions';
        }
    }

    async _saveContext(value) {
        this._context = value;
        this._status = 'Saving…';
        const result = await cheatingDaddy.storage.updatePreference('customPrompt', value).catch(() => null);
        if (this._context === value) this._status = result?.success ? 'Saved' : 'Save failed';
    }

    async _openResume() {
        this._resumeError = '';
        this._confirmRemove = false;
        this._draft = this._resume ? { ...this._resume } : { text: '', name: 'Pasted resume', profiles: [this.selectedProfile] };
        await this.updateComplete;
        this.shadowRoot.querySelector('#resume-editor').showModal();
    }

    _closeResume(event) {
        event?.preventDefault();
        if (this._resumeBusy === 'saving') return;
        this.shadowRoot.querySelector('#resume-editor').close();
        this._resumeBusy = '';
        this._draft = null;
    }

    _editResume(fields) {
        this._resumeError = '';
        this._confirmRemove = false;
        this._draft = { ...this._draft, ...fields };
    }

    async _importResume(event) {
        const file = event.target.files[0];
        if (!file || this._resumeBusy) return;
        event.target.value = '';
        this._resumeBusy = 'reading';
        this._resumeError = '';
        this._confirmRemove = false;
        const draft = this._draft;
        try {
            const text = await extractResume(file);
            // Cancelling during extraction must not replace a newly opened draft.
            if (this._draft !== draft) return;
            this._resumeBusy = '';
            this._editResume({ text, name: file.name });
        } catch (error) {
            if (this._draft !== draft) return;
            this._resumeBusy = '';
            this._resumeError = error.message || 'Could not read this file. Paste your resume text instead.';
        }
    }

    async _saveResume(remove = false) {
        const text = this._draft.text.trim();
        if (this._resumeBusy || (!remove && (!text || text.length > resumeLimit))) return;
        const value = remove ? null : { ...this._draft, text };
        this._resumeBusy = 'saving';
        this._resumeError = '';
        const result = await cheatingDaddy.storage.updatePreference('resume', value).catch(() => null);
        this._resumeBusy = '';
        if (!result?.success) {
            this._resumeError = 'Could not save resume changes. Please try again.';
            return;
        }
        this._resume = value;
        this._closeResume();
    }

    _renderResumeEditor() {
        const { name, text, profiles: ids } = this._draft;
        const count = text.trim().length;
        const over = count > resumeLimit;
        const current = profiles.find(p => p.value === this.selectedProfile);
        const enabled = ids.includes(this.selectedProfile);
        const others = enabledProfiles(ids.filter(id => id !== this.selectedProfile));
        const error = this._resumeError || (over ? 'Shorten the text to 12,000 characters before saving.' : '');
        return html`<section class="resume-form">
            <h3 id="resume-title">${this._resume ? 'Edit resume' : 'Add resume'}</h3>
            <div class="source">
                <input hidden id="resume-file" type="file" accept=".pdf,.docx,.txt" @change=${this._importResume}>
                <button class="action" id="resume-upload" ?disabled=${!!this._resumeBusy}
                    @click=${() => this.shadowRoot.querySelector('#resume-file').click()}>
                    ${icon('upload', 16)} ${this._resumeBusy === 'reading' ? 'Reading…' : 'Upload file'}
                </button>
                <span class="form-help" title=${name}>${name === 'Pasted resume' ? 'PDF, DOCX or TXT · Up to 5 MB' : name}</span>
            </div>
            <div class="title">
                <label for="resume-text">Resume text</label>
                <span class="form-help ${over ? 'too-long' : ''}">${count.toLocaleString()} / 12,000</span>
            </div>
            <textarea id="resume-text" class="control" spellcheck="false" aria-invalid=${over} ?disabled=${!!this._resumeBusy}
                placeholder="Paste your resume here or review the text from your file."
                .value=${text} @input=${e => this._editResume({ text: e.target.value })}></textarea>
            ${error ? html`<div role="alert" class="form-help" id="resume-error">${error}</div>` : ''}
            <label class="use">
                <input type="checkbox" role="switch" id="resume-use" .checked=${enabled} ?disabled=${!!this._resumeBusy}
                    @change=${e => this._editResume({
                        profiles: e.target.checked ? [...ids, this.selectedProfile] : ids.filter(id => id !== this.selectedProfile),
                    })}>
                Use for ${current?.name || 'this profile'}
            </label>
            <div class="privacy form-help">
                ${others ? html`<strong>Also enabled for ${others}.</strong>` : ''}
                Saved on this device. Your AI provider receives this text for enabled profiles.
                Remove any contact details you prefer to keep private.
            </div>
            ${this._confirmRemove ? html`
                <div class="resume-actions">
                    <span class="form-help">Remove from all profiles?</span>
                    <button class="action" @click=${() => { this._confirmRemove = false; }}>Keep resume</button>
                    <button class="action remove" id="resume-confirm-remove" ?disabled=${!!this._resumeBusy}
                        @click=${() => this._saveResume(true)}>Remove</button>
                </div>` : html`
                <div class="resume-actions">
                    ${this._resume ? html`<button class="action remove" id="resume-remove" ?disabled=${!!this._resumeBusy}
                        @click=${() => { this._confirmRemove = true; }}>Remove</button>` : ''}
                    <button class="action" id="resume-cancel" @click=${this._closeResume} ?disabled=${this._resumeBusy === 'saving'}>Cancel</button>
                    <button class="action" id="resume-save" ?disabled=${!!this._resumeBusy || !count || over}
                        @click=${() => this._saveResume()}>${icon('check', 16)} ${enabled ? 'Save & use' : 'Save'}</button>
                </div>`}
        </section>`;
    }

    render() {
        const active = this._resume && enabledProfiles(this._resume.profiles);
        const resumeSummary = this._resume
            ? (active ? 'Enabled for ' + active : 'Saved on this device · No profiles enabled')
            : 'Add a file or paste text for this profile';
        const example = this.selectedProfile === 'fullstack-ai'
            ? 'Describe your stack, projects, responsibilities and preferred programming language.'
            : this.selectedProfile === 'interview'
                ? 'Add your target role, relevant experience and how you want the answers to sound.'
                : 'Add background, key terms and how you want the answers to sound.';
        return html`
            <div class="unified-page"><div class="unified-wrap">
                <header>
                    <h2 class="page-title">Customize AI</h2>
                    <div class="intro">Choose how Cheatcode-Ai responds in your next session.</div>
                </header>
                <section>
                    <h3>Session profile</h3>
                    <div class="options" role="group" aria-label="Session profile">
                        ${profiles.map(p => html`<button class="profile" aria-pressed=${p.value === this.selectedProfile}
                            @click=${() => this.onProfileChange(p.value)}>
                            ${icon(p.value, 19)}<span>${p.name}</span>
                            ${p.value === this.selectedProfile ? html`<span class="check">${icon('check', 16)}</span>` : ''}
                        </button>`)}
                    </div>
                </section>
                <button id="resume-open" aria-haspopup="dialog" ?disabled=${this._context === undefined} @click=${this._openResume}>
                    <span class="symbol">${icon('resume', 19)}</span>
                    <span class="resume-summary">
                        <span id="resume-name" class="form-help">Resume${this._resume ? ' · ' + this._resume.name : ''}</span>
                        <span class="form-help" title=${resumeSummary}>${resumeSummary}</span>
                    </span>
                    <span class="resume-link">${icon(this._resume ? 'pen' : 'plus', 16)} ${this._resume ? 'Edit' : 'Add resume'}</span>
                </button>
                <dialog id="resume-editor" aria-labelledby="resume-title" @cancel=${this._closeResume}>
                    ${this._draft ? this._renderResumeEditor() : ''}
                </dialog>
                <section class="editor">
                    <div class="title">
                        <label for="context">Custom instructions</label>
                        <span class=${this._status === 'Saved' ? 'saved' : 'form-help'} role="status">
                            ${this._status === 'Saved' ? icon('check', 15) : ''}${this._status || 'Optional'}
                        </span>
                    </div>
                    <textarea id="context" class="control" placeholder=${example} .value=${this._context || ''}
                        ?disabled=${this._context === undefined} @input=${e => this._saveContext(e.target.value)}></textarea>
                    <div class="meta"><span>Shared across profiles and sent to your AI provider at session start.</span>
                        <span>${(this._context || '').length.toLocaleString()} characters</span></div>
                </section>
            </div></div>`;
    }
}

customElements.define('ai-customize-view', AICustomizeView);
