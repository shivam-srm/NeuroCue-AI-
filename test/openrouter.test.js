const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createOpenRouterSession } = require('../src/utils/openrouter');

function setup(t, respond, options = {}) {
    const events = [];
    const turns = [];
    const screens = [];
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(options.headers.Authorization, 'Bearer test-key');
        const path = new URL(url).pathname;
        assert.equal(url, 'https://openrouter.ai' + path);
        const body = options.body && JSON.parse(options.body);
        requests.push({ path, body });
        return respond(path, body, options.signal);
    });
    const session = createOpenRouterSession({
        apiKey: 'test-key', model: 'test/vision', language: 'en', systemPrompt: 'Profile context',
        sendToRenderer: (...event) => events.push(event),
        saveConversationTurn: (...turn) => turns.push(turn),
        saveScreenAnalysis: (...screen) => screens.push(screen),
        ...options,
    });
    t.after(() => session.close());
    return { session, events, turns, screens, requests };
}

function streamedAnswer() {
    const chunks = [': heartbeat\n\ndata: {"choices":[{"delta":{"content":"hel', 'lo"}}]}\r\n\r\ndata: {"choices":[{"delta":{"content":"!"}}]}\n\ndata: [DONE]'];
    return new Response(new ReadableStream({
        start(controller) {
            for (const chunk of chunks) controller.enqueue(Buffer.from(chunk));
            controller.close();
        },
    }));
}

test('connect reports rejected keys and checks the key without generating an answer', async t => {
    const { session, requests } = setup(t, () => Response.json({ error: { message: 'Invalid key' } }, { status: 401 }));
    await assert.rejects(session.connect(), /Invalid key/);
    assert.deepEqual(requests, [{ path: '/api/v1/key', body: undefined }]);
});

test('interview speech keeps the previous answer through filler and shows a contextual follow-up', async t => {
    const clips = ['Explain caching.', 'For a product page without polling,', 'Okay.', 'What if the price changes?'];
    const replies = ['Cache repeated reads.', '<INCOMPLETE>', '<NO_QUESTION>', 'Invalidate the cached price.', 'Use a versioned cache key.'];
    const { session, turns, events, requests } = setup(t, path =>
        path.endsWith('/transcriptions') ? Response.json({ text: clips.shift() }) : Response.json({ choices: [{ message: { content: replies.shift() } }] }),
        { interviewMode: true }
    );
    for (let i = 0; i < 4; i++) {
        session.systemAudio(Buffer.alloc(4800, 32));
        session.systemAudio(Buffer.alloc(4800, 32));
        for (let j = 0; j < 6; j++) session.systemAudio(Buffer.alloc(4800));
    }
    assert.equal((await session.sendText('Show another approach')).success, true);
    const displayed = events.filter(([name]) => name === 'new-response').map(([, value]) => value);
    assert.deepEqual(displayed, [
        { question: 'Explain caching.', answer: 'Cache repeated reads.' },
        { question: 'What if the price changes?', answer: 'Invalidate the cached price.' },
        { question: 'Show another approach', answer: 'Use a versioned cache key.' },
    ]);
    assert.deepEqual(turns, displayed.map(turn => [turn.question, turn.answer]));
    const followUp = requests.filter(r => r.path.endsWith('/chat/completions'))[3];
    assert.equal(followUp.body.messages.at(-2).content, 'Cache repeated reads.');
    assert.equal(followUp.body.messages.at(-1).content, 'For a product page without polling,\nWhat if the price changes?');
});

test('interview audio keeps a 200 ms pause and submits after 300 ms on either channel', async t => {
    const { session, requests } = setup(t, () => Response.json({ text: '' }), { interviewMode: true });
    const voice = Buffer.alloc(4800, 32);
    const quiet = Buffer.alloc(4800);
    for (const feed of [session.systemAudio, session.micAudio]) {
        session.discardPartialSpeech();
        for (const frame of [voice, voice, quiet, quiet, voice, voice, quiet, quiet, quiet]) feed(frame);
        await new Promise(resolve => setImmediate(resolve));
    }
    assert.equal(requests.length, 2);
    for (const request of requests) {
        assert.equal(request.path, '/api/v1/audio/transcriptions');
        assert.equal(Buffer.from(request.body.input_audio.data, 'base64').length, 44 + 6 * voice.length);
    }
});

