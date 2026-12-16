import algoliasearch from 'algoliasearch/lite';

function highlight(text) {
    // Only our highlight markers may produce markup in the result list.
    const element = document.createElement('span');
    element.textContent = text;
    return element.innerHTML.replaceAll('__START__', '<mark>').replaceAll('__END__', '</mark>');
}

export default function () {
    return {
        search: '',
        open: false,
        hits: [],
        searching: false,
        error: false,
        init() {
            const { appId, searchKey, version, packageTitle } = this.$el.dataset;
            const index = appId && searchKey && algoliasearch(appId, searchKey).initIndex('yajrabox');
            this.$watch('open', open => {
                if (open) this.$nextTick(() => this.$refs.searchInput.focus());
            });
            this.$watch('search', async query => {
                this.searching = Boolean(query);
                this.hits = [];
                this.error = false;
                if (!query) return;
                try {
                    const { hits } = await index.search(query, {
                        hitsPerPage: 5,
                        facetFilters: ['version:' + version, 'package:' + packageTitle],
                        highlightPreTag: '__START__',
                        highlightPostTag: '__END__',
                    });
                    if (query !== this.search) return;
                    this.hits = hits.map(hit => {
                        const url = new URL(hit.url, location.origin);
                        return {
                            url: url.pathname + url.hash,
                            levels: Object.values(hit._highlightResult.hierarchy)
                                .filter(level => level?.value)
                                .map(level => highlight(level.value)),
                        };
                    });
                } catch {
                    if (query === this.search) this.error = true;
                } finally {
                    if (query === this.search) this.searching = false;
                }
            });
            const query = new URLSearchParams(location.search).get('q');
            if (query) {
                this.open = true;
                this.search = query;
            }
        },
        close() {
            this.open = false;
            this.search = '';
            this.hits = [];
        },
        focusPreviousResult(index = -1) {
            const previous = index <= 0 ? this.hits.length - 1 : index - 1;
            document.getElementById('search-result-' + previous)?.focus();
        },
        focusNextResult(index = -1) {
            const next = index >= this.hits.length - 1 ? 0 : index + 1;
            document.getElementById('search-result-' + next)?.focus();
        },
        handleKeydown(event) {
            const shortcut = (event.key === 'k' && (event.metaKey || event.ctrlKey))
                || (event.key === 'p' && event.metaKey);
            if (shortcut || (event.key === '/' && !this.open)) {
                event.preventDefault();
                this.open = true;
                this.$refs.searchInput.focus();
            }
        },
    };
}
