import { buildRedirects } from '../src/lib/redirects.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readEditions, readPage } from '../src/lib/editions.mjs';
import { editions, packages, versionLabel } from '../src/config/docs.mjs';
import {
    articleParts, formatHtml, guideVersions, indexData, indexVersions, navigation, pageMetadata, prepareMarkdown, replaceLinks,
} from '../src/lib/documentation.mjs';
import { directoryProjects, projectEcosystem, projectGroup, projectLinks, projectTitle } from '../src/lib/projects.mjs';
import projects from '../src/config/projects.json' with { type: 'json' };

test('every configured branch has a landing page and a usable navigation index', () => {
    const docs = readEditions();
    assert.equal(docs.length, editions.length);
    for (const { pkg, version, base, pages } of docs) {
        assert(packages[pkg].versions.includes(packages[pkg].current));
        assert(!pages.includes('AGENTS'));
        assert(pages.includes('installation'));
        const groups = navigation(replaceLinks(readPage(pkg, version, 'documentation'), pkg, version), base);
        assert(groups.some(group => group.links.length), base);
        for (const { links } of groups) {
            for (const { href } of links) {
                if (href.startsWith('https://') || href.startsWith('http://')) continue;
                assert(href.startsWith(base + '/'), href);
                assert(pages.includes(href.slice(base.length + 1).split('#')[0]), href);
            }
        }
    }
});

test('versions include the existing OCI8 label and next-major index alias', () => {
    assert.equal(versionLabel('5.3'), '5.3 - 5.8');
    assert.equal(versionLabel('master'), 'Master');
    assert(indexVersions('laravel-datatables').includes('14.0'));
    assert.deepEqual(indexData('laravel-oci8', '5.3'), []);
    assert.deepEqual(indexData('laravel-auditable', '13.0'), { pages: [] });
    const page = indexData('laravel-datatables', '13.0').pages.installation;
    assert.equal(page.title, 'Installation');
    assert.equal(page.sections.requirements.title, 'Requirements');
    assert(page.description);
});

test('the version menu keeps the requested guide only where it exists', () => {
    const pkg = 'laravel-oci8';
    const ids = new Set(['laravel-oci8/13.0/sequence', 'laravel-oci8/master/sequence', 'laravel-acl/12.0/sequence']);
    const options = guideVersions(pkg, 'sequence', ids);
    assert.deepEqual(options.map(option => option.version), packages[pkg].versions);
    assert.equal(options.find(option => option.version === '13.0').href, '/docs/laravel-oci8/13.0/sequence');
    assert.equal(options.find(option => option.version === 'master').href, '/docs/laravel-oci8/master/sequence');
    assert.equal(options.find(option => option.version === '12.0').href, '/docs/laravel-oci8/12.0/installation');
});

test('article outlines use final heading IDs and preserve the formatted content', () => {
    const html = formatHtml('<h1 id="title">Guide</h1><p>Intro</p><a name="v7"></a>\n<h2 id="v70">v7.0</h2>'
        + '<h3 id="usage">Using <code>get()</code> &amp; <em>set()</em></h3><h4 id="extra">Details</h4>', '/docs/pkg/9.0');
    const { heading, body, sections } = articleParts(html);
    assert.equal(heading, '<h1>Guide</h1>');
    assert.equal(heading + body, html);
    assert.deepEqual(sections, [
        { level: '2', id: 'v7', label: 'v7.0' },
        { level: '3', id: 'usage', label: 'Using get() &amp; set()' },
    ]);
    assert.deepEqual(articleParts('<p>Standalone</p>'), {
        heading: undefined, body: '<p>Standalone</p>', sections: [],
    });
    const legacy = articleParts(formatHtml('<h1 id="one">One</h1><h1 id="two">Two</h1>', '/docs/pkg/9.0'));
    assert.equal(legacy.body, '<h2 id="two">Two</h2>');
    assert.deepEqual(legacy.sections, [{ level: '2', id: 'two', label: 'Two' }]);
});

test('frontmatter and named headings retain the public JSON contract', () => {
    const source = '---\ntitle: Title\ndescription: "Summary"\n---\n# Heading\n\n<a name="part"></a>\n## Part One';
    assert.deepEqual(pageMetadata(source), {
        title: 'Title', description: 'Summary', sections: { part: { title: 'Part One' } },
    });
    assert.deepEqual(pageMetadata('# Heading'), { title: 'Heading', description: null, sections: [] });
});

