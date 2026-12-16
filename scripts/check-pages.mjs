import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { editions, packages } from '../src/config/docs.mjs';
import { indexVersions } from '../src/lib/documentation.mjs';
import { site } from '../src/config/site.mjs';

const { origin } = new URL(process.argv[2] || site);
const production = origin === site;
const checks = new Map();
function check(path, status = 200, location) {
    checks.set(path, { status, location });
}
for (const path of ['/', '/ads.txt', '/sitemap.xml', '/robots.txt']) check(path);
for (const path of ['/docs/laravel-oci8/5.3/missing-page', '/api/user', '/dashboard']) check(path, 404);
for (const { base } of editions) {
    check(base);
    check(base + '/installation');
}
for (const pkg of Object.keys(packages)) {
    for (const version of indexVersions(pkg)) check(`/docs/${pkg}/${version}/index.json`);
}
for (const rule of readFileSync('dist/_redirects', 'utf8').trim().split('\n')) {
    const [source, destination, code] = rule.split(' ');
    check(source, Number(code), destination);
}
const example = '/docs/laravel-datatables/' + packages['laravel-datatables'].current;
for (const path of [example, example + '/installation']) check(path + '/', 308, path);

const queue = [...checks];
const failures = [];
async function worker() {
    while (queue.length) {
        const [path, { status, location }] = queue.shift();
        try {
            const response = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
            const data = await response.text();
            assert.equal(response.status, status);
            if (location) {
                assert.equal(new URL(response.headers.get('location'), origin).href, origin + location);
            } else if (path.endsWith('index.json')) {
                assert.deepEqual(JSON.parse(data), JSON.parse(readFileSync('dist' + path, 'utf8')));
            } else if (path === '/ads.txt' || path === '/sitemap.xml') {
                assert.equal(data, readFileSync('dist' + path, 'utf8'));
            } else {
                const monetized = production && status === 200 && path.startsWith('/docs/');
                assert.equal(data.includes('pagead2.googlesyndication.com'), monetized, 'AdSense loader');
                assert.equal(data.includes('data-ad-slot="5965792075"'), monetized, 'Sidebar ad');
                assert.equal(data.includes('data-ad-slot="6524198363"'), monetized, 'Article ad');
                if (status === 404) assert(data.includes('Page not found'));
            }
        } catch (error) {
            failures.push(path + ' ' + error.message.slice(0, 180));
        }
    }
}
await Promise.all(Array.from({ length: 4 }, worker));
console.log(`${checks.size - failures.length}/${checks.size} checks passed on ${origin}`);
if (failures.length) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
}
