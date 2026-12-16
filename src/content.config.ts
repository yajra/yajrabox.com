import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docsRoot, readEditions, readPage } from './lib/editions.mjs';
import { formatHtml, navigation, pageMetadata, prepareMarkdown, replaceLinks } from './lib/documentation.mjs';

const docs = defineCollection({
    schema: z.object({
        pkg: z.string(),
        version: z.string(),
        page: z.string(),
        title: z.string(),
        description: z.string().nullable(),
        groups: z.array(z.object({
            title: z.string(),
            label: z.boolean(),
            links: z.array(z.object({ title: z.string(), href: z.string() })),
        })).optional(),
    }),
    loader: {
        name: 'yajrabox-docs',
        async load({ store, renderMarkdown, watcher }) {
            async function loadPage(pkg: string, version: string, page: string) {
                const id = `${pkg}/${version}/${page}`;
                const base = `/docs/${pkg}/${version}`;
                const source = readPage(pkg, version, page);
                const { title, description } = pageMetadata(source);
                const groups = page === 'documentation'
                    ? navigation(replaceLinks(source, pkg, version), base)
                    : undefined;
                const rendered = await renderMarkdown(prepareMarkdown(source, pkg, version));
                rendered.html = formatHtml(rendered.html, base);
                store.set({ id, data: { pkg, version, page, title, description, groups }, rendered });
            }
            store.clear();
            for (const { pkg, version, pages } of readEditions()) {
                for (const page of pages) await loadPage(pkg, version, page);
            }
            if (watcher) {
                watcher.add(docsRoot);
                watcher.on('change', async file => {
                    if (!file.startsWith(docsRoot + '/')) return;
                    const match = file.slice(docsRoot.length + 1).match(/^([^/]+)\/([^/]+)\/([a-z0-9_-]+)\.md$/);
                    if (match) await loadPage(match[1], match[2], match[3]);
                });
            }
        },
    },
});

export const collections = { docs };
