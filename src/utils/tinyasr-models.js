const { createHash, randomUUID } = require('node:crypto');
const { createReadStream, createWriteStream, promises: fs } = require('node:fs');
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

const cacheRoot = process.env.LOCALAPPDATA || require('node:os').homedir();
// A repair writes only to the user's cache. Previous installations can still supply verified files.
const caches = ['Cheatcode-Ai', 'NeuroCue AI'].map(name => path.join(cacheRoot, name, 'models', 'tinyasr-v10'));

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

async function locate(file, directories) {
    for (const directory of directories) {
        const candidate = path.join(directory, file.name);
        if (await verify(candidate, file.size, file.hash)) return candidate;
    }
    return null;
}

// Keep the worker argument order stable, even if one file comes from a repaired cache.
async function resolveModels(directories, manifest = files) {
    const paths = await Promise.all(manifest.map(file => locate(file, directories)));
    return paths.every(Boolean) ? paths : null;
}

async function fetchModel(f, gz, temp) {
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
}

// Packaging and explicit repairs share the same verified, atomic file installation.
// Looking up the speech model at startup never initiates a download.
async function prepareModels(directory, sources, manifest = files) {
    await fs.mkdir(directory, { recursive: true });
    for (const f of manifest) {
        const dest = path.join(directory, f.name);
        if (await verify(dest, f.size, f.hash)) continue;
        const temp = dest + '.' + randomUUID();
        const gz = temp + '.gz';
        try {
            const existing = await locate(f, sources);
            if (existing) await fs.copyFile(existing, temp, fs.constants.COPYFILE_EXCL);
            else await fetchModel(f, gz, temp);
            if (!(await verify(temp, f.size, f.hash))) throw new Error('TinyASR model verification failed for ' + f.name);
            await fs.rename(temp, dest);
        } finally {
            await Promise.all([gz, temp].map(file => fs.rm(file, { force: true })));
        }
    }
}

module.exports = { files, caches, resolveModels, prepareModels };
