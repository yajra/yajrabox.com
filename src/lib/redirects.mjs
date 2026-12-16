import { defaultPackage, packages } from '../config/docs.mjs';
import snapshot from '../config/projects.json' with { type: 'json' };

export function buildRedirects(editions) {
    const redirects = {};
    function redirect(path, destination, status = 301) {
        redirects[path] = { destination, status };
    }

    function packageRoot(alias, pkg) {
        redirect('/docs/' + alias, `/docs/${pkg}/${packages[pkg].current}`, 302);
    }

    redirect('/docs', `/docs/${defaultPackage}/${packages[defaultPackage].current}`, 302);
    for (const { name } of snapshot) {
        if (name.includes('datatables')) packageRoot(name, 'laravel-datatables');
        if (name.includes('oci8')) packageRoot(name, 'laravel-oci8');
    }
    packageRoot('oci8', 'laravel-oci8');
    for (const [pkg, { current }] of Object.entries(packages)) {
        packageRoot(pkg, pkg);
        const base = `/docs/${pkg}/${current}`;
        const pages = editions.find(edition => edition.base === base).pages;
        for (const page of pages) redirect(`/docs/${pkg}/${page}`, `${base}/${page}`);
        redirect(`/docs/${pkg}/index.json`, `${base}/index.json`);
    }
    for (const column of ['export', 'print']) {
        const path = '/docs/laravel-datatables/8.0/' + column + '-column';
        redirect(path + 's', path);
    }
    redirect('/docs/laravel-datatables/6.0/buttons-installation', '/docs/laravel-datatables/6.0/buttons-starter');
    return redirects;
}
