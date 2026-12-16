import { writeFileSync } from 'node:fs';
import { defaultPackage, packages } from '../src/config/docs.mjs';
import { site } from '../src/config/site.mjs';
import snapshot from '../src/config/projects.json' with { type: 'json' };
import { readEditions } from '../src/lib/editions.mjs';

const editions = readEditions();
const redirects = new Map();
function redirect(path, destination, status = 301) {
    redirects.set(path, `${path} ${destination} ${status}`);
}

function packageRoot(alias, pkg) {
    redirect('/docs/' + alias, `/docs/${pkg}/${packages[pkg].current}`, 302);
}

redirect('/docs', `/docs/${defaultPackage}/${packages[defaultPackage].current}`, 302);
for (const { name } of snapshot) {
    if (name.includes('datatables')) packageRoot(name, 'laravel-datatables');
    if (name.includes('oci8')) packageRoot(name, 'laravel-oci8');
}
packageRoot('oci8', 'laravel-oci8');
for (const [pkg, { current }] of Object.entries(packages)) {
    packageRoot(pkg, pkg);
    const base = `/docs/${pkg}/${current}`;
    const pages = editions.find(edition => edition.base === base).pages;
    for (const page of pages) redirect(`/docs/${pkg}/${page}`, `${base}/${page}`);
    redirect(`/docs/${pkg}/index.json`, `${base}/index.json`);
}
for (const column of ['export', 'print']) {
    const path = '/docs/laravel-datatables/8.0/' + column + '-column';
    redirect(path + 's', path);
}
redirect('/docs/laravel-datatables/6.0/buttons-installation', '/docs/laravel-datatables/6.0/buttons-starter');
writeFileSync('dist/_redirects', [...redirects.values()].join('\n') + '\n');

function sitemap(file, paths, index = false) {
    const [root, item] = index ? ['sitemapindex', 'sitemap'] : ['urlset', 'url'];
    const entries = paths.map(path => `  <${item}><loc>${new URL(path, site).href}</loc></${item}>`);
    writeFileSync('dist/' + file, [
        '<?xml version="1.0" encoding="UTF-8"?>',
        `<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
        ...entries, `</${root}>`, '',
    ].join('\n'));
}

const maps = ['sitemap_pages.xml'];
sitemap(maps[0], ['/']);
for (const { pkg, version, base, pages } of editions) {
    const file = `sitemap_${pkg}_${version}.xml`;
    sitemap(file, pages.map(page => `${base}/${page}`));
    maps.push(file);
}
sitemap('sitemap.xml', maps, true);
writeFileSync('dist/robots.txt', `User-agent: *\nDisallow:\n\nSitemap: ${site}/sitemap.xml\n`);
