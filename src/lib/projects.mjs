import { packages } from '../config/docs.mjs';

export function projectTitle(name) {
    return name.split('-').map(word => word === 'datatables'
        ? 'DataTables'
        : word[0].toUpperCase() + word.slice(1)).join(' ');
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