test('Markdown preserves custom anchors, relative links, GFM and legacy callouts', () => {
    const text = '---\ntitle: Hello\n---\n[Usage](/docs/{{package}}/{{version}}/usage)\n> [!TIP]\n> Try this\n\n> {note} Check this';
    const source = prepareMarkdown(text, 'laravel-acl', '9.0');
    assert(!source.includes('title:'));
    assert(source.includes('](/docs/laravel-acl/9.0/usage)'));
    assert(source.includes('> **TIP** Try this'));
    assert(source.includes('> **NOTE** Check this'));
    const html = formatHtml('<p><a name="v7"></a></p>\n<h2 id="v70">v7.0</h2><a href="usage">Read</a>', '/docs/pkg/9.0');
    assert.equal(html, '<h2 id="v7"><a href="#v7">v7.0</a></h2><a href="/docs/pkg/9.0/usage">Read</a>');
});

test('the project directory groups related packages and preserves their acronyms', () => {
    assert.equal(projectTitle('laravel-datatables-html'), 'Laravel DataTables HTML');
    assert.equal(projectTitle('pdo-via-oci8'), 'PDO via OCI8');
    assert.equal(projectTitle('laravel-acl'), 'Laravel ACL');
    assert.equal(projectGroup('laravel-datatables-buttons'), 'DataTables');
    assert.equal(projectGroup('datatables'), 'DataTables');
    assert.equal(projectGroup('pdo-via-oci8'), 'Oracle');
    assert.equal(projectGroup('homestead-oracle'), 'Oracle');
    assert.equal(projectGroup('laravel-auditable'), 'Other');
    assert.equal(projectTitle('laravel-sql-loader'), 'Laravel SQL Loader');
    assert.equal(projectGroup('laravel-sql-loader'), 'Oracle');
});

test('the directory leads with each package family and preserves the remaining repository order', () => {
    const incoming = projects.toReversed();
    const cards = directoryProjects(incoming);
    const families = [
        ['DataTables', 'laravel-datatables', 'laravel-datatables-go', 'laravel-datatables-rust'],
        ['Oracle', 'laravel-oci8', 'laravel-oracle-go', 'laravel-oracle-rust'],
        ['Oracle', 'laravel-sql-loader', 'laravel-sql-loader-go', 'laravel-sql-loader-rust'],
        ['ACL', 'laravel-acl', 'laravel-acl-go', 'laravel-acl-rust'],
        ['Address', 'laravel-address', 'laravel-address-go', 'laravel-address-rust'],
    ];
    for (const [index, [topic, ...names]] of families.entries()) {
        const row = cards.slice(index * 3, index * 3 + 3).map(card => card.name);
        assert.deepEqual(row, names);
        assert.deepEqual(row.map(projectEcosystem), ['PHP', 'Go', 'Rust']);
        assert(row.every(name => projectGroup(name) === topic));
        const title = names[0] === 'laravel-sql-loader' ? 'SQL Loader' : topic;
        assert.equal(projectTitle(row[1]), title + ' for Go');
        assert.equal(projectTitle(row[2]), title + ' for Rust');
    }
    const featured = families.flatMap(([, ...names]) => names);
    assert.deepEqual(cards.slice(featured.length), incoming.filter(card => !featured.includes(card.name)));
    assert.equal(projectEcosystem('laravel-datatables-vite'), 'Other');
});

test('Address filters and links use the published PHP, Go and Rust packages', () => {
    const docs = readEditions();
    const cards = directoryProjects(projects).filter(card => projectGroup(card.name) === 'Address');
    assert.deepEqual(cards.map(card => projectTitle(card.name)), ['Laravel Address', 'Address for Go', 'Address for Rust']);
    assert.deepEqual(cards.filter(card => projectEcosystem(card.name) === 'Rust').map(card => card.name), ['laravel-address-rust']);
    const [php, go, rust] = cards.map(card => projectLinks(card.name, docs));
    assert.equal(php.package.href, 'https://packagist.org/packages/yajra/laravel-address');
    assert.equal(php.href, 'https://github.com/yajra/laravel-address');
    assert.deepEqual(php.versions, []);
    assert.equal(go.package.href, 'https://go.yajrabox.com/address');
    assert.equal(go.href, 'https://pkg.go.dev/go.yajrabox.com/address');
    assert.equal(go.github, 'https://github.com/yajra/laravel-address-go');
    assert.equal(go.label, 'Go docs');
    assert.equal(rust.github, 'https://github.com/yajra/laravel-address-rust');
    assert.equal(rust.package.id, 'laravel-address');
    assert.equal(rust.package.href, 'https://crates.io/crates/laravel-address');
    assert.equal(rust.href, 'https://docs.rs/laravel-address/latest/');
    assert.equal(rust.label, 'Rust docs');
    assert.deepEqual(rust.versions, []);
    assert.deepEqual(go.versions, []);
});

