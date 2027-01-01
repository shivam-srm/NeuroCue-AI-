const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const files = ['forge.config.js', ...['src', 'test', 'scripts', 'docs'].flatMap(dir =>
    fs.readdirSync(dir, { recursive: true }).filter(name => name.endsWith('.js')).map(name => path.join(dir, name))
)];
const html = fs.readFileSync('src/index.html', 'utf8');
const site = fs.readFileSync('docs/index.html', 'utf8');
for (const [, attr, value] of site.matchAll(/\b(src|href|data-image)="([^"]+)"/g)) {
    if (value.startsWith('#')) assert.ok(site.includes(`id="${value.slice(1)}"`), 'Missing page anchor ' + value);
    else if (!value.startsWith('https://')) {
        const asset = attr === 'data-image' ? value + '.png' : value;
        assert.ok(fs.existsSync(path.join('docs', asset)), 'Missing website asset ' + asset);
    }
}
for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join('src', ref)), 'Missing renderer asset ' + ref);
}

for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const moduleFile = file.startsWith('src' + path.sep + 'components') || path.basename(file).startsWith('lit-');
    const result = spawnSync(process.execPath, ['--check', '--input-type=' + (moduleFile ? 'module' : 'commonjs')], {
        input: source, encoding: 'utf8',
    });
    assert.equal(result.status, 0, file + '\n' + result.stderr);
    if (file.includes('assets' + path.sep)) continue;
    for (const [, ref] of source.matchAll(/(?:\bfrom\s+|\brequire\()['"](\.{1,2}\/[^'"]+)['"]/g)) {
        require.resolve(path.resolve(path.dirname(file), ref));
    }
}
console.log('Checked ' + files.length + ' JavaScript files, relative imports, renderer assets and download page links.');
