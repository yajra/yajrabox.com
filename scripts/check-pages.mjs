import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { editions, packages } from '../src/config/docs.mjs';
import projects from '../src/config/projects.json' with { type: 'json' };
import { indexVersions } from '../src/lib/documentation.mjs';
import { ads, measurementId, site } from '../src/config/site.mjs';

const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { production: { type: 'boolean' } },
});
const { origin } = new URL(positionals[0] || site);
// The production artifact is also available under pages.dev before changing DNS.
const production = values.production || origin === site;
const checks = new Map();
function check(path, status = 200, location) {
    checks.set(path, { status, location });
}
for (const path of ['/', '/ads.txt', '/sitemap.xml', '/robots.txt', '/project-stats.json']) check(path);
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
check('/docs/laravel-datatables/installation?q=sql', 301, example + '/installation?q=sql');
for (const path of [example, example + '/installation']) check(path + '/', 308, path);
if (origin === site) {
    check('https://www.yajrabox.com/', 301, site + '/');
    check('https://www.yajrabox.com' + example + '/installation?q=sql', 301, site + example + '/installation?q=sql');
    check('https://datatables.yajrabox.com/', 302, 'https://github.com/yajra/laravel-datatables-demo');
}

const queue = [...checks];
const failures = [];
async function worker() {
    while (queue.length) {
        const [path, { status, location }] = queue.shift();
        try {
            const url = new URL(path, origin);
            const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
            const data = await response.text();
            assert.equal(response.status, status);
            if (location) {
                assert.equal(new URL(response.headers.get('location'), url).href, new URL(location, origin).href);
            } else if (path.endsWith('index.json')) {
                assert.deepEqual(JSON.parse(data), JSON.parse(readFileSync('dist' + path, 'utf8')));
            } else if (path === '/project-stats.json') {
                const names = list => list.map(project => project.name).sort();
                assert.deepEqual(names(JSON.parse(data)), names(projects));
            } else if (path === '/ads.txt' || path === '/sitemap.xml' || path === '/robots.txt') {
                assert.equal(data, readFileSync('dist' + path, 'utf8'));
            } else {
                const monetized = production && process.env.PUBLIC_ADS_ENABLED !== 'false'
                    && status === 200 && path.startsWith('/docs/');
                const count = text => data.split(text).length - 1;
                assert.equal(count('pagead2.googlesyndication.com'), Number(monetized), 'AdSense loader');
                assert.equal(count(`data-ad-client="${ads.client}"`), monetized ? 2 : 0, 'AdSense publisher');
                for (const [placement, slot] of Object.entries(ads.slots)) {
                    assert.equal(count(`data-ad-slot="${slot}"`), Number(monetized), placement + ' ad');
                }
                assert.equal(count(`data-id="${measurementId}"`), Number(production), 'Analytics');
                assert.equal(data.includes('name="robots" content="noindex"'), !production || status === 404, 'Indexability');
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