test('pausing listening discards unfinished speech on both channels and keeps text available', async t => {
    const { session, requests } = setup(t, () => streamedAnswer());
    for (const channel of [session.systemAudio, session.micAudio]) {
        channel(Buffer.alloc(4800, 32));
        channel(Buffer.alloc(4800, 32));
    }
    session.discardPartialSpeech();
    for (let i = 0; i < 6; i++) {
        session.systemAudio(Buffer.alloc(4800));
        session.micAudio(Buffer.alloc(4800));
    }
    assert.equal((await session.sendText('Typed while paused')).success, true);
    assert.deepEqual(requests.map(request => request.path), ['/api/v1/chat/completions']);
});

test('spoken answers publish the first text before the next chunk or end of stream', { timeout: 3000 }, async t => {
    const visible = Promise.withResolvers();
    const finished = Promise.withResolvers();
    const updates = [];
    const delivery = [];
    let stream;
    const { session } = setup(t, path => {
        if (path.endsWith('/transcriptions')) return Response.json({ text: 'Why cache?' });
        return new Response(new ReadableStream({
            start(controller) {
                stream = controller;
                controller.enqueue(Buffer.from('data: {"choices":[{"delta":{"content":"Caching"}}]}\n\n'));
            },
        }), { headers: { 'Content-Type': 'text/event-stream' } });
    }, {
        interviewMode: true,
        sendToRenderer(channel, data) {
            if (channel === 'speech-activity' || channel === 'pending-question') delivery.push(data);
            if (channel === 'new-response') delivery.push('first answer');
            if (channel === 'new-response') visible.resolve(data);
            if (channel === 'update-response') updates.push(data.answer);
        },
        saveConversationTurn: (_, answer) => finished.resolve(answer),
    });
    for (let i = 0; i < 2; i++) session.systemAudio(Buffer.alloc(4800, 32));
    for (let i = 0; i < 6; i++) session.systemAudio(Buffer.alloc(4800));
    assert.deepEqual(await visible.promise, { question: 'Why cache?', answer: 'Caching' });
    assert.deepEqual(delivery, [
        { source: 'speaker', active: true }, { source: 'speaker', active: false },
        'Why cache?', 'first answer', '',
    ]);
    stream.enqueue(Buffer.from('data: {"choices":[{"delta":{"content":" avoids repeated reads."}}]}\n\n'));
    stream.close();
    assert.equal(await finished.promise, 'Caching avoids repeated reads.');
    assert.deepEqual(updates, ['Caching avoids repeated reads.']);
});

test('a spoken follow-up interrupts a stalled answer and keeps its partial context', { timeout: 3000 }, async t => {
    const visible = Promise.withResolvers();
    const finished = Promise.withResolvers();
    let previousSignal;
    const displayed = [];
    const { session, requests } = setup(t, (path, body, signal) => {
        if (path.endsWith('/transcriptions')) return Response.json({ text: 'How does invalidation work?' });
        if (body.messages.at(-1).content === 'Explain caching') {
            previousSignal = signal;
            return new Response(new ReadableStream({
                start(stream) {
                    stream.enqueue(Buffer.from('data: {"choices":[{"delta":{"content":"Cache repeated reads."}}]}\n'));
                    signal.addEventListener('abort', () => stream.error(signal.reason), { once: true });
                },
            }));
        }
        return Response.json({ choices: [{ message: { content: 'Evict the stale key.' } }] });
    }, {
        interviewMode: true,
        sendToRenderer(channel, data) {
            if (channel === 'new-response') {
                displayed.push(data.answer);
                visible.resolve();
            }
        },
        saveConversationTurn: () => finished.resolve(),
    });
    const previous = session.sendText('Explain caching');
    await visible.promise;
    for (let i = 0; i < 2; i++) session.systemAudio(Buffer.alloc(4800, 32));
    for (let i = 0; i < 6; i++) session.systemAudio(Buffer.alloc(4800));
    await finished.promise;
    assert.equal(previousSignal.aborted, true);
    assert.equal((await previous).superseded, true);
    assert.deepEqual(displayed, ['Cache repeated reads.', 'Evict the stale key.']);
    assert.equal(requests.at(-1).body.messages.at(-2).content, 'Cache repeated reads.');
});

