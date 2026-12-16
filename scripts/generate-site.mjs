import { writeFileSync } from 'node:fs';
import { site } from '../src/config/site.mjs';
import { readEditions } from '../src/lib/editions.mjs';
import { buildRedirects } from '../src/lib/redirects.mjs';

const editions = readEditions();
const rules = Object.entries(buildRedirects(editions)).map(([source, { destination, status }]) =>
    `${source} ${destination} ${status}`
);
writeFileSync('dist/_redirects', rules.join('\n') + '\n');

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
