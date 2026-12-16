import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { readEditions } from '../src/lib/editions.mjs';
import snapshot from '../src/config/projects.json' with { type: 'json' };
import { ads, production, site } from '../src/config/site.mjs';
import { indexVersions } from '../src/lib/documentation.mjs';

const read = path => readFileSync('dist/' + path, 'utf8');
const files = readdirSync('dist', { recursive: true, encoding: 'utf8' })
    .filter(file => statSync('dist/' + file).isFile());
const inventory = new Set(files.map(file => '/' + file.replace(/\.html$/, '')));
inventory.add('/');
assert(files.length <= 20000, 'Too many files for the Pages free tier');
for (const file of files) {
    assert(statSync('dist/' + file).size <= 25 * 1024 * 1024, `${file} exceeds 25 MiB`);
    assert(!/(^|\/)(?:\.|storage\/|vendor\/|node_modules\/)|\.php$/.test(file), `Unexpected file: ${file}`);
}
assert(existsSync('dist/404.html'));
assert.equal(JSON.parse(read('project-stats.json')).length, snapshot.length);
const homepage = read('index.html');
assert(homepage.includes('href="/" aria-current="page"'), 'Projects should be the active navigation link');
const cards = Array.from(homepage.matchAll(/data-project="([^"]+)"/g), match => match[1]);
assert.deepEqual(cards.sort(), snapshot.map(project => project.name).sort(), 'Missing or duplicate projects');
for (const manifest of ['site.webmanifest', 'manifest.json']) {
    const { icons } = JSON.parse(read('img/favicon/' + manifest));
    for (const { src } of icons) {
        assert(inventory.has(new URL(src, site + '/img/favicon/' + manifest).pathname), `Missing app icon: ${src}`);
    }
}
assert.equal(read('ads.txt').trim(), `google.com, ${ads.client.slice(3)}, DIRECT, f08c47fec0942fa0`);
assert(read('robots.txt').includes(site + '/sitemap.xml'));

const redirects = new Map();
for (const rule of read('_redirects').trim().split('\n')) {
    const [source, destination, status] = rule.split(' ');
    assert(['301', '302'].includes(status) && inventory.has(destination), `Broken redirect: ${rule}`);
    assert(!inventory.has(source) && !redirects.has(source), `Shadowed path: ${source}`);
    redirects.set(source, destination);
}
assert(redirects.size <= 2000);

const anchors = new Map();
const links = new Map();
for (const file of files.filter(file => file.endsWith('.html'))) {
    const html = read(file);
    const path = '/' + file.slice(0, -5);
    const docs = path.startsWith('/docs/');
    const monetized = docs && ads.enabled;
    if (path !== '/404') {
        const canonical = path === '/index' ? '/' : path;
        const href = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
        assert(href === site + canonical || (docs && href === site + canonical + '/installation'), `Canonical: ${path}`);
    }
    const count = pattern => (html.match(pattern) || []).length;
    assert.equal(count(/pagead2\.googlesyndication\.com/g), Number(monetized), `Ad loader: ${file}`);
    assert.equal(count(/googletagmanager\.com\/gtag/g), Number(production), `Analytics: ${file}`);
    for (const slot of Object.values(ads.slots)) {
        assert.equal(count(new RegExp(`data-ad-slot="${slot}"`, 'g')), Number(monetized), `Slot ${slot}: ${file}`);
    }
    assert.equal(count(/data-full-width-responsive="true"/g), monetized ? 2 : 0);
    assert(!html.includes('{{package}}') && !html.includes('{{version}}'), `Unresolved link: ${path}`);
    if (docs) {
        for (const id of ['indexed-nav', 'package-switcher', 'version-switcher', 'main-content']) {
            assert(html.includes(`id="${id}"`), `Missing ${id}: ${file}`);
        }
        assert.equal(count(/<h1\b/g), 1, `Page title: ${file}`);
        if (/<h[23] id="/.test(html)) assert(html.includes('aria-label="On this page"'), `Outline: ${file}`);
        if (production) assert(/data-search-key="[^"]+"/.test(html) && /data-app-id="[^"]+"/.test(html), 'Missing Algolia configuration');
    }
    anchors.set(path, new Set(Array.from(html.matchAll(/<[\w-]+[^>]*\s(?:id|name)="([^"]+)"/g), match => match[1])));
    for (const [, href] of html.matchAll(/<(?:a|link|img|script|iframe)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
        const url = new URL(href, site + path);
        if (url.origin === site) links.set(url.pathname + url.hash, path);
    }
}
const broken = [];
for (const [href, from] of links) {
    const [path, fragment] = href.split('#');
    const target = redirects.get(path) || path;
    if (!inventory.has(target) || (fragment && !anchors.get(target)?.has(decodeURIComponent(fragment)))) {
        broken.push(`${from} → ${href}`);
    }
}
assert(!broken.length, `Broken internal links (${broken.length})\n${broken.slice(0, 25).join('\n')}`);

const editions = readEditions();
for (const { pkg, version, base, pages } of editions) {
    const map = `sitemap_${pkg}_${version}.xml`;
    assert(read('sitemap.xml').includes(site + '/' + map), map);
    const xml = read(map);
    assert(inventory.has(base), base);
    for (const page of pages) {
        assert(inventory.has(base + '/' + page), `Missing page: ${base}/${page}`);
        assert(xml.includes(`<loc>${site}${base}/${page}</loc>`), `Sitemap: ${base}/${page}`);
    }
    if (version === 'master') {
        for (const key of indexVersions(pkg)) JSON.parse(read(`docs/${pkg}/${key}/index.json`));
    }
}
console.log(`Verified ${anchors.size} pages, ${editions.length} versions, ${links.size} link targets and ${redirects.size} redirects. Ads: ${ads.enabled}.`);
