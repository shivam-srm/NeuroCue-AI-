// Run with Node so Chromium has released its profile locks before cleanup on Windows.
if (!process.type) {
    const { spawnSync } = require('node:child_process');
    const fs = require('node:fs');
    const path = require('node:path');
    const profile = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'cheatcode-dashboard-'));
    try {
        const env = { ...process.env, CHEATCODE_TEST_PROFILE: profile };
        delete env.ELECTRON_RUN_AS_NODE;
        const result = spawnSync(require('electron'), [__filename, '--user-data-dir=' + profile], {
            stdio: 'inherit',
            windowsHide: true,
            env,
            timeout: 35000,
        });
        if (result.error) throw result.error;
        process.exitCode = result.status ?? 1;
    } finally {
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    }
} else if (process.type === 'renderer') {
    // Sandboxed preload. The renderer gets only the small IPC fixture it needs.
    const { contextBridge } = require('electron');
    const preferences = { providerMode: 'custom-api', fontSize: 'medium', resume: null };
    const credentials = {};
    const reads = {
        'storage:get-config': { onboarded: true },
        'storage:get-preferences': preferences,
        'storage:get-credentials': credentials,
        'storage:get-api-key': '',
        'storage:get-groq-api-key': '',
        'storage:get-keybinds': null,
        'storage:get-all-sessions': [],
    };
    const ipcRenderer = {
        on() {},
        send() {},
        removeAllListeners() {},
        async invoke(channel, key, value) {
            if (channel === 'get-app-version') return '0.0.0';
            if (channel === 'tinyasr-state') return { supported: true, installed: true, bundled: true };
            if (Object.hasOwn(reads, channel)) return { success: true, data: reads[channel] };
            if (channel === 'storage:update-preference') preferences[key] = value;
            else if (channel === 'storage:set-credentials') Object.assign(credentials, key);
            else throw new Error('Unexpected dashboard IPC ' + channel);
            return { success: true };
        },
    };
    contextBridge.exposeInMainWorld('process', { platform: process.platform });
    contextBridge.exposeInMainWorld('require', name => {
        if (name !== 'electron') throw new Error('Unexpected module ' + name);
        return { ipcRenderer };
    });
} else {
    const { app, BrowserWindow } = require('electron');
    const path = require('node:path');
    if (!process.env.CHEATCODE_TEST_PROFILE) throw new Error('Use npm run test:dashboard');
    app.setPath('userData', process.env.CHEATCODE_TEST_PROFILE);
    const fail = error => {
        console.error(error);
        app.exit(1);
    };
    setTimeout(() => fail('Dashboard test timed out'), 25000);
    app.whenReady().then(async () => {
        const win = new BrowserWindow({
            show: false,
            frame: false,
            webPreferences: { partition: 'dashboard-test', preload: __filename, sandbox: true, contextIsolation: true, backgroundThrottling: false },
        });
        const wc = win.webContents;
        wc.session.setPermissionRequestHandler((_, __, reply) => reply(false));
        wc.session.webRequest.onBeforeRequest(({ url }, reply) => reply({ cancel: !url.startsWith('file:') }));
        wc.setWindowOpenHandler(() => ({ action: 'deny' }));
        wc.on('preload-error', (_, file, error) => fail(error));
        wc.on('console-message', ({ level, message }) => {
            if (level === 'error' && !message.includes('ERR_BLOCKED_BY_CLIENT')) fail(message);
        });
        for (const [width, height] of [
            [920, 636],
            [620, 400],
        ]) {
            win.setContentSize(width, height);
            await win.loadFile(path.resolve(__dirname, '../src/index.html'));
            await wc.executeJavaScript(`(${exerciseDashboard})(${width}, ${JSON.stringify(resumeFixtures())})`);
            console.log(`Dashboard checks passed at ${width}px.`);
        }
        app.exit(0);
    }).catch(fail);
}

// Build tiny documents in memory. Keep the PDF ASCII so string offsets match byte offsets in its cross-reference table.
function resumeFixtures() {
    const { zipSync, strToU8 } = require('fflate');
    const docx = zipSync({
        'word/document.xml': strToU8(
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
                '<w:body><w:p><w:r><w:t>Python &amp; SQL</w:t></w:r></w:p></w:body></w:document>'
        ),
    });
    const stream = 'BT /F1 12 Tf 40 740 Td (Built a sample API) Tj ET\n';
    const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    ];
    let pdf = '%PDF-1.4\n';
    let xref = 'xref\n0 6\n0000000000 65535 f \n';
    objects.forEach((object, i) => {
        xref += String(pdf.length).padStart(10, '0') + ' 00000 n \n';
        pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    });
    pdf += `${xref}trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n${pdf.length}\n%%EOF\n`;
    return [
        { name: 'example.txt', bytes: [...strToU8('Data engineer')], expected: 'Data engineer' },
        { name: 'example.pdf', bytes: [...strToU8(pdf)], expected: 'Built a sample API' },
        { name: 'example.docx', bytes: [...docx], expected: 'Python & SQL' },
    ];
}

