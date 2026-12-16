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

test('browser and pinned tab icons use the mark from the YajraBox wordmark', () => {
    const logo = readFileSync('public/img/yajrabox.svg', 'utf8');
    const icon = readFileSync('public/img/favicon/favicon.svg', 'utf8');
    const mask = readFileSync('public/img/favicon/safari-pinned-tab.svg', 'utf8');
    const mark = icon.match(/ d="[^"]+"/)?.[0];
    const color = icon.match(/fill="(#[a-f0-9]+)"/i)?.[1];
    assert(mark && logo.includes(mark) && mask.includes(mark));
    assert(color && logo.includes(color));
    assert.deepEqual(readFileSync('public/favicon.ico'), readFileSync('public/img/favicon/favicon.ico'));
});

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

test('GitHub paginates the public repository list and only publishes the configured cards and fields', async t => {
    const warnings = t.mock.method(console, 'warn', () => {});
    const repo = {
        name: 'live', description: 'Updated', owner: { avatar_url: 'https://avatars.githubusercontent.com/u/1' },
        stargazers_count: 20, open_issues_count: 4, forks_count: 1, privateField: 'do not publish',
    };
    const requests = t.mock.method(globalThis, 'fetch', async (url, options) => {
        assert.equal(options.headers.Authorization, 'Bearer build-token');
        const page = new URL(url).searchParams.get('page');
        if (page === '1') {
            return Response.json([repo, { ...repo, name: 'unlisted' }, { ...repo, name: 'offline', private: true }], {
                headers: { Link: '<https://api.github.com/users/yajra/repos?page=2>; rel="next"' },
            });
        }
        return Response.json([{ ...repo, name: 'second', stargazers_count: 3 }]);
    });
    const offline = { name: 'offline', stars: 10 };
    const results = await loadProjects([offline, { name: 'live', stars: 1 }, { name: 'second', stars: 0 }], 'build-token');
    assert.deepEqual(results.map(item => item.name), ['live', 'offline', 'second']);
    assert.equal(results[0].stars, 20);
    assert.equal(results[0].issues, 4);
    assert(!('privateField' in results[0]));
    assert.deepEqual(results[1], offline);
    assert.equal(results[2].stars, 3);
    assert.equal(requests.mock.callCount(), 2);
    assert.equal(warnings.mock.callCount(), 1);
    assert(!warnings.mock.calls[0].arguments[0].includes('build-token'));
});

test('failed lookups use the most recently published snapshot before the bundled fallback', async t => {
    t.mock.method(console, 'warn', () => {});
    const previousUrl = 'https://yajrabox.com/project-stats.json';
    const fetch = t.mock.method(globalThis, 'fetch', async url => url === previousUrl
        ? Response.json([{ name: 'cached', stars: 16 }])
        : new Response('', { status: 429 }));
    const results = await loadProjects([{ name: 'cached', stars: 2 }, { name: 'new', stars: 1 }], 'build-token', previousUrl);
    assert.deepEqual(results, [{ name: 'cached', stars: 16 }, { name: 'new', stars: 1 }]);
    assert.equal(fetch.mock.callCount(), 2);
    const [url, options] = fetch.mock.calls[1].arguments;
    assert.equal(url, previousUrl);
    assert.equal(options.headers, undefined);
});
