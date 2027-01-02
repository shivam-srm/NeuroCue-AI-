const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const path = require('node:path');
const { caches, resolveModels, prepareModels } = require('./tinyasr-models');

const appRoot = path.resolve(__dirname, '../..');
const packaged = path.basename(appRoot) === 'app.asar';
const binDir = packaged ? path.dirname(appRoot) : path.join(appRoot, 'out/asr/release');
const executable = path.join(binDir, 'cheatcode-asr.exe');
const bundle = packaged ? binDir : path.join(appRoot, 'out/asr/models');
const locations = [bundle, ...caches];
const supported = process.platform === 'win32' && process.arch === 'x64';

async function modelState() {
    if (!supported) return { supported: false };
    const paths = await resolveModels(locations);
    return { supported, installed: !!paths, bundled: !!paths && paths.every(file => path.dirname(file) === bundle) };
}

async function install() {
    const state = await modelState();
    if (!supported || state.installed) return state;
    await prepareModels(caches[0], [bundle, ...caches.slice(1)]);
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
        const paths = supported && (await resolveModels(locations));
        if (failure) throw failure;
        if (!paths) throw new Error('Repair the TinyASR English files under AI connection → Speech.');
        child = spawn(executable, paths, {
            windowsHide: true,
            stdio: ['pipe', 'pipe', 'ignore'],
        });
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
