const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createCustomApiSession } = require('../src/utils/chat-api');
const screenReader = require('../src/utils/windows-ocr');

test('custom chat uses the configured model, endpoint and optional voice provider', async t => {
    const requests = [];
    const server = http.createServer(async (req, res) => {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks);
        const request = { url: req.url, authorization: req.headers.authorization };
        requests.push(request);
        if (req.url.startsWith('/host/v1/audio/transcriptions')) {
            const form = await new Response(body, { headers: req.headers }).formData();
            request.model = form.get('model');
            request.fileType = form.get('file').type;
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ text: 'Spoken prompt' }));
        } else {
            request.chat = JSON.parse(body);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ choices: [{ message: { content: 'Reply' } }] }));
        }
    });
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    const baseUrl = 'http://127.0.0.1:' + server.address().port + '/host/v1';
    const turns = [];
    const screens = [];
    const options = {
        language: 'en',
        systemPrompt: 'Profile',
        sendToRenderer() {},
        saveConversationTurn: (...turn) => turns.push(turn),
        saveScreenAnalysis: (...screen) => screens.push(screen),
    };
    const model = 'my-org/my-model:q4';
    const chat = createCustomApiSession({ ...options, connection: { baseUrl: baseUrl + '/', model } });
    t.after(() => chat.close());
    await chat.connect();
    assert.equal(chat.audioEnabled, false);
    assert.equal((await chat.sendText('Hello')).text, 'Reply');
    assert.equal(requests.length, 1);
    assert.equal(requests[0].url, '/host/v1/chat/completions');
    assert.equal(requests[0].authorization, undefined);
    assert.equal(requests[0].chat.model, model);
    assert.deepEqual(turns, [['Hello', 'Reply']]);

    const multimodal = createCustomApiSession({
        ...options,
        connection: { baseUrl: baseUrl + '/chat/completions/?version=1', model, visionModel: 'screen-reader', transcriptionModel: 'my-stt', apiKey: 'custom-test' },
    });
    t.after(() => multimodal.close());
    assert.equal(multimodal.audioEnabled, true);
    for (let i = 0; i < 2; i++) multimodal.systemAudio(Buffer.alloc(4800, 32));
    for (let i = 0; i < 6; i++) multimodal.systemAudio(Buffer.alloc(4800));
    assert.equal((await multimodal.sendImage('abcd', 'Look')).success, true);
    assert.deepEqual(requests[1], {
        url: '/host/v1/audio/transcriptions?version=1', authorization: 'Bearer custom-test', model: 'my-stt', fileType: 'audio/wav',
    });
    assert.equal(requests[2].chat.messages.at(-1).content, 'Spoken prompt');
    assert.equal(requests[3].url, '/host/v1/chat/completions?version=1');
    assert.equal(requests[3].chat.messages.at(-1).content[1].image_url.url, 'data:image/jpeg;base64,abcd');
    assert.equal(requests[2].chat.model, model);
    assert.equal(requests[3].chat.model, 'screen-reader');
    assert.deepEqual(screens, [['Look', 'Reply', 'screen-reader']]);
});

test('rejects incomplete settings and unsupported URL schemes before starting a custom session', () => {
    const make = (baseUrl, model) => createCustomApiSession({ connection: { baseUrl, model } });
    assert.throws(() => make('http://localhost/v1', ' '), /model ID/);
    for (const url of ['', 'invalid', 'file:///v1', 'https://user:password@example.org/v1']) {
        assert.throws(() => make(url, 'model'), /URL/);
    }
});

test('NVIDIA accepts saved display names and common chat URL forms using the exact API model ID', async t => {
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        requests.push({ url, key: options.headers.Authorization, body: JSON.parse(options.body) });
        return Response.json({ choices: [{ message: { content: 'OK' } }] });
    });
    const host = 'https://integrate.api.nvidia.com';
    for (const suffix of ['', '/v1', '/chat', '/v1/chat', '/chat/completions', '/v1/chat/completions/']) {
        const session = createCustomApiSession({
            connection: { baseUrl: host + suffix, model: 'qwen/Qwen4-35B-A3B', apiKey: 'Bearer demo-key' },
            systemPrompt: 'Test', sendToRenderer() {}, saveConversationTurn() {},
        });
        assert.equal((await session.sendText('Test')).text, 'OK');
        session.close();
        const request = requests.at(-1);
        assert.equal(request.url, host + '/v1/chat/completions');
        assert.equal(request.key, 'Bearer demo-key');
        assert.equal(request.body.model, 'qwen/qwen4-35b-a3b');
        assert.deepEqual(request.body.chat_template_kwargs, { enable_thinking: false });
    }
});

