import type { APIRoute } from 'astro';
import { packages } from '../../../../config/docs.mjs';
import { indexData, indexVersions } from '../../../../lib/documentation.mjs';

export function getStaticPaths() {
    return (Object.keys(packages) as Array<keyof typeof packages>).flatMap(pkg =>
        indexVersions(pkg).map(version => ({
            params: { package: pkg, version },
            props: { pkg, version: packages[pkg].versions.includes(version) ? version : 'master' },
        }))
    );
}

export const GET: APIRoute = ({ props }) => Response.json(indexData(props.pkg, props.version));
