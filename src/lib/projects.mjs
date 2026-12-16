import { packages } from '../config/docs.mjs';

export function projectTitle(name) {
    const labels = {
        datatables: 'DataTables', html: 'HTML', acl: 'ACL', ui: 'UI', oci8: 'OCI8',
        pdo: 'PDO', via: 'via', 'yajrabox.com': 'YajraBox.com',
    };
    return name.split('-').map(word => labels[word] ?? word[0].toUpperCase() + word.slice(1)).join(' ');
}

export function projectGroup(name) {
    if (name.includes('datatables')) return 'DataTables';
    if (name.includes('oci8') || name.includes('oracle')) return 'Oracle';
    return 'Other';
}

/**
 * @param {string} name
 * @param {ReturnType<typeof import('./editions.mjs').readEditions>} editions
 */
export function projectLinks(name, editions) {
    const github = `https://github.com/yajra/${name}`;
    const extension = name.match(/^laravel-datatables-(.+)$/)?.[1];
    const pkg = extension ? 'laravel-datatables' : name.includes('oci8') ? 'laravel-oci8' : name;
    const config = packages[pkg];
    if (!config) return { github, href: github, versions: [] };
    const preferred = extension === 'scout' ? 'scout-search' : extension + '-installation';
    const versions = editions.filter(edition => edition.pkg === pkg).map(({ base, version, pages }) => ({
        version,
        href: extension && pages.includes(preferred) ? `${base}/${preferred}` : base,
    }));
    return { github, href: versions.find(link => link.version === config.current).href, versions };
}