test('Go modules and Rust crates link to their published names and docs without PHP version menus', () => {
    const docs = readEditions();
    for (const topic of ['datatables', 'oracle', 'acl']) {
        const go = projectLinks(`laravel-${topic}-go`, docs);
        assert.equal(go.package.href, `https://go.yajrabox.com/${topic}`);
        assert.equal(go.href, `https://pkg.go.dev/go.yajrabox.com/${topic}`);
        const rust = projectLinks(`laravel-${topic}-rust`, docs);
        const crate = topic === 'acl' ? 'laravel-acl' : `laravel-${topic}-rust`;
        assert.equal(rust.package.href, `https://crates.io/crates/${crate}`);
        assert.equal(rust.href, `https://docs.rs/${crate}/latest/`);
        for (const [language, port] of Object.entries({ go, rust })) {
            assert.deepEqual(port.versions, []);
            assert.equal(port.github, `https://github.com/yajra/laravel-${topic}-${language}`);
        }
    }
    assert.equal(projectLinks('laravel-datatables', docs).package.href, 'https://packagist.org/packages/yajra/laravel-datatables-oracle');
    assert(projects.some(project => project.name === 'go.yajrabox.com'));
    assert.equal(projectEcosystem('go.yajrabox.com'), 'Go');
    assert.equal(projectLinks('go.yajrabox.com', docs).href, 'https://go.yajrabox.com/');
});

test('SQL Loader links use the published Go module and Rust crate', () => {
    const docs = readEditions();
    const go = projectLinks('laravel-sql-loader-go', docs);
    assert.equal(go.package.href, 'https://go.yajrabox.com/sqlloader');
    assert.equal(go.href, 'https://pkg.go.dev/go.yajrabox.com/sqlloader');
    const rust = projectLinks('laravel-sql-loader-rust', docs);
    assert.equal(rust.package.href, 'https://crates.io/crates/laravel-sql-loader');
    assert.equal(rust.href, 'https://docs.rs/laravel-sql-loader/latest/');
    assert.deepEqual([...go.versions, ...rust.versions], []);
});

test('project links only select available plugin pages', () => {
    const docs = readEditions();
    assert.equal(projectLinks('laravel-datatables-html', docs).href, '/docs/laravel-datatables/13.0/html-installation');
    assert.equal(projectLinks('pdo-via-oci8', docs).href, '/docs/laravel-oci8/13.0');
    const loader = projectLinks('laravel-sql-loader', docs);
    assert.equal(loader.href, '/docs/laravel-sql-loader/1.0');
    assert.equal(loader.package.href, 'https://packagist.org/packages/yajra/laravel-sql-loader');
    assert.deepEqual(loader.versions.map(link => link.version), ['master', '1.0']);
    assert.equal(projectLinks('zillow', docs).href, 'https://github.com/yajra/zillow');
    const paths = new Set(docs.flatMap(({ base, pages }) => [base, ...pages.map(page => base + '/' + page)]));
    for (const { name } of projects) {
        for (const { href } of projectLinks(name, docs).versions) assert(paths.has(href), href);
    }
});

test('shortcut URLs use the configured default and leave versioned routes intact', () => {
    const rules = buildRedirects(readEditions());
    assert.deepEqual(rules['/docs'], { status: 302, destination: '/docs/laravel-datatables/13.0' });
    assert.deepEqual(rules['/docs/pdo-via-oci8'], { status: 302, destination: '/docs/laravel-oci8/13.0' });
    assert.deepEqual(rules['/docs/laravel-datatables/installation'], {
        status: 301, destination: '/docs/laravel-datatables/13.0/installation',
    });
    for (const { base } of editions) assert(!(base in rules));
});
