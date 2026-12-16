import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { editions } from '../config/docs.mjs';

export const docsRoot = resolve(process.env.DOCS_DIR || 'resources/docs');

export function readEditions() {
    return editions.map(edition => {
        const { pkg, version } = edition;
        const directory = resolve(docsRoot, pkg, version);
        const pages = readdirSync(directory)
            .filter(file => /^[a-z0-9_-]+\.md$/.test(file))
            .map(file => file.slice(0, -3));
        for (const required of ['documentation', 'installation']) {
            if (!pages.includes(required)) throw new Error(`Missing ${required}.md in ${directory}`);
        }
        return { ...edition, pages };
    });
}

export function readPage(pkg, version, page) {
    return readFileSync(resolve(docsRoot, pkg, version, page + '.md'), 'utf8').replaceAll('\r\n', '\n');
}
