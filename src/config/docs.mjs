// Versions are branch names in yajra/<package>-docs, in selector order.
export const packages = {
    'laravel-datatables': {
        title: 'Laravel DataTables',
        current: '13.0',
        versions: ['master', '13.0', '12.0', '11.0', '10.0', '9.0', '8.0', '7.0', '6.0'],
    },
    'laravel-oci8': {
        title: 'Laravel Oci8',
        current: '13.0',
        versions: ['master', '13.0', '12.0', '11.0', '10.0', '9.0', '8.0', '7.0', '6.0', '5.3'],
    },
    'laravel-acl': {
        title: 'Laravel Acl',
        current: '13.0',
        versions: ['master', '13.0', '12.0', '11.0', '10.0', '9.0', '6.0', '5.0', '4.0', '3.0'],
    },
    'laravel-auditable': {
        title: 'Laravel Auditable',
        current: '13.0',
        versions: ['master', '13.0', '12.0', '11.0', '4.0', '3.0', '2.0'],
    },
    'laravel-sql-loader': {
        title: 'Laravel SQL Loader',
        current: '1.0',
        versions: ['master', '1.0'],
    },
};

export const defaultPackage = 'laravel-datatables';
export const editions = Object.entries(packages).flatMap(([pkg, config]) =>
    config.versions.map(version => ({ pkg, version, base: `/docs/${pkg}/${version}` }))
);

export function versionLabel(version) {
    if (version === '5.3') return '5.3 - 5.8';
    return version === 'master' ? 'Master' : version;
}