test('NVIDIA distinguishes rejected keys from missing models without exposing secrets', async t => {
    const statuses = [404, 401, 401];
    t.mock.method(globalThis, 'fetch', async () => Response.json({ detail: 'token abc-secret' }, { status: statuses.shift() }));
    const baseUrl = 'https://integrate.api.nvidia.com/v1?trace=private';
    const session = createCustomApiSession({
        connection: { baseUrl, model: 'test', apiKey: 'abc-secret', visionBaseUrl: baseUrl, visionModel: 'vision', visionApiKey: 'vision-key' },
        systemPrompt: 'Test', sendToRenderer() {},
    });
    t.after(() => session.close());
    const missing = await session.sendText('Test');
    const rejected = await session.sendText('Retry');
    const vision = await session.sendImage('abcd', 'Look');
    assert.match(missing.error, /nvidia\.com\/v1\/chat\/completions returned HTTP 404.*model ID/);
    assert.match(rejected.error, /HTTP 401.*Custom API → API key/);
    assert.match(vision.error, /HTTP 401.*Screen analysis API key/);
    for (const result of [missing, rejected, vision]) assert.doesNotMatch(result.error, /abc-secret|vision-key|private/);
});

test('NVIDIA image outage reads the same frame locally and streams one answer using the vision credentials', async t => {
    const requests = [];
    const displays = [];
    const saved = [];
    t.mock.method(screenReader, 'readWindowsScreenText', async (frame, signal) => {
        assert.equal(frame, 'test-screenshot');
        assert.equal(signal.aborted, false);
        return 'What is 24 plus 13?';
    });
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        requests.push({ url, key: options.headers.Authorization, body: JSON.parse(options.body) });
        if (requests.length === 1) return Response.json({ error: { message: 'Service temporarily unavailable' } }, { status: 503 });
        return new Response('data: {"choices":[{"delta":{"content":"3"}}]}\n\ndata: {"choices":[{"delta":{"content":"7"}}]}\n\ndata: [DONE]\n');
    });
    const session = createCustomApiSession({
        connection: {
            baseUrl: 'https://chat.example/v1', apiKey: 'chat-key', model: 'chat',
            visionBaseUrl: 'https://integrate.api.nvidia.com/v1', visionApiKey: 'vision-key', visionModel: 'qwen/Qwen4-35B-A3B',
        },
        systemPrompt: 'Private resume', interviewMode: true,
        sendToRenderer(event, payload) {
            if (event.endsWith('-response')) displays.push([event, payload]);
        },
        saveScreenAnalysis: (...entry) => saved.push(entry),
    });
    t.after(() => session.close());
    const result = await session.sendImage('test-screenshot', 'Read this question');
    assert.equal(result.text, '37');
    assert.equal(requests.length, 2);
    for (const request of requests) {
        assert.equal(request.url, 'https://integrate.api.nvidia.com/v1/chat/completions');
        assert.equal(request.key, 'Bearer vision-key');
        assert.equal(request.body.model, 'qwen/qwen4-35b-a3b');
        assert.doesNotMatch(JSON.stringify(request.body), /Private resume/);
    }
    assert.equal(requests[0].body.messages.at(-1).content[1].type, 'image_url');
    assert.match(requests[1].body.messages.at(-1).content, /What is 24 plus 13/);
    assert.doesNotMatch(JSON.stringify(requests[1].body), /test-screenshot|image_url/);
    assert.deepEqual(displays, [
        ['new-response', { screenTextOnly: true, answer: '3' }],
        ['update-response', { screenTextOnly: true, answer: '37' }],
    ]);
    assert.deepEqual(saved, [['Read this question', '37', 'qwen/qwen4-35b-a3b']]);
});

test('image recovery stops on unreadable text and respects provider rejection and cancellation', async t => {
    const statuses = [422, 503, 503];
    const read = t.mock.method(screenReader, 'readWindowsScreenText', async () => '  ');
    const post = t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: statuses.shift() }));
    const session = createCustomApiSession({
        connection: { visionBaseUrl: 'https://integrate.api.nvidia.com/v1', visionModel: 'reader', visionApiKey: 'demo' },
        sendToRenderer() {},
    });
    assert.match((await session.sendImage('frame', 'Look')).error, /422/);
    assert.equal(read.mock.callCount(), 0);
    assert.match((await session.sendImage('frame', 'Look')).error, /no readable text/);
    read.mock.mockImplementation(async () => {
        session.close();
        return 'Stale text';
    });
    assert.equal((await session.sendImage('frame', 'Look')).success, false);
    assert.equal(post.mock.callCount(), 3);
});

