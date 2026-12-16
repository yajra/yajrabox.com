import snapshot from '../config/projects.json';
import { loadProjects } from './github.mjs';
import { site } from '../config/site.mjs';

// Both the homepage and the public fallback snapshot use the same build-time request.
export const projectData = import.meta.env.DEV
    ? Promise.resolve(snapshot)
    : loadProjects(snapshot, import.meta.env.GITHUB_TOKEN, new URL('/project-stats.json', site));
