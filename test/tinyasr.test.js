const test = require('node:test');
const assert = require('node:assert/strict');
const tinyasr = require('../src/utils/tinyasr');
const { createCustomApiSession } = require('../src/utils/chat-api');

const connection = {
    baseUrl: 'https://chat.example/v1', model: 'answer', apiKey: 'chat-only',
    transcriptionBaseUrl: 'https://asr.example/v1', transcriptionModel: 'whisper', transcriptionApiKey: 'audio-only',
    transcriptionMode: 'hybrid',
};
const voice = Buffer.alloc(4800, 8);
const quiet = Buffer.alloc(4800);
const question = 'What is a thread?';

function speak(feed) {
    [quiet, voice, voice, voice, quiet, quiet, quiet].forEach(feed);
}

function setup(t, { mode = 'hybrid', start = async () => {}, finish = async () => question } = {}) {
    const events = [];
    const requests = [];
    const turns = [];
    t.mock.method(tinyasr, 'createEngine', () => ({
        start, close() {},
        open(source, preview) {
            const frames = [];
            const turn = { source, frames, preview, discarded: false };
            turns.push(turn);
            return {
                push(frame) {
                    frames.push(frame);
                    if (frames.length === 2) preview('What is it');
                    if (frames.length === 3) preview('What is a thread');
                },
                finish, discard() { turn.discarded = true; },
            };
        },
    }));
    t.mock.method(global, 'fetch', async (url, options) => {
        requests.push({ url, ...options });
        if (url.startsWith('https://asr.example/')) return Response.json({ text: question });
        return Response.json({ choices: [{ message: { content: 'A thread runs within a process.' } }] });
    });
    const chat = createCustomApiSession({
        connection: { ...connection, transcriptionMode: mode }, interviewMode: true,
        language: 'en', systemPrompt: 'Test', sendToRenderer: (...args) => events.push(args),
        saveConversationTurn() {}, saveScreenAnalysis() {},
    });
    t.after(() => chat.close());
    // A queued text turn gives tests a deterministic barrier without timer sleeps.
    const drain = async () => {
        await chat.sendText('barrier');
        assert.equal(JSON.parse(requests.pop().body).messages.at(-1).content, 'barrier');
    };
    return { chat, events, requests, turns, drain };
}

test('Hybrid streams stable local words, preserves lead-in and sends only one final question to chat', async t => {
    const { chat, events, requests, turns, drain } = setup(t);
    await chat.connect();
    speak(chat.systemAudio);
    await drain();
    assert.equal(chat.asrStatus, 'TinyASR');
    assert.equal(turns[0].frames.length, 7);
    assert.deepEqual(events.filter(([name]) => name === 'speech-preview').map(([, data]) => data.text), ['', 'What is', '']);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, 'https://chat.example/v1/chat/completions');
    assert.equal(JSON.parse(requests[0].body).messages.at(-1).content, question);
});

test('Hybrid keeps original WAV on local failure, backs up once per question with separate credentials', async t => {
    const { chat, events, requests, turns, drain } = setup(t, { finish: async () => { throw new Error('worker stopped'); } });
    await chat.connect();
    for (let i = 0; i < 2; i++) {
        speak(chat.systemAudio);
        await drain();
    }
    assert.equal(turns.length, 1);
    assert.equal(chat.asrStatus, 'Cloud backup');
    assert.ok(events.some(([name, status]) => name === 'asr-status' && status === 'Cloud backup'));
    assert.equal(requests.length, 4);
    for (const req of [requests[0], requests[2]]) {
        assert.equal(req.url, 'https://asr.example/v1/audio/transcriptions');
        assert.equal(req.headers.Authorization, 'Bearer audio-only');
        assert.deepEqual(Buffer.from(await req.body.get('file').arrayBuffer()).subarray(44), Buffer.concat([quiet, voice, voice, voice]));
    }
});

test('startup failure uses backup only in Hybrid', async t => {
    const start = async () => { throw new Error('Unavailable'); };
    const { chat, requests, drain } = setup(t, { start });
    await chat.connect();
    assert.equal(chat.asrStatus, 'Cloud backup');
    speak(chat.systemAudio);
    await drain();
    assert.equal(requests.length, 2);
    const offline = createCustomApiSession({ connection: { ...connection, transcriptionMode: 'tinyasr' } });
    await assert.rejects(offline.connect(), /Unavailable/);
    offline.close();
});

test('local-only engine failure cannot upload samples even with saved cloud settings', async t => {
    const { chat, requests, events, drain } = setup(t, { mode: 'tinyasr', finish: async () => { throw new Error('stopped'); } });
    await chat.connect();
    assert.equal(chat.audioEnabled, true);
    speak(chat.systemAudio);
    await drain();
    assert.equal(requests.length, 0);
    assert.ok(events.some(([name, message]) => name === 'update-status' && message.includes('stopped')));
});

test('pause drops both local channels and ignores late previews without cloud traffic', async t => {
    const { chat, events, requests, turns, drain } = setup(t);
    await chat.connect();
    for (const feed of [chat.systemAudio, chat.micAudio]) [voice, voice].forEach(feed);
    chat.discardPartialSpeech();
    assert.deepEqual(turns.map(x => x.source), ['speaker', 'microphone']);
    for (const turn of turns) {
        assert.equal(turn.discarded, true);
        turn.preview('stale');
        turn.preview('stale');
    }
    [quiet, quiet, quiet].forEach(chat.systemAudio);
    await drain();
    assert.equal(requests.length, 0);
    assert.ok(!events.some(([, value]) => value.text === 'stale'));
});

test('a no-speech verdict never triggers a cloud upload', async t => {
    const { chat, requests, drain } = setup(t, { finish: async () => '' });
    await chat.connect();
    speak(chat.systemAudio);
    await drain();
    assert.equal(requests.length, 0);
});

test('very soft receiver audio reaches TinyASR after pause while tiny background noise stays gated', async t => {
    const { chat, requests, turns, drain } = setup(t);
    await chat.connect();
    chat.discardPartialSpeech();
    const noise = Buffer.alloc(4800);
    const soft = Buffer.alloc(4800);
    for (let i = 0; i < soft.length; i += 2) {
        noise.writeInt16LE(10, i);
        soft.writeInt16LE(85, i);
    }
    [noise, noise, noise, quiet, quiet, quiet].forEach(chat.systemAudio);
    assert.equal(turns.length, 0);
    [soft, soft, soft, quiet, quiet, quiet].forEach(chat.systemAudio);
    await drain();
    assert.equal(turns.length, 1);
    assert.equal(requests.length, 1);
    assert.match(requests[0].url, /chat\/completions$/);
});

test('Hybrid rejects missing backup, unknown modes and unsupported language', () => {
    assert.throws(() => createCustomApiSession({ connection: { ...connection, transcriptionBaseUrl: '' } }), /backup/);
    assert.throws(() => createCustomApiSession({ connection: { ...connection, transcriptionMode: 'invalid' } }), /Unknown/);
    assert.throws(() => createCustomApiSession({ connection, language: 'hi' }), /English/);
});
