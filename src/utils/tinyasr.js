const { spawn } = require('node:child_process');
const { createHash, randomUUID } = require('node:crypto');
const { createReadStream, createWriteStream, existsSync, promises: fs } = require('node:fs');
const { createInterface } = require('node:readline');
const { pipeline } = require('node:stream/promises');
const { createGunzip } = require('node:zlib');
const path = require('node:path');

const base = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/688bb321efd4609a4ff1378647faba0a6ce4e48e/models/';
const files = [
    {
        name: 'en-ru-uk.tzf',
        size: 38257705,
        downloadSize: 33400935,
        hash: '78ab8bfdf294829dcc804ec9403283bb9ce4e69483ea59812c49ea5934b7ee69',
        compressed: '5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53',
    },
    {
        name: 'silero_vad.onnx',
        size: 2204103,
        downloadSize: 1936861,
        hash: 'f6f4407b41e05e277e7f5cfd9b9ae957b1dfe763c6076a934734c0b448e09b31',
        compressed: '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
    },
];
// Reuse verified speech files after the product rename. No migration or second download needed.
const cacheRoot = process.env.LOCALAPPDATA || require('node:os').homedir();
const legacyDirectory = path.join(cacheRoot, 'NeuroCue AI', 'models', 'tinyasr-v10');
const directory = existsSync(legacyDirectory) ? legacyDirectory : path.join(cacheRoot, 'Cheatcode-Ai', 'models', 'tinyasr-v10');
const appRoot = path.resolve(__dirname, '../..');
const binDir = path.basename(appRoot) === 'app.asar' ? path.dirname(appRoot) : path.join(appRoot, 'out/asr/release');
const executable = path.join(binDir, 'cheatcode-asr.exe');

async function verify(file, size, hash) {
    try {
        if ((await fs.stat(file)).size !== size) return false;
        const digest = createHash('sha256');
        for await (const chunk of createReadStream(file)) digest.update(chunk);
        return digest.digest('hex') === hash;
    } catch {
        return false;
    }
}

async function modelState() {
    if (process.platform !== 'win32' || process.arch !== 'x64') return { supported: false };
    const ready = await Promise.all(files.map(f => verify(path.join(directory, f.name), f.size, f.hash)));
    return { supported: true, installed: ready.every(Boolean) };
}

async function install() {
    await fs.mkdir(directory, { recursive: true });
    for (const f of files) {
        const dest = path.join(directory, f.name);
        if (await verify(dest, f.size, f.hash)) continue;
        const temp = dest + '.' + randomUUID();
        const gz = temp + '.gz';
        try {
            const response = await fetch(base + f.name + '.gz', { signal: AbortSignal.timeout(180000) });
            if (!response.ok || !response.body) throw new Error('Model server returned HTTP ' + response.status);
            let received = 0;
            await pipeline(
                response.body,
                async function* (chunks) {
                    for await (const chunk of chunks) {
                        received += chunk.length;
                        if (received > f.downloadSize) throw new Error('Unexpected TinyASR file size.');
                        yield chunk;
                    }
                },
                createWriteStream(gz, { flags: 'wx' })
            );
            if (!(await verify(gz, f.downloadSize, f.compressed))) throw new Error('TinyASR download verification failed.');
            await pipeline(createReadStream(gz), createGunzip(), createWriteStream(temp, { flags: 'wx' }));
            if (!(await verify(temp, f.size, f.hash))) throw new Error('TinyASR model verification failed.');
            await fs.rename(temp, dest);
        } finally {
            await Promise.all([gz, temp].map(file => fs.rm(file, { force: true })));
        }
    }
    return modelState();
}

let download;
function downloadModels() {
    if (!download)
        download = install().finally(() => {
            download = null;
        });
    return download;
}

// Commands carry one channel bit and a turn ID. A late final can never be applied to a newer question.
function createEngine() {
    let child;
    let failure;
    let nextId = 0;
    let startup;
    const turns = new Map();

    function stop(error = new Error('TinyASR closed.')) {
        if (failure) return;
        failure = error;
        startup?.reject(error);
        for (const turn of turns.values()) turn.reject?.(error);
        turns.clear();
        child?.kill();
    }

    async function start() {
        const state = await modelState();
        if (failure) throw failure;
        if (!state.installed) throw new Error('Download the TinyASR English model before starting.');
        child = spawn(
            executable,
            files.map(f => path.join(directory, f.name)),
            {
                windowsHide: true,
                stdio: ['pipe', 'pipe', 'ignore'],
            }
        );
        const ready = new Promise((resolve, reject) => {
            startup = { resolve, reject };
        });
        const timeout = setTimeout(() => stop(new Error('TinyASR startup timed out.')), 10000);
        const failed = () => stop(new Error('TinyASR engine stopped. Check the Windows installation.'));
        child.once('error', failed);
        child.once('exit', failed);
        child.stdin.on('error', failed);
        const lines = createInterface({ input: child.stdout });
        lines.on('error', failed);
        lines.on('line', line => {
            if (line === 'READY') return startup?.resolve();
            const match = /^([PF]) (\d+) (.*)$/.exec(line);
            if (!match) return failed();
            const id = Number(match[2]);
            const turn = turns.get(id);
            if (!turn) return;
            if (match[1] === 'P') turn.preview(match[3]);
            else {
                turns.delete(id);
                turn.resolve?.(match[3]);
            }
        });
        try {
            await ready;
        } finally {
            clearTimeout(timeout);
            startup = null;
        }
    }

    function open(source, preview) {
        const id = ++nextId;
        const turn = { preview };
        if (!failure) turns.set(id, turn);
        function send(op, frame) {
            if (failure) return;
            if (child.stdin.writableLength > 4800 * 40) return stop(new Error('TinyASR is behind live audio.'));
            const packet = Buffer.alloc(5 + (frame?.length || 0));
            packet[0] = op + (source === 'microphone' ? 1 : 0);
            packet.writeUInt32LE(id, 1);
            frame?.copy(packet, 5);
            child.stdin.write(packet);
        }
        return {
            push: frame => send(0, frame),
            discard() {
                turns.delete(id);
                send(4);
            },
            finish() {
                if (failure) return Promise.reject(failure);
                const timeout = setTimeout(() => stop(new Error('TinyASR transcription timed out.')), 2000);
                return new Promise((resolve, reject) => {
                    Object.assign(turn, { resolve, reject });
                    send(2);
                }).finally(() => clearTimeout(timeout));
            },
        };
    }
    return { start, open, close: stop };
}

module.exports = { modelState, downloadModels, createEngine };
