// Fetch only the pinned Rust sources. The upstream Git history contains gigabytes of models.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const revision = '82df8aaa266baacd80f54f80459028dd24e55b31';
const source = path.join(root, 'out', 'asr-source');
const run = (exe, ...args) => execFileSync(exe, args, { cwd: root, stdio: 'inherit' });
const git = (...args) => run('git', '-C', source, ...args);
if (!fs.existsSync(path.join(source, '.git'))) {
    run('git', 'init', source);
    git('remote', 'add', 'origin', 'https://github.com/dkaraush/tinyasr.git');
    git('config', 'remote.origin.promisor', 'true');
    git('config', 'remote.origin.partialclonefilter', 'blob:none');
}
if (!fs.existsSync(path.join(source, 'src', 'lib.rs')) ||
    execFileSync('git', ['-C', source, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== revision) {
    git('sparse-checkout', 'set', '--no-cone', '/src/', '/Cargo.toml', '/LICENSE');
    git('fetch', '--depth=1', '--filter=blob:none', 'origin', revision);
    git('checkout', '--detach', revision);
}
run('cargo', 'build', '--locked', '--release', '--manifest-path', 'native/tinyasr/Cargo.toml', '--target-dir', 'out/asr');