test('a temporary NVIDIA text outage retries once and saves a single answer', async t => {
    const saved = [];
    const post = t.mock.method(globalThis, 'fetch', async () => Response.json({ choices: [{ message: { content: 'Recovered' } }] }));
    post.mock.mockImplementationOnce(async () => Response.json({}, { status: 503 }));
    const session = createCustomApiSession({
        connection: { baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'test', apiKey: 'demo' },
        systemPrompt: 'Test', sendToRenderer() {}, saveConversationTurn: (...turn) => saved.push(turn),
    });
    t.after(() => session.close());
    assert.equal((await session.sendText('Hello')).text, 'Recovered');
    assert.equal(post.mock.callCount(), 2);
    assert.deepEqual(saved, [['Hello', 'Recovered']]);
});

test('screen requests use their own model and key without sending chat history or candidate context', async t => {
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        requests.push({ url, key: options.headers.Authorization, body: JSON.parse(options.body) });
        return Response.json({ choices: [{ message: { content: 'Answer' } }] });
    });
    for (const visionApiKey of ['screen-key', '']) {
        requests.length = 0;
        const chat = createCustomApiSession({
            connection: {
                baseUrl: 'https://chat.example/v1', model: 'text', apiKey: 'chat-key',
                visionBaseUrl: 'https://vision.example/v1/chat/completions/', visionModel: 'vision', visionApiKey,
            },
            interviewMode: true,
            systemPrompt: 'Private resume',
            sendToRenderer() {},
            saveConversationTurn() {},
            saveScreenAnalysis() {},
        });
        await chat.sendText('Private interview question');
        assert.equal((await chat.sendImage('abcd', 'Read the slide')).success, true);
        await chat.sendText('Explain further');
        chat.close();
        const [before, screen, after] = requests;
        assert.equal(screen.url, 'https://vision.example/v1/chat/completions');
        assert.equal(screen.key, visionApiKey ? 'Bearer screen-key' : undefined);
        assert.equal(screen.body.model, 'vision');
        assert.equal(screen.body.messages.length, 2);
        assert.match(screen.body.messages[0].content, /Question on screen/);
        assert.doesNotMatch(JSON.stringify(screen.body), /Private/);
        assert.equal(screen.body.messages[1].content[1].image_url.url, 'data:image/jpeg;base64,abcd');
        for (const typed of [before, after]) {
            assert.equal(typed.key, 'Bearer chat-key');
            assert.equal(typed.url, 'https://chat.example/v1/chat/completions');
            assert.doesNotMatch(JSON.stringify(typed.body), /base64/);
        }
    }
});

test('screen-only setup accepts a vision endpoint and blocks text and audio requests', async t => {
    const connection = { visionBaseUrl: 'https://images.example/v1', visionApiKey: 'vision-key' };
    assert.throws(() => createCustomApiSession({ connection }), /screen analysis model ID/);
    connection.visionModel = 'reader';
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        requests.push([url, options.headers.Authorization]);
        return Response.json({ choices: [{ message: { content: 'Question on screen' } }] });
    });
    const chat = createCustomApiSession({ connection, sendToRenderer() {}, saveScreenAnalysis() {} });
    await chat.connect();
    assert.equal(chat.screenOnly, true);
    assert.equal(chat.audioEnabled, false);
    assert.equal((await chat.sendText('Unrelated')).success, false);
    assert.equal((await chat.sendImage('abcd', 'Read')).text, 'Question on screen');
    assert.deepEqual(requests, [['https://images.example/v1/chat/completions', 'Bearer vision-key']]);
    chat.close();
});

