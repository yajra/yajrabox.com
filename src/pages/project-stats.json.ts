import { projectData } from '../lib/project-data';

export async function GET() {
    return Response.json(await projectData);
}
