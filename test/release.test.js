const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const storage = require('../src/storage');

test('startup repairs damaged or missing settings without erasing credentials or history', t => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cheatcode-test-'));
    t.mock.method(os, 'homedir', () => home);
    t.after(() => fs.rmSync(home, { recursive: true, force: true }));
    storage.initializeStorage();
    storage.setApiKey('example');
    storage.saveSession('123', { profile: 'interview' });
    storage.updatePreference('fontSize', 18);
    const config = path.join(storage.getConfigDir(), 'config.json');
    fs.writeFileSync(config, '{');
    storage.initializeStorage();
    assert.ok(fs.readdirSync(storage.getConfigDir()).some(name => name.endsWith('.bak')));
    fs.unlinkSync(config);
    storage.initializeStorage();
    assert.equal(storage.getConfig().configVersion, 1);
    assert.equal(storage.getApiKey(), 'example');
    assert.equal(storage.getPreferences().fontSize, 18);
    assert.equal(storage.getSession('123').profile, 'interview');
    assert.throws(() => storage.deleteSession('../credentials'), /Invalid session/);
});

function renderer(platform, mode, getUserMedia) {
    const calls = [];
    const tracks = [];
    const stream = () => {
        const track = { stop() { this.stopped = true; } };
        tracks.push(track);
        return { getTracks: () => [track], getAudioTracks: () => [track] };
    };
    const ipcRenderer = {
        on() {},
        async invoke(name) {
            calls.push(name);
            return { success: true, data: { audioMode: mode } };
        },
    };
    const contexts = [];
    class AudioContext {
        constructor() { contexts.push(this); }
        createMediaStreamSource() { return { connect() {} }; }
        createScriptProcessor() { return { connect() {}, disconnect() {} }; }
        async close() { this.closed = true; }
    }
    const window = {};
    const navigator = {
        mediaDevices: {
            getDisplayMedia: async options => {
                if (mode === 'mic_only') assert.equal(options.audio, false);
                return stream();
            },
            getUserMedia: getUserMedia || stream,
        },
    };
    vm.runInNewContext(fs.readFileSync(require.resolve('../src/utils/renderer'), 'utf8'), {
        require: () => ({ ipcRenderer }), process: { platform }, window, navigator, AudioContext,
        document: { readyState: 'loading', querySelector: () => ({}), addEventListener() {} },
    });
    return { api: window.cheatingDaddy, calls, tracks, contexts };
}

for (const platform of ['win32', 'linux', 'darwin']) {
    test(platform + ' microphone-only capture releases both streams and never starts loopback', async () => {
        const { api, tracks, contexts, calls } = renderer(platform, 'mic_only');
        await api.startCapture();
        assert.equal(tracks.length, 2);
        assert.equal(contexts.length, 1);
        assert.ok(!calls.includes('start-macos-audio'));
        api.stopCapture();
        api.stopCapture();
        assert.ok(tracks.every(track => track.stopped));
        assert.ok(contexts.every(context => context.closed));
    });
}

test('late microphone permission cannot resume a closed session', async () => {
    let grant;
    let stopped = false;
    const { api, contexts } = renderer('win32', 'both', () => new Promise(resolve => { grant = resolve; }));
    const pending = api.startCapture();
    await new Promise(resolve => setImmediate(resolve));
    api.stopCapture();
    grant({ getTracks: () => [{ stop() { stopped = true; } }] });
    await pending;
    assert.equal(stopped, true);
    assert.equal(contexts.length, 1);
    assert.ok(contexts[0].closed);
});
