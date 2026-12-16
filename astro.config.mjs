import { cpSync, rmSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import { site } from './src/config/site.mjs';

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
    markdown: {
        shikiConfig: {
            theme: 'material-theme-palenight',
            langAlias: { env: 'dotenv', postcss: 'css' },
        },
    },
    vite: { plugins: [tailwindcss()] },
});
