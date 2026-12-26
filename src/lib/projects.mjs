import { packages } from '../config/docs.mjs';

export const registries = {
    PHP: { label: 'Packagist', href: 'https://packagist.org/packages/yajra/' },
    Go: { label: 'go.yajrabox.com', href: 'https://go.yajrabox.com/' },
    Rust: { label: 'crates.io', href: 'https://crates.io/users/yajra' },
};

// Card ordering is independent of registry availability.
const families = [
    ['laravel-datatables', 'laravel-datatables-go', 'laravel-datatables-rust'],
    ['laravel-oci8', 'laravel-oracle-go', 'laravel-oracle-rust'],
    ['laravel-sql-loader', 'laravel-sql-loader-go', 'laravel-sql-loader-rust'],
    ['laravel-acl', 'laravel-acl-go', 'laravel-acl-rust'],
    ['laravel-address', 'laravel-address-go', 'laravel-address-rust'],
];

// Published names can differ from the repository, particularly for Composer and Cargo.
const featured = {
    'laravel-datatables': {
        id: 'yajra/laravel-datatables-oracle',
        description: 'Use jQuery DataTables with Eloquent models, database queries, and collections.',
    },
    'laravel-datatables-go': {
        id: 'go.yajrabox.com/datatables',
        description: 'Serve DataTables requests from Go models, database queries, or slices.',
    },
    'laravel-datatables-rust': {
        id: 'laravel-datatables-rust',
        description: 'Filter, sort, and export rows from Rust models, queries, and collections.',
    },
    'laravel-oci8': {
        id: 'yajra/laravel-oci8',
        description: 'Use Eloquent, migrations, and the Laravel query builder with Oracle via OCI8.',
    },
    'laravel-oracle-go': {
        id: 'go.yajrabox.com/oracle',
        description: 'Connect to Oracle, manage schemas, and call PL/SQL routines with godror.',
    },
    'laravel-oracle-rust': {
        id: 'laravel-oracle-rust',
        description: 'Run Oracle queries, update schemas, and call stored procedures from Rust.',
    },
    'laravel-sql-loader': {
        id: 'yajra/laravel-sql-loader',
        description: 'Bulk load CSV files and arrays into Oracle tables with SQL*Loader.',
    },
    'laravel-sql-loader-go': {
        id: 'go.yajrabox.com/sqlloader',
        description: 'Bulk load CSV files and slices into Oracle tables with SQL*Loader from Go.',
    },
    'laravel-sql-loader-rust': {
        id: 'laravel-sql-loader',
        description: 'Bulk load CSV files and rows into Oracle tables with SQL*Loader from Rust.',
    },
    'laravel-acl': {
        id: 'yajra/laravel-acl',
        description: 'Assign roles and permissions to users and check access in Laravel.',
    },
    'laravel-acl-go': {
        id: 'go.yajrabox.com/acl',
        description: 'Authorize requests in Go with roles, permissions, and middleware.',
    },
    'laravel-acl-rust': {
        id: 'laravel-acl',
        description: 'Check roles and permissions in memory or persist them with SQLite.',
    },
    'laravel-address': {
        id: 'yajra/laravel-address',
        description: 'Look up Philippine regions, provinces, cities, and barangays in Laravel.',
    },
    'laravel-address-go': {
        id: 'go.yajrabox.com/address',
        description: 'Seed Philippine address tables and serve cached lookups in Go.',
    },
    'laravel-address-rust': {
        id: 'laravel-address',
        description: 'Import Philippine address data from PSGC workbooks and build cascading address forms.',
    },
};

export function directoryProjects(projects) {
    const order = new Map(families.flat().map((name, index) => [name, index]));
    const rank = name => order.get(name) ?? order.size;
    return projects.toSorted((a, b) => rank(a.name) - rank(b.name));
}

export function projectEcosystem(name) {
    if (name.endsWith('-go') || name === 'go.yajrabox.com') return 'Go';
    if (name.endsWith('-rust')) return 'Rust';
    if (['laravel-datatables-assets', 'laravel-datatables-vite', 'homestead-oracle', 'yajrabox.com'].includes(name)) return 'Other';
    return 'PHP';
}

export function projectTitle(name) {
    const labels = {
        datatables: 'DataTables', html: 'HTML', acl: 'ACL', ui: 'UI', sql: 'SQL', oci8: 'OCI8',
        pdo: 'PDO', via: 'via', 'yajrabox.com': 'YajraBox.com', 'go.yajrabox.com': 'go.yajrabox.com',
    };
    const port = name.match(/^laravel-(.+)-(go|rust)$/);
    if (port) return `${projectTitle(port[1])} for ${projectEcosystem(name)}`;
    return name.split('-').map(word => labels[word] ?? word[0].toUpperCase() + word.slice(1)).join(' ');
}

export function projectGroup(name) {
    if (name.includes('datatables')) return 'DataTables';
    if (name.includes('oci8') || name.includes('oracle') || name.startsWith('laravel-sql-loader')) return 'Oracle';
    if (name.startsWith('laravel-acl')) return 'ACL';
    if (name.startsWith('laravel-address')) return 'Address';
    return 'Other';
}

/**
 * @param {string} name
 * @param {ReturnType<typeof import('./editions.mjs').readEditions>} editions
 */
export function projectLinks(name, editions) {
    const github = `https://github.com/yajra/${name}`;
    const item = featured[name];
    const ecosystem = projectEcosystem(name);
    const fallback = { github, href: github, label: 'GitHub', versions: [], package: undefined };
    if (name === 'go.yajrabox.com') return { ...fallback, href: registries.Go.href, label: 'Visit site' };

    // Resolve language ports before matching the PHP DataTables plugin convention.
    if (ecosystem === 'Go' || ecosystem === 'Rust') {
        if (!item) return fallback;
        const go = ecosystem === 'Go';
        return {
            ...fallback,
            label: `${ecosystem} docs`,
            href: go ? `https://pkg.go.dev/${item.id}` : `https://docs.rs/${item.id}/latest/`,
            package: { ...item, href: go ? `https://${item.id}` : `https://crates.io/crates/${item.id}` },
        };
    }

    const extension = name.match(/^laravel-datatables-(.+)$/)?.[1];
    const pkg = extension ? 'laravel-datatables' : name.includes('oci8') ? 'laravel-oci8' : name;
    const config = packages[pkg];
    const composer = item && { ...item, href: `https://packagist.org/packages/${item.id}` };
    if (!config) return { ...fallback, package: composer };
    const preferred = extension === 'scout' ? 'scout-search' : extension + '-installation';
    const versions = editions.filter(edition => edition.pkg === pkg).map(({ base, version, pages }) => ({
        version,
        href: extension && pages.includes(preferred) ? `${base}/${preferred}` : base,
    }));
    return {
        github, href: versions.find(link => link.version === config.current).href, label: 'Docs', versions,
        package: composer,
    };
}
