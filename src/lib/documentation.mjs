import { parseFrontmatter } from 'astro/markdown';
import { packages } from '../config/docs.mjs';
import { readPage } from './editions.mjs';

/**
 * A guide may have been added after an older release or retired in a newer one.
 * @param {keyof typeof packages} pkg
 * @param {string} page
 * @param {Set<string>} ids
 */
export function guideVersions(pkg, page, ids) {
    return packages[pkg].versions.map(version => {
        const base = `${pkg}/${version}`;
        const target = ids.has(`${base}/${page}`) ? page : 'installation';
        return { version, href: `/docs/${base}/${target}` };
    });
}

/**
 * Read the final IDs after formatHtml has restored historical section anchors.
 * @param {string} html
 */
export function articleParts(html) {
    const heading = html.match(/<h1\b[^>]*>.*?<\/h1>/s)?.[0];
    // Some older guides also used top-level headings for sections.
    const body = heading ? html.replace(heading, '').replace(/<(\/?)h1\b/g, '<$1h2') : html;
    const sections = Array.from(body.matchAll(/<h([23]) id="([^"]+)">(.*?)<\/h\1>/gs),
        ([, level, id, label]) => ({ level, id, label: label.replace(/<[^>]+>/g, '') }));
    return { heading, body, sections };
}

export function replaceLinks(markdown, pkg, version) {
    // Keep corrections to historical links here, without rewriting the source checkouts.
    const base = `/docs/${pkg}/${version}`;
    let result = markdown.replaceAll('{{package}}', pkg).replaceAll('{{version}}', version);
    if (pkg === 'laravel-datatables') {
        result = result
            .replaceAll('](LICENSE)', `](https://github.com/yajra/${pkg}-docs/blob/${version}/LICENSE)`)
            .replaceAll(']([http://localhost:8000)', '](http://localhost:8000)');
        if (version === 'master' || version === '13.0') {
            result = result.replaceAll('general-settings#nulls-last-sql)', 'general-settings#nulls-last)');
        }
        if (version === '8.0') {
            result = result.replaceAll('/export-columns)', '/export-column)').replaceAll('/print-columns)', '/print-column)');
        }
        if (version === '6.0') result = result.replaceAll(`${base}/buttons-installation)`, `${base}/buttons-starter)`);
    }
    if (pkg === 'laravel-acl' && Number(version) <= 12) {
        result = result.replaceAll('permission-user#getPermissions)', 'permission-user#get-permissions)');
    }
    if (pkg === 'laravel-auditable') result = result.replaceAll('](LICENSE.md)', '](license)');
    return result;
}

// Older branches use both "- Group" and "- ## Group", plus standalone section labels.
export function navigation(markdown, base) {
    const groups = [];
    for (const line of markdown.split('\n')) {
        const heading = line.match(/^(### |-(?: ##)? )(.+)$/);
        if (heading) {
            groups.push({ title: heading[2].trim(), label: heading[1] === '### ', links: [] });
            continue;
        }
        const link = line.match(/^\s+- \[([^\]]+)\]\(([^)]+)\)/);
        if (!link) continue;
        const [, title, target] = link;
        const url = new URL(target, 'https://yajrabox.com' + base + '/');
        if (!['https:', 'http:'].includes(url.protocol)) continue;
        const href = url.origin === 'https://yajrabox.com'
            ? url.pathname + url.search + url.hash
            : url.href;
        groups.at(-1).links.push({ title, href });
    }
    return groups;
}

export function pageMetadata(markdown) {
    const { frontmatter, content } = parseFrontmatter(markdown);
    const title = frontmatter.title ?? content.match(/^# (.+)$/m)?.[1] ?? 'YajraBox';
    const description = frontmatter.description ?? null;
    const headings = content.matchAll(/<a name="([^"]+)"><\/a>\n#+ ([^\n]+)/g);
    const sections = Object.fromEntries(Array.from(headings, ([, anchor, title]) => [anchor, { title }]));
    return { title, description, sections: Object.keys(sections).length ? sections : [] };
}

// External consumers expect the original sidebar-based JSON, including empty arrays.
export function indexData(pkg, version) {
    if (Number.parseInt(version) < 9) return [];
    const index = replaceLinks(readPage(pkg, version, 'documentation'), pkg, version);
    const base = `/docs/${pkg}/${version}/`;
    const pages = {};
    for (const [, href] of index.matchAll(/\]\(([^)]+)\)/g)) {
        if (!href.startsWith(base)) continue;
        const slug = href.slice(base.length);
        if (!/^[a-z0-9_-]+$/.test(slug)) continue;
        pages[slug] = pageMetadata(readPage(pkg, version, slug));
    }
    return { pages: Object.keys(pages).length ? pages : [] };
}

/** @param {keyof typeof packages} pkg */
export function indexVersions(pkg) {
    const { current, versions } = packages[pkg];
    const next = `${Number.parseInt(current) + 1}.0`;
    return versions.includes(next) ? versions : [...versions, next];
}

export function prepareMarkdown(markdown, pkg, version) {
    const { content } = parseFrontmatter(markdown);
    return replaceLinks(content, pkg, version)
        .replace(/^##revokeAllPermissions\(\)/gm, '## revokeAllPermissions()')
        .replace(/^```([^`\n]+)```$/gm, '`$1`')
        .replace(/^> (?:\{(tip|info|note|video|laracasts)\}|\[!(TIP|NOTE|WARNING|CAUTION|IMPORTANT)\])[ \t]*(?:\n> )?/gm,
            (_, legacy, github) => `> **${(legacy || github).toUpperCase()}** `);
}

// Keep historical anchor URLs even when the heading's generated slug is different.
export function formatHtml(html, base) {
    return html
        .replace(/<h1 id="[^"]+">/, '<h1>')
        .replaceAll('<table>', '<div class="table-scroll"><table>').replaceAll('</table>', '</table></div>')
        .replace(/(?:<p>)?<a name="([\w.-]+)"><\/a>(?:<\/p>)?\s*<h([1-6])[^>]*>(.*?)<\/h\2>/gs,
            (_, id, level, text) => `<h${level} id="${id}"><a href="#${id}">${text}</a></h${level}>`)
        .replace(/<a href="(?:\.\/)?([a-z0-9_-]+)(?:\.md)?(#[^"]*)?"/gi, `<a href="${base}/$1$2"`)
        .replace(/<blockquote>\s*<p><strong>(TIP|NOTE|INFO|WARNING|IMPORTANT|CAUTION|VIDEO|LARACASTS|Warning|Note)<\/strong>\s*/g,
            (_, label) => {
                const type = label.toLowerCase();
                const icon = ['tip', 'info', 'note'].includes(type)
                    ? 'lightbulb'
                    : ['video', 'laracasts'].includes(type)
                        ? 'laracast'
                        : 'exclamation';
                return `<blockquote class="callout"><img src="/img/callouts/${icon}.min.svg" alt="${type}"><p>`;
            });
}
