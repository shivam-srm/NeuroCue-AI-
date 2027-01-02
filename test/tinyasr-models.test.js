const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { gzipSync } = require('node:zlib');
const { prepareModels, resolveModels, files } = require('../src/utils/tinyasr-models');

const hash = data => createHash('sha256').update(data).digest('hex');

async function fixture(t) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cheatcode-models-'));
    t.after(() => fs.rm(dir, { recursive: true, force: true }));
    const bundle = path.join(dir, 'resources');
    const cache = path.join(dir, 'cache');
    const data = files.map(file => Buffer.from('test data for ' + file.name));
    const manifest = files.map(({ name }, i) => {
        const gz = gzipSync(data[i]);
        return { name, size: data[i].length, hash: hash(data[i]), downloadSize: gz.length, compressed: hash(gz) };
    });
    const names = directory => manifest.map(file => path.join(directory, file.name));
    const network = t.mock.method(globalThis, 'fetch', async () => {
        throw new Error('Unexpected network access');
    });
    return { bundle, cache, manifest, names, network, data };
}

test('an offline build stages only verified models and a clean PC uses the bundled pair without a user cache', async t => {
    const { bundle, cache, manifest, names, network, data } = await fixture(t);
    await fs.mkdir(cache);
    await Promise.all(names(cache).map((file, i) => fs.writeFile(file, data[i])));
    await fs.writeFile(path.join(cache, 'preferences.json'), 'private');
    await prepareModels(bundle, [cache], manifest);
    assert.deepEqual((await fs.readdir(bundle)).sort(), manifest.map(file => file.name).sort());
    const fresh = path.join(cache, 'fresh');
    assert.deepEqual(await resolveModels([bundle, fresh], manifest), names(bundle));
    assert.deepEqual(await resolveModels([bundle, cache], manifest), names(bundle));
    await prepareModels(bundle, [], manifest);
    assert.equal(network.mock.callCount(), 0);
    await assert.rejects(fs.stat(fresh), { code: 'ENOENT' });
});

test('same-size corruption is rejected and a verified fallback preserves model and VAD argument order', async t => {
    const { bundle, cache, manifest, names, network, data } = await fixture(t);
    await fs.mkdir(bundle);
    await fs.mkdir(cache);
    await fs.writeFile(names(bundle)[0], Buffer.alloc(data[0].length));
    await fs.writeFile(names(bundle)[1], data[1]);
    assert.equal(await resolveModels([bundle, cache], manifest), null);
    await fs.writeFile(names(cache)[0], data[0]);
    assert.deepEqual(await resolveModels([bundle, cache], manifest), [names(cache)[0], names(bundle)[1]]);
    await prepareModels(bundle, [cache], manifest);
    assert.deepEqual(await resolveModels([bundle], manifest), names(bundle));
    assert.equal(network.mock.callCount(), 0);
});

test('a build without cached assets verifies compressed and extracted data before publishing each file', async t => {
    const { bundle, manifest, network, data, names } = await fixture(t);
    network.mock.mockImplementation(async url => {
        const i = manifest.findIndex(file => url.endsWith('/' + file.name + '.gz'));
        assert.notEqual(i, -1);
        return new Response(gzipSync(data[i]));
    });
    await assert.rejects(prepareModels(bundle, [], [{ ...manifest[0], compressed: 'bad' }]), /download verification/);
    await assert.rejects(prepareModels(bundle, [], [{ ...manifest[0], hash: 'bad' }]), /model verification/);
    assert.deepEqual(await fs.readdir(bundle), []);
    await prepareModels(bundle, [], manifest);
    assert.deepEqual(await resolveModels([bundle], manifest), names(bundle));
});