test('routes audio and transcripts to separate providers with isolated credentials', async t => {
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        const body = options.body;
        requests.push({ url, key: options.headers.Authorization, body });
        if (body instanceof FormData) return Response.json({ text: 'Spoken question' });
        return Response.json({ choices: [{ message: { content: 'Answer' } }] });
    });
    for (const voiceKey of ['voice-key', '']) {
        requests.length = 0;
        const turns = [];
        const session = createCustomApiSession({
            connection: {
                baseUrl: 'https://chat.example/v1', model: 'chat-model', apiKey: 'chat-key',
                transcriptionBaseUrl: 'https://speech.example/openai/v1/audio/transcriptions/',
                transcriptionApiKey: voiceKey, transcriptionModel: 'speech-model',
            },
            systemPrompt: 'Help', sendToRenderer() {}, saveConversationTurn: (...turn) => turns.push(turn),
        });
        for (let i = 0; i < 2; i++) session.systemAudio(Buffer.alloc(4800, 32));
        for (let i = 0; i < 6; i++) session.systemAudio(Buffer.alloc(4800));
        await session.sendText('Typed follow-up');
        session.close();
        assert.equal(requests.length, 3);
        assert.equal(requests[0].url, 'https://speech.example/openai/v1/audio/transcriptions');
        assert.equal(requests[0].body.get('model'), 'speech-model');
        assert.equal(requests[0].key, voiceKey ? 'Bearer voice-key' : undefined);
        for (const request of requests.slice(1)) {
            assert.equal(request.url, 'https://chat.example/v1/chat/completions');
            assert.equal(request.key, 'Bearer chat-key');
            assert.equal(JSON.parse(request.body).model, 'chat-model');
        }
        assert.equal(JSON.parse(requests[1].body).messages.at(-1).content, 'Spoken question');
        assert.deepEqual(turns[0], ['Spoken question', 'Answer']);
    }
});
test('Groq transcribes the next question while the NVIDIA answer is pending', { timeout: 3000 }, async t => {
    const firstStarted = Promise.withResolvers();
    const transcriptStarted = Promise.withResolvers();
    const releaseFirst = Promise.withResolvers();
    const chats = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (options.body instanceof FormData) {
            transcriptStarted.resolve();
            return Response.json({ text: 'Follow-up' });
        }
        const chat = JSON.parse(options.body);
        chats.push(chat);
        if (chats.length === 1) {
            firstStarted.resolve();
            await releaseFirst.promise;
        }
        return Response.json({ choices: [{ message: { content: 'Detailed answer' } }] });
    });
    const session = createCustomApiSession({
        connection: { baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/nemotron-3-ultra-550b-a55b',
            transcriptionBaseUrl: 'https://api.groq.com/openai/v1', transcriptionModel: 'whisper-large-v3-turbo' },
        systemPrompt: 'Help', sendToRenderer() {}, saveConversationTurn() {},
    });
    t.after(() => { releaseFirst.resolve(); session.close(); });
    const first = session.sendText('First');
    await firstStarted.promise;
    for (let i = 0; i < 2; i++) session.systemAudio(Buffer.alloc(4800, 32));
    for (let i = 0; i < 6; i++) session.systemAudio(Buffer.alloc(4800));
    await transcriptStarted.promise;
    assert.equal(chats.length, 1);
    releaseFirst.resolve();
    await first;
    await session.sendText('Next');
    assert.deepEqual(chats[1].chat_template_kwargs, { enable_thinking: false });
    assert.equal(chats[1].messages.at(-2).content, 'Detailed answer');
    assert.equal(chats[1].messages.at(-1).content, 'Follow-up');
});

test('a stalled NVIDIA stream switches to direct Lightning and finishes at DONE without waiting for disconnect', { timeout: 7000 }, async t => {
    const calls = [];
    const saved = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        const body = JSON.parse(options.body);
        calls.push(body.model);
        if (calls.length === 1) {
            return new Response(new ReadableStream({
                start(controller) {
                    controller.enqueue(Buffer.from('data: {"choices":[{"delta":{"reasoning_content":"thinking"}}]}\n\n'));
                    options.signal.addEventListener('abort', () => controller.error(options.signal.reason), { once: true });
                },
            }));
        }
        assert.equal(body.chat_template_kwargs.enable_thinking, false);
        return new Response(new ReadableStream({
            start(controller) {
                controller.enqueue(Buffer.from('data: {"choices":[{"delta":{"content":"Recovered"}}]}\n\ndata: [DONE]\n\n'));
            },
        }));
    });
    const chat = createCustomApiSession({
        connection: { baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'qwen/qwen4-35b-a3b' },
        systemPrompt: 'Test', sendToRenderer() {}, saveConversationTurn: (...turn) => saved.push(turn),
    });
    t.after(() => chat.close());
    assert.equal((await chat.sendText('First')).text, 'Recovered');
    assert.equal((await chat.sendText('Second')).text, 'Recovered');
    assert.deepEqual(calls, ['qwen/qwen4-35b-a3b', 'nvidia/nemotron-3.5-lightning-30b-a3b', 'nvidia/nemotron-3.5-lightning-30b-a3b']);
    assert.deepEqual(saved, [['First', 'Recovered'], ['Second', 'Recovered']]);
});