test('streams ordered text and screenshot turns with context and separate screen history', async t => {
    const { session, requests, events, turns, screens } = setup(t, path =>
        path.endsWith('/key') ? Response.json({ data: {} }) : streamedAnswer()
    );
    await session.connect();
    const [text, image] = await Promise.all([session.sendText('First'), session.sendImage('abcd', 'Look')]);
    assert.equal(text.text, 'hello!');
    assert.equal(image.success, true);
    assert.deepEqual(requests[2].body.messages, [
        { role: 'system', content: 'Profile context' },
        { role: 'user', content: 'First' },
        { role: 'assistant', content: 'hello!' },
        { role: 'user', content: [{ type: 'text', text: 'Look' }, { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,abcd' } }] },
    ]);
    assert.equal(requests[2].body.model, 'test/vision');
    assert.deepEqual(turns, [['First', 'hello!']]);
    assert.deepEqual(screens, [['Look', 'hello!', 'test/vision']]);
    assert.deepEqual(events.filter(([name]) => name.endsWith('response')), [
        ['new-response', 'hello'], ['update-response', 'hello!'], ['new-response', 'hello'], ['update-response', 'hello!'],
    ]);
});

test('transcribes speech as WAV and keeps microphone silence separate from system audio', async t => {
    const { session, requests, turns } = setup(t, path =>
        path.endsWith('/transcriptions') ? Response.json({ text: 'Spoken question' }) : streamedAnswer()
    );
    const speech = Buffer.alloc(4800, 32);
    const silence = Buffer.alloc(4800);
    session.systemAudio(speech);
    for (let i = 0; i < 8; i++) session.micAudio(silence);
    session.systemAudio(speech);
    for (let i = 0; i < 8; i++) session.systemAudio(silence);
    await session.sendText('Follow-up');
    const first = requests[0];
    assert.equal(first.path, '/api/v1/audio/transcriptions');
    assert.equal(first.body.model, 'openai/whisper-1');
    assert.equal(first.body.language, 'en');
    assert.equal(first.body.input_audio.format, 'wav');
    const wav = Buffer.from(first.body.input_audio.data, 'base64');
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wav.readUInt32LE(24), 24000);
    assert.deepEqual(wav.subarray(44), Buffer.concat([speech, speech]));
    assert.deepEqual(turns, [['Spoken question', 'hello!'], ['Follow-up', 'hello!']]);
});

test('keeps a quiet onset and a mid-question pause in one transcription', async t => {
    const { session, requests } = setup(t, path =>
        path.endsWith('/transcriptions') ? Response.json({ text: 'Complete question' }) : streamedAnswer()
    );
    const frame = amplitude => {
        const pcm = Buffer.alloc(4800);
        for (let i = 0; i < 2400; i++) pcm.writeInt16LE(Math.round(amplitude * Math.sin(i / 9)), i * 2);
        return pcm;
    };
    const quiet = frame(80);
    const voice = frame(350);
    const silence = frame(0);
    const question = [quiet, voice, voice, silence, silence, silence, silence, voice, voice];
    for (const sample of question) session.systemAudio(sample);
    for (let i = 0; i < 6; i++) session.systemAudio(silence);
    await session.sendText('Follow-up');
    const clips = requests.filter(request => request.path.endsWith('/transcriptions'));
    assert.equal(clips.length, 1);
    assert.deepEqual(Buffer.from(clips[0].body.input_audio.data, 'base64').subarray(44), Buffer.concat(question));
});

test('failed and cancelled requests leave no history and closing discards queued turns', async t => {
    let started;
    const inFlight = new Promise(resolve => { started = resolve; });
    const { session, requests, turns } = setup(t, (path, body, signal) => {
        if (body.messages.at(-1).content === 'First') return new Response('data: {"error":{"message":"Model unavailable"}}\n');
        assert.equal(body.messages.length, 2);
        started();
        return new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
    });
    assert.deepEqual(await session.sendText('First'), { success: false, error: 'Model unavailable' });
    const second = session.sendText('Second');
    const third = session.sendText('Third');
    await inFlight;
    session.close();
    assert.equal((await second).success, false);
    assert.equal((await third).success, false);
    assert.equal(requests.length, 2);
    assert.deepEqual(turns, []);
});