// Runs in the page. Wait on rendered state so slow machines need no fixed sleeps.
async function exerciseDashboard(width, fixtures) {
    function check(condition, message) {
        if (!condition) throw new Error(width + 'px: ' + message);
    }
    const app = document.querySelector('cheating-daddy-app');
    const view = () => app.shadowRoot?.querySelector(app.currentView + '-view')?.shadowRoot;
    const find = selector => view()?.querySelector(selector);
    async function wait(condition, message) {
        const deadline = performance.now() + 3000;
        while (!condition()) {
            check(performance.now() < deadline, message);
            await new Promise(resolve => setTimeout(resolve, 16));
        }
    }
    const visible = selector => wait(() => find(selector)?.getClientRects().length, 'Missing ' + selector);
    function fits(section) {
        const page = find('.unified-page');
        check(page?.clientWidth > 0 && page.scrollWidth <= page.clientWidth, section + ' overflows horizontally');
        check(page.getBoundingClientRect().right <= innerWidth + 1, section + ' extends past window');
    }
    async function navigate(title, selector) {
        app.shadowRoot.querySelector(`[title="${title}"]`).click();
        await visible(selector);
        fits(title);
    }
    async function edit(selector, value, type = 'input') {
        const field = find(selector);
        check(field && !field.disabled && field.getClientRects().length, 'Cannot edit ' + selector);
        field.value = value;
        field.dispatchEvent(new Event(type, { bubbles: true }));
        await view().host.updateComplete;
    }
    async function tab(name) {
        const buttons = view().querySelectorAll('.config-tabs button, .switcher button');
        [...buttons].find(button => button.textContent.trim() === name).click();
        await view().host.updateComplete;
        fits(name);
    }

    async function exerciseResume() {
        const { extractResume } = await import(new URL('components/views/resumeImport.js', document.baseURI));
        const file = fixture => new File([Uint8Array.from(fixture.bytes)], fixture.name);
        for (const fixture of fixtures) {
            const text = await extractResume(file(fixture));
            check(text.trim() === fixture.expected, 'Wrong text extracted from ' + fixture.name);
        }
        for (const invalid of [new File([], 'empty.txt'), new File(['invalid'], 'broken.docx'), new File(['text'], 'unsupported.html')]) {
            const rejected = await extractResume(invalid).then(() => false, () => true);
            check(rejected, 'Invalid file accepted: ' + invalid.name);
        }

        const saved = async () => (await cheatingDaddy.storage.getPreferences()).resume;
        async function open() {
            await wait(() => find('#resume-open') && !find('#resume-open').disabled, 'Resume editor not available');
            find('#resume-open').click();
            await visible('#resume-editor[open]');
            const dialog = find('#resume-editor');
            check(dialog.scrollWidth <= dialog.clientWidth, 'Resume editor overflows horizontally');
        }
        async function close(selector) {
            await visible(selector);
            find(selector).click();
            await wait(() => !find('#resume-editor[open]'), selector + ' did not close resume editor');
        }
        await open();
        await edit('#resume-text', 'x'.repeat(12001));
        check(find('#resume-save').disabled, 'Oversized text should not be saved');
        await edit('#resume-text', 'Built a prototype.');
        check((await saved()) === null, 'Resume persisted before saving');
        await close('#resume-save');
        const initial = await saved();
        check(initial.text === 'Built a prototype.' && initial.profiles.join() === 'fullstack-ai', 'Unexpected initial resume scope');

        await navigate('Home', '.start-button');
        await navigate('Customize AI', '#context');
        await open();
        check(find('#resume-text').value === initial.text && find('#resume-use').checked, 'Saved resume not restored');
        await edit('#resume-text', 'Built two prototypes.');
        await close('#resume-save');
        check((await saved()).text === 'Built two prototypes.', 'Resume edit not saved');
        find('.profile:first-child').click();
        await wait(() => app.selectedProfile === 'interview', 'Profile change failed');
        await open();
        check(!find('#resume-use').checked, 'Another profile inherited resume access');
        find('#resume-use').click();
        await close('#resume-save');
        check([...(await saved()).profiles].sort().join() === 'fullstack-ai,interview', 'Per-profile opt-in failed');
        await open();
        find('#resume-use').click();
        await close('#resume-save');
        check((await saved()).profiles.join() === 'fullstack-ai', 'Opt-out affected the other profile');

        find('.profile:nth-child(2)').click();
        await open();
        const transfer = new DataTransfer();
        transfer.items.add(file(fixtures[0]));
        find('#resume-file').files = transfer.files;
        find('#resume-file').dispatchEvent(new Event('change'));
        await wait(() => find('#resume-text').value === fixtures[0].expected, 'File preview missing');
        await close('#resume-cancel');
        await open();
        check(find('#resume-text').value === 'Built two prototypes.', 'Cancelled import overwrote the saved resume');
        find('#resume-remove').click();
        await close('#resume-confirm-remove');
        check((await saved()) === null, 'Removed resume still stored');
    }

    await visible('.start-button');
    check(Math.abs(innerWidth - width) <= 1, 'Unexpected window width ' + innerWidth);
    fits('Home');
    check(find('.start-button').textContent.includes('Set up AI'), 'Empty connection should require setup');
    const mac = navigator.platform.toUpperCase().includes('MAC');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: !mac, metaKey: mac }));
    await visible('#provider');
    await edit('#provider', 'local', 'change');
    find('.config-section summary').click();
    await visible('#local-model');
    fits('Local models');
    find('[aria-label="Back to Home"]').click();
    await visible('.start-button');
    check(find('.start-button').textContent.includes('Set up AI'), 'Back saved a provider change');
    find('.start-button').click();
    await visible('#provider');
    check(find('#provider').value === 'custom-api', 'Back did not restore the provider');
    for (const [mode, selector] of Object.entries({
        byok: '.config-section',
        local: '.help-btn',
        openrouter: '#openrouter-key',
        'custom-api': '#custom-model',
    })) {
        await edit('#provider', mode, 'change');
        await visible(selector);
        fits(mode);
    }
    await edit('#custom-url', 'https://api.example.invalid/v1');
    await edit('#custom-key', 'placeholder');
    await edit('#custom-model', 'example-response');
    await tab('Speech');
    await edit('#speech-engine', 'hybrid', 'change');
    check(find('.form-hint.verified')?.textContent.includes('included and verified'), 'Bundled English speech files should be ready');
    await edit('#custom-transcription', 'example-speech');
    await edit('#transcription-url', 'https://speech.example.invalid/v1', 'change');
    await tab('Screen');
    await edit('#custom-vision-model', 'example-screen');
    find('.primary').click();
    await visible('.start-button');
    check(find('.start-button').textContent.includes('Start Session'), 'Configured session unavailable');
    const { customApi } = await cheatingDaddy.storage.getCredentials();
    check(customApi.model === 'example-response' && customApi.visionModel === 'example-screen', 'Response or screen model missing');
    check(customApi.transcriptionMode === 'hybrid' && customApi.transcriptionModel === 'example-speech', 'Speech setup missing');
    find('[title="example-screen"]').click();
    await visible('#custom-vision-model');
    await edit('#custom-vision-model', 'unsaved');
    await navigate('Home', '[title="example-screen"]');
    await edit('[aria-label="Audio source"]', 'both', 'change');
    await edit('[aria-label="Speech language"]', 'hi-IN', 'change');
    await wait(() => find('.start-button').disabled && find('[role="alert"]'), 'TinyASR allowed unsupported language');
    await edit('[aria-label="Speech language"]', 'en-IN', 'change');
    await wait(() => !find('.start-button').disabled, 'English did not re-enable session');
    await navigate('Customize AI', '#context');
    await wait(() => !find('#context').disabled, 'Instructions disabled');
    find('.profile:nth-child(2)').click();
    await edit('#context', 'Use short examples in Python.');
    await wait(() => find('[role="status"]').textContent.includes('Saved'), 'Instructions did not save');
    await exerciseResume();
    await navigate('Settings', '#source');
    await wait(() => find('#source').value === 'both', 'Audio source not restored');
    check(find('#language').value === 'en-IN', 'Language not restored');
    await tab('Appearance');
    check(find('#text-size').closest('.slider-wrap').textContent.includes('15px'), 'Invalid legacy font size');
    await edit('#text-size', '18');
    await edit('#theme', 'light', 'change');
    await wait(() => document.documentElement.style.getPropertyValue('--dashboard-scheme') === 'light', 'Theme not applied');
    const prefs = await cheatingDaddy.storage.getPreferences();
    check(prefs.selectedProfile === 'fullstack-ai' && prefs.customPrompt === 'Use short examples in Python.', 'Profile or instructions missing');
    check(prefs.theme === 'light' && prefs.fontSize === 18, 'Appearance preferences missing');
    await tab('Shortcuts');
    await tab('Privacy');
    await navigate('Home', '.start-button');
    check(find('[aria-label="Session profile"]').value === prefs.selectedProfile, 'Profile not restored');
    check(find('.start-button').textContent.includes('Start Session'), 'Connection not restored');
}