function meetingSession(t) {
    const events = [];
    const saved = [];
    const session = createCustomApiSession({
        connection: {
            baseUrl: 'https://integrate.api.nvidia.com/v1', model: 'nvidia/nemotron-3.5-lightning-30b-a3b',
            visionModel: 'qwen/qwen4-35b-a3b', transcriptionModel: 'whisper-large-v3-turbo',
        },
        interviewMode: true,
        systemPrompt: 'Private meeting notes',
        sendToRenderer: (name, payload) => events.push([name, payload]),
        saveScreenAnalysis: (...entry) => saved.push(entry),
        saveConversationTurn() {},
    });
    t.after(() => session.close());
    return { session, events, saved };
}

test('Windows meeting screen starts OCR alongside stalled vision and sends the recognized question only once',
    { skip: process.platform !== 'win32', timeout: 5000 }, async t => {
        const { session, events, saved } = meetingSession(t);
        const ocr = t.mock.method(screenReader, 'readWindowsScreenText', async () => 'What is 24 plus 13?');
        const requests = [];
        t.mock.method(globalThis, 'fetch', async (_, options) => {
            requests.push(JSON.parse(options.body));
            if (requests.length === 1) {
                assert.equal(ocr.mock.callCount(), 1);
                return new Promise((resolve, reject) => {
                    options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true });
                });
            }
            return Response.json({ choices: [{ message: { content: '37' } }] });
        });
        const result = await session.sendImage('selected-frame', 'Read the problem');
        assert.equal(result.text, '37');
        assert.equal(ocr.mock.callCount(), 1);
        assert.equal(requests.length, 2);
        assert.match(requests[1].messages.at(-1).content, /24 plus 13/);
        assert.doesNotMatch(JSON.stringify(requests[1]), /Private meeting notes|selected-frame/);
        assert.equal(saved.length, 1);
        assert.deepEqual(events.filter(([name]) => name.endsWith('-response')), [
            ['new-response', { screenTextOnly: true, answer: '37' }],
        ]);
    });

test('a successful diagram answer cancels unused Windows recognition without duplicate replies',
    { skip: process.platform !== 'win32' }, async t => {
        const { session, saved } = meetingSession(t);
        let recognitionSignal;
        t.mock.method(screenReader, 'readWindowsScreenText', (_, signal) => {
            recognitionSignal = signal;
            return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
        });
        const post = t.mock.method(globalThis, 'fetch', async () => Response.json({ choices: [{ message: { content: 'A leads to B.' } }] }));
        assert.equal((await session.sendImage('diagram', 'Read it')).text, 'A leads to B.');
        assert.equal(recognitionSignal.aborted, true);
        assert.equal(post.mock.callCount(), 1);
        assert.equal(saved.length, 1);
    });

test('manual screen analysis interrupts a long spoken answer and preserves the visible partial answer',
    { timeout: 2500 }, async t => {
        const { session, events } = meetingSession(t);
        t.mock.method(screenReader, 'readWindowsScreenText', async () => '');
        const started = Promise.withResolvers();
        t.mock.method(globalThis, 'fetch', async (url, options) => {
            if (url.endsWith('transcriptions')) return Response.json({ text: 'What is a cache?' });
            if (JSON.parse(options.body).model.includes('qwen')) return Response.json({ choices: [{ message: { content: 'Diagram' } }] });
            return new Response(new ReadableStream({
                start(stream) {
                    stream.enqueue(Buffer.from('data: {"choices":[{"delta":{"content":"A cache"}}]}\n\n'));
                    options.signal.addEventListener('abort', () => stream.error(options.signal.reason), { once: true });
                    setImmediate(started.resolve);
                },
            }));
        });
        for (const value of [32, 32, 0, 0, 0]) session.systemAudio(Buffer.alloc(4800, value));
        await started.promise;
        assert.equal((await session.sendImage('frame', 'Read it')).text, 'Diagram');
        assert.deepEqual(events.filter(([name]) => name === 'new-response').map(([, payload]) => payload.answer || payload), ['A cache', 'Diagram']);
    });

test('incomplete code and diagram OCR require review instead of a guessed answer', async t => {
    const { session, events, saved } = meetingSession(t);
    const post = t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 503 }));
    const read = t.mock.method(screenReader, 'readWindowsScreenText');
    for (const text of ['What is the output?\nvalues —\nprint(sum(values)', 'How does this flowchart work?']) {
        read.mock.mockImplementation(async () => text);
        const result = await session.sendImage('frame', 'Read the slide');
        assert.equal(result.success, false);
        assert.equal(result.reviewText, text);
    }
    assert.equal(post.mock.callCount(), 2);
    assert.equal(saved.length, 0);
    assert.equal(events.some(([name]) => name === 'new-response'), false);
});
