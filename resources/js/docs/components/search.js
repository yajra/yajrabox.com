function highlight(text) {
    // Only our highlight markers may produce markup in the result list.
    const element = document.createElement('span');
    element.textContent = text;
    return element.innerHTML.replaceAll('__START__', '<mark>').replaceAll('__END__', '</mark>');
}

function resultPath(href) {
    const { pathname, hash } = new URL(href, location.href);
    return pathname + (hash === '#main-content' ? '' : hash);
}

function indexedResults(hits, local) {
    const seen = new Set(local.map(link => resultPath(link.url)));
    const matches = [];
    for (const hit of hits) {
        const url = resultPath(hit.url);
        if (!url.startsWith('/docs/') || seen.has(url)) continue;
        const levels = Object.values(hit._highlightResult?.hierarchy ?? {})
            .filter(level => level?.value).map(level => highlight(level.value));
        if (!levels.length) continue;
        seen.add(url);
        matches.push({ url, title: levels.pop(), caption: levels.join(' › ') });
    }
    return matches;
}

export default function () {
    let links, index, timer;
    return {
        hits: [],
        status: '',
        init() {
            if (/Mac|iPhone|iPad/.test(navigator.platform)) document.getElementById('modifier').textContent = '⌘';
            const query = new URLSearchParams(location.search).get('q');
            if (query) this.$nextTick(() => this.open(query));
        },
        open(query = '') {
            links ??= Array.from(document.querySelectorAll('.guide-links a'), link => ({
                title: link.textContent,
                caption: link.closest('details')?.querySelector('summary').textContent ?? 'On this page',
                url: link.getAttribute('href'),
            }));
            this.$el.showModal();
            this.$refs.searchInput.value = query;
            this.$refs.searchInput.focus();
            this.update(query);
        },
        reset() {
            clearTimeout(timer);
            this.$refs.searchInput.value = '';
            this.hits = [];
            this.status = '';
        },
        update(value) {
            clearTimeout(timer);
            const query = value.trim();
            const text = query.toLowerCase();
            const local = links.filter(link => link.title.toLowerCase().includes(text)).slice(0, 8)
                .map(link => ({ url: link.url, title: highlight(link.title), caption: highlight(link.caption) }));
            this.hits = local;
            this.status = local.length ? '' : 'No matching guides or headings.';

            const { appId, searchKey, version, packageTitle } = this.$root.dataset;
            if (!query || !appId || !searchKey) return;
            if (!local.length) this.status = 'Searching…';
            timer = setTimeout(async () => {
                try {
                    // Keep the search client out of the initial page load.
                    if (!index) {
                        const { default: algoliasearch } = await import('algoliasearch/lite');
                        index = algoliasearch(appId, searchKey).initIndex('yajrabox');
                    }
                    const { hits } = await index.search(query, {
                        hitsPerPage: 5,
                        facetFilters: ['version:' + version, 'package:' + packageTitle],
                        highlightPreTag: '__START__',
                        highlightPostTag: '__END__',
                    });
                    if (query !== this.$refs.searchInput.value.trim()) return;
                    this.hits = [...local, ...indexedResults(hits, local)];
                    this.status = this.hits.length ? '' : 'No matching documentation.';
                } catch {
                    if (query === this.$refs.searchInput.value.trim()) {
                        this.status = local.length ? 'Showing local matches. Full search is unavailable.' : 'Search is temporarily unavailable. Try a guide title.';
                    }
                }
            }, 200);
        },
        handleKeydown(event) {
            if (event.defaultPrevented) return;
            if (!this.$el.open) {
                const shortcut = (event.key === 'k' && (event.metaKey || event.ctrlKey))
                    || (event.key === 'p' && event.metaKey) || event.key === '/';
                if (shortcut && !event.target.closest('input, textarea, [contenteditable]')) {
                    event.preventDefault();
                    this.$dispatch('toggle-search-modal');
                }
                return;
            }
            if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
            const options = [this.$refs.searchInput, ...this.$refs.results.querySelectorAll('a')];
            const current = options.indexOf(document.activeElement);
            if (current === -1) return;
            event.preventDefault();
            const delta = event.key === 'ArrowDown' ? 1 : -1;
            options[(current + delta + options.length) % options.length].focus();
        },
    };
}
