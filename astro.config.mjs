import { cpSync, rmSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { site } from './src/config/site.mjs';
import { readEditions } from './src/lib/editions.mjs';
import { buildRedirects } from './src/lib/redirects.mjs';

// Existing Laravel checkouts can have a public/storage symlink and old Vite builds.
// Limit both the dev server and the release artifact to the site's static assets.
const publicDir = '.cache/public';
rmSync(publicDir, { recursive: true, force: true });
for (const path of ['ads.txt', 'robots.txt', 'favicon.ico', 'img']) {
    cpSync(`public/${path}`, `${publicDir}/${path}`, { recursive: true });
}

export default defineConfig({
    site,
    publicDir,
    output: 'static',
    build: { format: 'file' },
    trailingSlash: 'never',
    integrations: [{
        name: 'development-redirects',
        hooks: {
            'astro:server:setup'({ server }) {
                const rules = buildRedirects(readEditions());
                server.middlewares.use((request, response, next) => {
                    const { pathname, search } = new URL(request.url, site);
                    const rule = rules[pathname];
                    if (!rule) return next();
                    response.writeHead(rule.status, { Location: rule.destination + search });
                    response.end();
                });
            },
        },
    }],
    markdown: {
        shikiConfig: {
            theme: 'material-theme-palenight',
            langAlias: { env: 'dotenv', postcss: 'css' },
        },
    },
    vite: { plugins: [tailwindcss()] },
});
