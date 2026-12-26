# YajraBox

[YajraBox](https://yajrabox.com) is an Astro static site for the public project directory and versioned package documentation. Tailwind CSS and Alpine.js power the existing interface. The published site needs only the files in `dist/`.

## Local development

Use Git, npm and the Node.js version in `.node-version`. Run these commands from the repository root.

```sh
npm ci
npm run docs:sync
npm run dev
```

The first sync shallow-clones the documentation branches under `resources/docs/<package>/<version>`. A later sync fast-forwards clean checkouts and leaves symlinks alone. A dirty checkout or unexpected branch stops the refresh. Set `DOCS_DIR` to work with a separate checkout directory.

Local development and builds reuse existing files, including unpublished edits. Both commands fetch missing branches automatically. CI and Cloudflare builds refresh every configured branch. Only top-level Markdown pages with lowercase URL slugs are published. Repository instructions and nested examples stay out of the output.

Use `.env.example` as a reference for local settings. Existing installations can still supply `ALGOLIA_ID` and `ALGOLIA_SEARCH_KEY`. Never commit a personal token, an Algolia admin key or a deploy hook URL.

## How the site is built

- [Package configuration](src/config/docs.mjs) lists the source branches and default version for each package. A branch named `13.0` in `yajra/laravel-oci8-docs` supplies `/docs/laravel-oci8/13.0`.
- [The content loader](src/content.config.ts) reads each guide, expands `{{package}}` and `{{version}}`, and renders Markdown with Shiki. Each branch needs `documentation.md` for the navigation and `installation.md` for the landing page.
- [Documentation helpers](src/lib/documentation.mjs) preserve named sections, historical links, callouts and the versioned JSON format. Major versions below 9 return an empty array. The next major version's JSON points to the content of `master`.
- [Project data](src/config/projects.json) determines which GitHub repositories appear on the homepage. Each build refreshes their public statistics. A failed lookup uses the last published `/project-stats.json` and falls back to the checked-in data if needed.
- [The project directory](src/lib/projects.mjs) groups featured PHP, Go, and Rust packages by topic. Other projects keep their GitHub star order. Use the published module or crate name for registry and API documentation links. Visitors can share a filtered view such as `/?lang=go&topic=oracle`. Free-text searches stay out of the URL.
- [Redirect rules](src/lib/redirects.mjs) serve the same shortcuts in development and on Pages. The build writes `_redirects`, a sitemap index and one sitemap per edition. A top-level `404.html` suggests versions containing a missing guide.

To add a version, publish its docs branch, add it to the package configuration, and update the package's current version when it becomes stable. Review the affected compatibility tests and search index before release.

## Verification

```sh
npm run lint
npm test
npm run build
npm run preview
```

The tests read the synced Markdown files. The build fails on broken internal links, missing JSON indexes, invalid redirect targets, missing advertising markup in production or live advertising in a preview. Astro preview serves static files. Use the development server or a Cloudflare preview for redirect checks.

After a build, compare a deployed site to the same documentation revision.

```sh
npm run check:pages -- https://feat-astro-cloudflare-pages.yajrabox.pages.dev
```

The check requests pages, redirects, JSON, missing paths, project statistics, crawler settings and `ads.txt`. It checks both ad slots and the Analytics measurement ID without executing scripts. The command expects a preview unless the address is the canonical site or you pass `--production`.

Check the first successful production build before switching DNS, then repeat against the live site after cutover.

```sh
npm run check:pages -- https://yajrabox.pages.dev --production
npm run check:pages -- https://yajrabox.com
```

## Cloudflare Pages

Use the Git-connected `yajrabox` project for `yajra/yajrabox.com`. Set the production branch to `main`, the build command to `npm run build` and the output directory to `dist`. Enable non-production branches for previews, including `develop`.

The [site checks workflow](.github/workflows/checks.yml) requests a Pages build after a successful push to `main` or `develop`. Store the two branch-specific Pages hook URLs as GitHub Actions secrets named `PAGES_DEPLOY_HOOK_MAIN` and `PAGES_DEPLOY_HOOK_DEVELOP`. The deployment job runs without a checkout or repository permissions. Pull requests only run the checks. A successful hook request starts a build. Verify its outcome in Cloudflare Pages.

| Setting | Purpose |
| --- | --- |
| `NODE_VERSION` | Match `.node-version` |
| `PUBLIC_SITE_URL` | Canonical origin, normally `https://yajrabox.com` |
| `PUBLIC_ALGOLIA_APP_ID`, `PUBLIC_ALGOLIA_SEARCH_KEY` | Search-only access to the existing `yajrabox` index |
| `GITHUB_TOKEN` | Optional build-only secret for higher GitHub API limits |
| `PUBLIC_ADS_ENABLED` | Set to `false` to disable AdSense |
| `PUBLIC_AD_PREVIEW` | Set to `true` locally to show placeholder boxes |
| `PUBLIC_ADSENSE_CLIENT`, `PUBLIC_GA_MEASUREMENT_ID` | Public identifiers with [existing defaults](src/config/site.mjs) |

Cloudflare supplies `CF_PAGES` and `CF_PAGES_BRANCH`. Only the production build includes Google scripts, and only the canonical hostname initializes them. The docs article uses slot `6524198363`. Slot `5965792075` appears below desktop navigation. Keep [ads.txt](public/ads.txt) in sync with the publisher. The homepage retains its GitHub Sponsors button and has no manual AdSense slots.

### Redirect hosts

Two small Pages projects handle redirects independently of the main site. This keeps the redirect rules scoped to their respective hostnames. Deploy just the affected directory when its rules change.

```sh
wrangler pages deploy cloudflare/www --project-name=yajrabox-www --branch=main
wrangler pages deploy cloudflare/datatables --project-name=yajrabox-datatables --branch=main
```

The `www` host redirects to the apex with the path and query intact. The DataTables root retains the original temporary redirect to the GitHub demo. The production `check:pages` command tests both hosts.

### Publishing and rollback

1. Verify the branch preview, including a version switch, search, clipboard, theme controls and the mobile menu. Record current AdSense performance before changing DNS.
2. After the Astro revision reaches `main`, enable production builds and verify a successful Pages build from that revision. Check the generated sitemap and `ads.txt` before moving traffic.
3. Preserve the previous DNS records for rollback. Attach `yajrabox.com` to `yajrabox`, `www.yajrabox.com` to `yajrabox-www` and `datatables.yajrabox.com` to `yajrabox-datatables`. Verify that each proxied CNAME points to the corresponding Pages project.
4. Use a separate [Pages deploy hook](https://developers.cloudflare.com/pages/configuration/deploy-hooks/) targeting `main` for each of `laravel-datatables-docs`, `laravel-oci8-docs`, `laravel-acl-docs`, `laravel-auditable-docs` and `laravel-sql-loader-docs`. Connect each as a JSON push webhook with SSL verification enabled. GitHub can send a setup ping even when a hook is inactive. Activate the hooks once `main` builds successfully. Verify deliveries and successful rebuilds for all five sources.
5. Run the production checks. Inspect the browser network panel for one AdSense loader, the responsive units and Analytics without clicking ads. Verify Algolia results and the production crawler. Monitor 404s, failed builds, impressions and page RPM for seven days.
6. Keep the original origin available during the rollback window. Restore its DNS record for a cutover issue, or roll back a later release in Pages. Retire the old hosting only after confirming that no other services rely on it.
