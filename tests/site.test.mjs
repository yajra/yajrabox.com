import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadProjects } from '../src/lib/github.mjs';

function config(env) {
    return JSON.parse(execFileSync(process.execPath, [
        '--input-type=module', '-e', "import * as site from './src/config/site.mjs';console.log(JSON.stringify(site))",
    ], { env, encoding: 'utf8' }));
}

test('production ads and Analytics are opt-in to the Cloudflare main branch', () => {
    const live = config({ CF_PAGES: '1', CF_PAGES_BRANCH: 'main' });
    assert.equal(live.production, true);
    assert.equal(live.measurementId, 'G-L84M3XWG39');
    assert.deepEqual(live.ads, {
        enabled: true, client: 'ca-pub-2399525660597307',
        slots: { sidebar: '5965792075', article: '6524198363' },
    });
    assert.equal(readFileSync('public/ads.txt', 'utf8').trim(), 'google.com, pub-2399525660597307, DIRECT, f08c47fec0942fa0');
    for (const env of [{}, { CF_PAGES: '1', CF_PAGES_BRANCH: 'develop', PUBLIC_ADS_ENABLED: 'true' }]) {
        const preview = config(env);
        assert.equal(preview.production, false);
        assert.equal(preview.ads.enabled, false);
    }
    assert.equal(config({ CF_PAGES: '1', CF_PAGES_BRANCH: 'main', PUBLIC_ADS_ENABLED: 'false' }).ads.enabled, false);
});

test('GitHub refreshes public data and falls back per repository without leaking private fields', async t => {
    const warnings = t.mock.method(console, 'warn', () => {});
    t.mock.method(globalThis, 'fetch', async url => url.endsWith('/offline')
        ? new Response('', { status: 503 })
        : Response.json({
            name: 'live', description: 'Updated', owner: { avatar_url: 'https://avatars.githubusercontent.com/u/1' },
            stargazers_count: 20, open_issues_count: 4, forks_count: 1, privateField: 'do not publish',
        }));
    const offline = { name: 'offline', stars: 10 };
    const [live, cached] = await loadProjects([offline, { name: 'live', stars: 1 }], 'build-token');
    assert.equal(live.stars, 20);
    assert.equal(live.issues, 4);
    assert(!('privateField' in live));
    assert.deepEqual(cached, offline);
    assert.equal(warnings.mock.callCount(), 1);
    assert(!warnings.mock.calls[0].arguments[0].includes('build-token'));
});

test('failed lookups use the most recently published snapshot before the bundled fallback', async t => {
    t.mock.method(console, 'warn', () => {});
    const previousUrl = 'https://yajrabox.com/project-stats.json';
    const fetch = t.mock.method(globalThis, 'fetch', async url => url === previousUrl
        ? Response.json([{ name: 'cached', stars: 16 }])
        : new Response('', { status: 429 }));
    const results = await loadProjects([{ name: 'cached', stars: 2 }, { name: 'new', stars: 1 }], '', previousUrl);
    assert.deepEqual(results, [{ name: 'cached', stars: 16 }, { name: 'new', stars: 1 }]);
    assert.equal(fetch.mock.calls.filter(call => call.arguments[0] === previousUrl).length, 1);
});
